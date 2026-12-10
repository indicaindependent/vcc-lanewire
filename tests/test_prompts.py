import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "app"))
from lanewire import prompts
L = [{"name": "Daily brief", "purpose": "One summary each morning", "color": "#4ADE80", "wake": "read_only"},
     {"name": "Approvals", "purpose": "Ask me before you spend or send anything", "color": "#F5A524", "wake": "wake_now"},
     {"name": "My app", "purpose": "Builds, errors and deploys", "color": "#60A5FA", "wake": "batched"}]
JWK = '{"kty":"EC","crv":"P-256","x":"' + "A" * 43 + '","y":"' + "B" * 43 + '"}'
def test_setup_prompts_only():
    ps = prompts.all_prompts(L, "F" * 43, JWK, "My laptop", "https://example.invalid/kit/v0.3.1/", "0" * 64, 2, "America/New_York")
    assert set(ps) == {"connect", "revoke"}, set(ps)   # nothing to paste after setup; the lane check timing is a command now
    for k, p in ps.items():
        assert len(p) <= 1500, (k, len(p))
        for bad in ("BEGIN", "PRIVATE", "token", "password", "Plan:", "without workflows"): assert bad not in p, (k, bad)
        assert "If a step fails, stop" in p, k
    c = ps["connect"]
    assert "Lane check: cron 0 */2 * * *, timezone America/New_York" in c and "sections 1 to 7" in c and '"Lanewire" lane' in c and "workflows line" in c
    assert "Instant reply" in c and "Check every few hours" in c and "Updates only" in c and "Ask me before you spend" in c
if __name__ == "__main__": test_setup_prompts_only(); print("PASS prompts")
