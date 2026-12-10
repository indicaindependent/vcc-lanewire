import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "app"))
from lanewire import prompts
L = [{"name": "Daily brief", "purpose": "One summary each morning", "color": "#4ADE80", "wake": "read_only"},
     {"name": "Approvals", "purpose": "Ask me before you spend or send anything", "color": "#F5A524", "wake": "wake_now"},
     {"name": "My app", "purpose": "Builds, errors and deploys", "color": "#60A5FA", "wake": "batched"}]
JWK = '{"kty":"EC","crv":"P-256","x":"' + "A" * 43 + '","y":"' + "B" * 43 + '"}'
def test_all_short_and_secret_free():
  for plan in ("free", "workflows"):
    ps = prompts.all_prompts(L, "F" * 43, JWK, "My laptop", "https://example.invalid/kit/v0.1.0/", "0" * 64, L[1], plan, 2, "America/New_York")
    for k, p in ps.items():
        assert len(p) <= 1500, (k, len(p))
        for bad in ("BEGIN", "PRIVATE", "token", "password"): assert bad not in p, (k, bad)
        assert k == "check_now" or "If a step fails, stop" in p, k
    assert ("cron 0 */2 * * *" in ps["connect"]) == (plan == "workflows")
    assert "Approvals" in ps["connect"] and "Ask me before you spend" in ps["connect"]
if __name__ == "__main__": test_all_short_and_secret_free(); print("PASS prompts")
