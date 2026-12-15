"""Regenerate the offline-compatible catalog script after editing JSON."""
from pathlib import Path
import json
root=Path(__file__).resolve().parent
issues=json.loads((root/'data/issues.json').read_text())
assert len({i['id'] for i in issues})==len(issues)
(root/'data/catalog.js').write_text('const ISSUES='+json.dumps(issues,ensure_ascii=False)+';\n')
