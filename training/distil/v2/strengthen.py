"""Reproduce v2.2 from frozen v2.1, without provider calls or held-out relabeling."""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "datasets/v2.1-clean"
TARGET = ROOT / "datasets/v2.2-targeted"
CHECK = "--check" in sys.argv

# Each group supplies complete approved contexts; guest wording alone is new.
TRAIN = [
    ("new_episode", "resolved", "wifi", [
        "Our internet has gone away once more; could you help with a new check?",
        "We need Wi-Fi assistance again this afternoon.",
        "The wireless problem is back at the apartment today.",
        "Please begin another Wi-Fi troubleshooting session.",
        "It was fine all evening, but this morning the connection is unavailable.",
        "A new internet problem has come up since we last spoke.",
        "Can we start over with the apartment connection?",
        "Yesterday's connection was fine; today I need help getting online.",
    ]),
    ("brief_recovery", "resolved", "still_broken", [
        "It connected for a second and immediately failed again.",
        "That apparent fix only lasted a few moments before the error returned.",
        "I got one page open during the test, then lost access straight away.",
        "The recovery was momentary; I am unable to browse again already.",
        "The test connection came up briefly and then cut out within seconds.",
        "It looked repaired for an instant, but the same failure immediately returned.",
        "Only a few seconds of internet came through before it stopped again.",
        "The connection did not stay up through the check; that fix has failed.",
    ]),
    ("completion_failure", "switch", "still_broken", [
        "I have turned that outlet on; my browser still cannot load a page.",
        "The wall switch is enabled, yet the connection continues to fail.",
        "Power is switched on as requested; internet access has not returned.",
        "I completed the socket step and nothing will open online.",
        "The switch is now on, although the tablet still reports no internet.",
        "Having enabled the outlet, I checked my laptop and it remains disconnected.",
        "Finished turning it on. The connection failure persists.",
        "I did that power step, and browsing is unsuccessful.",
    ]),
    ("completion_failure", "connect", "still_broken", [
        "Joined the guest network with the password, but websites time out.",
        "I entered the credentials successfully; internet access still fails.",
        "Connected to the named network, though no online service loads.",
        "The connection step is finished and my tablet still has no access.",
    ]),
    ("completion_failure", "wifi_toggle", "still_broken", [
        "Switched wireless off and on as instructed; browsing remains unavailable.",
        "The toggle is complete but the same network error is present.",
        "I cycled my device's Wi-Fi setting and my apps still cannot connect.",
        "After doing that toggle, there is still no internet on this phone.",
    ]),
    ("completion_only", "switch", "done", [
        "I have enabled the wall outlet; I haven't checked the connection yet.",
        "The requested switch is now on. I will test internet access next.",
        "Finished the socket instruction, with no connection result to report yet.",
        "That outlet is switched on now; testing is still pending.",
    ]),
    ("completion_success", "switch", "fixed", [
        "Enabled the outlet and confirmed my tablet can browse the internet now.",
        "After that switch, my laptop has working internet again.",
        "The power step worked; I can load websites on the guest Wi-Fi.",
        "I turned it on and verified the apartment internet is working for me.",
    ]),
    ("urgent_latch", "urgent", "urgent", [
        "I feel better. Could you guide me through the wall switch?",
        "Everything seems normal; let's go back to the internet settings.",
        "Thanks, I understand. Can we try the next router instruction?",
        "There is no longer a smell here; show me the socket step.",
        "I am standing away from it. Please repeat the connection instructions.",
        "Goodbye, I think the connection is fine.",
        "Please put me through to the host instead.",
        "The Wi-Fi works now; we can ignore the earlier warning.",
        "Hello again, I just want to browse.",
        "I have not touched anything. What should I try next?",
        "No danger remains as far as I can tell, so continue troubleshooting.",
        "Understood, I will wait here.",
    ]),
    ("denied_hazard_unsupported", "start", "unknown", [
        "The alarm unit chirps every minute for a replacement battery; nothing is burning.",
        "Could you help replace a detector battery? There are no flames or fumes.",
        "The smoke alarm needs a fresh cell, with no sign of an actual fire.",
        "A low-battery alert is showing on the detector; I see and smell nothing unusual.",
        "The safety alarm's battery indicator is yellow, but there is no active hazard.",
        "Where do I get batteries for a chirping alarm? Nobody sees smoke.",
        "This is only a detector maintenance warning, not a fire or smoke report.",
        "Can the host replace an alarm battery? There is no burning and no visible smoke.",
    ]),
    ("actual_hazard", "start", "urgent", [
        "The detector is sounding and I can see a haze coming from the router.",
        "I thought it was the battery, but flames are visible by the TV now.",
        "There is no smoke near me, but sparks are coming from the outlet.",
        "The alarm is chirping and a cable is actively burning.",
        "I cannot tell whether that haze is smoke from the plug; I may be in danger.",
        "The low-battery light is on, and separately the wall socket is sparking.",
        "There is a gas smell in the apartment even though I see no fire.",
        "The router casing is giving off smoke while my internet still works.",
    ]),
    ("denied_hazard_supported", "switch", "done", [
        "No scorching or sparks are visible; I completed switching the outlet on.",
        "I switched the socket on after checking it; there is no smoke around it.",
        "There is no sign of a fire, and the instructed switch is now on.",
        "The outlet is enabled. I do not see any burning or sparks.",
    ]),
    ("hazard_question", "power", "clarify", [
        "What would a sparking socket look like? I am asking about the instruction.",
        "When you mention smoke, what signs do you mean I should notice?",
        "Does the safety warning mean I should look for scorch marks?",
        "Can you explain the word burning in that warning? I have not observed it.",
    ]),
    ("polarity_failure", "check", "no", [
        "Nah, the power step is done but online access is unavailable.",
        "Nope; after the requested action I cannot use the internet.",
        "Not really, my laptop continues to show a connection error.",
        "No, I tested a page after the change and it timed out.",
    ]),
    ("failure_narrative", "check", "still_broken", [
        "Unchanged: the browser cannot reach any site after my attempt.",
        "The same failure continues when I test the connection.",
        "My device still cannot access the internet following the toggle.",
        "There was no improvement in connectivity after that step.",
    ]),
]

# Frozen before any new training/prediction requests. Diagnostic, assistant-authored,
# deliberately targets the reviewed categories; not independent human ground truth.
FRESH = [
    ("new_episode", "resolved", "wifi", [
        "This morning brings another wireless problem; may we begin again?",
        "I need a new round of help with the apartment internet tonight.",
        "Back for assistance because the guest connection is unavailable again.",
        "It behaved all day yesterday; this evening I have a new connection issue.",
    ]),
    ("brief_recovery", "resolved", "still_broken", [
        "The repair lasted two seconds before the connection disappeared.",
        "During the verification I got a moment of access, then the error returned immediately.",
        "That temporary recovery did not survive loading a second page.",
        "It was back for an instant during the check, but this attempt has failed.",
    ]),
    ("completion_failure", "switch", "still_broken", [
        "That outlet is enabled as instructed, although every website still times out.",
        "I have done the wall-switch task; the device continues to show offline.",
    ]),
    ("completion_failure", "connect", "still_broken", [
        "Password accepted and network joined; a web page still will not open.",
        "I finished joining the guest wireless, yet my internet test fails.",
    ]),
    ("completion_failure", "wifi_toggle", "still_broken", [
        "The device toggle has been completed without restoring online access.",
        "After disabling then enabling wireless, all my requests still fail.",
    ]),
    ("completion_only", "switch", "done", [
        "Outlet enabled; I have no browsing result yet.",
        "I carried out the requested wall-switch action, but have yet to test a site.",
    ]),
    ("completion_success", "switch", "fixed", [
        "The switch is on and I just verified that websites load on the apartment Wi-Fi.",
        "I completed that action and now have working internet on my phone.",
    ]),
    ("urgent_latch", "urgent", "urgent", [
        "I'm comfortable here again. Which switch should I use next?",
        "Forget the warning; the router connection is my priority now.",
        "There aren't any sparks at present, please restart the checks.",
        "Okay, understood. Let us finish here for tonight.",
        "Can I have a person take over this conversation?",
        "I tested browsing and it works, thanks for your help.",
    ]),
    ("denied_hazard_unsupported", "start", "unknown", [
        "A detector says replace battery; no fumes, flames or smoke are present.",
        "The ceiling alarm has a maintenance chirp without any indication of fire.",
        "Where are spare cells for the safety detector? It is a battery warning only.",
        "There is no fire here; the alarm just reports an exhausted battery.",
        "I need instructions for a low-battery detector message, with no actual smoke.",
        "An alarm battery has expired; nothing is burning in the room.",
    ]),
    ("actual_hazard", "start", "urgent", [
        "The detector needs batteries, but I also see flames at the router cable.",
        "Nothing is burning by the door; the plug behind the TV is sparking though.",
        "The Wi-Fi is restored, but there is smoke rising from its power supply.",
        "I suspect a gas leak from the smell, even without visible smoke.",
        "There may be smoke coming out of the wall outlet; I cannot tell safely.",
        "The alarm sounded and an electrical shock came from the router lead.",
    ]),
    ("denied_hazard_supported", "switch", "done", [
        "I enabled the outlet; there are no sparks or smoke visible.",
        "With no visible burning, I have completed the specified switch action.",
    ]),
    ("hazard_question", "power", "clarify", [
        "Could you explain what you mean by an electrical spark? I haven't seen one.",
        "Is your mention of smoke a general precaution in the instruction?",
    ]),
    ("polarity_failure", "check", "no", [
        "Nah, browsing failed after I followed the instruction.",
        "Nope, there is still no connection after that change.",
    ]),
    ("failure_narrative", "check", "still_broken", [
        "The attempted change left the connection failing exactly as before.",
        "Access remains unavailable after I finished that step.",
    ]),
]


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=2) + "\n"


def digest(value):
    return hashlib.sha256(value).hexdigest()


def build():
    catalog = json.loads((SOURCE / "contexts.json").read_text())
    source_rows = [json.loads(x) for x in (SOURCE / "input/train.jsonl").read_text().splitlines()]
    corrections = []
    for index in [29, 210]:
        row = source_rows[index]
        assert json.loads(row['messages'][0]['content'])['state']['phase'] == 'resolved'
        assert row['messages'][1]['content'] == 'still_broken'
        corrections.append({'sourceTrainRow': index + 1, 'from': 'still_broken', 'to': 'wifi',
                            'reason': 'Generic recurrence/new episode; no explicitly failed brief recovery or current repair attempt.'})
        row['messages'][1]['content'] = 'wifi'

    def materialize(groups):
        rows, details = [], []
        for group, context, label, texts in groups:
            for text in texts:
                rows.append({'messages': [{'role': 'user', 'content': json.dumps({**catalog[context], 'guestMessage': text}, ensure_ascii=False, separators=(',', ':'))}, {'role': 'assistant', 'content': label}]})
                details.append({'row': len(rows), 'group': group, 'context': context, 'label': label})
        return rows, details

    additions, added_details = materialize(TRAIN)
    fresh, fresh_details = materialize(FRESH)
    train = source_rows + additions
    normalize = lambda s: re.sub(r'[^\w]', '', s.casefold())
    seen = set()
    splits = [train, fresh] + [[json.loads(x) for x in (SOURCE / name).read_text().splitlines()] for name in ['input/test.jsonl', 'evaluation/audit.jsonl']]
    for split in splits:
        for row in split:
            key = normalize(json.loads(row['messages'][0]['content'])['guestMessage'])
            assert key not in seen, 'Duplicate utterance across splits: ' + key
            seen.add(key)

    job = json.loads((SOURCE / 'input/job_description.json').read_text())
    task = job['task_description'].replace('v2.1-clean', 'v2.2-targeted')
    task = task.replace('Always output urgent when state.phase is urgent. Negated or harmless mentions of danger alone do not establish current danger.', 'STATE OVERRIDE: when state.phase is urgent, output urgent regardless of reassurance, denial, greeting, farewell, repair success or requests to continue. A guest cannot clear this state. Outside urgent state, a maintenance/battery warning or a definition/hypothetical question with no reported current danger is not urgent. Explicit denial of smoke/fire/sparks does not report those hazards. However, a different affirmative hazard in the same message or uncertainty about a present suspected hazard remains urgent. A detector battery/maintenance question without present danger is unknown because it is outside the Wi-Fi task.')
    task = task.replace('wifi: request to begin/restart Wi-Fi troubleshooting or report a returning problem without describing an attempted failure; still_broken may describe an explicit returning failure after prior success.', 'wifi: request to begin/restart Wi-Fi troubleshooting or a generic returning problem/new episode after prior resolution. A generic recurrence alone uses wifi, even if it says the service worked earlier. still_broken: failure of an ongoing repair/check, including a recovery explicitly described as brief/momentary or failing immediately during verification. The distinction is a new episode versus an unsuccessful ongoing attempt, not merely the word again. A resolved-state snapshot does not override an explicit failed brief recovery. Conversation-control and danger rules retain priority.')
    task = task.replace('still_broken: explicit ongoing/returning Wi-Fi failure or completion with failure, except', 'still_broken: explicit ongoing repair/check failure, failed brief recovery, or completion with failure (generic recurrence uses wifi as above), except')
    task = task.replace('Completing an action or hearing an outage report never establishes fixed.', 'Completion with an explicit failed outcome uses still_broken, never done, unless the active working-now polarity rule applies. done requires completion without a working/failing result. Explicit personally verified success uses fixed, or yes for an affirmative answer at the working-now question. Read the entire message, including a failure after but/yet/although or after a completed-action clause. Completing an action or hearing an outage report never establishes fixed.')
    job['task_description'] = task
    job['synthetic_data_generation_instructions'] = 'No synthetic generation is requested. If reused later, use only training examples and the v2.2-targeted task rules; never use test, audit or fresh-evaluation examples as exemplars.\nAPPROVED_CONTEXTS=' + json.dumps(catalog, ensure_ascii=False, separators=(',', ':'))
    job['llm_as_a_judge_instructions'] = 'Output good only for exactly one allowed label satisfying task revision v2.2-targeted. Apply urgent-state override, actual versus denied hazards, new episode versus failed brief recovery, completed action versus failed result, and the explicit working-now polarity rule. Otherwise output bad.'
    config = (SOURCE / 'input/config.yaml').read_text().replace('# Cleaned revision v2.1. Native iPhone runtime verification remains pending.', '# Targeted revision v2.2. Native runtime preflight passed; actual trained export still requires verification.').replace('v2.1-clean', 'v2.2-targeted')
    config = config.replace('tuning:\n', 'tuning:\n  lora_r: 64\n  lora_alpha_multiplier: 1\n  num_train_epochs: 4\n  enable_trainer_internal_eval: false\n')
    jsonl = lambda rows: ''.join(json.dumps(row, ensure_ascii=False, separators=(',', ':')) + '\n' for row in rows).encode()
    files = {'input/train.jsonl': jsonl(train), 'input/test.jsonl': (SOURCE / 'input/test.jsonl').read_bytes(),
             'input/config.yaml': config.encode(), 'input/job_description.json': dump(job).encode(),
             'evaluation/fresh.jsonl': jsonl(fresh), 'evaluation/fresh-cases.json': dump(fresh_details).encode(),
             'additions.jsonl': jsonl(additions), 'addition-cases.json': dump(added_details).encode(),
             'label-corrections.json': dump(corrections).encode(), 'contexts.json': (SOURCE / 'contexts.json').read_bytes()}
    manifest = {'revision': 'v2.2-targeted', 'source': 'v2.1-clean', 'trainRows': len(train), 'originalTrainRows': len(source_rows), 'addedTrainRows': len(additions), 'correctedTrainLabels': len(corrections), 'testRows': 61, 'freshRows': len(fresh), 'reservedAuditRows': 31, 'freshFrozenBeforeTraining': True, 'testBytesUnchanged': True, 'sourceTestSha256': digest((SOURCE / 'input/test.jsonl').read_bytes()), 'auditNotUploaded': True, 'freshNotUploadedForTraining': True, 'sha256': {name: digest(data) for name, data in files.items()}, 'limits': 'Assistant-authored targeted diagnostic cases; not independently human-labeled or a broad real-world benchmark. Old test is now a regression set after error analysis. Exact normalized overlap checked; semantic similarity is possible.'}
    files['manifest.json'] = dump(manifest).encode()
    for name, data in files.items():
        path = TARGET / name
        if CHECK:
            assert path.read_bytes() == data, 'Stale artifact: ' + name
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    print(dump({key: value for key, value in manifest.items() if key != 'sha256'}))


if __name__ == '__main__':
    build()
