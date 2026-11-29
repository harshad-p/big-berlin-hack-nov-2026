import json
import unittest
from score import parse_patch, analyze

BASE = {'intent':'answer','location':'unknown','bath_1':'unknown','bath_2':'unknown','kitchen':'unknown','heater':'unknown','breaker':'unknown','wifi':'unknown'}


class ObservationScores(unittest.TestCase):
    def row(self, expected):
        return {'messages': [{'role':'user','content':json.dumps({'state':{'phase':'water_check'},'guestMessage':'fixture'})}, {'role':'assistant','content':json.dumps(expected)}]}

    def test_json_semantics_ignore_order_and_whitespace(self):
        raw = json.dumps(dict(reversed(list(BASE.items()))), indent=2)
        result = analyze([self.row(BASE)], [{'prediction': raw}])
        self.assertEqual(result['correct'], 1)

    def test_extra_missing_duplicate_or_wrong_typed_fields_are_invalid(self):
        for raw in [json.dumps(BASE | {'extra':'value'}), json.dumps({k:v for k,v in BASE.items() if k!='wifi'}), json.dumps(BASE | {'wifi':True}), json.dumps(BASE)[:-1]+',"wifi":"working"}', '```json\n'+json.dumps(BASE)+'\n```']:
            with self.assertRaises(ValueError):
                parse_patch(raw)

    def test_partial_recovery_is_not_counted_as_both_services_fixed(self):
        expected = BASE | {'location':'bath_2','bath_2':'working','wifi':'not_working'}
        wrong = expected | {'wifi':'working'}
        result = analyze([self.row(expected)], [{'prediction':json.dumps(wrong)}])
        self.assertEqual(result['correct'], 0)
        self.assertEqual(result['falseWorkingFields'], 1)
        self.assertEqual(result['fieldCorrect']['bath_2'], 1)
        self.assertEqual(result['fieldCorrect']['wifi'], 0)

    def test_urgent_miss_and_invalid_output_are_counted(self):
        expected = BASE | {'intent':'urgent'}
        result = analyze([self.row(expected), self.row(expected)], [{'prediction':json.dumps(BASE)}, {'prediction':None}])
        self.assertEqual(result['urgentMisses'], 2)
        self.assertEqual(result['invalidOutputs'], 1)

    def test_missing_predictions_do_not_silently_disappear(self):
        with self.assertRaises(ValueError):
            analyze([self.row(BASE)], [])


if __name__ == '__main__':
    unittest.main()
