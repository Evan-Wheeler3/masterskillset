import ARKit
import SceneKit
import simd

/// Tracks which surfaces have been photographed, and from how many different angles.
/// Everything here runs on one background queue owned by DetailCapture.
final class Coverage {
    struct Key: Hashable {
        var x: Int32, y: Int32, z: Int32
        init(_ p: SIMD3<Float>, _ size: Float) {
            x = Int32((p.x / size).rounded(.down))
            y = Int32((p.y / size).rounded(.down))
            z = Int32((p.z / size).rounded(.down))
        }
    }

    private struct Cell {
        var directions: [SIMD3<Float>] = []
    }

    private static let cellSize: Float = 0.10
    private static let pointSize: Float = 0.015
    static let anglesNeeded = 3
    private static let minAngleCosine: Float = cos(12 * .pi / 180)

    private var cells: [Key: Cell] = [:]
    private var points: [Key: (SIMD3<Float>, SIMD3<UInt8>)] = [:]
    private(set) var meshes: [UUID: ARMeshAnchor] = [:]
    private var tallies: [UUID: (done: Int, total: Int)] = [:]
    let bounds: RoomBounds?

    init(bounds: RoomBounds?) { self.bounds = bounds }

    var fraction: Double {
        let total = tallies.values.reduce(0) { $0 + $1.total }
        return total == 0 ? 0 : Double(tallies.values.reduce(0) { $0 + $1.done }) / Double(total)
    }

    /// Adds one photo, using the LiDAR depth that belongs to it.
    func add(depth: CVPixelBuffer, confidence: CVPixelBuffer?, image: CVPixelBuffer, camera: ARCamera) {
        for buffer in [depth, image] { CVPixelBufferLockBaseAddress(buffer, .readOnly) }
        if let confidence { CVPixelBufferLockBaseAddress(confidence, .readOnly) }
        defer {
            for buffer in [depth, image] { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
            if let confidence { CVPixelBufferUnlockBaseAddress(confidence, .readOnly) }
        }
        guard let depthBase = CVPixelBufferGetBaseAddress(depth),
              let yBase = CVPixelBufferGetBaseAddressOfPlane(image, 0),
              let cBase = CVPixelBufferGetBaseAddressOfPlane(image, 1) else { return }
        let width = CVPixelBufferGetWidth(depth), height = CVPixelBufferGetHeight(depth)
        let depthRow = CVPixelBufferGetBytesPerRow(depth)
        let imageWidth = CVPixelBufferGetWidth(image)
        let scale = Float(imageWidth) / Float(width)
        let yRow = CVPixelBufferGetBytesPerRowOfPlane(image, 0), cRow = CVPixelBufferGetBytesPerRowOfPlane(image, 1)
        let k = camera.intrinsics
        let fx = k[0][0] / scale, fy = k[1][1] / scale, cx = k[2][0] / scale, cy = k[2][1] / scale
        let origin = camera.transform.position
        var seen: [Key: SIMD3<Float>] = [:]

        for v in stride(from: 1, to: height, by: 2) {
            let row = depthBase.advanced(by: v * depthRow).assumingMemoryBound(to: Float32.self)
            let confidenceRow = confidence.flatMap { buffer in
                CVPixelBufferGetBaseAddress(buffer)?.advanced(by: v * CVPixelBufferGetBytesPerRow(buffer))
                    .assumingMemoryBound(to: UInt8.self)
            }
            for u in stride(from: 1, to: width, by: 2) {
                let d = row[u]
                guard d.isFinite, d > 0.15, d < 4 else { continue }
                if let confidenceRow, Int(confidenceRow[u]) < ARConfidenceLevel.medium.rawValue { continue }
                let local = SIMD4<Float>((Float(u) + 0.5 - cx) / fx * d, -(Float(v) + 0.5 - cy) / fy * d, -d, 1)
                let world4 = camera.transform * local
                let world = SIMD3(world4.x, world4.y, world4.z)
                let toCamera = simd_normalize(origin - world)
                // LiDAR and mesh disagree by a few centimetres, so mark a little either side of the surface.
                for offset in [Float(0), 0.04, -0.04] { seen[Key(world + toCamera * offset, Self.cellSize)] = toCamera }

                let px = Int((Float(u) + 0.5) * scale), py = Int((Float(v) + 0.5) * scale)
                let y = Float(yBase.advanced(by: py * yRow + px).load(as: UInt8.self))
                let c = cBase.advanced(by: (py / 2) * cRow + (px / 2) * 2)
                let cb = Float(c.load(as: UInt8.self)) - 128
                let cr = Float(c.load(fromByteOffset: 1, as: UInt8.self)) - 128
                func byte(_ value: Float) -> UInt8 { UInt8(max(0, min(255, value))) }
                let rgb = SIMD3(byte(y + 1.402 * cr), byte(y - 0.344 * cb - 0.714 * cr), byte(y + 1.772 * cb))
                let key = Key(world, Self.pointSize)
                if points[key] == nil { points[key] = (world, rgb) }
            }
        }
        for (key, direction) in seen {
            var cell = cells[key] ?? Cell()
            if cell.directions.count < Self.anglesNeeded,
               cell.directions.allSatisfy({ simd_dot($0, direction) < Self.minAngleCosine }) {
                cell.directions.append(direction)
                cells[key] = cell
            }
        }
    }

    func remove(_ id: UUID) {
        meshes[id] = nil
        tallies[id] = nil
    }

    /// Builds the "paint" over one piece of mesh: red where unseen, yellow where partly done, nothing where finished.
    func paint(_ anchor: ARMeshAnchor) -> SCNGeometry? {
        meshes[anchor.identifier] = anchor
        let geometry = anchor.geometry
        var vertices: [SCNVector3] = []
        vertices.reserveCapacity(geometry.vertices.count)
        var levels: [Int8] = []  // -1 = outside this room
        levels.reserveCapacity(geometry.vertices.count)
        for i in 0..<geometry.vertices.count {
            let local = geometry.vertices.vector(i), normal = geometry.normals.vector(i)
            // Lift the paint a few millimetres so it doesn't flicker against the surface.
            vertices.append(SCNVector3(local + normal * 0.004))
            let world4 = anchor.transform * SIMD4(local + normal * 0.02, 1)
            let world = SIMD3(world4.x, world4.y, world4.z)
            if let bounds, !bounds.contains(world) {
                levels.append(-1)
            } else {
                levels.append(Int8(cells[Key(world, Self.cellSize)]?.directions.count ?? 0))
            }
        }
        var unseen: [UInt32] = [], partial: [UInt32] = []
        var done = 0, total = 0
        for f in 0..<geometry.faces.count {
            let (a, b, c) = geometry.faces.triangle(f)
            let level = min(levels[Int(a)], levels[Int(b)], levels[Int(c)])
            if level < 0 { continue }
            total += 1
            if level == 0 { unseen += [a, b, c] }
            else if level < Self.anglesNeeded { partial += [a, b, c] }
            else { done += 1 }
        }
        tallies[anchor.identifier] = (done, total)
        if unseen.isEmpty && partial.isEmpty { return nil }

        var elements: [SCNGeometryElement] = [], materials: [SCNMaterial] = []
        for (indices, color) in [(unseen, UIColor.systemRed), (partial, UIColor.systemYellow)] where !indices.isEmpty {
            elements.append(SCNGeometryElement(indices: indices, primitiveType: .triangles))
            let material = SCNMaterial()
            material.lightingModel = .constant
            material.diffuse.contents = color
            material.transparency = 0.4
            material.isDoubleSided = false
            materials.append(material)
        }
        let result = SCNGeometry(sources: [SCNGeometrySource(vertices: vertices)], elements: elements)
        result.materials = materials
        return result
    }

    /// Coloured LiDAR points, used as the starting point when training the splat.
    func writePoints(to url: URL) throws {
        var data = Data("""
        ply
        format binary_little_endian 1.0
        element vertex \(points.count)
        property float x
        property float y
        property float z
        property uchar red
        property uchar green
        property uchar blue
        end_header

        """.utf8)
        data.reserveCapacity(data.count + points.count * 15)
        for (position, color) in points.values {
            withUnsafeBytes(of: (position.x, position.y, position.z)) { data.append(contentsOf: $0) }
            data.append(contentsOf: [color.x, color.y, color.z])
        }
        try data.write(to: url)
    }

    /// The LiDAR mesh: rough, but true to scale. Good for collisions and for lining models up.
    func writeMesh(to url: URL) throws {
        var text = "# metres, Y up\n"
        var base = 1
        for anchor in meshes.values {
            let geometry = anchor.geometry
            for i in 0..<geometry.vertices.count {
                let p = anchor.transform * SIMD4(geometry.vertices.vector(i), 1)
                text += "v \(p.x) \(p.y) \(p.z)\n"
            }
            for f in 0..<geometry.faces.count {
                let (a, b, c) = geometry.faces.triangle(f)
                text += "f \(base + Int(a)) \(base + Int(b)) \(base + Int(c))\n"
            }
            base += geometry.vertices.count
        }
        try text.write(to: url, atomically: true, encoding: .utf8)
    }
}

/// The room's footprint as a rotated box, so what's visible through a doorway doesn't count against you.
struct RoomBounds {
    private let toLocal: simd_float4x4
    private let low: SIMD2<Float>, high: SIMD2<Float>

    init?(walls: [(transform: simd_float4x4, size: SIMD3<Float>)]) {
        guard walls.count >= 3, let longest = walls.max(by: { $0.size.x < $1.size.x }) else { return nil }
        var frame = matrix_identity_float4x4
        let x = simd_normalize(SIMD3(longest.transform.columns.0.x, 0, longest.transform.columns.0.z))
        frame.columns.0 = SIMD4(x, 0)
        frame.columns.2 = SIMD4(simd_cross(x, SIMD3(0, 1, 0)), 0)
        toLocal = frame.inverse
        var low = SIMD2<Float>(repeating: .infinity), high = SIMD2<Float>(repeating: -.infinity)
        for wall in walls {
            for side in [Float(-0.5), 0.5] {
                let p = toLocal * (wall.transform * SIMD4(side * wall.size.x, 0, 0, 1))
                low = simd_min(low, SIMD2(p.x, p.z))
                high = simd_max(high, SIMD2(p.x, p.z))
            }
        }
        self.low = low - 0.15
        self.high = high + 0.15
    }

    func contains(_ world: SIMD3<Float>) -> Bool {
        let p = toLocal * SIMD4(world, 1)
        return p.x > low.x && p.x < high.x && p.z > low.y && p.z < high.y
    }
}

private extension ARGeometrySource {
    func vector(_ i: Int) -> SIMD3<Float> {
        let p = buffer.contents().advanced(by: offset + stride * i).assumingMemoryBound(to: Float.self)
        return SIMD3(p[0], p[1], p[2])
    }
}

private extension ARGeometryElement {
    func triangle(_ i: Int) -> (UInt32, UInt32, UInt32) {
        let p = buffer.contents().advanced(by: i * 3 * bytesPerIndex)
        if bytesPerIndex == 2 {
            let s = p.assumingMemoryBound(to: UInt16.self)
            return (UInt32(s[0]), UInt32(s[1]), UInt32(s[2]))
        }
        let s = p.assumingMemoryBound(to: UInt32.self)
        return (s[0], s[1], s[2])
    }
}
