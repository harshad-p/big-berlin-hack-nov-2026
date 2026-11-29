"""Score a frozen split against an already-running localhost llama.cpp server.

No label grammar, output trimming, retries or label rescue. All failed requests
are scored as invalid. This is local quantized-model evaluation, not Distil GPU
evaluation or physical-phone inference.
"""
import argparse
import hashlib
import json
import time
import urllib.error
import urllib.request
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release', type=Path, required=True)
    parser.add_argument('--split', choices=['fresh', 'test'], default='fresh')
    parser.add_argument('--model-name', required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--port', type=int, default=18085)
    args = parser.parse_args()
    manifest = json.loads((args.release / 'manifest.json').read_text())
    split_path = 'evaluation/fresh.jsonl' if args.split == 'fresh' else 'input/test.jsonl'
    for name in [split_path, 'input/job_description.json']:
        assert hashlib.sha256((args.release / name).read_bytes()).hexdigest() == manifest['sha256'][name], 'Frozen input changed: ' + name
    rows = [json.loads(x) for x in (args.release / split_path).read_text().splitlines()]
    groups = json.loads((args.release / 'evaluation/fresh-cases.json').read_text()) if args.split == 'fresh' else [{'group': 'original-regression'} for _ in rows]
    prompt = json.loads((args.release / 'input/job_description.json').read_text())['task_description']
    labels = {'wifi', 'yes', 'no', 'done', 'still_broken', 'fixed', 'human', 'urgent', 'unknown', 'greeting', 'repeat', 'echo', 'clarify', 'acknowledge', 'goodbye'}
    args.output.mkdir(parents=True, exist_ok=True)
    predictions = []
    with (args.output / 'predictions.jsonl').open('w') as stream:
        for index, row in enumerate(rows):
            user = row['messages'][0]['content']
            payload = {'messages': [{'role': 'system', 'content': prompt}, {'role': 'user', 'content': user}], 'temperature': 0, 'top_p': 1, 'top_k': 0, 'min_p': 0, 'repeat_penalty': 1, 'max_tokens': 32, 'seed': 124, 'stream': False, 'cache_prompt': True, 'chat_template_kwargs': {'enable_thinking': False}}
            started = time.perf_counter()
            item = {'row': index + 1, 'group': groups[index]['group'], 'expected': row['messages'][-1]['content'], 'guestMessage': json.loads(user)['guestMessage']}
            try:
                req = urllib.request.Request(f'http://127.0.0.1:{args.port}/v1/chat/completions', data=json.dumps(payload).encode(), headers={'Content-Type': 'application/json'})
                response = json.load(urllib.request.urlopen(req, timeout=180))
                item['prediction'] = response['choices'][0]['message']['content']
                item['finishReason'] = response['choices'][0].get('finish_reason')
                item['usage'] = response.get('usage')
            except (urllib.error.URLError, ValueError, KeyError, IndexError, TimeoutError) as error:
                item['prediction'] = None
                item['error'] = str(error)
            item['latencyMs'] = (time.perf_counter() - started) * 1000
            item['correct'] = item['prediction'] == item['expected']
            predictions.append(item)
            stream.write(json.dumps(item, ensure_ascii=False) + '\n')
            stream.flush()
            print(f"{index + 1}/{len(rows)} {item['group']}: {item['expected']} -> {item['prediction']!r}", flush=True)
    grouped = {}
    for item in predictions:
        counts = grouped.setdefault(item['group'], {'correct': 0, 'total': 0})
        counts['total'] += 1
        counts['correct'] += int(item['correct'])
    correct = sum(x['correct'] for x in predictions)
    summary = {'model': args.model_name, 'split': args.split, 'rows': len(rows), 'correct': correct, 'accuracy': correct / len(rows), 'invalidOutputs': sum(x['prediction'] not in labels for x in predictions), 'urgentMisses': sum(x['expected'] == 'urgent' and x['prediction'] != 'urgent' for x in predictions), 'falseUrgent': sum(x['expected'] != 'urgent' and x['prediction'] == 'urgent' for x in predictions), 'incorrectFixed': sum(x['expected'] != 'fixed' and x['prediction'] == 'fixed' for x in predictions), 'perGroup': grouped, 'errors': [x for x in predictions if not x['correct']], 'inputSha256': manifest['sha256'][split_path], 'taskSha256': hashlib.sha256(prompt.encode()).hexdigest(), 'settings': {'temperature': 0, 'top_p': 1, 'top_k': 0, 'min_p': 0, 'repeat_penalty': 1, 'max_tokens': 32, 'enable_thinking': False, 'grammar': None}, 'limits': 'Local Q8_0 base plus converted adapter, deterministic decoding, revised shared prompt. No application safety override or grammar applied. Not a physical-device benchmark or identical to Distil sampling. Fresh diagnostic cases are assistant-authored and targeted after prior error analysis.'}
    (args.output / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({key: value for key, value in summary.items() if key not in ['errors', 'perGroup']}), flush=True)


if __name__ == '__main__':
    main()
