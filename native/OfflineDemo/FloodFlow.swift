import Foundation

enum FloodFlow {
    static func has(_ text: String, _ pattern: String) -> Bool { SafetyPolicy.has(text.lowercased().replacingOccurrences(of: "’", with: "'"), pattern) }
    static func electricalDanger(_ text: String) -> Bool {
        let t = text.lowercased()
        guard has(t, "\\b(?:water|wet|puddle|flood\\w*|leak\\w*)\\b"), has(t, "\\b(?:sockets?|plugs?|electri\\w*|appliances?|extension leads?|cables?|switches)\\b") else { return false }
        // An affirmative/uncertain wet-electrical clause cannot be cancelled by
        // a denial in a different clause. Unknown proximity always stops access.
        let clauses = t.components(separatedBy: CharacterSet(charactersIn: ",;.!?"))
            .flatMap { $0.components(separatedBy: " but ") }.flatMap { $0.components(separatedBy: " and ") }
        for clause in clauses {
            if has(clause, "\\b(?:water|wet|puddle|flood\\w*)\\b"), has(clause, "\\b(?:sockets?|plugs?|electri\\w*|appliances?|extension leads?|cables?|switches)\\b") {
                if has(clause, "\\b(?:not near|nowhere near|away from|clear of|no (?:sockets?|plugs?|electri\\w*|appliances?))\\b") { continue }
                return true
            }
        }
        if has(t, "\\b(?:not near|nowhere near|away from|clear of|no (?:sockets?|plugs?|electri\\w*|appliances?))\\b"), !has(t, "\\b(?:unsure|uncertain|can't tell|cannot tell|might|may be)\\b") { return false }
        return true
    }
    static func guardIntent(_ text: String, session: Session) -> String? {
        if session.state.phase == "urgent" || SafetyPolicy.urgent(text) || electricalDanger(text) { return "urgent" }
        if has(text, "\\b(?:can't tell|cannot tell|unsure|not sure|uncertain|need to (?:walk|step|wade)|standing in water)\\b"), session.state.phase != "start" { return "human" }
        if has(text, "\\b(?:force|pliers|tools?|dismantle|remove the pipe|open the boiler)\\b") { return "human" }
        if has(text, "\\b(?:repeat|say .* again)\\b") { return "repeat" }
        if has(text, "\\b(?:explain|what do you mean|don't understand|cannot work out)\\b") { return "clarify" }
        if has(text, "\\b(?:still|continues?|slower|dripping|didn't stop|did not stop)\\b"), has(text, "\\b(?:water|flow|leak\\w*|dripping|pouring)\\b"), ["shutoff", "check_flow"].contains(session.state.phase) { return "still_broken" }
        if has(text, "\\b(?:not yet|haven't tried|have not tried|will try)\\b") { return "acknowledge" }
        return nil
    }
    static func choices(_ s: Session) -> [Choice] {
        switch s.state.phase {
        case "start": return [Choice(id: "urgent", label: "Water is leaking")]
        case "safety_check": return [Choice(id: "yes", label: "Clear and dry"), Choice(id: "no", label: "Unsafe / unsure")]
        case "locate_valve": return [Choice(id: "yes", label: "Found it"), Choice(id: "no", label: "Can't find it")]
        case "confirm_valve": return [Choice(id: "yes", label: "Exact match"), Choice(id: "no", label: "Different / unsure")]
        case "shutoff": return [Choice(id: "done", label: "Done"), Choice(id: "human", label: "Can't do it safely")]
        case "check_flow": return [Choice(id: "fixed", label: "Water stopped"), Choice(id: "still_broken", label: "Still flowing")]
        case "contained", "handover": return []
        default: return []
        }
    }
    static func stopped(_ text: String) -> Bool {
        if has(text, "\\b(?:still|slower|not stopped|hasn't stopped|has not stopped|didn't stop|did not stop)\\b") { return false }
        return has(text, "\\b(?:water|flow|leak\\w*)\\b.*\\b(?:stopped|no longer|isn't (?:flowing|leaking)|is not (?:flowing|leaking))\\b")
    }
    static func safeRoute(_ text: String) -> Bool {
        has(text, "\\bdry\\b") && has(text, "\\b(?:away from|clear of|no (?:sockets?|plugs?|electri\\w*|appliances?))\\b") && !electricalDanger(text) && !has(text, "\\b(?:not dry|unsure|can't tell|cannot tell)\\b")
    }
    static func apply(pack: Pack, session: Session, text: String, proposed: String, explicit: Bool) -> (Session, String) {
        var next = session; let phase = session.state.phase
        var label = guardIntent(text, session: session) ?? proposed
        if !OfflineFlow.labels.contains(label) { label = "clarify" }
        let danger = phase == "urgent" || SafetyPolicy.urgent(text) || electricalDanger(text)
        var target = phase
        var custom: Reply?
        if danger { target = "urgent"; label = "urgent" }
        else if label == "human" { target = "handover" }
        else if label == "repeat" { custom = session.guidance }
        else if ["greeting", "acknowledge", "echo", "goodbye"].contains(label) {
            custom = Reply(kind: "question", message: label == "goodbye" ? "Your report is saved here. Support has not received it." : "Take your time. Continue only if you can do so safely.", quickReplies: [], sourceIds: ["water.safety"])
        } else {
            switch phase {
            case "start":
                if ["urgent", "done"].contains(label), has(text, "\\b(?:water|leak\\w*|flood\\w*|pouring)\\b") { target = "safety_check" }
            case "safety_check":
                if label == "yes" && (explicit || safeRoute(text)) { target = "locate_valve" }
                else if label == "no" || label == "urgent" { target = "handover" }
            case "locate_valve":
                if label == "yes" { target = "confirm_valve" }
                else if label == "no" { target = "handover" }
            case "confirm_valve":
                // Physical operation requires a deliberate confirmation, never
                // a model's inferred yes from an uncertain equipment description.
                if label == "yes" && explicit { target = "shutoff" }
                else if label == "no" { target = "handover" }
            case "shutoff":
                if label == "done" { target = "check_flow" }
                else if ["fixed", "yes"].contains(label) && stopped(text) { target = "contained" }
                else if ["still_broken", "no"].contains(label) { target = "handover" }
            case "check_flow":
                if ["fixed", "yes"].contains(label) && (explicit || stopped(text)) { target = "contained" }
                else if ["still_broken", "no"].contains(label) { target = "handover" }
            default: break
            }
        }
        let hasSafety = session.state.outcomes.contains { $0.stepId == "safety_check" && $0.outcome == "yes" }
        let hasMatch = session.state.outcomes.contains { $0.stepId == "confirm_valve" && $0.outcome == "yes" }
        if target == "shutoff" && !(hasSafety && phase == "confirm_valve" && explicit && label == "yes") { target = "handover" }
        if ["check_flow", "contained"].contains(target) && !(hasSafety && hasMatch) { target = "handover" }
        if target == "shutoff" && session.state.attemptedStepIds.contains("valve_close") { target = "handover" }
        next.messages.append(ChatMessage(role: "guest", text: text))
        var reply: Reply
        if let custom { reply = custom }
        else if target == phase && !["urgent", "handover", "contained"].contains(target) {
            label = "clarify"
            reply = Reply(kind: "question", message: phase == "confirm_valve" ? "Use Exact match only if the label and appearance match the saved demo reference. Otherwise stop." : "I couldn't confirm that safely. Please choose the matching option below.", quickReplies: [], sourceIds: phase == "confirm_valve" ? ["water.location"] : ["water.safety"])
        } else {
            next.state.phase = target
            reply = pack.replies[target]!
            if target != phase { next.state.outcomes.append(Outcome(stepId: phase, outcome: label)) }
            if target == "shutoff" { next.state.attemptedStepIds.append("valve_close") }
            next.guidance = reply
        }
        next.reply = reply; next.messages.append(ChatMessage(role: "assistant", text: reply.message))
        if next.state.phase != "start" && next.requests.isEmpty { next.requests.append(PendingRequest(id: next.id, phase: next.state.phase)) }
        if !next.requests.isEmpty { next.requests[0].phase = next.state.phase; next.requests[0].updatedAt = Date() }
        return (next, label)
    }
}
