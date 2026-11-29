# Natural hot-water replies

Separate Qwen3-1.7B supervised task: write a short natural reply from authoritative application-approved action/meaning and guest context. Does not choose physical actions. 312 authored train /39 test /39 frozen local fresh, bounded paraphrases with template-related contexts; not independent ground truth. No reuse/modification of the original observation task held-out cases. Inputs only uploaded; local fresh excluded. No teacher synthesis or RLVR.

Build: `python3 -B prepare.py`. Run: `../runs/hot-water-natural-001/`. Actual trained-model evaluation and conversion remain pending.
