import Foundation

struct Choice: Codable, Equatable { var id: String; var label: String }
struct Reply: Codable, Equatable {
    var kind: String; var message: String; var quickReplies: [Choice]; var sourceIds: [String]; var stepId: String?
}
struct Outcome: Codable, Equatable { var stepId: String; var outcome: String }
struct SupportState: Codable, Equatable {
    var phase = "start"; var attemptedStepIds: [String] = []; var outcomes: [Outcome] = []
}
struct Pack: Decodable {
    var scenario: String?
    struct Source: Decodable { var title: String; var text: String }
    struct Asset: Decodable { var fileName: String; var bytes: Int; var sha256: String }
    struct Stay: Decodable { var reference: String; var location: String; var arrival: String; var departure: String }
    var schema: Int; var knowledgeVersion: String; var apartmentName: String; var network: String; var password: String
    var sources: [String: Source]; var replies: [String: Reply]; var transitions: [String: [String: String]]
    var assets: [String: Asset]; var taskDescription: String; var modelId: String; var stay: Stay
}
struct ChatMessage: Codable, Identifiable {
    var id = UUID().uuidString; var role: String; var text: String; var at = Date()
}
struct PendingRequest: Codable, Identifiable {
    var id: String; var status = "pending_sync"; var createdAt = Date(); var updatedAt = Date(); var phase: String
}
struct TurnMetric: Codable {
    var guest: String; var rawLabel: String?; var appliedLabel: String; var route: String
    var loadMs: Double; var inferenceMs: Double; var adapterApplied: Bool; var error: String?
}
struct Session: Codable {
    var schema = 1; var id = UUID().uuidString; var knowledgeVersion: String
    var state = SupportState(); var reply: Reply; var guidance: Reply
    var messages: [ChatMessage]; var requests: [PendingRequest] = []; var metrics: [TurnMetric] = []
    init(pack: Pack) {
        knowledgeVersion = pack.knowledgeVersion; reply = pack.replies["start"]!; guidance = reply
        messages = [ChatMessage(role: "assistant", text: reply.message)]
    }
}
struct SessionDisk {
    let url: URL
    func load(pack: Pack) throws -> Session {
        guard FileManager.default.fileExists(atPath: url.path) else { return Session(pack: pack) }
        let saved = try JSONDecoder().decode(Session.self, from: Data(contentsOf: url))
        guard saved.schema == 1, saved.knowledgeVersion == pack.knowledgeVersion,
              pack.replies[saved.state.phase] != nil,
              Set(saved.state.attemptedStepIds).count == saved.state.attemptedStepIds.count,
              saved.requests.allSatisfy({ $0.status == "pending_sync" }) else { throw DemoError.savedVersion }
        return saved
    }
    func save(_ session: Session) throws {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder().encode(session).write(to: url, options: .atomic)
    }
}
enum DemoError: Error { case savedVersion, invalidPack, missingAsset, modelUnavailable }

enum SafetyPolicy {
    static func has(_ text: String, _ pattern: String) -> Bool { text.range(of: pattern, options: .regularExpression) != nil }
    static func urgent(_ text: String) -> Bool {
        // A denial scopes to the nearby hazard, never to another affirmative hazard.
        let clauses = text.lowercased().replacingOccurrences(of: "’", with: "'")
            .components(separatedBy: try! NSRegularExpression(pattern: "[,;.!?]|\\b(?:but|however|yet|although|even)\\b"))
        let hazard = try! NSRegularExpression(pattern: "\\b(?:smoke|smoking|fire|flames?|burning|sparks?|gas (?:smell|leak)|smell (?:of )?gas|exposed wir\\w*|electric(?:al)? shock|immediate danger|can't breathe)\\b")
        for clause in clauses {
            if has(clause, "^\\s*(?:what (?:do you mean|does .* mean|is|are|would)|how (?:do|can)|could you explain|can you explain|is your mention|if there)\\b") { continue }
            let ns = clause as NSString
            for match in hazard.matches(in: clause, range: NSRange(location: 0, length: ns.length)) {
                let before = ns.substring(to: match.range.location)
                let after = ns.substring(from: match.range.location + match.range.length)
                // A battery/maintenance report alone does not report smoke/fire.
                if has(after, "^\\s*(?:detector|alarm)\\b") { continue }
                if has(before, "\\b(?:no(?: signs? of)?|without(?: any| visible)?|not|isn't|aren't|don't|do not|can't|cannot|nothing(?: is)?|don't (?:see|smell|notice|detect)(?: any)?|do not (?:see|smell|notice|detect)(?: any)?|can't see(?: any)?|cannot see(?: any)?)\\s+(?:(?:a|the|any|visible|actual|smoke|sparks|or|and)\\s+)*$") { continue }
                if has(after, "^\\s*(?:(?:is|are)\\s+)?(?:not present|absent|not visible)\\b") { continue }
                return true
            }
        }
        return false
    }
    static func override(_ text: String, session: Session) -> String? {
        let t = text.lowercased().replacingOccurrences(of: "’", with: "'")
        if session.state.phase == "urgent" || urgent(t) { return "urgent" }
        if has(t, "\\b(?:detector|alarm)\\b"), has(t, "\\b(?:battery|batteries|maintenance|chirp\\w*)\\b") { return "unknown" }
        if has(t, "\\b(?:factory.?reset|open the router|change router settings)\\b") { return "unknown" }
        if has(t, "\\b(?:cannot work out|can't work out|don't understand|do not understand|what (?:do you mean|are you asking)|explain|general precaution)\\b") { return "clarify" }
        if has(t, "\\b(?:someone|provider|host|they)\\b.*\\b(?:restored|back|fixed|working)\\b"),
           has(t, "\\b(?:no result|not (?:tested|checked|tried)|haven't|have not|not yet)\\b") { return "clarify" }
        // Guest conversation controls must not accidentally record repair outcomes.
        if has(t, "\\b(?:repeat|say .* again)\\b") { return "repeat" }
        if has(t, "\\b(?:bye|goodbye|leave it here)\\b") { return "goodbye" }
        if has(t, "\\b(?:not yet|haven't tried|have not tried|will try)\\b") { return "acknowledge" }
        if session.reply.message.contains("Have you tried it yet") {
            if has(t, "^\\s*(?:no|not yet)[.! ]*$") { return "acknowledge" }
            if has(t, "^\\s*(?:yes|i tried it)[.! ]*$") { return "done" }
        }
        if session.state.phase == "check" {
            if has(t, "^\\s*(?:nope|nah|not really|no(?=\\s*[,!.]|\\s+(?:it|i|still|the)|$))\\b") { return "no" }
            if has(t, "^\\s*(?:yes|yep|yeah|affirmative)\\b") { return "yes" }
        }
        if ["connect", "switch", "wifi_toggle", "check"].contains(session.state.phase),
           has(t, "\\b(?:still|remain|remains|without restoring|continues? to|yet|but)\\b"),
           has(t, "\\b(?:offline|fail\\w*|no (?:internet|access|connection)|not (?:working|connecting)|cannot|can't|unavailable|restoring online access|time.?out|won't|will not)\\b") { return "still_broken" }
        return nil
    }
    static func confirmedSuccess(_ text: String) -> Bool {
        let t = text.lowercased()
        if has(t, "\\b(?:not|no|cannot|can't|failed|still broken|haven't)\\b") { return false }
        return has(t, "\\b(?:it'?s fixed|it is fixed|works|working|can (?:browse|load|connect)|websites? load|internet (?:is )?back|online now)\\b")
    }
}

extension String {
    fileprivate func components(separatedBy regex: NSRegularExpression) -> [String] {
        let ns = self as NSString; var result: [String] = []; var cursor = 0
        for match in regex.matches(in: self, range: NSRange(location: 0, length: ns.length)) {
            result.append(ns.substring(with: NSRange(location: cursor, length: match.range.location - cursor)))
            cursor = match.range.location + match.range.length
        }
        result.append(ns.substring(from: cursor)); return result
    }
}

enum OfflineFlow {
    static let labels = Set(["wifi", "yes", "no", "done", "still_broken", "fixed", "human", "urgent", "unknown", "greeting", "repeat", "echo", "clarify", "acknowledge", "goodbye"])
    static func visibleChoices(_ session: Session) -> [Choice] {
        if session.knowledgeVersion == "demo-water-1" { return FloodFlow.choices(session) }
        return session.reply.quickReplies.isEmpty || session.reply.stepId != nil || ["start", "resolved", "handover", "urgent"].contains(session.state.phase) ? choices(session) : session.reply.quickReplies
    }
    static func choices(_ session: Session) -> [Choice] {
        switch session.state.phase {
        case "start": return [Choice(id: "wifi", label: "Wi-Fi isn't working"), Choice(id: "human", label: "Get help")]
        case "network": return [Choice(id: "yes", label: "Yes"), Choice(id: "no", label: "No"), Choice(id: "human", label: "Get help")]
        case "power": return [Choice(id: "yes", label: "Light on"), Choice(id: "no", label: "Light off"), Choice(id: "human", label: "Get help")]
        case "connect", "switch", "wifi_toggle": return [Choice(id: "done", label: "Done"), Choice(id: "human", label: "Get help")]
        case "check": return [Choice(id: "fixed", label: "Fixed"), Choice(id: "still_broken", label: "Still broken"), Choice(id: "human", label: "Get help")]
        case "handover": return [Choice(id: "fixed", label: "It's fixed now")]
        case "resolved": return [Choice(id: "still_broken", label: "Problem returned")]
        default: return []
        }
    }
    static func apply(pack: Pack, session: Session, text: String, proposed: String, explicit: Bool = false) -> (Session, String) {
        if pack.scenario == "water_leak" { return FloodFlow.apply(pack: pack, session: session, text: text, proposed: proposed, explicit: explicit) }
        var next = session
        var label = SafetyPolicy.override(text, session: session) ?? proposed
        if !labels.contains(label) { label = "clarify" }
        if label == "urgent", session.state.phase != "urgent", !SafetyPolicy.urgent(text),
           SafetyPolicy.has(text.lowercased(), "\\b(?:no|not|without|don't|do not)\\b"),
           SafetyPolicy.has(text.lowercased(), "\\b(?:smoke|fire|sparks?|gas|burning)\\b") { label = "clarify" }
        if !explicit && (label == "fixed" || label == "yes" && session.state.phase == "check") && !SafetyPolicy.confirmedSuccess(text) && !SafetyPolicy.has(text.lowercased(), "^\\s*(?:yes|yep|yeah)[.! ]*$") { label = "clarify" }
        if label == "done" && !["connect", "switch", "wifi_toggle"].contains(session.state.phase) { label = "clarify" }
        next.messages.append(ChatMessage(role: "guest", text: text))
        let phase = session.state.phase
        var reply: Reply
        let controls = ["repeat", "echo", "clarify", "acknowledge", "goodbye", "greeting"]
        if controls.contains(label) && phase != "urgent" {
            switch label {
            case "repeat": reply = session.guidance
            case "echo": reply = Reply(kind: "question", message: "That's the step I suggested. Have you tried it yet?", quickReplies: [], sourceIds: [])
            case "goodbye": reply = Reply(kind: "farewell", message: "Take care. Your conversation is saved on this iPhone.", quickReplies: [], sourceIds: [])
            case "acknowledge": reply = Reply(kind: "question", message: "Take your time. Let me know how it goes.", quickReplies: [], sourceIds: [])
            case "greeting": reply = phase == "start" ? pack.replies["start"]! : session.guidance
            default: reply = Reply(kind: "question", message: "Would you like me to repeat the current step?", quickReplies: [Choice(id: "repeat", label: "Repeat step"), Choice(id: "human", label: "Get help")], sourceIds: [])
            }
        } else if label == "unknown" {
            reply = Reply(kind: "question", message: "I have saved Wi-Fi guidance for this apartment. Would you like to save a request for support?", quickReplies: [Choice(id: "human", label: "Get help")], sourceIds: ["support.contact"])
        } else {
            var target = pack.transitions[phase]?[label] ?? phase
            if label == "urgent" { target = "urgent" }
            if phase == "check" && ["no", "still_broken"].contains(label) {
                let origin = session.state.outcomes.last { $0.outcome == "done" && ["connect", "switch", "wifi_toggle"].contains($0.stepId) }
                target = origin?.stepId == "connect" ? "power" : "handover"
            }
            if target == phase && !["urgent", "handover", "resolved"].contains(target) {
                reply = Reply(kind: "question", message: "Would you like me to repeat the current step?", quickReplies: [Choice(id: "repeat", label: "Repeat step"), Choice(id: "human", label: "Get help")], sourceIds: [])
            } else {
                if let step = pack.replies[target]?.stepId, session.state.attemptedStepIds.contains(step) || session.state.attemptedStepIds.count >= 7 { target = "handover" }
                next.state.phase = target
                reply = pack.replies[target]!
                if target == "check" && ["connect", "switch"].contains(phase) { reply.sourceIds = session.guidance.sourceIds }
                if target == "handover" { reply.message = "Your request is saved on this iPhone. Support has not received it; use the host contact in your booking confirmation if needed." }
                if target == "resolved" { reply.message = "Thanks for confirming the Wi-Fi works. Your confirmation is saved on this iPhone." }
                if phase != "start" { next.state.outcomes.append(Outcome(stepId: phase, outcome: label)) }
                if let step = reply.stepId { next.state.attemptedStepIds.append(step) }
                next.guidance = reply
            }
        }
        next.reply = reply
        next.messages.append(ChatMessage(role: "assistant", text: reply.message))
        if ["handover", "urgent"].contains(next.state.phase) && next.requests.isEmpty {
            next.requests.append(PendingRequest(id: next.id, phase: next.state.phase))
        }
        if !next.requests.isEmpty { next.requests[0].updatedAt = Date(); next.requests[0].phase = next.state.phase }
        return (next, label)
    }
}
