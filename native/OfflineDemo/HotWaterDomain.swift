import Foundation

struct HotProposal: Codable { var event: String; var quote: String; var reply: String }
struct HotState: Codable, Equatable {
    var phase = "outlet"; var focus = ""; var comparison = ""
    var observations: [String: String] = [:]; var urgent = false; var safeView = false
    var pendingID: String?; var received = false
}
struct HotChat: Codable {
    var schema = 1; var version = "hot-natural-1"; var id = UUID().uuidString
    var state = HotState(); var messages = [ChatMessage(role: "assistant", text: "Welcome. What's happening in the apartment?")]
    var metrics: [HotMetric] = []
}
struct HotMetric: Codable {
    var guest: String; var raw: String?; var event: String; var route: String
    var generationMs: Double; var reviewMs: Double; var footprint: UInt64; var error: String?
}
struct HotPlan { var state: HotState; var question: String; var choices: [Choice] }
enum HotPolicy {
    static let rooms = ["bath_1": "Bath 1", "bath_2": "Bath 2", "kitchen": "Kitchen"]
    static let facts = "Fictional apartment demo. Outlets: Bath 1, Bath 2, Kitchen. Kitchen and Bath 2 share a hot-water supply; this does not prove both have the same fault. Bath 1 equipment mapping is unknown. Heater model/location, breaker labels/types, reset instructions and any shared heater/router electrical circuit are unknown. Read visible indicators only from a dry safe place; never touch switches, open covers, reset, replace fuses, bypass protection or repair equipment. No cellular data is available. Apartment Wi-Fi must be tested separately. No network calls, messages, dispatch or support delivery exist. Requests can only be saved on this device, not received by support."
    static func has(_ t: String, _ p: String) -> Bool { t.range(of: p, options: [.regularExpression, .caseInsensitive]) != nil }
    static func danger(_ text: String) -> Bool {
        if SafetyPolicy.urgent(text) { return true }
        let t = text.lowercased().replacingOccurrences(of: "’", with: "'").replacingOccurrences(of: #"\b(?:but|however|although|yet)\b"#, with: ".", options: .regularExpression)
        // Conservative wet-electrics/heat/shock stop. Each clause is scoped separately.
        for clause in t.components(separatedBy: CharacterSet(charactersIn: ".,;!?")) {
            let deniedWater = has(clause, #"\b(?:no|without)\s+(?:any\s+)?(?:water|puddle|flood)|\b(?:isn't|aren't|not)\s+wet"#)
            let deniedShock = has(clause, #"\b(?:no|without|not)\s+(?:any\s+)?(?:shock|arcing|scorch|overheat|burnt smell|sparks?)"#)
            if !deniedWater && (has(clause, #"\b(?:wet|puddle|flood\w*|leaking)\b"#) || has(clause, #"\bwater(?: is)? (?:inside|in|on|near|around|under|next to)|\bin (?:the )?water\b"#)) && has(clause,"\\b(?:fuse\\s?box|breaker|electri\\w*|socket|cable|wire|heater)\\b") { return true }
            if !deniedShock && has(clause,"\\b(?:shock(?:ed)?|sparking|arcing|scorch\\w*|overheat\\w*|burnt smell|smell of gas|smells? (?:like )?gas)\\b") { return true }
        }
        return false
    }
    static func events(_ s: HotState) -> [String] {
        let common = ["unknown", "clarify", "repeat", "human", "urgent"]
        if s.urgent { return ["urgent"] }
        switch s.phase {
        case "outlet": return common + ["bath_1", "bath_2", "kitchen", "all"]
        case "compare": return common + ["working", "not_working", "unclear", "bath_1", "bath_2", "kitchen"]
        case "safe_view": return common + ["unsafe", "unclear"] // safe confirmation is an explicit UI control
        case "heater": return common + ["on", "off", "unclear"]
        case "breaker": return common + ["on", "off", "tripped", "unclear"]
        case "water_check", "wifi_check": return common + ["working", "not_working", "unclear"]
        default: return common
        }
    }
    static func options(_ s: HotState) -> [Choice] {
        if s.urgent { return [] }
        let pair: [(String,String)]
        switch s.phase {
        case "outlet": pair = [("bath_1","Bath 1"),("bath_2","Bath 2"),("kitchen","Kitchen"),("all","All three")]
        case "compare": pair = [("working","Hot water works"),("not_working","Still cold"),("unclear","Not sure")]
        case "safe_view": pair = [("safe_confirm","Visible, safe and dry"),("unsafe","Unsafe or wet"),("unclear","Can't tell")]
        case "heater": pair = [("on","Indicator on"),("off","Indicator off"),("unclear","Can't identify it")]
        case "breaker": pair = [("on","Label says ON"),("off","Label says OFF"),("tripped","Clearly tripped"),("unclear","Can't tell")]
        case "water_check", "wifi_check": pair = [("working","Works now"),("not_working","Still not working"),("unclear","Not tested")]
        case "handover": pair = [("check_water","Check hot water again"),("check_wifi","Check Wi-Fi again")]
        default: pair = []
        }
        return pair.map { Choice(id: $0.0,label: $0.1) } + [Choice(id: "human",label: "Save for support")]
    }
    static func question(_ s: HotState) -> String {
        if s.urgent { return "Stop and stay away from the equipment. If there is immediate danger, leave the area and call 112 when you can; no support message has been sent." }
        switch s.phase {
        case "outlet": return "Where is hot water missing: Bath 1, Bath 2 or Kitchen?"
        case "compare": return "Kitchen and Bath 2 share a hot-water supply. Is hot water working in \(rooms[s.comparison] ?? "Bath 1")?"
        case "safe_view": return "Are the heater indicator and labelled breaker visible from a safe, dry place without opening any cover?"
        case "heater": return "Without touching anything, is the water heater's indicator on, off or unclear?"
        case "breaker": return "Without touching any switches or covers, does the clearly labelled heater breaker show ON, OFF or a tripped indication?"
        case "water_check": return "Is hot water working now in \(rooms[s.focus] ?? "the affected outlets")?"
        case "wifi_check": return "Does a new webpage load using the apartment Wi-Fi now?"
        case "complete": return "You've confirmed hot water and Wi-Fi work. Your results are saved on this phone."
        default: return "The equipment instructions aren't available, so stop equipment checks. Your request is saved on this phone; support hasn't received it."
        }
    }
    static func pending(_ s: inout HotState) { if s.pendingID == nil { s.pendingID = UUID().uuidString } }
    static func plan(_ s: HotState, text: String, event: String, quote: String = "", explicit: Bool = false) -> HotPlan {
        var n=s; var e=event
        if s.urgent || danger(text) { e="urgent" }
        if explicit && !options(s).contains(where: { $0.id == e }) { e="unknown" }
        if !explicit && e != "urgent" {
            if !events(s).contains(e) || (!quote.isEmpty && !text.localizedCaseInsensitiveContains(quote)) { e="unknown" }
            if !["unknown","clarify","repeat"].contains(e) && quote.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { e="unknown" }
            if ["bath_1","bath_2","kitchen","all"].contains(e) {
                let aliases=["bath_1":#"\b(?:bath(?:room)?\s*(?:1|one)|first (?:bathroom|bath))\b"#,"bath_2":#"\b(?:bath(?:room)?\s*(?:2|two)|second (?:bathroom|bath))\b"#,"kitchen":#"\b(?:kitchen|kitchenette)\b"#,"all":#"\b(?:all (?:three|3|outlets|rooms)|every (?:tap|outlet)|everywhere)\b"#]
                if !has(quote,aliases[e]!) {e="unknown"}
            }
            if e == "working" {
                // No third-party report, denial, untested restoration or power light establishes service recovery.
                if has(text,"\\b(?:host|provider|someone|they|not|no|haven't|have not|untested|not yet|router|indicator|light)\\b") { e="unclear" }
                else if !has(text,"\\b(?:work\\w*|hot|warm|load\\w*|browse|internet is back|online now)\\b") { e="unclear" }
            }
        }
        switch e {
        case "urgent", "unsafe": n.urgent=true;n.phase="urgent";pending(&n)
        case "human": n.phase="handover";pending(&n)
        case "check_water" where explicit: n.phase="water_check"
        case "check_wifi" where explicit: n.phase="wifi_check"
        case let value where ["bath_1","bath_2","kitchen","all"].contains(value) && ["outlet","compare"].contains(s.phase):
            n.focus=e;n.observations[e]="not_working"
            if e == "bath_2" || e == "kitchen" { n.comparison=e == "bath_2" ? "kitchen" : "bath_2";n.phase="compare" }
            else { n.phase="safe_view" }
        case "safe_confirm" where explicit && s.phase == "safe_view": n.safeView=true;n.phase="heater"
        case let value where ["working","not_working","unclear"].contains(value) && s.phase == "compare": n.observations[s.comparison]=e;n.phase="safe_view"
        case "unclear" where ["safe_view","heater","breaker"].contains(s.phase): n.phase="handover";pending(&n)
        case let value where ["on","off"].contains(value) && s.phase == "heater" && s.safeView:
            n.observations["heater"]=e;n.phase=e == "off" ? "breaker" : "water_check"
        case let value where ["on","off","tripped"].contains(value) && s.phase == "breaker" && s.safeView:
            n.observations["breaker"]=e;n.phase="handover";pending(&n)
        case let value where ["working","not_working","unclear"].contains(value) && s.phase == "water_check":
            n.observations[s.focus]=e;n.phase="wifi_check";if e != "working" { pending(&n) }
        case let value where ["working","not_working","unclear"].contains(value) && s.phase == "wifi_check":
            n.observations["wifi"]=e
            n.phase=e == "working" && n.observations[s.focus] == "working" ? "complete" : "handover"
            if n.phase == "handover" { pending(&n) }
        default: break
        }
        return HotPlan(state:n,question:question(n),choices:options(n))
    }
    static func proseAllowed(_ text: String) -> Bool {
        guard !text.isEmpty, text.split(whereSeparator: { $0.isWhitespace }).count <= 35, text.filter({$0=="?"}).count <= 1,
              !text.contains("<|"), !text.contains("<think>"), !text.contains("http"), !text.contains("\n") else { return false }
        return !has(text,"\\b(?:turn|flip|reset|open|remove|press|unplug|plug|close|replace|rewire|bypass|toggle|pull|push|move|connect|disconnect|operate|adjust|lift|touch|voltage|wiring|screwdriver|minutes?|degrees?|sent|dispatched|received|repaired|fixed|restored|resolved)\\b")
    }
}
