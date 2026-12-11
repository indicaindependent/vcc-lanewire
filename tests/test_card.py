import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "app"))
from lanewire import card
R = "https://base44.app/api/apps/0123456789abcdef01234567/functions/lanewireRelay"  # example app id, not a real agent
A, B = "JuDrVtJELsi2DFJiwX9YvC2d4j8gwQlQyLqggsli99c", "Hq3Ze4O3XckGlMI2EXHWuKjP7jB6jfuP0yayLN_Gf34"
def test_card_forms():
    full = f"LANEWIRE CONNECTION CARD v1\nrelay: {R}\nrelay_fp: {A}\ndevice_fp: {B}\nworkflows: instant off, scheduled off\n"
    squashed = f"{R} relay_fp: {A} device_fp: {B}"           # what Pete's copy produced: no header, no 'relay:', one line
    fenced = f"```\n{full}```"
    for t in (full, fenced):
        assert card.parse(t) == {"relay": R, "relay_fp": A, "device_fp": B, "instant": False, "scheduled": False, "kit": "0.3"}, t
    assert card.parse(squashed) == {"relay": R, "relay_fp": A, "device_fp": B, "instant": None, "scheduled": None, "kit": None}   # older kit: no workflows line
    on = card.parse(full.replace("instant off, scheduled off", "instant on, scheduled on")); assert on["instant"] is True and on["scheduled"] is True and on["kit"] == "0.3"
    c = card.parse(full.replace("instant off, scheduled off", "instant off, clock on")); assert c["instant"] is False and c["scheduled"] is True and c["kit"] == "0.3.1"
    for bad, why in ((f"{R} relay_fp: JuDrVtJ[OBFUSCATED]vC2d4j8 device_fp: {B}", "hidden"), ("hello", "not a Connection card"),
                     (f"{R} relay_fp: {A}", "device_fp"), (f"https://evil.example/x relay_fp: {A} device_fp: {B}", "relay"),
                     (f"{R} relay_fp: {A}X device_fp: {B}", "relay_fp")):
        try: card.parse(bad); raise AssertionError("accepted: " + bad)
        except ValueError as e: assert why in str(e), (why, str(e))
def test_kit_version():
    base = f"LANEWIRE CONNECTION CARD v1\nrelay: https://base44.app/api/apps/{'a'*24}/functions/lanewireRelay\nrelay_fp: {'A'*43}\ndevice_fp: {'B'*43}\nworkflows: instant on, clock on"
    assert card.parse(base)["kit"] == "0.3.1"
    assert card.parse(base + "\nkit: 0.3.2")["kit"] == "0.3.2"
    assert card.parse(base + " kit: 0.3.2 ")["kit"] == "0.3.2"          # line breaks lost in copy
if __name__ == "__main__": test_card_forms(); test_kit_version(); print("PASS card")
