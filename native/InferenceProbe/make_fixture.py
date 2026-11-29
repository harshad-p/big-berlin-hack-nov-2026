"""Create a synthetic standard PEFT LoRA for conversion/runtime checks only.

This is not a trained Distil model and carries no task-performance evidence.
"""
import argparse
import json
from pathlib import Path

import torch
from safetensors.torch import save_file

parser = argparse.ArgumentParser()
parser.add_argument("--base-config", type=Path, required=True)
parser.add_argument("--output", type=Path, required=True)
args = parser.parse_args()
config = json.loads(args.base_config.read_text())
assert config["model_type"] == "qwen3"
hidden = config["hidden_size"]
head_dim = config["head_dim"]
query = config["num_attention_heads"] * head_dim
kv = config["num_key_value_heads"] * head_dim
intermediate = config["intermediate_size"]
modules = {
    "self_attn.q_proj": (hidden, query),
    "self_attn.k_proj": (hidden, kv),
    "self_attn.v_proj": (hidden, kv),
    "self_attn.o_proj": (query, hidden),
    "mlp.gate_proj": (hidden, intermediate),
    "mlp.up_proj": (hidden, intermediate),
    "mlp.down_proj": (intermediate, hidden),
}
rank = 64
torch.manual_seed(42)
tensors = {}
for layer in range(config["num_hidden_layers"]):
    for module, (inputs, outputs) in modules.items():
        prefix = f"base_model.model.model.layers.{layer}.{module}"
        tensors[f"{prefix}.lora_A.weight"] = (torch.randn(rank, inputs) * 0.001).half()
        tensors[f"{prefix}.lora_B.weight"] = (torch.randn(outputs, rank) * 0.001).half()
args.output.mkdir(parents=True, exist_ok=True)
save_file(tensors, str(args.output / "adapter_model.safetensors"), metadata={"format": "pt"})
(args.output / "adapter_config.json").write_text(json.dumps({
    "base_model_name_or_path": "Qwen/Qwen3-0.6B", "peft_type": "LORA", "task_type": "CAUSAL_LM",
    "r": rank, "lora_alpha": rank, "lora_dropout": 0.0, "bias": "none",
    "target_modules": [module.rsplit(".", 1)[-1] for module in modules],
    "use_dora": False, "use_rslora": False, "inference_mode": True,
}, indent=2) + "\n")
print(json.dumps({"synthetic": True, "trained": False, "rank": rank,
                  "layers": config["num_hidden_layers"], "tensors": len(tensors),
                  "parameters": sum(t.numel() for t in tensors.values())}))
