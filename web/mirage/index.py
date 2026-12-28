#!/usr/bin/env python3
"""List every built file with its size, so the loading bar can show real progress."""
import json
from pathlib import Path
B = Path(__file__).resolve().parent / "build"
f = {p.name: p.stat().st_size for p in sorted(B.iterdir()) if p.name != "files.json"}; (B / "files.json").write_text(json.dumps(f, separators=(",", ":"))); print(len(f), "files,", round(sum(f.values()) / 1e6, 1), "MB")
