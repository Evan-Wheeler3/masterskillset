import Foundation
import RoomPlan
import simd

/// One scanned house. Saved as house.json, which is also what the desktop and game side read.
struct House: Codable, Identifiable {
    var id = UUID()
    var name: String
    var created = Date()
    /// Rooms with the same number share one coordinate system and line up with each other.
    var currentSpace = 0
    var rooms: [Room] = []
    var items: [Item] = []

    struct Room: Codable, Identifiable {
        var id = UUID()
        var name: String
        var space: Int
        var photos: Int
        /// Share of the room's surfaces photographed from enough angles, 0 to 1.
        var coverage: Double
        var folder: String { "rooms/\(id.uuidString)" }
    }

    /// A thing that becomes its own object in the game.
    struct Item: Codable, Identifiable {
        var id = UUID()
        var room: UUID
        var name: String
        var category: String
        /// Suggested behaviour in the game: swing, slide, toggle, pickup or static.
        var interaction: String
        /// Width, height, depth in metres. Empty for things tagged by hand.
        var size: [Float]
        /// Column-major 4x4 matrix in metres, Y up. Centre of the object, or the tagged point.
        var transform: [Float]
        /// Path of the textured model once scanned.
        var model: String?
        var photos: Int?
        var folder: String { "objects/\(id.uuidString)" }
    }
}

extension simd_float4x4 {
    var flat: [Float] {
        [columns.0, columns.1, columns.2, columns.3].flatMap { [$0.x, $0.y, $0.z, $0.w] }
    }
    var position: SIMD3<Float> { SIMD3(columns.3.x, columns.3.y, columns.3.z) }
}

extension House.Item {
    init(_ object: CapturedRoom.Object, room: UUID) {
        let kind = String(describing: object.category)
        let interaction: String
        switch object.category {
        case .storage, .refrigerator, .oven, .dishwasher, .washerDryer: interaction = "swing"
        case .television, .stove, .sink, .fireplace: interaction = "toggle"
        case .chair: interaction = "pickup"
        default: interaction = "static"
        }
        self.init(room: room, name: kind.capitalized, category: kind, interaction: interaction,
                  size: [object.dimensions.x, object.dimensions.y, object.dimensions.z],
                  transform: object.transform.flat)
    }

    init(_ door: CapturedRoom.Surface, room: UUID) {
        self.init(room: room, name: "Door", category: "door", interaction: "swing",
                  size: [door.dimensions.x, door.dimensions.y, max(door.dimensions.z, 0.04)],
                  transform: door.transform.flat)
    }
}

@MainActor
final class HouseStore: ObservableObject {
    @Published private(set) var houses: [House] = []

    /// Visible in the Files app, so scans can also be copied off by cable.
    nonisolated static let root = URL.documentsDirectory.appending(path: "Houses")

    nonisolated static func folder(_ house: UUID) -> URL { root.appending(path: house.uuidString) }
    nonisolated static func worldMap(_ house: UUID) -> URL { folder(house).appending(path: "worldmap.bin") }

    init() {
        let folders = (try? FileManager.default.contentsOfDirectory(at: Self.root, includingPropertiesForKeys: nil)) ?? []
        houses = folders.compactMap {
            guard let data = try? Data(contentsOf: $0.appending(path: "house.json")) else { return nil }
            return try? Self.decoder.decode(House.self, from: data)
        }.sorted { $0.created > $1.created }
    }

    private static let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }()

    func house(_ id: UUID) -> House? { houses.first { $0.id == id } }

    func add(name: String) throws {
        let house = House(name: name)
        try save(house)
        houses.insert(house, at: 0)
    }

    func update(_ id: UUID, _ change: (inout House) -> Void) throws {
        guard let i = houses.firstIndex(where: { $0.id == id }) else { return }
        var copy = houses[i]
        change(&copy)
        try save(copy)
        houses[i] = copy
    }

    func deleteHouse(_ id: UUID) throws {
        try FileManager.default.removeItem(at: Self.folder(id))
        houses.removeAll { $0.id == id }
    }

    func deleteRoom(_ room: House.Room, in house: UUID) throws {
        let items = self.house(house)?.items.filter { $0.room == room.id } ?? []
        try update(house) { h in
            h.rooms.removeAll { $0.id == room.id }
            h.items.removeAll { $0.room == room.id }
        }
        for folder in [room.folder] + items.map(\.folder) {
            try? FileManager.default.removeItem(at: Self.folder(house).appending(path: folder))
        }
    }

    func deleteItem(_ item: House.Item, in house: UUID) throws {
        try update(house) { h in h.items.removeAll { $0.id == item.id } }
        try? FileManager.default.removeItem(at: Self.folder(house).appending(path: item.folder))
    }

    private func save(_ house: House) throws {
        let folder = Self.folder(house.id)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        try encoder.encode(house).write(to: folder.appending(path: "house.json"), options: .atomic)
    }
}

enum Exporter {
    /// Joins the rooms into one shell, then zips the whole house. Returns the zip in the temporary folder.
    static func export(_ house: House) async throws -> URL {
        let folder = HouseStore.folder(house.id)
        for space in Set(house.rooms.map(\.space)) {
            let rooms = house.rooms.filter { $0.space == space }.compactMap { room -> CapturedRoom? in
                guard let data = try? Data(contentsOf: folder.appending(path: room.folder + "/room.json")) else { return nil }
                return try? JSONDecoder().decode(CapturedRoom.self, from: data)
            }
            guard !rooms.isEmpty else { continue }
            let structure = try await StructureBuilder(options: [.beautifyObjects]).capturedStructure(from: rooms)
            try structure.export(to: folder.appending(path: "shell-\(space).usdz"), exportOptions: .mesh)
        }
        return try await Task.detached { try zip(folder, name: house.name) }.value
    }

    private static func zip(_ folder: URL, name: String) throws -> URL {
        let safe = name.components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty }.joined(separator: "-")
        let target = FileManager.default.temporaryDirectory.appending(path: "\(safe.isEmpty ? "House" : safe).zip")
        try? FileManager.default.removeItem(at: target)
        var coordinationError: NSError?
        var moveError: Error?
        // Asking to read a folder "for uploading" is the system's way to get it zipped.
        NSFileCoordinator().coordinate(readingItemAt: folder, options: .forUploading, error: &coordinationError) { zipped in
            do { try FileManager.default.moveItem(at: zipped, to: target) } catch { moveError = error }
        }
        if let error = coordinationError ?? moveError { throw error }
        return target
    }
}
