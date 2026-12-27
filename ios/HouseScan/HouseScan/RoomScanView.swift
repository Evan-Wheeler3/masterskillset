import ARKit
import RoomPlan
import SwiftUI

/// Runs one room from start to finish: find our place, scan the layout, then photograph the detail.
final class RoomScan: NSObject, ObservableObject, RoomCaptureSessionDelegate {
    enum Stage: Equatable { case locating, layout, building, detail, saving, failed(String) }

    @Published var stage: Stage
    @Published var detail: DetailCapture?

    let house: House
    let id = UUID()
    private(set) var space: Int
    let session = ARSession()
    private(set) var layoutView: RoomCaptureView!
    private(set) var room: CapturedRoom?
    private var locating: Timer?
    private var layoutRunning = false
    private var keepFiles = false

    var folder: URL { HouseStore.folder(house.id).appending(path: "rooms/\(id.uuidString)") }

    init(house: House) {
        self.house = house
        space = house.currentSpace
        stage = .layout
        super.init()
        layoutView = RoomCaptureView(frame: .zero, arSession: session)
        layoutView.captureSession.delegate = self
    }

    func begin() {
        UIApplication.shared.isIdleTimerDisabled = true
        if !house.rooms.isEmpty, let map = savedMap() {
            stage = .locating
            let config = ARWorldTrackingConfiguration()
            config.initialWorldMap = map
            session.run(config, options: [.resetTracking, .removeExistingAnchors])
            locating = Timer.scheduledTimer(withTimeInterval: 0.3, repeats: true) { [weak self] _ in
                guard let self, let frame = self.session.currentFrame, case .normal = frame.camera.trackingState else { return }
                self.startLayout()
            }
        } else {
            if !house.rooms.isEmpty { space += 1 }
            startLayout()
        }
    }

    /// Gives up on lining this room up with the others.
    func skipLocating() {
        space += 1
        session.run(ARWorldTrackingConfiguration(), options: [.resetTracking, .removeExistingAnchors])
        startLayout()
    }

    private func savedMap() -> ARWorldMap? {
        guard let data = try? Data(contentsOf: HouseStore.worldMap(house.id)) else { return nil }
        return try? NSKeyedUnarchiver.unarchivedObject(ofClass: ARWorldMap.self, from: data)
    }

    private func startLayout() {
        locating?.invalidate()
        stage = .layout
        layoutRunning = true
        layoutView.captureSession.run(configuration: RoomCaptureSession.Configuration())
    }

    func finishLayout() {
        stage = .building
        layoutRunning = false
        layoutView.captureSession.stop(pauseARSession: false)
    }

    func captureSession(_ session: RoomCaptureSession, didEndWith data: CapturedRoomData, error: Error?) {
        Task { @MainActor in
            do {
                if let error { throw error }
                let room = try await RoomBuilder(options: [.beautifyObjects]).capturedRoom(from: data)
                self.room = room
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try JSONEncoder().encode(room).write(to: folder.appending(path: "room.json"))
                try room.export(to: folder.appending(path: "room.usdz"), exportOptions: .mesh)
                let detail = DetailCapture(session: self.session, room: room, folder: folder)
                detail.prepare()
                self.detail = detail
                stage = .detail
            } catch {
                stage = .failed("The layout scan didn't work: \(error.localizedDescription)")
            }
        }
    }

    @MainActor
    func save(name: String, to store: HouseStore) async -> Bool {
        guard let detail, let room else { return false }
        stage = .saving
        do {
            let mapSaved = try await detail.finish(worldMap: HouseStore.worldMap(house.id))
            let record = House.Room(id: id, name: name, space: space, photos: detail.photos, coverage: detail.coverage)
            var items = room.objects.map { House.Item($0, room: id) } + room.doors.map { House.Item($0, room: id) }
            items += detail.tags.map {
                House.Item(room: id, name: $0.name, category: "tagged", interaction: "pickup", size: [], transform: $0.transform.flat)
            }
            try store.update(house.id) { h in
                h.rooms.append(record)
                h.items += items
                h.currentSpace = space
            }
            // An older map still lines up later rooms, unless it belongs to a different coordinate space.
            if !mapSaved && space != house.currentSpace {
                try? FileManager.default.removeItem(at: HouseStore.worldMap(house.id))
            }
            end()
            return true
        } catch {
            keepFiles = true
            stage = .failed("Could not save the room: \(error.localizedDescription)\n\nIts photos are kept. Find them in the Files app under House Scan, \(folder.lastPathComponent).")
            return false
        }
    }

    func cancel() {
        locating?.invalidate()
        if layoutRunning {
            layoutView.captureSession.delegate = nil
            layoutView.captureSession.stop()
        }
        session.pause()
        if !keepFiles { try? FileManager.default.removeItem(at: folder) }
        end()
    }

    private func end() { UIApplication.shared.isIdleTimerDisabled = false }
}

struct RoomScanView: View {
    @EnvironmentObject var store: HouseStore
    @Environment(\.dismiss) private var dismiss
    @StateObject private var scan: RoomScan
    @State private var name = ""
    @State private var askName = false
    @State private var confirmCancel = false

    init(house: House) { _scan = StateObject(wrappedValue: RoomScan(house: house)) }

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            switch scan.stage {
            case .locating:
                CameraView(session: scan.session).ignoresSafeArea()
                VStack {
                    Banner(icon: "location.viewfinder", text: "Stand in a room you've already scanned and look around slowly, so the new room lines up with it", color: .blue)
                    Spacer()
                    Button("Skip, don't line up") { scan.skipLocating() }.buttonStyle(.bordered).tint(.white)
                }.padding()
            case .layout:
                Hosted(view: scan.layoutView).ignoresSafeArea()
                VStack {
                    Banner(icon: "1.circle.fill", text: "Layout: walk the room slowly, following every wall and big piece of furniture", color: .blue)
                    Spacer()
                    Button("Layout done") { scan.finishLayout() }.buttonStyle(.borderedProminent).controlSize(.large)
                }.padding()
            case .building: busy("Building the layout…")
            case .detail:
                if let detail = scan.detail { DetailView(capture: detail) { askName = true } }
            case .saving: busy("Saving the room…")
            case .failed(let message):
                VStack(spacing: 16) {
                    Text(message).multilineTextAlignment(.center)
                    Button("Close") { close() }.buttonStyle(.borderedProminent)
                }.foregroundStyle(.white).padding()
            }
        }
        .overlay(alignment: .bottomLeading) {
            if scan.stage == .layout || scan.stage == .locating || scan.stage == .detail {
                Button { confirmCancel = true } label: { Image(systemName: "xmark").padding(12) }
                    .background(.ultraThinMaterial, in: .circle).padding()
                    .accessibilityLabel("Cancel scan")
            }
        }
        .onAppear { scan.begin() }
        .confirmationDialog("Throw away this room?", isPresented: $confirmCancel, titleVisibility: .visible) {
            Button("Throw away", role: .destructive) { close() }
        }
        .alert("Name this room", isPresented: $askName) {
            TextField("Kitchen", text: $name)
            Button("Save") {
                Task { if await scan.save(name: name.isEmpty ? "Room" : name, to: store) { dismiss() } }
            }
            Button("Keep scanning", role: .cancel) {}
        }
    }

    private func close() {
        scan.cancel()
        dismiss()
    }

    private func busy(_ text: String) -> some View {
        VStack(spacing: 16) {
            ProgressView().tint(.white).controlSize(.large)
            Text(text).foregroundStyle(.white)
        }
    }
}

struct DetailView: View {
    @ObservedObject var capture: DetailCapture
    var done: () -> Void
    @State private var tagName = ""
    @State private var tagSpot: simd_float4x4?
    @State private var askTag = false
    @State private var noSurface = false

    var body: some View {
        ZStack {
            Hosted(view: capture.view).ignoresSafeArea()
            Image(systemName: "plus").font(.title2).foregroundStyle(.white).shadow(radius: 2)
            VStack(spacing: 12) {
                if let error = capture.error {
                    Banner(icon: "exclamationmark.triangle", text: error, color: .red)
                } else if capture.running {
                    Banner(icon: capture.advice.icon, text: capture.advice.text, color: color)
                } else {
                    Banner(icon: "2.circle.fill", text: "Photos: everything is painted red. Wipe it clean by seeing each surface from 3 angles. Aim at a normally lit wall, not a window or lamp, then tap Start", color: .blue)
                }
                Spacer()
                if capture.running {
                    HStack {
                        Text("\(Int(capture.coverage * 100))% clear").monospacedDigit()
                        ProgressView(value: min(max(capture.coverage, 0), 1)).tint(capture.coverage > 0.85 ? .green : .yellow)
                        Text("\(capture.photos) photos").monospacedDigit()
                    }
                    .font(.footnote).padding(12).background(.ultraThinMaterial, in: .rect(cornerRadius: 12))
                    HStack(spacing: 12) {
                        Button("Tag item", systemImage: "tag") {
                            tagSpot = capture.spotInCentre()
                            if tagSpot == nil { noSurface = true } else { askTag = true }
                        }
                        Button("Light", systemImage: "sun.max") { capture.remeter() }
                            .accessibilityHint("Measures the brightness again")
                    }.buttonStyle(.bordered).tint(.white)
                    Button("Finish room", action: done).buttonStyle(.borderedProminent).controlSize(.large)
                } else if capture.error == nil {
                    Button("Start") { capture.start() }.buttonStyle(.borderedProminent).controlSize(.large)
                } else if capture.photos > 0 {
                    Button("Save what I have", action: done).buttonStyle(.borderedProminent).controlSize(.large)
                }
            }.padding()
        }
        .alert("What is this?", isPresented: $askTag) {
            TextField("Blue mug", text: $tagName)
            Button("Tag") {
                if let tagSpot { capture.tags.append(.init(name: tagName.isEmpty ? "Item" : tagName, transform: tagSpot)) }
                tagName = ""
            }
            Button("Cancel", role: .cancel) { tagName = "" }
        } message: { Text("Its position is saved. You scan the item itself afterwards.") }
        .alert("No surface there", isPresented: $noSurface) {} message: { Text("Put the + on the spot where the item stands.") }
    }

    private var color: Color {
        switch capture.advice.level {
        case .good: .green
        case .wait: .orange
        case .stop: .red
        }
    }
}

struct Banner: View {
    var icon: String, text: String, color: Color
    var body: some View {
        Label(text, systemImage: icon)
            .font(.headline).foregroundStyle(.white)
            .padding(14).frame(maxWidth: .infinity, alignment: .leading)
            .background(color.opacity(0.85), in: .rect(cornerRadius: 14))
    }
}

/// Puts an existing UIKit view on screen.
struct Hosted: UIViewRepresentable {
    let view: UIView
    func makeUIView(context: Context) -> UIView { view }
    func updateUIView(_ uiView: UIView, context: Context) {}
}

struct CameraView: UIViewRepresentable {
    let session: ARSession
    func makeUIView(context: Context) -> ARSCNView {
        let view = ARSCNView()
        view.session = session
        return view
    }
    func updateUIView(_ uiView: ARSCNView, context: Context) {}
}
