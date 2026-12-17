"""Build the exact public offline whitelist from the shipped HTML and speech map."""
import hashlib
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
GAME = ROOT / "wordcraft"
template = (ROOT / "tools/wordcraft-worker-template.js").read_text(encoding="utf-8")
html = (GAME / "index.html").read_text(encoding="utf-8")
paths = {"index.html", "speech-natural/ATTRIBUTION.md"}
for value in re.findall(r'(?:src|href)=["\']([^"\']+)["\']', html):
    clean = value.split("?", 1)[0].split("#", 1)[0]
    if not clean or clean.startswith(("../", "http:", "https:", "data:", "#")):
        continue
    paths.add(clean)
for css in list(paths):
    if not css.endswith(".css"):
        continue
    for value in re.findall(r'url\(["\']?([^"\')]+)', (GAME / css).read_text(encoding="utf-8")):
        clean = value.split("?", 1)[0]
        if not clean.startswith(("data:", "https:", "http:")):
            paths.add((pathlib.PurePosixPath(css).parent / clean).as_posix())
manifest_text = (GAME / "speech-manifest.js").read_text(encoding="utf-8")
speech = json.loads(re.search(r"window\.WORDCRAFT_SPEECH\s*=\s*(\{[\s\S]*\});\s*$", manifest_text)[1])
paths.update(speech.values())
assets = []
for path in sorted(paths):
    resolved = (GAME / path).resolve()
    if not resolved.is_relative_to(GAME.resolve()) or not resolved.is_file():
        raise RuntimeError("Missing or out-of-scope public runtime asset: " + path)
    raw = resolved.read_bytes()
    assets.append({"path": path, "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()})
encoded = json.dumps(assets, ensure_ascii=False, separators=(",", ":"))
# Include worker behavior in the cache identity as well as all asset hashes.
identity = hashlib.sha256((encoded + template).encode("utf-8")).hexdigest()[:16]
build = "cinematic-" + identity
result = template.replace("__BUILD__", json.dumps(build)).replace("__ASSETS__", encoded)
(GAME / "sw.js").write_text(result, encoding="utf-8")
print(json.dumps({"build": build, "assets": len(assets), "speech": len(set(speech.values())),
                  "bytes": sum(asset["bytes"] for asset in assets)}))
