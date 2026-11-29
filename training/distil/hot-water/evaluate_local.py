"""Evaluate frozen fresh cases against a local converted model, without grammar."""
import argparse
import hashlib
import json
import time
import urllib.request
import urllib.error
from pathlib import Path
from score import analyze


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=18088)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--model', required=True)
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    manifest = json.loads((root / 'manifest.json').read_text())
    for name in ['input/job_description.json', 'evaluation/fresh.jsonl']:
        assert hashlib.sha256((root / name).read_bytes()).hexdigest() == manifest['sha256'][name]
    expected = [json.loads(x) for x in (root / 'evaluation/fresh.jsonl').read_text().splitlines()]
    task = json.loads((root / 'input/job_description.json').read_text())['task_description']
    args.output.mkdir(parents=True, exist_ok=True)
    predictions = []
    with (args.output / 'predictions.jsonl').open('w') as stream:
        for index, row in enumerate(expected):
            body = {'messages': [{'role': 'system', 'content': task}, row['messages'][0]],
                'temperature': 0, 'top_p': 1, 'top_k': 0, 'min_p': 0, 'repeat_penalty': 1,
                'max_tokens': 192, 'chat_template_kwargs': {'enable_thinking': False},
                'cache_prompt': True, 'seed': 124, 'stream': False}
            item = {'row': index + 1}; started = time.perf_counter()
            try:
                req = urllib.request.Request(f'http://127.0.0.1:{args.port}/v1/chat/completions', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
                response = json.load(urllib.request.urlopen(req, timeout=180))
                item['prediction'] = response['choices'][0]['message']['content']
                item['finishReason'] = response['choices'][0].get('finish_reason')
                item['usage'] = response.get('usage')
            except (urllib.error.URLError, ValueError, KeyError, IndexError, TimeoutError) as error:
                item['prediction'] = None; item['error'] = str(error)
            item['latencyMs'] = (time.perf_counter() - started) * 1000
            predictions.append(item); stream.write(json.dumps(item) + '\n'); stream.flush()
            print(f"{index+1}/{len(expected)} completed", flush=True)
    result = analyze(expected, predictions, json.loads((root / 'evaluation/fresh-cases.json').read_text()))
    result.update({'model': args.model, 'inputSha256': manifest['sha256']['evaluation/fresh.jsonl'],
        'settings': {'temperature': 0, 'top_p': 1, 'top_k': 0, 'min_p': 0, 'repeat_penalty': 1, 'max_tokens': 192, 'enable_thinking': False, 'grammar': None},
        'limits': 'Assistant-authored held-out diagnosis/observation cases, one deterministic local Q8_0 pass with converted trained adapter. Not identical to platform sampling, a physical-phone benchmark or validation of electrical reset instructions.'})
    (args.output / 'summary.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({k: v for k, v in result.items() if k not in ['errors', 'perGroup']}, indent=2), flush=True)


if __name__ == '__main__':
    main()
