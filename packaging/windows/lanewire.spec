# PyInstaller spec for Lanewire on Windows. --onedir: no unpacking on every start, fewer antivirus flags.
a = Analysis(["run_lanewire.py"], pathex=["../../app"], binaries=[],
    datas=[("../../app/lanewire/gui/web", "lanewire/gui/web"), ("../../app/lanewire/kit.json", "lanewire"), ("lanewire.ico", ".")],
    hiddenimports=["webview.platforms.edgechromium", "webview.platforms.winforms", "clr", "keyring.backends.Windows", "win32ctypes.core"],
    excludes=["tkinter", "unittest", "pydoc", "PySide6", "PyQt5", "PyQt6"])
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name="Lanewire", console=False, upx=False, icon="lanewire.ico")
coll = COLLECT(exe, a.binaries, a.datas, upx=False, name="Lanewire")
