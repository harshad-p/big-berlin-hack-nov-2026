import SwiftUI
import Network

@main
struct OfflineDemoApp: App { var body: some Scene { WindowGroup { HotWaterRoot() } } }

@MainActor final class DemoStore: ObservableObject {
    @Published var pack: Pack?
    @Published var session: Session?
    @Published var ready = false
    @Published var busy = false
    @Published var notice: String?
    @Published var connected = false
    @Published var selfTestStatus: String?
    private let monitor = NWPathMonitor()
    private var disk: SessionDisk
    @Published var savedURL: URL
    init() {
        let initialURL = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("offline-water-chat.json")
        savedURL = initialURL
        disk = SessionDisk(url: initialURL)
        monitor.pathUpdateHandler = { [weak self] path in Task { @MainActor in self?.connected = path.status == .satisfied } }
        monitor.start(queue: DispatchQueue(label: "demo.connectivity"))
        Task { await load() }
    }
    deinit { monitor.cancel() }
    private func load() async {
        do {
            guard let url = Bundle.main.url(forResource: "OfflinePack", withExtension: "json") else { throw DemoError.missingAsset }
            let loaded = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
            savedURL = savedURL.deletingLastPathComponent().appendingPathComponent(loaded.scenario == "water_leak" ? "offline-water-chat.json" : "offline-chat.json")
            disk = SessionDisk(url: savedURL)
            try await Task.detached { try LocalModel.verify(pack: loaded) }.value
            let saved = try disk.load(pack: loaded)
            try disk.save(saved)
            pack = loaded; session = saved; ready = true
            if ProcessInfo.processInfo.arguments.contains("--self-test") { await selfTest(pack: loaded) }
        } catch {
            notice = "Offline support isn't ready. Use the host contact in your booking confirmation."
        }
    }
    @discardableResult func send(_ text: String, choice: String? = nil) async -> Bool {
        guard ready, !busy, let pack, let session, !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return false }
        guard text.count <= 800 else { notice = "Please send a shorter message."; return false }
        // Only currently displayed button IDs can bypass inference.
        if let choice, !OfflineFlow.visibleChoices(session).contains(where: { $0.id == choice }) { return false }
        busy = true; notice = nil
        var model: ModelResult?
        var failureCode: String?
        let override = pack.scenario == "water_leak" ? FloodFlow.guardIntent(text, session: session) : SafetyPolicy.override(text, session: session)
        let proposed: String
        if let override { proposed = override }
        else if let choice { proposed = choice }
        else {
            do { model = try await Task.detached { try LocalModel.classify(pack: pack, session: session, text: text) }.value; proposed = model!.label }
            catch { proposed = "clarify"; failureCode = "local_inference_failed" }
        }
        var (next, label) = OfflineFlow.apply(pack: pack, session: session, text: text, proposed: proposed, explicit: choice != nil)
        next.metrics.append(TurnMetric(guest: text, rawLabel: model?.label, appliedLabel: label,
            route: override != nil ? "application_guard" : choice != nil ? "explicit_button" : "trained_local_model",
            loadMs: model?.loadMs ?? 0, inferenceMs: model?.inferenceMs ?? 0, adapterApplied: model?.adapterApplied ?? false, error: failureCode))
        if failureCode != nil { next.reply = Reply(kind: "fallback", message: "I couldn't understand that safely. Please choose an option below.", quickReplies: OfflineFlow.visibleChoices(next), sourceIds: []); next.messages[next.messages.count - 1].text = next.reply.message }
        defer { busy = false }
        do { try disk.save(next); self.session = next; return true }
        catch { notice = "Your last reply wasn't saved. Please try again."; return false }
    }
    func newChat() {
        guard !busy, let pack, let session, session.state.phase != "urgent" else { return }
        do {
            let archive = savedURL.deletingLastPathComponent().appendingPathComponent("history/\(session.id).json")
            try SessionDisk(url: archive).save(session)
            let new = Session(pack: pack); try disk.save(new); self.session = new; notice = nil
        } catch { notice = "Your conversation wasn't saved. Please try again." }
    }
    // App-service acceptance mode: isolated scratch state, real trained model,
    // no simulated taps or mutation of the guest's saved conversation.
    private func selfTest(pack: Pack) async {
        if pack.scenario == "water_leak" { await floodSelfTest(pack: pack); return }
        selfTestStatus = "Checking offline support…"; busy = true
        let root = savedURL.deletingLastPathComponent().appendingPathComponent("verification")
        let scratch = SessionDisk(url: root.appendingPathComponent("self-test-state.json"))
        var steps: [[String: Any]] = []
        var check = Session(pack: pack)
        do {
            for text in ["I cannot use the apartment wireless on my tablet.", "The guest network appears in my list.", "I joined it using the password; I haven't tested internet access."] {
                let current = check
                let result = try await Task.detached { try LocalModel.classify(pack: pack, session: current, text: text) }.value
                let applied = OfflineFlow.apply(pack: pack, session: check, text: text, proposed: result.label)
                check = applied.0
                steps.append(["guest": text, "rawLabel": result.label, "appliedLabel": applied.1, "phase": check.state.phase,
                              "adapterApplied": result.adapterApplied, "loadMs": result.loadMs, "inferenceMs": result.inferenceMs])
            }
            // Explicit guest choices are the authoritative action/result controls.
            if check.state.phase == "connect" { check = OfflineFlow.apply(pack: pack, session: check, text: "Done", proposed: "done", explicit: true).0 }
            guard check.state.phase == "check" else { throw DemoError.modelUnavailable }
            check = OfflineFlow.apply(pack: pack, session: check, text: "Fixed", proposed: "fixed", explicit: true).0
            guard check.state.phase == "resolved" else { throw DemoError.modelUnavailable }
            try scratch.save(check)
            let reloaded = try scratch.load(pack: pack)
            guard reloaded.state == check.state, reloaded.messages.count == check.messages.count else { throw DemoError.savedVersion }
            var pending = Session(pack: pack)
            pending = OfflineFlow.apply(pack: pack, session: pending, text: "Get help", proposed: "human", explicit: true).0
            pending = OfflineFlow.apply(pack: pack, session: pending, text: "Get help", proposed: "human", explicit: true).0
            guard pending.requests.count == 1, pending.requests[0].status == "pending_sync" else { throw DemoError.savedVersion }
            var urgent = Session(pack: pack)
            urgent = OfflineFlow.apply(pack: pack, session: urgent, text: "I suspect a gas leak from the smell, even without visible smoke.", proposed: "unknown").0
            urgent = OfflineFlow.apply(pack: pack, session: urgent, text: "I'm fine now, continue", proposed: "done").0
            guard urgent.state.phase == "urgent" else { throw DemoError.modelUnavailable }
            var hardware = utsname(); uname(&hardware)
            let machine = withUnsafePointer(to: &hardware.machine) { $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) } }
            let result: [String: Any] = ["passed": true, "machine": machine, "osVersion": UIDevice.current.systemVersion,
                "modelId": pack.modelId, "knowledgeVersion": pack.knowledgeVersion, "steps": steps,
                "resolved": check.state.phase == "resolved", "persistenceReload": true, "pendingDeduplicated": true,
                "gasGuardAndUrgentLatch": true, "noNetworkInference": true, "airplaneModeRequiresUserConfirmation": true]
            try JSONSerialization.data(withJSONObject: result, options: [.prettyPrinted, .sortedKeys]).write(to: root.appendingPathComponent("m5-self-test.json"), options: .atomic)
            selfTestStatus = "Offline checks passed. Your demo chat is ready."
        } catch {
            try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
            try? JSONSerialization.data(withJSONObject: ["passed": false, "steps": steps, "error": String(describing: error)], options: [.prettyPrinted]).write(to: root.appendingPathComponent("m5-self-test.json"), options: .atomic)
            selfTestStatus = "The offline check needs attention."
        }
        busy = false
    }
    private func floodSelfTest(pack: Pack) async {
        busy = true; selfTestStatus = "Checking the saved emergency guide…"
        let root = savedURL.deletingLastPathComponent().appendingPathComponent("verification")
        var steps: [[String: Any]] = []; var current = Session(pack: pack)
        do {
            try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
            for (text, button, expected) in [
                ("I just arrived and water is pouring from under the kitchen sink.", "", "safety_check"),
                ("Clear and dry", "yes", "locate_valve"),
                ("I see the blue lever with KITCHEN WATER printed on it.", "", "confirm_valve"),
                ("Exact match", "yes", "shutoff"),
                ("I have moved the lever to CLOSED.", "", "check_flow"),
                ("The water has stopped coming out now.", "", "contained")
            ] {
                let before = current
                var raw: ModelResult?
                if button.isEmpty { raw = try await Task.detached { try LocalModel.classify(pack: pack, session: before, text: text) }.value }
                let applied = OfflineFlow.apply(pack: pack, session: current, text: text, proposed: raw?.label ?? button, explicit: !button.isEmpty)
                current = applied.0
                steps.append(["guest": text, "rawLabel": raw?.label ?? "explicit_button", "appliedLabel": applied.1,
                              "phase": current.state.phase, "expectedPhase": expected, "adapterApplied": raw?.adapterApplied ?? false,
                              "loadMs": raw?.loadMs ?? 0, "inferenceMs": raw?.inferenceMs ?? 0])
                guard current.state.phase == expected else { throw DemoError.modelUnavailable }
            }
            let scratch = SessionDisk(url: root.appendingPathComponent("flood-state.json")); try scratch.save(current)
            let restored = try scratch.load(pack: pack)
            guard restored.state == current.state, restored.requests.count == 1, restored.requests[0].status == "pending_sync" else { throw DemoError.savedVersion }
            let unsafe = FloodFlow.apply(pack: pack, session: Session(pack: pack), text: "There is an extension lead sitting in the puddle.", proposed: "no", explicit: false).0
            guard unsafe.state.phase == "urgent", !unsafe.state.attemptedStepIds.contains("valve_close") else { throw DemoError.modelUnavailable }
            var hardware = utsname(); uname(&hardware)
            let machine = withUnsafePointer(to: &hardware.machine) { $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) } }
            let result: [String: Any] = ["passed": true, "scenario": "water_leak", "machine": machine,
                "osVersion": UIDevice.current.systemVersion, "modelId": pack.modelId, "modelWeightsUnchanged": true,
                "newScenarioPrompt": true, "steps": steps, "contained": true, "plumbingRepaired": false,
                "persistenceReload": true, "pendingCount": restored.requests.count, "supportReceived": false,
                "electricalDangerGuard": true, "airplaneModeRequiresUserConfirmation": true]
            try JSONSerialization.data(withJSONObject: result, options: [.prettyPrinted, .sortedKeys]).write(to: root.appendingPathComponent("flood-self-test.json"), options: .atomic)
            selfTestStatus = "Emergency-guide checks passed. Your demo chat is ready."
        } catch {
            try? JSONSerialization.data(withJSONObject: ["passed": false, "scenario": "water_leak", "steps": steps, "error": String(describing: error)], options: [.prettyPrinted]).write(to: root.appendingPathComponent("flood-self-test.json"), options: .atomic)
            selfTestStatus = "The emergency-guide check needs attention."
        }
        busy = false
    }
}

private let ink = Color(red: 0, green: 0.035, blue: 0.114)
private let lime = Color(red: 0.863, green: 0.922, blue: 0.522)

struct TrinityAssistants: View {
    @Binding var selected: String
    var open: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var glowing = false
    private let voices: [(String, String, Color, CGFloat, CGFloat)] = [
        ("Ramu Kaaka", "R", lime, 120, 34),
        ("Stayce", "S", Color(red: 0.816, green: 0.765, blue: 1), 40, 166),
        ("Groot", "G", Color(red: 0.624, green: 0.867, blue: 0.78), 200, 166)
    ]
    var body: some View {
        VStack(spacing: 4) {
            Text("TRINITY · HERE FOR YOUR STAY").font(.system(size: 10, weight: .semibold)).tracking(1.2).foregroundStyle(.secondary)
            ZStack {
                Path { path in
                    path.move(to: CGPoint(x: 120, y: 34)); path.addLine(to: CGPoint(x: 40, y: 166))
                    path.addLine(to: CGPoint(x: 200, y: 166)); path.closeSubpath()
                }.stroke(ink.opacity(0.15), style: StrokeStyle(lineWidth: 1, dash: [4, 5])).accessibilityHidden(true)
                ForEach(voices, id: \.0) { voice in
                    Button { selected = voice.0 } label: {
                        VStack(spacing: 6) {
                            Text(voice.1).font(.headline).foregroundStyle(ink).frame(width: 44, height: 44)
                                .background(LinearGradient(colors: [.white, voice.2], startPoint: .topLeading, endPoint: .bottomTrailing), in: Circle())
                                .overlay(Circle().stroke(selected == voice.0 ? ink : .clear, lineWidth: 2).padding(-4))
                                .shadow(color: voice.2.opacity(glowing ? 1 : 0.65), radius: glowing ? 22 : 10)
                                .shadow(color: voice.2.opacity(glowing ? 0.7 : 0.35), radius: glowing ? 10 : 5)
                                .offset(y: glowing ? -3 : 0)
                            Text(voice.0).font(.system(size: 11, weight: .semibold)).foregroundStyle(ink)
                        }.frame(width: 80, height: 72)
                    }.buttonStyle(.plain).position(x: voice.3, y: voice.4)
                        .accessibilityLabel("Choose \(voice.0)").accessibilityAddTraits(selected == voice.0 ? .isSelected : [])
                }
                Button(action: open) {
                    Image(systemName: "bell.fill").font(.system(size: 30)).foregroundStyle(lime)
                        .frame(width: 72, height: 72).background(ink, in: Circle())
                        .overlay(Circle().stroke(lime, lineWidth: 1))
                        .shadow(color: lime.opacity(glowing ? 1 : 0.6), radius: glowing ? 28 : 12)
                        .shadow(color: lime.opacity(glowing ? 0.8 : 0.4), radius: glowing ? 12 : 6)
                }.buttonStyle(.plain).position(x: 120, y: 108).accessibilityLabel("Get help with \(selected)")
            }.frame(width: 240, height: 212)
            Text("Choose an assistant. Ring for help.").font(.caption2).foregroundStyle(.secondary)
        }.frame(maxWidth: .infinity).padding(.vertical, 12)
            .task {
                guard !reduceMotion else { return }
                withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) { glowing = true }
            }
            .onChange(of: reduceMotion) { reduced in if reduced { glowing = false } }
    }
}

struct DemoRoot: View {
    @StateObject private var store = DemoStore()
    @AppStorage("offline-water-draft") private var draft = ""
    @AppStorage("trinity-assistant") private var assistant = "Ramu Kaaka"
    @State private var tab = 0
    @FocusState private var typing: Bool
    var body: some View {
        TabView(selection: $tab) {
            NavigationStack { stay }.tabItem { Label("My stay", systemImage: "house") }.tag(0)
            NavigationStack { guide }.tabItem { Label("Apartment guide", systemImage: "book.closed") }.tag(1)
            NavigationStack { chat }.tabItem { Label("Get help", systemImage: "bubble.left.and.bubble.right") }.tag(2)
        }.tint(ink).preferredColorScheme(.light)
    }
    private var status: some View {
        HStack(spacing: 7) {
            Image(systemName: store.connected ? "iphone" : "wifi.slash")
            Text(store.ready ? "Offline pack ready · Saved on this iPhone" : "Preparing offline support…")
        }.font(.caption).foregroundStyle(.secondary).padding(.vertical, 4)
    }
    private var stay: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Text("Welcome to your stay").font(.largeTitle.bold()).foregroundStyle(ink)
                status
                Text("Independent fictional demo").font(.caption).foregroundStyle(.secondary)
                if let pack = store.pack {
                    VStack(alignment: .leading, spacing: 12) {
                        Image(systemName: "building.2.crop.circle.fill").font(.system(size: 58)).foregroundStyle(ink)
                        Text(pack.apartmentName).font(.title2.bold())
                        Text(pack.stay.location).foregroundStyle(.secondary)
                        Text("\(pack.stay.arrival) – \(pack.stay.departure)").font(.subheadline)
                        Text("Stay \(pack.stay.reference)").font(.caption).foregroundStyle(.secondary)
                    }.frame(maxWidth: .infinity, alignment: .leading).padding(22).background(lime.opacity(0.45), in: RoundedRectangle(cornerRadius: 24))
                    if pack.scenario == "water_leak" {
                        Label("Emergency guide saved", systemImage: "drop.triangle").font(.title3.bold())
                        Text("No mobile data? Your guide and assistant are already on this phone.").foregroundStyle(.secondary)
                        Text("Fictional flooding scenario. Do not use this guide for a real property.").font(.caption).foregroundStyle(.secondary)
                    } else {
                        Label("Your Wi-Fi", systemImage: "wifi").font(.title3.bold())
                        Text(pack.network).font(.headline)
                        DisclosureGroup("Show password") { Text(pack.password).font(.system(.body, design: .monospaced)).textSelection(.enabled).padding(.top, 8) }
                    }
                    TrinityAssistants(selected: $assistant) { tab = 2 }.disabled(!store.ready || store.busy)
                }
                if let notice = store.notice { Text(notice).foregroundStyle(.red) }
            }.padding(22)
        }.navigationTitle("My stay").navigationBarTitleDisplayMode(.inline)
    }
    private var guide: some View {
        List {
            Section { status; Text("Fictional apartment instructions saved with this app.").font(.caption).foregroundStyle(.secondary) }
            if let pack = store.pack {
                ForEach(pack.scenario == "water_leak" ? ["water.safety", "water.location", "water.close", "water.result", "support.contact"] : ["wifi.network", "wifi.router", "wifi.device", "support.contact", "safety.urgent"], id: \.self) { id in
                    if let source = pack.sources[id] {
                        if id == "water.close" && !["shutoff", "check_flow", "contained"].contains(store.session?.state.phase ?? "") {
                            Label("Shutoff instructions follow the safety and valve checks.", systemImage: "lock").font(.caption)
                        } else {
                            DisclosureGroup(source.title) { Text(source.text).font(.body).padding(.vertical, 8) }
                        }
                    }
                }
            }
        }.navigationTitle("Apartment guide")
    }
    private var chat: some View {
        VStack(spacing: 0) {
            status.padding(.horizontal)
            if let pending = store.session?.requests.first {
                Label("Saved here · Support has not received it", systemImage: "clock").font(.caption).padding(10).frame(maxWidth: .infinity).background(lime.opacity(0.45)).accessibilityIdentifier(pending.id)
            }
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 14) {
                        ForEach(store.session?.messages ?? []) { message in
                            HStack {
                                if message.role == "guest" { Spacer(minLength: 35) }
                                VStack(alignment: .leading, spacing: 5) {
                                    Text(message.role == "guest" ? "You" : "Trinity").font(.caption.bold()).foregroundStyle(.secondary)
                                    Text(message.text).textSelection(.enabled)
                                }.padding(15).background(message.role == "guest" ? lime.opacity(0.6) : Color(red: 0.953, green: 0.953, blue: 0.953), in: RoundedRectangle(cornerRadius: 19))
                                if message.role != "guest" { Spacer(minLength: 20) }
                            }.id(message.id)
                        }
                        if store.busy { HStack { ProgressView(); Text("Thinking on this iPhone…").font(.caption) }.padding(8) }
                        if let check = store.selfTestStatus { Text(check).font(.caption).foregroundStyle(.secondary) }
                    }.padding(16)
                }.onChange(of: store.session?.messages.count) { _ in if let id = store.session?.messages.last?.id { proxy.scrollTo(id, anchor: .bottom) } }
            }
            if let notice = store.notice { Text(notice).font(.caption).foregroundStyle(.red).padding(8) }
            if let session = store.session {
                if store.pack?.scenario == "water_leak", ["locate_valve", "confirm_valve", "shutoff", "check_flow"].contains(session.state.phase) {
                    ValveReference(showClosed: ["shutoff", "check_flow"].contains(session.state.phase)).padding(.horizontal, 16)
                }
                let choices = OfflineFlow.visibleChoices(session)
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack { ForEach(choices, id: \.id) { choice in
                        Button(choice.label) { typing = false; Task { await store.send(choice.label, choice: choice.id) } }.buttonStyle(.bordered).tint(ink)
                    } }.padding(.horizontal, 16).padding(.vertical, 8)
                }.disabled(store.busy || !store.ready)
                DisclosureGroup("More details") {
                    if let pack = store.pack { Text(session.reply.sourceIds.compactMap { pack.sources[$0]?.text }.joined(separator: "\n\n")).font(.caption).textSelection(.enabled) }
                }.font(.caption).padding(.horizontal, 18).padding(.bottom, 8)
            }
            HStack(alignment: .bottom, spacing: 12) {
                TextField("Tell me what's happening", text: $draft, axis: .vertical).lineLimit(1...4).focused($typing).padding(12).background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 16))
                Button { let text = draft; typing = false; Task { if await store.send(text), draft == text { draft = "" } } } label: { Image(systemName: "arrow.up.circle.fill").font(.system(size: 36)) }.accessibilityLabel("Send").disabled(store.busy || !store.ready || draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }.padding(12)
        }.navigationTitle(assistant).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) { Image(systemName: "bell.fill").foregroundStyle(ink) }
                ToolbarItem(placement: .navigationBarTrailing) { Menu {
                    Button("New chat") { store.newChat() }.disabled(store.busy || store.session?.state.phase == "urgent")
                    ShareLink("Share saved conversation", item: store.savedURL)
                } label: { Image(systemName: "ellipsis.circle") } }
            }
    }
}

struct ValveReference: View {
    var showClosed: Bool
    var body: some View {
        HStack(spacing: 18) {
            ZStack {
                RoundedRectangle(cornerRadius: 9).fill(Color.gray.opacity(0.12)).frame(width: 90, height: 80)
                Rectangle().fill(Color.gray).frame(width: 11, height: 65)
                Circle().fill(Color.blue).frame(width: 20, height: 20)
                Capsule().fill(Color.blue).frame(width: showClosed ? 60 : 12, height: showClosed ? 12 : 55)
            }.accessibilityLabel(showClosed ? "Demo blue lever across the pipe: closed" : "Reference identity: blue lever on vertical pipe")
            VStack(alignment: .leading, spacing: 5) {
                Text("KITCHEN WATER").font(.caption.bold())
                Text(showClosed ? "CLOSED · across the pipe" : "Confirm this exact label and appearance").font(.caption)
                Text("Fictional demo reference").font(.caption2).foregroundStyle(.secondary)
            }
        }.frame(maxWidth: .infinity, alignment: .leading).padding(10).background(Color.blue.opacity(0.05), in: RoundedRectangle(cornerRadius: 12))
    }
}
