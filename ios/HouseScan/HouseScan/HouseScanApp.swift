import ARKit
import AVFoundation
import RoomPlan
import RealityKit
import SwiftUI

@main
struct HouseScanApp: App {
    @StateObject private var store = HouseStore()
    var body: some SwiftUI.Scene {  // RealityKit has a Scene too
        WindowGroup {
            HomeView().environmentObject(store)
        }
    }
}

struct HomeView: View {
    @EnvironmentObject var store: HouseStore
    @State private var naming = false
    @State private var name = ""
    @State private var deleting: House?
    @State private var problem: String?

    var body: some View {
        NavigationStack {
            Group {
                if !RoomCaptureSession.isSupported {
                    ContentUnavailableView("This phone has no LiDAR", systemImage: "iphone.slash",
                                           description: Text("House Scan needs an iPhone 12 Pro or a later Pro."))
                } else if store.houses.isEmpty {
                    ContentUnavailableView {
                        Label("No houses yet", systemImage: "house")
                    } description: {
                        Text("Turn on every light, tidy mail and family photos away, and start with one room.")
                    } actions: {
                        Button("New house") { naming = true }.buttonStyle(.borderedProminent)
                    }
                } else {
                    List(store.houses) { house in
                        NavigationLink(value: house.id) {
                            VStack(alignment: .leading) {
                                Text(house.name).font(.headline)
                                Text("\(house.rooms.count) rooms, \(house.items.filter { $0.model != nil }.count) of \(house.items.count) items scanned")
                                    .font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                        .swipeActions { Button("Delete") { deleting = house }.tint(.red) }
                    }
                }
            }
            .navigationTitle("House Scan")
            .navigationDestination(for: UUID.self) { HouseView(id: $0) }
            .toolbar { Button("New house", systemImage: "plus") { naming = true } }
        }
        .alert("Name this house", isPresented: $naming) {
            TextField("Home", text: $name)
            Button("Create") {
                do { try store.add(name: name.isEmpty ? "Home" : name) } catch { problem = error.localizedDescription }
                name = ""
            }
            Button("Cancel", role: .cancel) {}
        }
        .confirmationDialog("Delete this house and all its scans?", isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }), titleVisibility: .visible, presenting: deleting) { house in
            Button("Delete \(house.name)", role: .destructive) {
                do { try store.deleteHouse(house.id) } catch { problem = error.localizedDescription }
                deleting = nil
            }
            Button("Cancel", role: .cancel) { deleting = nil }
        }
        .problemAlert($problem)
    }
}

struct HouseView: View {
    @EnvironmentObject var store: HouseStore
    let id: UUID
    @State private var scanningRoom = false
    @State private var scanningItem: House.Item?
    @State private var exporting = false
    @State private var exported: URL?
    @State private var problem: String?

    var body: some View {
        if let house = store.house(id) {
            List {
                Section {
                    ForEach(house.rooms) { room in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(room.name)
                            Text("\(Int(room.coverage * 100))% covered, \(room.photos) photos")
                                .font(.subheadline).foregroundStyle(room.coverage > 0.85 ? .green : .orange)
                            if room.space != house.rooms.first?.space {
                                Text("Not lined up with \(house.rooms.first?.name ?? "the first room")").font(.footnote).foregroundStyle(.orange)
                            }
                        }
                        .swipeActions {
                            Button("Delete", role: .destructive) { attempt { try store.deleteRoom(room, in: id) } }
                        }
                    }
                    Button("Scan a room", systemImage: "viewfinder") { withCamera { scanningRoom = true } }
                } header: { Text("Rooms") } footer: { Text("Scan neighbouring rooms one after another, and leave the doors open.") }

                ForEach(house.rooms) { room in
                    let items = house.items.filter { $0.room == room.id }
                    if !items.isEmpty {
                        Section("Items in \(room.name)") {
                            ForEach(items) { item in row(item) }
                        }
                    }
                }
            }
            .navigationTitle(house.name)
            .toolbar {
                if exporting { ProgressView() } else {
                    Button("Export", systemImage: "square.and.arrow.up") { export(house) }.disabled(house.rooms.isEmpty)
                }
            }
            .fullScreenCover(isPresented: $scanningRoom) { RoomScanView(house: house) }
            .fullScreenCover(item: $scanningItem) { ObjectScanView(house: id, item: $0) }
            .sheet(isPresented: .constant(exported != nil), onDismiss: { exported = nil }) {
                if let exported {
                    VStack(spacing: 16) {
                        Text("Ready to send").font(.title2.bold())
                        Text("This file shows the inside of your home. Send it only to yourself or people you trust.")
                            .multilineTextAlignment(.center).foregroundStyle(.secondary)
                        ShareLink("Share", item: exported).buttonStyle(.borderedProminent)
                        Button("Close") { self.exported = nil }
                    }.padding().presentationDetents([.medium]).interactiveDismissDisabled()
                }
            }
            .problemAlert($problem)
        }
    }

    private func row(_ item: House.Item) -> some View {
        Button {
            withCamera {
                if ObjectCaptureSession.isSupported { scanningItem = item } else { problem = "This phone can't scan objects." }
            }
        } label: {
            HStack {
                VStack(alignment: .leading) {
                    Text(item.name).foregroundStyle(.primary)
                    if item.size.count == 3 {
                        Text(item.size.map { "\(Int(($0 * 100).rounded()))" }.joined(separator: " × ") + " cm")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                }
                Spacer()
                if item.model != nil { Label("Scanned", systemImage: "checkmark.circle.fill").foregroundStyle(.green) }
                else { Text("Scan").foregroundStyle(.tint) }
            }
        }
        .swipeActions { Button("Remove", role: .destructive) { attempt { try store.deleteItem(item, in: id) } } }
    }

    private func attempt(_ action: () throws -> Void) {
        do { try action() } catch { problem = error.localizedDescription }
    }

    private func withCamera(_ action: @escaping () -> Void) {
        Task {
            if await AVCaptureDevice.requestAccess(for: .video) { action() }
            else { problem = "House Scan needs the camera. Turn it on in Settings, under Privacy & Security, Camera." }
        }
    }

    private func export(_ house: House) {
        exporting = true
        Task {
            defer { exporting = false }
            do { exported = try await Exporter.export(house) } catch { problem = "Export failed: \(error.localizedDescription)" }
        }
    }
}

extension View {
    func problemAlert(_ problem: Binding<String?>) -> some View {
        alert("Something went wrong", isPresented: Binding(get: { problem.wrappedValue != nil }, set: { if !$0 { problem.wrappedValue = nil } })) {
            Button("OK") {}
        } message: { Text(problem.wrappedValue ?? "") }
    }
}
