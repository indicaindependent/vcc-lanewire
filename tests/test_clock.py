"""Runs the clock's cron logic (extracted verbatim from agent-kit/check.ts) under node. Types are stripped with a
narrow regex: the extracted block uses only these annotations, and the assert below fails if that ever changes."""
import re, subprocess, pathlib, sys
root = pathlib.Path(__file__).resolve().parents[1]
src = (root / "agent-kit/check.ts").read_text()
core = src[src.index("const MIN"):src.index("Deno.serve")]
js = re.sub(r"\)\s*:\s*boolean\s*\{", ") {", core)
js = re.sub(r"(\w)\s*:\s*(string|number|boolean|any)\b", r"\1", js)
js = js.replace("export function", "function")
assert not re.search(r":\s*(string|number|any)\b|<\w+,", js), "unexpected TypeScript in the cron block"
test = (root / "tests/ts/cron_test.js").read_text()
r = subprocess.run(["node", "-e", js + "\n" + test], capture_output=True, text=True)
print((r.stdout + r.stderr).strip()); sys.exit(r.returncode)
