#include "NaturalCore.h"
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
using Timer = std::chrono::steady_clock;
static double ms(Timer::time_point s) { return std::chrono::duration<double,std::milli>(Timer::now()-s).count(); }
static uint64_t memoryBytes() { task_vm_info_data_t i{}; mach_msg_type_number_t n=TASK_VM_INFO_COUNT; return task_info(mach_task_self(),TASK_VM_INFO,reinterpret_cast<task_info_t>(&i),&n)==KERN_SUCCESS?i.phys_footprint:0; }
extern "C" RamuProbeResult ramu_infer(const char *path,const char *adapterPath,const char *system,const char *input,const char *grammar,int32_t limit) {
    static std::mutex mutex; std::lock_guard<std::mutex> guard(mutex);
    static std::once_flag once; std::call_once(once,[]{llama_backend_init();});
    static std::unique_ptr<llama_model,decltype(&llama_model_free)> model(nullptr,llama_model_free);
    static std::unique_ptr<llama_context,decltype(&llama_free)> ctx(nullptr,llama_free);
    static std::string loaded;
    RamuProbeResult r{}; auto sample=[&]{r.max_observed_footprint_bytes=std::max(r.max_observed_footprint_bytes,memoryBytes());};
    try {
        if(limit<1||limit>256) throw std::runtime_error("Invalid generation budget");
        auto s=Timer::now();sample();
        const std::string key=std::string(path)+"|"+(adapterPath?adapterPath:"");
        if(loaded!=key||!ctx) {
            ctx.reset();model.reset();loaded.clear();
            auto p=llama_model_default_params();p.n_gpu_layers=99;
            model.reset(llama_model_load_from_file(path,p));if(!model) throw std::runtime_error("Model loading failed");
            auto c=llama_context_default_params();c.n_ctx=3072;c.n_batch=256;c.n_ubatch=128;c.n_threads=4;c.n_threads_batch=4;
            ctx.reset(llama_init_from_model(model.get(),c));if(!ctx) throw std::runtime_error("Context allocation failed");
            if(adapterPath&&strlen(adapterPath)) {
                auto adapter=llama_adapter_lora_init(model.get(),adapterPath);if(!adapter) throw std::runtime_error("Trained adapter loading failed");
                float scale=1.0f;if(llama_set_adapters_lora(ctx.get(),&adapter,1,&scale)!=0) throw std::runtime_error("Trained adapter application failed");
            }
        }
        loaded=key;
        r.adapter_applied=adapterPath&&strlen(adapterPath)?1:0;
        llama_memory_clear(llama_get_memory(ctx.get()),true);
        r.load_ms=ms(s);sample();
        const std::string prompt=std::string("<|im_start|>system\n")+system+"<|im_end|>\n<|im_start|>user\n"+input+"<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n";
        auto vocab=llama_model_get_vocab(model.get());std::vector<llama_token> tokens(prompt.size()+16);
        int n=llama_tokenize(vocab,prompt.c_str(),(int)prompt.size(),tokens.data(),(int)tokens.size(),false,true);
        if(n<=0||n+limit>=3072) throw std::runtime_error("Conversation exceeds context budget");r.prompt_tokens=n;s=Timer::now();
        for(int offset=0;offset<n;offset+=256) {auto b=llama_batch_get_one(tokens.data()+offset,std::min(256,n-offset));if(llama_decode(ctx.get(),b)!=0) throw std::runtime_error("Prompt decoding failed");sample();}
        r.prompt_ms=ms(s);
        std::unique_ptr<llama_sampler,decltype(&llama_sampler_free)> sampler(llama_sampler_chain_init(llama_sampler_chain_default_params()),llama_sampler_free);
        if(grammar&&strlen(grammar)) {auto g=llama_sampler_init_grammar(vocab,grammar,"root");if(!g) throw std::runtime_error("Grammar setup failed");llama_sampler_chain_add(sampler.get(),g);}
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_k(20));llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_p(0.8f,1));
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_temp(0.7f));llama_sampler_chain_add(sampler.get(),llama_sampler_init_dist(124));
        std::string output;bool ended=false;s=Timer::now();
        for(int j=0;j<limit;++j) {
            if(ms(s)>90000) throw std::runtime_error("Generation timed out");
            auto token=llama_sampler_sample(sampler.get(),ctx.get(),-1);if(llama_vocab_is_eog(vocab,token)){ended=true;break;}
            char buffer[256];int length=llama_token_to_piece(vocab,token,buffer,sizeof(buffer),0,false);if(length<0) throw std::runtime_error("Token rendering failed");output.append(buffer,length);++r.generated_tokens;
            auto b=llama_batch_get_one(&token,1);if(llama_decode(ctx.get(),b)!=0) throw std::runtime_error("Reply decoding failed");sample();
        }
        if(!ended) throw std::runtime_error("Incomplete generated reply");r.generation_ms=ms(s);r.output=strdup(output.c_str());
    } catch(const std::exception &e) {r.error=strdup(e.what());}
    return r;
}

extern "C" RamuProbeResult ramu_generate(const char *p,const char *s,const char *i,const char *g,int32_t l) {return ramu_infer(p,"",s,i,g,l);}
