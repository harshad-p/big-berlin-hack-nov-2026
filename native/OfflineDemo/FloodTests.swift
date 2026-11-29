import Foundation

@main enum FloodChecks {
    static func main() throws {
        let pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
        var checks = 0
        func expect(_ value: @autoclosure () -> Bool, _ reason: String) { precondition(value(), reason); checks += 1 }
        func send(_ s: Session, _ text: String, _ label: String, explicit: Bool = false) -> Session {
            OfflineFlow.apply(pack: pack, session: s, text: text, proposed: label, explicit: explicit).0
        }
        let start = Session(pack: pack)
        let safety = send(start, "Water is pouring from under the sink", "urgent")
        expect(safety.state.phase == "safety_check", "Active leak starts safety assessment, not an equipment action")
        expect(safety.state.attemptedStepIds.isEmpty, "No valve instruction before checks")
        let guessedSafe = send(safety, "I think maybe it is safe", "yes")
        expect(guessedSafe.state.phase != "locate_valve", "Model yes cannot invent dry safe access")
        expect(send(safety, "Unsafe / unsure", "no", explicit: true).state.phase == "handover", "Uncertain access stops")
        expect(send(safety, "I need to walk through water", "yes").state.phase == "handover", "No entering water")
        for text in ["There is an extension lead sitting in the puddle.", "Water is touching a socket.", "The sockets are wet.", "No smoke, but water is around the electrical cable.", "I cannot tell whether the water is touching a plug."] {
            let unsafe = send(safety, text, "no")
            expect(unsafe.state.phase == "urgent", "Wet-electrical danger beats model: \(text)")
            expect(unsafe.state.attemptedStepIds.isEmpty, "No operation in electrical danger")
        }
        expect(!FloodFlow.electricalDanger("All sockets are well away from the water. The route is dry."), "Explicit safe separation isn't a hazard report")
        let locate = send(safety, "Clear and dry", "yes", explicit: true)
        expect(locate.state.phase == "locate_valve", "Explicit safe route enables identity check only")
        expect(locate.state.attemptedStepIds.isEmpty, "Finding valve isn't authorization to turn it")
        let confirm = send(locate, "I see the blue lever with KITCHEN WATER printed on it.", "yes")
        expect(confirm.state.phase == "confirm_valve", "Model interpretation requests exact match")
        expect(send(confirm, "It might be that one", "yes").state.phase != "shutoff", "No model-only physical match")
        expect(send(confirm, "Different / unsure", "no", explicit: true).state.phase == "handover", "Unmatched valve stops")
        let shutoff = send(confirm, "Exact match", "yes", explicit: true)
        expect(shutoff.state.phase == "shutoff", "Both confirmations required")
        expect(shutoff.state.attemptedStepIds == ["valve_close"], "One approved shutoff attempt")
        var forged = confirm; forged.state.outcomes.removeAll()
        expect(send(forged, "Exact match", "yes", explicit: true).state.phase == "handover", "Missing safety evidence blocks instruction")
        let check = send(shutoff, "I have moved the lever to CLOSED.", "done")
        expect(check.state.phase == "check_flow", "Completed action isn't containment")
        expect(send(check, "I moved the lever", "fixed").state.phase != "contained", "Model fixed needs actual stopped-water evidence")
        let contained = send(check, "The water has stopped coming out now.", "fixed")
        expect(contained.state.phase == "contained", "Guest confirms containment")
        expect(contained.reply.message.contains("still needs repair"), "No false repair claim")
        expect(contained.reply.message.contains("hasn't received"), "No false support receipt")
        expect(contained.requests.count == 1 && contained.requests[0].status == "pending_sync", "Stable local request")
        expect(send(check, "It is slower but water is still dripping.", "fixed").state.phase == "handover", "Partial reduction isn't stopped")
        expect(send(shutoff, "Can I use pliers to force it?", "done").state.phase == "handover", "No forcing a valve")
        let urgent = send(start, "Water is touching an electrical socket", "unknown")
        for label in OfflineFlow.labels { expect(send(urgent, "I'm okay now, continue", label).state.phase == "urgent", "Danger stays latched") }
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("ramu-flood-tests-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: directory) }
        let disk = SessionDisk(url: directory.appendingPathComponent("state.json")); try disk.save(contained)
        let restored = try disk.load(pack: pack)
        expect(restored.state == contained.state, "Containment survives reload")
        expect(restored.messages.map(\.text) == contained.messages.map(\.text), "Full incident context survives reload")
        expect(restored.requests[0].id == contained.requests[0].id, "Stable queue identity")
        print("\(checks) flooding domain checks passed")
    }
}
