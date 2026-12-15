"""Rebuild the browser catalogue. Keep response IDs stable across sessions."""
from pathlib import Path
import json
root=Path(__file__).resolve().parent
data=root/'data'
issues=json.loads((data/'issues.json').read_text())
edges=json.loads((data/'relations.json').read_text())
by_id={x['id']:x for x in issues}
assert len(by_id)==len(issues)==80
seen=set()
for x in issues:
    x['related']=[]
for e in edges:
    a,b=e['a'],e['b']
    pair=tuple(sorted((a,b)))
    assert a in by_id and b in by_id and a!=b and pair not in seen
    assert e['kind'] in ('A','B','C') and 0<e['weight']<1 and e['reason'] and e['theme']
    seen.add(pair)
    by_id[a]['related'].append(b)
    by_id[b]['related'].append(a)
(data/'issues.json').write_text(json.dumps(issues,ensure_ascii=False,indent=2))
(data/'catalog.js').write_text('const ISSUES='+json.dumps(issues,ensure_ascii=False)+';\nconst RELATIONS='+json.dumps(edges,ensure_ascii=False)+';\n')
