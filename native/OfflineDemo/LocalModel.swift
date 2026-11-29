import Foundation
import CryptoKit

struct ModelResult { var label: String; var loadMs: Double; var inferenceMs: Double; var adapterApplied: Bool }
enum LocalModel {
    static func verify(pack: Pack, bundle: Bundle = .main) throws {
        guard pack.schema == 1, ["demo-wifi-2", "demo-water-1"].contains(pack.knowledgeVersion), pack.modelId == "8f425d8c-2beb-4658-bc4b-8acec30c3e6b" else { throw DemoError.invalidPack }
        for asset in pack.assets.values {
            guard let url = bundle.url(forResource: asset.fileName, withExtension: nil) else { throw DemoError.missingAsset }
            let handle = try FileHandle(forReadingFrom: url); defer { try? handle.close() }
            var digest = SHA256(); var bytes = 0
            while let data = try handle.read(upToCount: 1024 * 1024), !data.isEmpty { digest.update(data: data); bytes += data.count }
            guard bytes == asset.bytes, digest.finalize().map({ String(format: "%02x", $0) }).joined() == asset.sha256 else { throw DemoError.invalidPack }
        }
    }
    static func classify(pack: Pack, session: Session, text: String) throws -> ModelResult {
        guard let model = Bundle.main.path(forResource: "Probe", ofType: "gguf"), let adapter = Bundle.main.path(forResource: "TrainedAdapter", ofType: "gguf") else { throw DemoError.missingAsset }
        let encoder = JSONEncoder(); encoder.outputFormatting = [.withoutEscapingSlashes]
        func quote(_ value: String) throws -> String { String(decoding: try encoder.encode(value), as: UTF8.self) }
        let attempts = String(decoding: try encoder.encode(session.state.attemptedStepIds), as: UTF8.self)
        let outcomes = try session.state.outcomes.map { "{\"stepId\":\(try quote($0.stepId)),\"outcome\":\(try quote($0.outcome))}" }.joined(separator: ",")
        // Match the field order of the trained input contract. A sorted-key
        // dictionary changed token order and was unstable in transfer checks.
        let serialized = try "{\"knowledgeVersion\":\(quote(pack.knowledgeVersion)),\"state\":{\"phase\":\(quote(session.state.phase)),\"attemptedStepIds\":\(attempts),\"outcomes\":[\(outcomes)]},\"lastAssistantMessage\":\(quote(session.reply.message)),\"guestMessage\":\(quote(text))}"
        // Prevent guest-supplied ChatML delimiters from becoming special tokens.
        let input = serialized.replacingOccurrences(of: "<|", with: "<\\u007c")
        let result = ramu_probe(model, adapter, pack.taskDescription, input, 99)
        defer { ramu_probe_free(result) }
        guard result.error == nil, result.adapter_applied == 1, let pointer = result.output else { throw DemoError.modelUnavailable }
        let label = String(cString: pointer)
        guard OfflineFlow.labels.contains(label) else { throw DemoError.modelUnavailable }
        return ModelResult(label: label, loadMs: result.load_ms, inferenceMs: result.prompt_ms + result.generation_ms, adapterApplied: true)
    }
}
