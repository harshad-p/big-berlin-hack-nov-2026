#include "ProbeCore.h"
#include <llama/llama.h>
#include <mach/mach.h>
#include <algorithm>
#include <chrono>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <mutex>
#include <stdexcept>
#include <string>
#include <vector>

using Clock = std::chrono::steady_clock;
static double elapsed(Clock::time_point start) {
    return std::chrono::duration<double, std::milli>(Clock::now() - start).count();
}
static uint64_t footprint() {
    task_vm_info_data_t info{};
    mach_msg_type_number_t size = TASK_VM_INFO_COUNT;
    return task_info(mach_task_self(), TASK_VM_INFO, reinterpret_cast<task_info_t>(&info), &size) == KERN_SUCCESS ? info.phys_footprint : 0;
}
extern "C" RamuProbeResult ramu_probe(const char * model_path, const char * adapter_path,
                                      const char * system_prompt, const char * user_input, int32_t gpu_layers) {
    static std::mutex lock;
    std::lock_guard<std::mutex> guard(lock);
    static std::once_flag initialized;
    std::call_once(initialized, [] { llama_backend_init(); });
    RamuProbeResult result{};
    auto observe = [&] { result.max_observed_footprint_bytes = std::max(result.max_observed_footprint_bytes, footprint()); };
    try {
        observe();
        auto started = Clock::now();
        auto model_params = llama_model_default_params();
        model_params.n_gpu_layers = gpu_layers;
        ggml_backend_dev_t cpu_only[] = { nullptr };
        if (gpu_layers == 0) model_params.devices = cpu_only;
        std::unique_ptr<llama_model, decltype(&llama_model_free)> model(llama_model_load_from_file(model_path, model_params), llama_model_free);
        if (!model) throw std::runtime_error("Model loading failed");
        auto context_params = llama_context_default_params();
        context_params.n_ctx = 4096;
        context_params.n_batch = 256;
        context_params.n_ubatch = 128;
        context_params.n_threads = 4;
        context_params.n_threads_batch = 4;
        std::unique_ptr<llama_context, decltype(&llama_free)> ctx(llama_init_from_model(model.get(), context_params), llama_free);
        if (!ctx) throw std::runtime_error("Inference context allocation failed");
        // An adapter belongs to its model. The model frees it after the context.
        if (adapter_path && std::strlen(adapter_path)) {
            auto adapter = llama_adapter_lora_init(model.get(), adapter_path);
            if (!adapter) throw std::runtime_error("Adapter loading failed");
            float scale = 1.0f;
            if (llama_set_adapters_lora(ctx.get(), &adapter, 1, &scale) != 0) throw std::runtime_error("Applying adapter failed");
            result.adapter_applied = 1;
        }
        result.load_ms = elapsed(started);
        observe();
        // Qwen3's documented non-thinking ChatML prefix. This template must be
        // checked again against the exported tokenizer before trained deployment.
        const std::string prompt = std::string("<|im_start|>system\n") + system_prompt + "<|im_end|>\n<|im_start|>user\n" + user_input + "<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n";
        const auto vocab = llama_model_get_vocab(model.get());
        std::vector<llama_token> tokens(prompt.size() + 16);
        const int32_t count = llama_tokenize(vocab, prompt.c_str(), static_cast<int32_t>(prompt.size()), tokens.data(), static_cast<int32_t>(tokens.size()), false, true);
        if (count <= 0 || count + 16 >= 4096) throw std::runtime_error("Prompt exceeds probe context capacity");
        result.prompt_tokens = count;
        started = Clock::now();
        for (int32_t offset = 0; offset < count; offset += 256) {
            auto batch = llama_batch_get_one(tokens.data() + offset, std::min<int32_t>(256, count - offset));
            if (llama_decode(ctx.get(), batch) != 0) throw std::runtime_error("Prompt decoding failed");
            observe();
        }
        result.prompt_ms = elapsed(started);
        std::unique_ptr<llama_sampler, decltype(&llama_sampler_free)> sampler(llama_sampler_chain_init(llama_sampler_chain_default_params()), llama_sampler_free);
        const char * grammar = "root ::= \"wifi\" | \"yes\" | \"no\" | \"done\" | \"still_broken\" | \"fixed\" | \"human\" | \"urgent\" | \"unknown\" | \"greeting\" | \"repeat\" | \"echo\" | \"clarify\" | \"acknowledge\" | \"goodbye\"";
        auto grammar_sampler = llama_sampler_init_grammar(vocab, grammar, "root");
        if (!sampler || !grammar_sampler) throw std::runtime_error("Sampler setup failed");
        llama_sampler_chain_add(sampler.get(), grammar_sampler);
        llama_sampler_chain_add(sampler.get(), llama_sampler_init_greedy());
        std::string output;
        started = Clock::now();
        bool ended = false;
        for (int i = 0; i < 16; ++i) {
            llama_token token = llama_sampler_sample(sampler.get(), ctx.get(), -1);
            if (llama_vocab_is_eog(vocab, token)) { ended = true; break; }
            char buffer[128];
            const int32_t length = llama_token_to_piece(vocab, token, buffer, sizeof(buffer), 0, false);
            if (length < 0) throw std::runtime_error("Token rendering failed");
            output.append(buffer, length);
            result.generated_tokens++;
            auto batch = llama_batch_get_one(&token, 1);
            if (llama_decode(ctx.get(), batch) != 0) throw std::runtime_error("Reply decoding failed");
            observe();
        }
        if (!ended) throw std::runtime_error("Probe reached output limit before completion");
        result.generation_ms = elapsed(started);
        result.output = strdup(output.c_str());
    } catch (const std::exception & error) {
        result.error = strdup(error.what());
    }
    return result;
}
extern "C" void ramu_probe_free(RamuProbeResult result) {
    free(result.output); free(result.error);
}
