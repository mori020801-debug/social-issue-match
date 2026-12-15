"""Verify teaching text in exported CSV, both JSON/JS sources and the approved 240-cell digest."""
from pathlib import Path
import csv, hashlib, json
data=Path(__file__).resolve().parents[1]/'data'
with (data/'issue-review.csv').open(encoding='utf-8-sig',newline='') as f:
    rows=list(csv.DictReader(f))
issues=json.loads((data/'issues.json').read_text())
lines=(data/'catalog.js').read_text().splitlines()
assert json.loads(lines[0][len('const ISSUES='):-1])==issues
assert json.loads(lines[1][len('const RELATIONS='):-1])==json.loads((data/'relations.json').read_text())
approved={r['ID']:[r[k] for k in ('説明文','身近な事例（想定）','活動例')] for r in rows}
assert len(approved)==len(rows)==len(issues)==80
for d in issues:
    assert [d[k] for k in ('about','example','action')]==approved[d['id']]
    assert d['reference'] and all(s.strip() for s in approved[d['id']])
digest=hashlib.sha256(json.dumps(approved,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
assert digest=='e1303fa36b32e71e13f258bccfcea394e3684fc97965982ce120943301fda7d6'
print('PASS 80 issues / 240 approved cells, CSV, JSON and JS agree')
