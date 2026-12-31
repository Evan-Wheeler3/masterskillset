import ARKit
import CoreImage
import RoomPlan
import SceneKit

/// Takes the sharp, high-resolution photos of a room. It fires the shutter itself when the phone is
/// somewhere new and steady enough, and says what to do when it isn't.
final class DetailCapture: NSObject, ObservableObject, ARSessionDelegate {
    struct Advice: Equatable {
        enum Level { case good, wait, stop }
        var text: String
        var icon: String
        var level: Level
    }

    struct Tag: Identifiable {
        let id = UUID()
        var name: String
        var transform: simd_float4x4
    }

    @Published private(set) var running = false
    @Published private(set) var photos = 0
    @Published private(set) var coverage = 0.0
    @Published private(set) var advice = Advice(text: "Starting…", icon: "camera", level: .wait)
    @Published var tags: [Tag] = []
    @Published private(set) var error: String?

    let session: ARSession
    let view = ARSCNView()
    private let folder: URL
    private let cover: Coverage
    private let work = DispatchQueue(label: "coverage", qos: .userInitiated)
    private let disk = DispatchQueue(label: "photos", qos: .userInitiated)
    private let images = CIContext(options: [.cacheIntermediates: false])
    private let shutterFeedback = UIImpactFeedbackGenerator(style: .light)

    private struct Shot {
        var file: String
        var anchor: UUID
        var transform: simd_float4x4
        var intrinsics: simd_float3x3
        var size: CGSize
    }
    private var shots: [Shot] = []
    private var taking = false
    private var previous: (time: TimeInterval, transform: simd_float4x4)?
    private var blur: Float = 100
    private var dueSince: TimeInterval?
    private var lastAdvice: TimeInterval = 0
    private var painted: [UUID: TimeInterval] = [:]
    private var highResolutionWidth: Float = 4032

    // Tuning. Blur is how far the picture smears during the exposure, in pixels of the full-size photo.
    private let maxBlur: Float = 2.5
    private let stepDistance: Float = 0.20
    private let stepAngle: Float = 12 * .pi / 180

    init(session: ARSession, room: CapturedRoom, folder: URL) {
        self.session = session
        self.folder = folder
        cover = Coverage(bounds: RoomBounds(walls: room.walls.map { ($0.transform, $0.dimensions) }))
        super.init()
        view.session = session
        view.automaticallyUpdatesLighting = false
        view.rendersContinuously = true
    }

    // MARK: Running

    /// Switches from the layout scanner to photo mode without losing the room's coordinates.
    func prepare() {
        let config = ARWorldTrackingConfiguration()
        config.sceneReconstruction = .mesh
        config.frameSemantics = [.sceneDepth]
        if let format = ARWorldTrackingConfiguration.recommendedVideoFormatForHighResolutionFrameCapturing {
            config.videoFormat = format
        }
        session.delegate = self
        session.run(config)
        setCamera { device in
            // Short exposures keep moving photos sharp. The phone raises ISO instead.
            let limit = CMTime(value: 1, timescale: 90)
            device.activeMaxExposureDuration = max(limit, device.activeFormat.minExposureDuration)
        }
    }

    /// Call while pointing at a normally lit wall: brightness and colour are frozen there so photos match.
    func start() {
        do {
            try FileManager.default.createDirectory(at: folder.appending(path: "images"), withIntermediateDirectories: true)
        } catch {
            self.error = error.localizedDescription
            return
        }
        lockExposure()
        running = true
    }

    func lockExposure() {
        setCamera { device in
            if device.isExposureModeSupported(.locked) { device.exposureMode = .locked }
            if device.isWhiteBalanceModeSupported(.locked) { device.whiteBalanceMode = .locked }
        }
    }

    /// Re-meters for a moment, then locks again. For when the light has really changed.
    func remeter() {
        setCamera { device in
            if device.isExposureModeSupported(.continuousAutoExposure) { device.exposureMode = .continuousAutoExposure }
            if device.isWhiteBalanceModeSupported(.continuousAutoWhiteBalance) { device.whiteBalanceMode = .continuousAutoWhiteBalance }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in self?.lockExposure() }
    }

    private func setCamera(_ change: (AVCaptureDevice) -> Void) {
        guard let device = ARWorldTrackingConfiguration.configurableCaptureDeviceForPrimaryCamera,
              (try? device.lockForConfiguration()) != nil else { return }
        change(device)
        device.unlockForConfiguration()
    }

    /// Marks a small object at the centre of the screen. Returns nil when no surface is there.
    func spotInCentre() -> simd_float4x4? {
        let centre = CGPoint(x: view.bounds.midX, y: view.bounds.midY)
        guard let query = view.raycastQuery(from: centre, allowing: .estimatedPlane, alignment: .any),
              let hit = session.raycast(query).first else { return nil }
        // Keep the position only: a surface's own rotation says nothing about the object on it.
        var spot = matrix_identity_float4x4
        spot.columns.3 = hit.worldTransform.columns.3
        return spot
    }

    // MARK: Each camera frame

    func session(_ session: ARSession, didUpdate frame: ARFrame) {
        measureMotion(frame)
        guard running else { return }

        let depth = medianDepth(frame)
        let steadyTracking: Bool
        if case .normal = frame.camera.trackingState { steadyTracking = true } else { steadyTracking = false }
        let due = steadyTracking && isNewView(frame.camera.transform)
        let tooClose = depth.map { $0 < 0.35 } ?? false
        if due && !tooClose && blur < maxBlur && !taking { take(from: frame) }
        dueSince = due ? (dueSince ?? frame.timestamp) : nil

        if frame.timestamp - lastAdvice > 0.3 {
            lastAdvice = frame.timestamp
            let next = advise(frame, depth: depth, due: due)
            if next != advice { advice = next }
        }
    }

    private func measureMotion(_ frame: ARFrame) {
        let now = frame.camera.transform
        defer { previous = (frame.timestamp, now) }
        guard let previous, frame.timestamp > previous.time else { return }
        let dt = Float(frame.timestamp - previous.time)
        let turn = angle(previous.transform, now) / dt
        let speed = simd_distance(previous.transform.position, now.position) / dt
        let focal = frame.camera.intrinsics[0][0] * highResolutionWidth / Float(frame.camera.imageResolution.width)
        let sideways = speed / max(medianDepth(frame) ?? 1.5, 0.3)
        let instant = (turn + sideways) * Float(frame.camera.exposureDuration) * focal
        blur = blur * 0.6 + instant * 0.4
    }

    private func angle(_ a: simd_float4x4, _ b: simd_float4x4) -> Float {
        let q = simd_quatf(a).inverse * simd_quatf(b)
        return 2 * atan2(simd_length(q.imag), abs(q.real))
    }

    private func isNewView(_ transform: simd_float4x4) -> Bool {
        !shots.contains {
            simd_distance($0.transform.position, transform.position) < stepDistance && angle($0.transform, transform) < stepAngle
        }
    }

    private func medianDepth(_ frame: ARFrame) -> Float? {
        guard let map = frame.sceneDepth?.depthMap else { return nil }
        CVPixelBufferLockBaseAddress(map, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(map, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(map) else { return nil }
        let w = CVPixelBufferGetWidth(map), h = CVPixelBufferGetHeight(map), row = CVPixelBufferGetBytesPerRow(map)
        var values: [Float] = []
        for i in 1...6 {
            for j in 1...6 {
                let d = base.advanced(by: h * i / 7 * row).assumingMemoryBound(to: Float32.self)[w * j / 7]
                if d.isFinite && d > 0 { values.append(d) }
            }
        }
        return values.isEmpty ? nil : values.sorted()[values.count / 2]
    }

    private func advise(_ frame: ARFrame, depth: Float?, due: Bool) -> Advice {
        switch frame.camera.trackingState {
        case .notAvailable: return Advice(text: "Starting…", icon: "hourglass", level: .stop)
        case .limited(.excessiveMotion): return Advice(text: "Too fast. Slow right down", icon: "tortoise", level: .stop)
        case .limited(.insufficientFeatures): return Advice(text: "Blank surface. Include an edge or an object", icon: "square.dashed", level: .stop)
        case .limited(.relocalizing): return Advice(text: "Lost my place. Go back to a spot you already scanned", icon: "location.slash", level: .stop)
        case .limited: return Advice(text: "Finding my place. Keep still", icon: "hourglass", level: .stop)
        case .normal: break
        }
        if let light = frame.lightEstimate, light.ambientIntensity < 250 {
            return Advice(text: "Too dark. Turn on more lights", icon: "lightbulb", level: .stop)
        }
        if let depth, depth < 0.35 { return Advice(text: "Too close. Step back", icon: "arrow.down.backward.and.arrow.up.forward", level: .wait) }
        if let depth, depth > 3.5 { return Advice(text: "Too far. Move closer", icon: "arrow.up.forward.and.arrow.down.backward", level: .wait) }
        if ProcessInfo.processInfo.thermalState == .critical {
            return Advice(text: "Phone is very hot. Finish and let it cool", icon: "thermometer.high", level: .stop)
        }
        if let dueSince, frame.timestamp - dueSince > 0.8, blur >= maxBlur {
            return Advice(text: "Hold still for a moment", icon: "hand.raised", level: .wait)
        }
        if due || taking { return Advice(text: "Good. Keep moving slowly", icon: "checkmark.circle", level: .good) }
        return Advice(text: "Got this view. Move sideways to clear the paint", icon: "arrow.left.and.right", level: .good)
    }

    // MARK: Photos

    private func take(from frame: ARFrame) {
        guard let depth = frame.sceneDepth else { return }
        taking = true
        let (depthMap, confidence, image, camera) = (depth.depthMap, depth.confidenceMap, frame.capturedImage, frame.camera)
        session.captureHighResolutionFrame { [weak self] photo, error in
            DispatchQueue.main.async {
                guard let self else { return }
                guard let photo else {
                    self.taking = false
                    return
                }
                self.keep(photo) {
                    self.work.async {
                        self.cover.add(depth: depthMap, confidence: confidence, image: image, camera: camera)
                        self.repaintAll()
                    }
                }
            }
        }
    }

    private func keep(_ photo: ARFrame, saved: @escaping () -> Void) {
        let file = String(format: "images/%04d.jpg", shots.count + 1)
        let url = folder.appending(path: file)
        let buffer = photo.capturedImage
        let size = CGSize(width: CVPixelBufferGetWidth(buffer), height: CVPixelBufferGetHeight(buffer))
        highResolutionWidth = Float(size.width)
        // ARKit keeps refining its map. An anchor moves with it, so poses are read back corrected at the end.
        let anchor = ARAnchor(name: "photo", transform: photo.camera.transform)
        // Intrinsics are for camera.imageResolution; scale in case the photo is another size.
        var k = photo.camera.intrinsics
        let scale = Float(size.width / photo.camera.imageResolution.width)
        k[0][0] *= scale; k[1][1] *= scale; k[2][0] *= scale; k[2][1] *= scale
        let shot = Shot(file: file, anchor: anchor.identifier, transform: photo.camera.transform, intrinsics: k, size: size)

        disk.async { [weak self] in
            guard let self else { return }
            var failure: String?
            do {
                let quality = CIImageRepresentationOption(rawValue: kCGImageDestinationLossyCompressionQuality as String)
                guard let data = self.images.jpegRepresentation(of: CIImage(cvPixelBuffer: buffer),
                                                                colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!,
                                                                options: [quality: 0.93]) else { throw CocoaError(.fileWriteUnknown) }
                try data.write(to: url)
            } catch { failure = error.localizedDescription }
            DispatchQueue.main.async {
                self.taking = false
                if let failure {
                    self.running = false
                    self.error = "Could not save a photo: \(failure)"
                    return
                }
                self.session.add(anchor: anchor)
                self.shots.append(shot)
                self.photos = self.shots.count
                self.shutterFeedback.impactOccurred()
                saved()
            }
        }
    }

    // MARK: Paint

    func session(_ session: ARSession, didAdd anchors: [ARAnchor]) { meshChanged(anchors) }
    func session(_ session: ARSession, didUpdate anchors: [ARAnchor]) { meshChanged(anchors) }

    func session(_ session: ARSession, didRemove anchors: [ARAnchor]) {
        for case let mesh as ARMeshAnchor in anchors {
            node(mesh.identifier)?.removeFromParentNode()
            work.async { self.cover.remove(mesh.identifier) }
        }
    }

    private func meshChanged(_ anchors: [ARAnchor]) {
        let now = CACurrentMediaTime()
        for case let mesh as ARMeshAnchor in anchors where now - (painted[mesh.identifier] ?? 0) > 0.7 {
            painted[mesh.identifier] = now
            work.async { self.repaint(mesh) }
        }
    }

    private func repaintAll() {
        // Prefer ARKit's newest version of each piece; the throttle above can skip the last update.
        for mesh in Array(cover.meshes.values) { repaint(mesh) }
    }

    private func repaint(_ mesh: ARMeshAnchor) {
        let geometry = cover.paint(mesh)
        let fraction = cover.fraction
        DispatchQueue.main.async {
            let node = self.node(mesh.identifier) ?? {
                let node = SCNNode()
                node.name = mesh.identifier.uuidString
                self.view.scene.rootNode.addChildNode(node)
                return node
            }()
            node.simdTransform = mesh.transform
            node.geometry = geometry
            self.coverage = fraction
        }
    }

    private func node(_ id: UUID) -> SCNNode? {
        view.scene.rootNode.childNode(withName: id.uuidString, recursively: false)
    }

    // MARK: Finishing

    /// Writes the training set (poses, points, mesh) and the map used to line up the next room.
    /// Returns false when the map could not be saved, meaning later rooms won't line up with this one.
    func finish(worldMap: URL) async throws -> Bool {
        running = false
        while taking { try await Task.sleep(for: .milliseconds(50)) }
        let map = await currentMap()
        let anchors = session.currentFrame?.anchors ?? []
        session.pause()

        let corrected = Dictionary(anchors.map { ($0.identifier, $0.transform) }, uniquingKeysWith: { a, _ in a })
        let latest = anchors.compactMap { $0 as? ARMeshAnchor }
        let frames: [[String: Any]] = shots.map { shot in
            let m = corrected[shot.anchor] ?? shot.transform
            return [
                "file_path": shot.file,
                "w": Int(shot.size.width), "h": Int(shot.size.height),
                "fl_x": shot.intrinsics[0][0], "fl_y": shot.intrinsics[1][1],
                "cx": shot.intrinsics[2][0], "cy": shot.intrinsics[2][1],
                // ARKit and Nerfstudio agree on camera axes: X right, Y up, looking down -Z.
                "transform_matrix": (0..<4).map { r in (0..<4).map { c in m[c][r] } },
            ]
        }
        let poses = try JSONSerialization.data(withJSONObject: [
            "camera_model": "OPENCV", "ply_file_path": "points.ply", "frames": frames,
        ] as [String: Any], options: [.prettyPrinted, .sortedKeys])

        try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, Error>) in
            work.async {
                do {
                    for mesh in latest { _ = self.cover.paint(mesh) }
                    try poses.write(to: self.folder.appending(path: "transforms.json"))
                    try self.cover.writePoints(to: self.folder.appending(path: "points.ply"))
                    try self.cover.writeMesh(to: self.folder.appending(path: "mesh.obj"))
                    done.resume()
                } catch { done.resume(throwing: error) }
            }
        }
        guard let map else { return false }
        map.anchors = []
        let data = try NSKeyedArchiver.archivedData(withRootObject: map, requiringSecureCoding: true)
        try data.write(to: worldMap, options: .atomic)
        return true
    }

    private func currentMap() async -> ARWorldMap? {
        await withCheckedContinuation { done in
            session.getCurrentWorldMap { map, _ in done.resume(returning: map) }
        }
    }
}
