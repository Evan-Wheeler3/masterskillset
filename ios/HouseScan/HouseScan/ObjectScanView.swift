import RealityKit
import SwiftUI

/// Scans one object with Apple's guided capture and builds its textured model on the phone.
@MainActor
final class ObjectScan: ObservableObject {
    enum Stage: Equatable { case capturing, building(Double), done, failed(String) }

    @Published var stage: Stage = .capturing
    @Published var session: ObjectCaptureSession?
    /// Too big for the box, like a sofa or a wardrobe: no box, and the background is kept.
    @Published var large = false
    @Published private(set) var canRetry = false

    let folder: URL
    private let work: URL
    private var building: Task<Void, Never>?
    private var photogrammetry: PhotogrammetrySession?

    init(house: UUID, item: House.Item) {
        folder = HouseStore.folder(house).appending(path: item.folder)
        // Scan into a side folder, so cancelling a rescan keeps the old one.
        work = folder.appendingPathExtension("new")
    }

    func begin() {
        guard session == nil else { return }
        do {
            try? FileManager.default.removeItem(at: work)
            for name in ["images", "checkpoints"] {
                try FileManager.default.createDirectory(at: work.appending(path: name), withIntermediateDirectories: true)
            }
            UIApplication.shared.isIdleTimerDisabled = true
            var config = ObjectCaptureSession.Configuration()
            config.checkpointDirectory = work.appending(path: "checkpoints")
            config.isOverCaptureEnabled = true  // extra photos, for a finer rebuild on a Mac later
            let session = ObjectCaptureSession()
            session.start(imagesDirectory: work.appending(path: "images"), configuration: config)
            self.session = session
        } catch { stage = .failed(error.localizedDescription) }
    }

    func build(saved: @escaping (Int) throws -> Void) {
        guard building == nil else { return }
        session = nil  // the capture must be released before the model can be built
        stage = .building(0)
        let images = work.appending(path: "images")
        building = Task {
            do {
                var config = PhotogrammetrySession.Configuration()
                config.checkpointDirectory = work.appending(path: "checkpoints")
                config.isObjectMaskingEnabled = !large
                let photogrammetry = try PhotogrammetrySession(input: images, configuration: config)
                self.photogrammetry = photogrammetry
                try photogrammetry.process(requests: [.modelFile(url: work.appending(path: "model.usdz"))])
                for try await output in photogrammetry.outputs {
                    switch output {
                    case .requestProgress(_, let fraction): stage = .building(fraction)
                    case .requestError(_, let error): throw error
                    case .processingCancelled: return
                    case .processingComplete:
                        try? FileManager.default.removeItem(at: work.appending(path: "checkpoints"))
                        try? FileManager.default.removeItem(at: folder)
                        try FileManager.default.moveItem(at: work, to: folder)
                        let count = try FileManager.default.contentsOfDirectory(atPath: folder.appending(path: "images").path()).count
                        try saved(count)
                        stage = .done
                        end()
                        return
                    default: break
                    }
                }
            } catch is CancellationError {
            } catch {
                building = nil
                canRetry = FileManager.default.fileExists(atPath: images.path())
                stage = .failed("The model couldn't be built: \(error.localizedDescription)")
            }
        }
    }

    func cancel() {
        session?.cancel()
        session = nil
        photogrammetry?.cancel()
        building?.cancel()
        if stage != .done { try? FileManager.default.removeItem(at: work) }
        end()
    }

    private func end() { UIApplication.shared.isIdleTimerDisabled = false }
}

struct ObjectScanView: View {
    @EnvironmentObject var store: HouseStore
    @Environment(\.dismiss) private var dismiss
    @StateObject private var scan: ObjectScan
    let house: UUID
    let item: House.Item

    init(house: UUID, item: House.Item) {
        self.house = house
        self.item = item
        _scan = StateObject(wrappedValue: ObjectScan(house: house, item: item))
    }

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            switch scan.stage {
            case .capturing:
                if let session = scan.session { CaptureStage(scan: scan, session: session, finished: build) }
            case .building(let fraction):
                VStack(spacing: 16) {
                    ProgressView(value: fraction).tint(.green)
                    Text("Building \(item.name): \(Int(fraction * 100))%").monospacedDigit()
                    Text("Keep the app open.").font(.footnote).foregroundStyle(.secondary)
                }.padding(40).foregroundStyle(.white)
            case .done:
                VStack(spacing: 16) {
                    Image(systemName: "checkmark.circle.fill").font(.largeTitle).foregroundStyle(.green)
                    Text("\(item.name) is ready")
                    Button("Done") { dismiss() }.buttonStyle(.borderedProminent)
                }.foregroundStyle(.white)
            case .failed(let message):
                VStack(spacing: 16) {
                    Text(message).multilineTextAlignment(.center)
                    if scan.canRetry { Button("Try again with the same photos", action: build).buttonStyle(.borderedProminent) }
                }.foregroundStyle(.white).padding(40)
            }
        }
        .overlay(alignment: .topTrailing) {
            if scan.stage != .done {
                Button { dismiss() } label: { Image(systemName: "xmark").padding(12) }
                    .background(.ultraThinMaterial, in: .circle).padding()
                    .accessibilityLabel("Cancel")
            }
        }
        .onAppear { scan.begin() }
        .onDisappear { scan.cancel() }
    }

    private func build() {
        scan.build { count in
            try store.update(house) { h in
                guard let i = h.items.firstIndex(where: { $0.id == item.id }) else { return }
                h.items[i].model = item.folder + "/model.usdz"
                h.items[i].photos = count
            }
        }
    }
}

private struct CaptureStage: View {
    @ObservedObject var scan: ObjectScan
    var session: ObjectCaptureSession
    var finished: () -> Void
    @State private var couldNotDetect = false

    var body: some View {
        ObjectCaptureView(session: session)
            .hideObjectReticle(scan.large)
            .ignoresSafeArea()
            .overlay(alignment: .bottom) { controls.padding() }
            .onChange(of: session.state) { _, state in
                switch state {
                case .completed: finished()
                case .failed(let error): scan.stage = .failed(error.localizedDescription)
                default: break
                }
            }
    }

    @ViewBuilder private var controls: some View {
        VStack(spacing: 12) {
            switch session.state {
            case .ready:
                Text(couldNotDetect ? "Couldn't find it. Get closer, with the object in the middle" : "Point at the object")
                HStack {
                    Button("Fits in a box") { couldNotDetect = !session.startDetecting() }.buttonStyle(.borderedProminent)
                    Button("Too big") {
                        scan.large = true
                        session.startCapturing()
                    }.buttonStyle(.bordered)
                }
            case .detecting:
                Text("Drag the box so it holds the whole object")
                HStack {
                    Button("Start over") { session.resetDetection() }.buttonStyle(.bordered)
                    Button("Start") { session.startCapturing() }.buttonStyle(.borderedProminent)
                }
            case .capturing:
                if session.userCompletedScanPass {
                    Text("Full circle done. Go round again higher or lower, or flip the object to get its underside")
                    HStack {
                        Button("Another pass") { session.beginNewScanPass() }
                        if !scan.large { Button("I flipped it") { session.beginNewScanPassAfterFlip() } }
                        Button("Finish") { session.finish() }.buttonStyle(.borderedProminent)
                    }.buttonStyle(.bordered)
                } else {
                    Text("\(session.numberOfShotsTaken) photos. Move slowly around it")
                    if session.numberOfShotsTaken >= 20 { Button("Finish") { session.finish() }.buttonStyle(.bordered) }
                }
            case .finishing: ProgressView("Saving photos…")
            default: ProgressView()
            }
        }
        .multilineTextAlignment(.center)
        .padding().frame(maxWidth: .infinity)
        .background(.ultraThinMaterial, in: .rect(cornerRadius: 16))
    }
}
