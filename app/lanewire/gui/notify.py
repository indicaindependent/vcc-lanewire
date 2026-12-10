"""Getting the owner's attention when the agent needs them, without any extra library.
Windows: flash the Lanewire taskbar button (FlashWindowEx). Linux: notify-send if it is installed.
Only the text "Your agent needs you in <lane>" is shown: never the message itself, so nothing private lands
in the system's notification history."""
import shutil, subprocess, sys

def attention(lanes: list[str]) -> str:
    text = "Your agent needs you in " + ", ".join(lanes[:3]) + ("" if len(lanes) <= 3 else " and more")
    try:
        if sys.platform == "win32":
            import ctypes
            from ctypes import wintypes
            class FLASHWINFO(ctypes.Structure):
                _fields_ = [("cbSize", wintypes.UINT), ("hwnd", wintypes.HWND), ("dwFlags", wintypes.DWORD),
                            ("uCount", wintypes.UINT), ("dwTimeout", wintypes.DWORD)]
            hwnd = ctypes.windll.user32.FindWindowW(None, "Lanewire") or ctypes.windll.user32.FindWindowW(None, None)
            if not hwnd: return "no window"
            fi = FLASHWINFO(ctypes.sizeof(FLASHWINFO), hwnd, 0x2 | 0xC, 0, 0)  # taskbar, until the window comes to front
            ctypes.windll.user32.FlashWindowEx(ctypes.byref(fi)); return "flashed"
        if shutil.which("notify-send"):
            subprocess.run(["notify-send", "--app-name=Lanewire", "Lanewire", text], timeout=5, check=False); return "notified"
    except Exception as e:
        return f"failed: {type(e).__name__}"
    return "unavailable"
