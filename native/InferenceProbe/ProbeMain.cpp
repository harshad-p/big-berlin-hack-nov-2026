#include "ProbeCore.h"
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>
static std::string read(const char * path) { std::ifstream file(path); std::stringstream buffer; buffer << file.rdbuf(); return buffer.str(); }
int main(int argc, char ** argv) {
    if (argc != 5) { std::cerr << "Usage: probe MODEL ADAPTER_OR_EMPTY SYSTEM_TEXT USER_JSON\n"; return 2; }
    auto system = read(argv[3]), input = read(argv[4]);
    const auto result = ramu_probe(argv[1], argv[2], system.c_str(), input.c_str(), 0);
    std::cout << "{\"output\":" << std::quoted(result.output ? result.output : "")
              << ",\"error\":" << std::quoted(result.error ? result.error : "")
              << ",\"loadMs\":" << result.load_ms << ",\"promptMs\":" << result.prompt_ms
              << ",\"generationMs\":" << result.generation_ms << ",\"promptTokens\":" << result.prompt_tokens
              << ",\"generatedTokens\":" << result.generated_tokens
              << ",\"maxObservedFootprintBytes\":" << result.max_observed_footprint_bytes
              << ",\"adapterApplied\":" << (result.adapter_applied ? "true" : "false") << "}\n";
    const bool failed = result.error != nullptr;
    ramu_probe_free(result);
    return failed ? 1 : 0;
}
