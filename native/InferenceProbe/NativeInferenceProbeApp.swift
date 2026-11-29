import SwiftUI

struct ProbeInput: Decodable { let system: String; let input: String }

@main
struct NativeInferenceProbeApp: App {
    var body: some Scene { WindowGroup { ProbeView() } }
}

struct ProbeView: View {
    @State private var running = false
    @State private var report = "Enable airplane mode with Wi-Fi off, then run the bundled model. This is an untrained runtime probe; output is constrained to allowed labels."
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text("Native inference probe").font(.title)
                Text("Qwen3-0.6B · llama.cpp b10150").font(.subheadline)
                Button(running ? "Running…" : "Run base and synthetic adapter") {
                    running = true
                    report = "Loading the local model…"
                    Task.detached(priority: .userInitiated) {
                        let text = executeProbe()
                        await MainActor.run { report = text; running = false }
                    }
                }.disabled(running).buttonStyle(.borderedProminent)
                Text(report).font(.system(.footnote, design: .monospaced)).textSelection(.enabled)
                ShareLink("Share saved result", item: FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("last-probe.json"))
            }.padding()
        }
    }
}

private func executeProbe() -> String {
    do {
        guard let model = Bundle.main.path(forResource: "Probe", ofType: "gguf"),
              let inputURL = Bundle.main.url(forResource: "probe", withExtension: "json"),
              let adapter = Bundle.main.path(forResource: "FixtureAdapter", ofType: "gguf") else {
            return "Missing bundled model, adapter or prompt. Rebuild after preparing Artifacts."
        }
        let input = try JSONDecoder().decode(ProbeInput.self, from: Data(contentsOf: inputURL))
        var results: [[String: Any]] = []
        for (name, adapterPath) in [("base", ""), ("synthetic-rank64-adapter", adapter)] {
            let result = ramu_probe(model, adapterPath, input.system, input.input, 99)
            var item: [String: Any] = [
                "mode": name, "loadMs": result.load_ms, "promptMs": result.prompt_ms,
                "generationMs": result.generation_ms, "promptTokens": result.prompt_tokens,
                "generatedTokens": result.generated_tokens,
                "maxObservedFootprintBytes": result.max_observed_footprint_bytes,
                "adapterApplied": result.adapter_applied != 0,
                "output": result.output.map { String(cString: $0) } ?? ""
            ]
            if let error = result.error { item["error"] = String(cString: error) }
            ramu_probe_free(result)
            results.append(item)
        }
        var hardware = utsname(); uname(&hardware)
        let machine = withUnsafePointer(to: &hardware.machine) { pointer in
            pointer.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) }
        }
        #if targetEnvironment(simulator)
        let simulator = true
        #else
        let simulator = false
        #endif
        let document: [String: Any] = [
            "machine": machine, "osVersion": UIDevice.current.systemVersion, "simulator": simulator,
            "runtime": "llama.cpp b10150", "model": "Qwen3-0.6B Q8_0",
            "fixtureIsTrainedModel": false, "grammarConstrained": true,
            "memoryMetric": "Maximum sampled process footprint, not a measured OS high-water peak",
            "networkCodePresent": false, "airplaneModeRequiresManualConfirmation": true,
            "results": results
        ]
        let data = try JSONSerialization.data(withJSONObject: document, options: [.prettyPrinted, .sortedKeys])
        let destination = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("last-probe.json")
        try data.write(to: destination, options: .atomic)
        return String(decoding: data, as: UTF8.self)
    } catch { return "Probe failed: \(error.localizedDescription)" }
}
