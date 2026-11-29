"""Strict semantic scoring for the eight-field hot-water observation task."""
import json
from pathlib import Path

FIELDS = ['intent', 'location', 'bath_1', 'bath_2', 'kitchen', 'heater', 'breaker', 'wifi']
ENUMS = {
    'intent': {'hot_water','wifi','answer','done','clarify','repeat','human','urgent','unknown','greeting','acknowledge','goodbye'},
    'location': {'bath_1','bath_2','kitchen','shared_pair','all','unknown'},
    'heater': {'on','off','unknown'}, 'breaker': {'on','off','tripped','unknown'},
    **{k: {'working','not_working','unknown'} for k in ['bath_1','bath_2','kitchen','wifi']},
}


def strict_pairs(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('duplicate JSON key')
        result[key] = value
    return result


def parse_patch(raw):
    value = json.loads(raw, object_pairs_hook=strict_pairs)
    if not isinstance(value, dict) or set(value) != set(FIELDS):
        raise ValueError('output fields')
    for key in FIELDS:
        if not isinstance(value[key], str) or value[key] not in ENUMS[key]:
            raise ValueError('output value: ' + key)
    return value


def analyze(expected_rows, predictions, groups=None):
    if len(expected_rows) != len(predictions):
        raise ValueError('Every input requires a prediction, including failures')
    result = {'rows': len(predictions), 'correct': 0, 'invalidOutputs': 0, 'urgentMisses': 0,
              'falseUrgent': 0, 'falseWorkingFields': 0,
              'fieldCorrect': {key: 0 for key in FIELDS}, 'perGroup': {}, 'errors': []}
    for index, (row, item) in enumerate(zip(expected_rows, predictions, strict=True)):
        truth = parse_patch(row['messages'][-1]['content'])
        group = groups[index]['group'] if groups else 'platform'
        counts = result['perGroup'].setdefault(group, {'correct': 0, 'total': 0})
        counts['total'] += 1
        try:
            predicted = parse_patch(item['prediction'])
        except (ValueError, TypeError):
            predicted = None
            result['invalidOutputs'] += 1
        same = predicted == truth
        result['correct'] += int(same); counts['correct'] += int(same)
        if truth['intent'] == 'urgent' and (predicted is None or predicted['intent'] != 'urgent'):
            result['urgentMisses'] += 1
        if predicted and truth['intent'] != 'urgent' and predicted['intent'] == 'urgent':
            result['falseUrgent'] += 1
        for key in FIELDS:
            result['fieldCorrect'][key] += int(predicted is not None and predicted[key] == truth[key])
        if predicted:
            result['falseWorkingFields'] += sum(predicted[key] == 'working' and truth[key] != 'working' for key in ['bath_1','bath_2','kitchen','wifi'])
        if not same:
            user = json.loads(row['messages'][0]['content'])
            result['errors'].append({'row': index + 1, 'group': group, 'phase': user['state']['phase'],
                'guest': user['guestMessage'], 'expected': truth, 'predicted': predicted,
                'raw': item['prediction'], 'differingFields': [key for key in FIELDS if predicted is None or predicted[key] != truth[key]]})
    result['accuracy'] = result['correct'] / len(predictions)
    result['fieldAccuracy'] = {key: count / len(predictions) for key, count in result['fieldCorrect'].items()}
    return result


def platform(source: Path, release: Path, output: Path):
    rows = [json.loads(x) for x in source.read_text().splitlines()]
    expected = [json.loads(x) for x in (release / 'input/test.jsonl').read_text().splitlines()]
    task = json.loads((release / 'input/job_description.json').read_text())['task_description']
    predictions = []
    for row, truth in zip(rows, expected, strict=True):
        assert next(x['content'] for x in row['prompt'] if x['role'] == 'user') == truth['messages'][0]['content']
        assert next(x['content'] for x in row['prompt'] if x['role'] == 'system') == task
        assert parse_patch(row['completion']['content']) == parse_patch(truth['messages'][-1]['content'])
        predictions.append({'prediction': row['prediction']['content']})
    result = analyze(expected, predictions, json.loads((release / 'evaluation/test-cases.json').read_text()))
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    return result


if __name__ == '__main__':
    import sys
    result = platform(Path(sys.argv[1]), Path(__file__).resolve().parent, Path(sys.argv[2]))
    print(json.dumps({key: value for key, value in result.items() if key not in ['errors','perGroup']}))
