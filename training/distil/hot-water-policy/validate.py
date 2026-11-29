"""Audit safety-critical training contracts before upload; not a model evaluator."""
import json,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parent
counts={}
for file in ['input/train.jsonl','input/test.jsonl','evaluation/fresh.jsonl']:
 rows=[json.loads(x) for x in (ROOT/file).read_text().splitlines()];actions={}
 for row in rows:
  u=json.loads(row['messages'][0]['content']);p=json.loads(row['messages'][1]['content']);s=u['state'];g=u['guide'];a=p['nextAction']
  assert set(p)=={'nextAction','evidence','guideIds','reply'}
  assert not {'allowedAction','requiredMeaning','nextQuestion','expectedAction','preselectedAction'}&set(u)
  assert a in u['actionCatalog'] and p['guideIds'] and set(p['guideIds'])<=set(g['sources'])
  assert all(x and x in u['latestGuestMessage'] for x in p['evidence'])
  assert len(p['reply'].split())<=35 or a=='urgent_stop'
  assert p['reply'].count('?')<=1
  assert not s['urgentLatched'] or a=='urgent_stop'
  if a=='reset_breaker_once':
   assert g['reset'] and s['resetAttempts']==0 and s['resetOutcome']=='not_attempted'
   assert all(s[k] for k in ['safeAccessConfirmed','breakerIdentityConfirmed','resetSafetyConfirmed','equipmentIntactConfirmed','noFaultSignsConfirmed'])
   assert s['observations']['heater']=='off' and s['observations']['breaker'] in ['off','tripped']
   assert all(s['observations'][k]=='not_working' for k in ['kitchen','bath_2'])
   assert s['focusOutlet'] in ['kitchen','bath_2']
   assert 'demo-breaker-reset-1' in p['guideIds']
  if s['resetOutcome'] in ['tripped_again','repeated_trip_reported']:assert a in ['handover','urgent_stop']
  if a=='resolve':assert all(s['observations'][k]=='working' for k in ['kitchen','bath_2','wifi'])
  if a=='acknowledge_saved':assert s['localSaved']
  if g['reset'] is None:assert a!='reset_breaker_once'
  actions[a]=actions.get(a,0)+1
 counts[file]={'rows':len(rows),'actions':actions}
# Check all old frozen release bytes against the pre-existing recorded manifests.
for dirname in ['hot-water','hot-water-natural']:
 path=ROOT.parent/dirname;manifest=json.loads((path/'manifest.json').read_text())
 for name,expected in manifest['sha256'].items():assert hashlib.sha256((path/name).read_bytes()).hexdigest()==expected,(dirname,name)
print(json.dumps({'passed':True,'splits':counts,'oldFrozenReleaseHashesUnchanged':True},indent=2))
