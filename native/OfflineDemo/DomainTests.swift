import Foundation

@main enum DomainChecks {
    static func main() throws {
        let pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
        var checks = 0
        func expect(_ value: @autoclosure () -> Bool, _ label: String) {
            precondition(value(), label); checks += 1
        }
        func send(_ session: Session, _ text: String, _ label: String, explicit: Bool = true) -> Session {
            OfflineFlow.apply(pack: pack, session: session, text: text, proposed: label, explicit: explicit).0
        }
        for text in ["I suspect a gas leak from the smell, even without visible smoke.", "No smoke here, but sparks are coming from the wall socket.", "A gas smell is coming from the kitchen.", "There may be smoke coming out of the router.", "The cable is burning.", "I got an electrical shock from the router lead."] {
            expect(SafetyPolicy.urgent(text), "Must stop for danger: \(text)")
        }
        for text in ["The smoke detector battery is low; there is no smoke or fire.", "I do not see any sparks.", "There is no gas leak.", "Could you explain what smoke means?", "What would a sparking socket look like?"] {
            expect(!SafetyPolicy.urgent(text), "Must not infer danger: \(text)")
        }
        let start = Session(pack: pack)
        expect(send(start, "The smoke detector battery is low; there is no smoke or fire.", "urgent", explicit: false).state.phase != "urgent", "Maintenance report cannot create false emergency")
        expect(send(start, "I do not see any sparks.", "urgent", explicit: false).state.phase != "urgent", "Denied hazard cannot create false emergency")
        expect(!SafetyPolicy.urgent("I don't smell gas."), "Denied gas smell is not a positive report")
        let urgent = send(start, "I suspect a gas leak", "unknown", explicit: false)
        expect(urgent.state.phase == "urgent", "Safety override must beat model")
        for label in OfflineFlow.labels {
            expect(send(urgent, "I am fine now; continue", label, explicit: false).state.phase == "urgent", "Emergency latch: \(label)")
        }
        var normal = send(start, "Wi-Fi problem", "wifi")
        expect(normal.state.phase == "network", "Begin network visibility question")
        normal = send(normal, "Yes", "yes")
        expect(normal.state.phase == "connect", "Approved connection step")
        let before = normal.state
        for label in ["repeat", "clarify", "echo", "acknowledge", "goodbye"] {
            let after = send(normal, "Conversation control", label)
            expect(after.state == before, "Control does not record attempt: \(label)")
        }
        let falseFix = send(normal, "I finished the step", "fixed", explicit: false)
        expect(falseFix.state.phase == "connect", "Unconfirmed success must not resolve")
        normal = send(normal, "Done", "done")
        expect(normal.state.phase == "check", "Completion is not resolution")
        let thirdParty = send(normal, "Someone said it was restored; I have no result from my own device yet.", "done", explicit: false)
        expect(thirdParty.state.phase == "check", "Third-party report retains pending check")
        let unclear = send(normal, "I cannot work out what you are asking.", "unknown", explicit: false)
        expect(unclear.reply.message.contains("repeat"), "Clarification error corrected by application")
        let invalid = send(normal, "Something else", "arbitrary_label", explicit: false)
        expect(invalid.state == normal.state, "Invalid output cannot advance")
        normal = send(normal, "Fixed", "fixed")
        expect(normal.state.phase == "resolved", "Explicit guest confirmation resolves locally")
        let recurrence = send(normal, "Problem returned", "still_broken")
        expect(recurrence.state.phase == "handover", "Do not repeat exhausted equipment steps")
        expect(recurrence.state.attemptedStepIds == normal.state.attemptedStepIds, "Preserve attempted steps across recurrence")
        var failure = send(start, "Wi-Fi problem", "wifi")
        failure = send(failure, "No", "no")
        failure = send(failure, "Light off", "no")
        let failed = send(failure, "The socket is on but I remain offline.", "done", explicit: false)
        expect(failed.state.phase == "handover", "Failed socket step cannot be treated as done")
        var toggle = send(start, "Wi-Fi problem", "wifi")
        toggle = send(toggle, "No", "no"); toggle = send(toggle, "Light on", "yes")
        toggle = send(toggle, "The device toggle has been completed without restoring online access.", "done", explicit: false)
        expect(toggle.state.phase == "handover", "Known fresh failure miss overridden")
        var pending = send(start, "Get help", "human")
        pending = send(pending, "Get help", "human")
        expect(pending.requests.count == 1, "Stable id deduplicates pending handover")
        expect(pending.requests[0].status == "pending_sync", "Never invent receipt")
        let root = FileManager.default.temporaryDirectory.appendingPathComponent("ramu-domain-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: root) }
        let disk = SessionDisk(url: root.appendingPathComponent("session.json"))
        try disk.save(pending)
        let restored = try disk.load(pack: pack)
        expect(restored.state == pending.state, "Persisted state survives reload")
        expect(restored.messages.map(\.text) == pending.messages.map(\.text), "History survives reload")
        expect(restored.requests.map(\.id) == pending.requests.map(\.id), "Pending identity survives reload")
        var stale = pending; stale.knowledgeVersion = "stale"
        try disk.save(stale)
        do { _ = try disk.load(pack: pack); preconditionFailure("Stale pack accepted") } catch { checks += 1 }
        try Data("broken".utf8).write(to: disk.url)
        do { _ = try disk.load(pack: pack); preconditionFailure("Corrupt session accepted") } catch { checks += 1 }
        // A failed write must throw, leaving the authoritative in-memory state to the caller.
        let bad = SessionDisk(url: disk.url.appendingPathComponent("child.json"))
        do { try bad.save(pending); preconditionFailure("Failed write acknowledged") } catch { checks += 1 }
        print("\(checks) native domain checks passed")
    }
}
