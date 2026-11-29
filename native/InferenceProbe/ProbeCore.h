#pragma once
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
typedef struct {
    char * output;
    char * error;
    double load_ms;
    double prompt_ms;
    double generation_ms;
    uint64_t max_observed_footprint_bytes;
    int32_t prompt_tokens;
    int32_t generated_tokens;
    int32_t adapter_applied;
} RamuProbeResult;
RamuProbeResult ramu_probe(const char * model_path, const char * adapter_path,
                          const char * system_prompt, const char * user_input, int32_t gpu_layers);
void ramu_probe_free(RamuProbeResult result);
#ifdef __cplusplus
}
#endif
