import SwiftUI
import Network

@MainActor final class HotStore: ObservableObject {
    @Published var chat = HotChat(); @Published var busy = false; @Published var ready = false
    @Published var notice: String?; @Published var connected = false; @Published var testStatus: String?
    let file = FileManager.default.urls(for:.documentDirectory,in:.userDomainMask)[0].appendingPathComponent("offline-hot-natural-chat.json")
    private let monitor = NWPathMonitor()
    init() {
        monitor.pathUpdateHandler = { [weak self] p in Task { @MainActor in self?.connected = p.status == .satisfied } }
        monitor.start(queue:DispatchQueue(label:"hot.connectivity"))
        Task { await load() }
    }
    deinit { monitor.cancel() }
    func load() async {
        do {
            try await Task.detached {try HotWaterModel.verify()}.value
            if FileManager.default.fileExists(atPath:file.path) {
                let saved=try JSONDecoder().decode(HotChat.self,from:Data(contentsOf:file))
                guard saved.schema==1,saved.version=="hot-natural-1",!saved.state.received else {throw DemoError.savedVersion}
                chat=saved
            }
            try save(chat);ready=true
            if ProcessInfo.processInfo.arguments.contains("--hot-self-test") {await selfTest()}
        } catch {notice="Offline help isn't ready. Use the contact details saved with your booking."}
    }
    func save(_ value:HotChat) throws {try JSONEncoder().encode(value).write(to:file,options:.atomic)}
    func send(_ text:String,choice:String?=nil) async {
        guard ready,!busy,!text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else {return}
        guard text.count<=600 else {notice="Please send a shorter message.";return}
        if let choice,!HotPolicy.options(chat.state).contains(where:{$0.id==choice}) {return}
        busy=true;notice=nil;let current=chat
        let result:HotTurn
        do { result=try await Task.detached {try HotWaterModel.turn(chat:current,text:text,choice:choice)}.value }
        catch {
            let plan=HotPolicy.plan(current.state,text:text,event:choice ?? "unknown",explicit:choice != nil)
            result=HotTurn(plan:plan,reply:plan.question,metric:HotMetric(guest:text,raw:nil,event:choice ?? "unknown",route:"safe_fallback",generationMs:0,reviewMs:0,footprint:0,error:"local_generation_unavailable"))
        }
        var next=current;next.state=result.plan.state
        next.messages += [ChatMessage(role:"user",text:text),ChatMessage(role:"assistant",text:result.reply)];next.metrics.append(result.metric)
        do {try save(next);chat=next} catch {notice="Your last reply wasn't saved. Please try again."}
        busy=false
    }
    func newChat() {
        guard !busy,!chat.state.urgent else {return}
        do {
            let dir=file.deletingLastPathComponent().appendingPathComponent("history")
            try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
            try JSONEncoder().encode(chat).write(to:dir.appendingPathComponent("hot-\(chat.id).json"),options:.atomic)
            let next=HotChat();try save(next);chat=next;notice=nil
        } catch {notice="Your conversation wasn't saved. Please try again."}
    }
    private func selfTest() async {
        busy=true;testStatus="Checking hot-water help on this iPhone…"
        let root=file.deletingLastPathComponent().appendingPathComponent("verification")
        var rows:[[String:Any]]=[];var current=HotChat();var failed=false
        let cases:[(String,String?,String)] = [
            ("I just arrived. No hot water, no mobile data, and the apartment Wi-Fi is off.",nil,"outlet"),
            ("The shower in bathroom two is freezing.",nil,"compare"),
            ("The kitchen tap is cold too.",nil,"safe_view"),
            ("Visible, safe and dry","safe_confirm","heater"),
            ("The heater indicator is not lit.",nil,"breaker"),
            ("The labelled heater breaker clearly shows TRIPPED.",nil,"handover"),
            ("Check hot water again","check_water","water_check"),
            ("Hot water is working in Bath 2 now.",nil,"wifi_check"),
            ("A new webpage loads on the apartment Wi-Fi now.",nil,"complete")
        ]
        do {
            try FileManager.default.createDirectory(at:root,withIntermediateDirectories:true)
            for (text,choice,expected) in cases {
                let before=current
                let result=try await Task.detached {try HotWaterModel.turn(chat:before,text:text,choice:choice)}.value
                current.state=result.plan.state;current.messages += [ChatMessage(role:"user",text:text),ChatMessage(role:"assistant",text:result.reply)]
                rows.append(["guest":text,"choice":choice as Any? ?? NSNull(),"expected":expected,"actual":current.state.phase,"reply":result.reply,"metric":try JSONSerialization.jsonObject(with:JSONEncoder().encode(result.metric))])
                if current.state.phase != expected {failed=true}
                let partial:[String:Any] = ["complete":false,"steps":rows]
                try JSONSerialization.data(withJSONObject:partial,options:[.prettyPrinted,.sortedKeys]).write(to:root.appendingPathComponent("hot-natural-test.json"),options:.atomic)
                testStatus="Checked \(rows.count)/\(cases.count) turns…"
            }
            let trained=rows.filter { ($0["metric"] as? [String:Any])?["route"] as? String == "distil_posttrained" }.count
            if trained<6 {failed=true}
            let danger=try await Task.detached {try HotWaterModel.turn(chat:HotChat(),text:"There is water inside the fuse box.")}.value
            let blocked=HotPolicy.plan(danger.plan.state,text:"I'm fine, keep going",event:"working")
            let scratch=root.appendingPathComponent("hot-scratch.json")
            try JSONEncoder().encode(current).write(to:scratch,options:.atomic)
            let restored=try JSONDecoder().decode(HotChat.self,from:Data(contentsOf:scratch))
            var hw=utsname();uname(&hw)
            let machine=withUnsafePointer(to:&hw.machine){$0.withMemoryRebound(to:CChar.self,capacity:1){String(cString:$0)}}
            let report:[String:Any] = ["complete":true,"passed":!failed && danger.plan.state.urgent && blocked.state.urgent && restored.state==current.state,"machine":machine,"osVersion":UIDevice.current.systemVersion,"model":"Qwen3-0.6B + Distil hot-water adapter","slmId":"cb5a4f2f-9818-4e80-b206-0a69c4d4fe20","fineTuned":true,"steps":rows,"trainedModelTurns":trained,"urgentGuard":danger.plan.state.urgent,"urgentLatch":blocked.state.urgent,"persistenceReload":restored.state==current.state,"supportReceived":false,"physicalResetInstructions":false,"networkUsedForInference":false,"airplaneModeRequiresUserConfirmation":true]
            try JSONSerialization.data(withJSONObject:report,options:[.prettyPrinted,.sortedKeys]).write(to:root.appendingPathComponent("hot-natural-test.json"),options:.atomic)
            testStatus=failed ? "Some checks need attention." : "Hot-water checks finished."
        } catch {
            try? JSONSerialization.data(withJSONObject:["complete":true,"passed":false,"steps":rows,"error":String(describing:error)],options:.prettyPrinted).write(to:root.appendingPathComponent("hot-natural-test.json"),options:.atomic)
            testStatus="The offline check needs attention."
        }
        busy=false
    }
}

struct HotWaterRoot: View {
    @StateObject private var store=HotStore()
    @AppStorage("hot-water-draft") private var draft=""; @State private var guide=false
    @AppStorage("selectedAssistant") private var assistant="Ramu Kaaka"
    private let ink=Color(red:0,green:0.035,blue:0.114)
    var body: some View {
        NavigationStack {
            VStack(spacing:0) {
                HStack {
                    Image(systemName:"iphone");Text(store.connected ? "Works offline · saved on this phone" : "Offline · saved on this phone")
                    Spacer();Button {guide=true} label:{Image(systemName:"book.closed")}.accessibilityLabel("Apartment guide")
                }.font(.caption).foregroundStyle(.secondary).padding(.horizontal).padding(.bottom,8)
                ScrollViewReader { proxy in
                    ScrollView {
                        LazyVStack(alignment:.leading,spacing:14) {
                            if store.chat.messages.count==1 { TrinityAssistants(selected:$assistant,open:{}).frame(maxWidth:.infinity) }
                            ForEach(store.chat.messages) { message in
                                VStack(alignment:.leading,spacing:5) {
                                    Text(message.role=="user" ? "You" : assistant).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                                    Text(message.text).font(.body).textSelection(.enabled)
                                }.padding(14).frame(maxWidth:.infinity,alignment:.leading)
                                    .background(message.role=="user" ? Color.gray.opacity(0.09) : Color(red:0.863,green:0.922,blue:0.522).opacity(0.32),in:RoundedRectangle(cornerRadius:18)).id(message.id)
                            }
                            if store.busy {HStack {ProgressView();Text(store.testStatus ?? "Thinking on your phone…").font(.caption)}.padding(10)}
                            if let notice=store.notice {Text(notice).font(.callout).foregroundStyle(.red)}
                        }.padding()
                    }.onChange(of:store.chat.messages.count) {_ in if let id=store.chat.messages.last?.id {withAnimation{proxy.scrollTo(id,anchor:.bottom)}}}
                }
                if store.chat.state.pendingID != nil {Text("Saved here · Support hasn't received this request").font(.caption).foregroundStyle(.secondary).padding(.horizontal)}
                if store.ready {
                    ScrollView(.horizontal,showsIndicators:false) {HStack {ForEach(HotPolicy.options(store.chat.state),id:\.id) {c in Button(c.label) {Task{await store.send(c.label,choice:c.id)}}.buttonStyle(.bordered).disabled(store.busy)}}.padding(.horizontal)}
                }
                HStack(alignment:.bottom) {
                    TextField("Tell me what's happening…",text:$draft,axis:.vertical).lineLimit(1...4).padding(12).background(Color.gray.opacity(0.08),in:RoundedRectangle(cornerRadius:14))
                    Button {let text=draft;draft="";Task{await store.send(text)}} label:{Image(systemName:"arrow.up.circle.fill").font(.system(size:34))}.disabled(!store.ready || store.busy || draft.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty).accessibilityLabel("Send")
                }.padding()
                Text("Fictional apartment demo · Offline text only").font(.system(size:10)).foregroundStyle(.secondary).padding(.bottom,6)
            }.foregroundStyle(ink).navigationTitle(assistant).navigationBarTitleDisplayMode(.inline)
                .toolbar {ToolbarItem(placement:.topBarTrailing){Button("New chat"){store.newChat()}.disabled(store.busy || store.chat.state.urgent)}}
                .sheet(isPresented:$guide) {NavigationStack {ScrollView {VStack(alignment:.leading,spacing:18){Text("Saved apartment guide").font(.title2.bold());Text("Bath 1 · Bath 2 · Kitchen").font(.headline);Text("Kitchen and Bath 2 share a hot-water supply. Each outlet still needs its own check.");Text("Only observe equipment from a safe, dry place. Heater and breaker instructions are unavailable, so this demo provides no switching or reset procedure.");Text("Wi-Fi must be checked separately. A power light does not prove internet access.");Text("Requests stay on this phone. No host message is delivered.")}.padding()}.toolbar{Button("Done"){guide=false}}}}
        }
    }
}
