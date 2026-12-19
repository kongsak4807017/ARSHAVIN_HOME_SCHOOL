"""Compatibility entry point; the canonical manifest builder is Node.js."""
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
result = subprocess.run(["node", str(ROOT / "tools/build-wordcraft-cache.mjs"), *sys.argv[1:]], cwd=ROOT, check=False)
raise SystemExit(result.returncode)
