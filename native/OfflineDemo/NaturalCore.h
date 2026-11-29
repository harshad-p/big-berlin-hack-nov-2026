#pragma once
#include "../InferenceProbe/ProbeCore.h"
#ifdef __cplusplus
extern "C" {
#endif
RamuProbeResult ramu_infer(const char * model_path, const char * adapter_path, const char * system, const char * input, const char * grammar, int32_t max_tokens);
RamuProbeResult ramu_generate(const char * model_path, const char * system, const char * input, const char * grammar, int32_t max_tokens);
#ifdef __cplusplus
}
#endif
