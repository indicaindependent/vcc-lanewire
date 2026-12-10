# PyInstaller spec for Lanewire on Windows. --onedir: no unpacking on every start, fewer antivirus flags.
# Two programs share one folder: Lanewire.exe (the window, no console) and lanewire-cli.exe (command line).
# A windowed program has no stdout on Windows, so the command line needs its own console program.
from PyInstaller.utils.hooks import collect_data_files
a = Analysis(["run_lanewire.py"], pathex=["../../app"], binaries=[],
    datas=[("../../app/lanewire/gui/web", "lanewire/gui/web"), ("../../app/lanewire/kit.json", "lanewire"), ("lanewire.ico", "."), ("../../LICENSE", "."), ("../../NOTICE", ".")] + collect_data_files("tzdata"),
    hiddenimports=["webview.platforms.edgechromium", "webview.platforms.winforms", "clr", "keyring.backends.Windows", "win32ctypes.core", "tzdata"],
    excludes=["tkinter", "unittest", "pydoc", "PySide6", "PyQt5", "PyQt6"])
pyz = PYZ(a.pure)
gui = EXE(pyz, a.scripts, [], exclude_binaries=True, name="Lanewire", console=False, upx=False, icon="lanewire.ico")
cli = EXE(pyz, a.scripts, [], exclude_binaries=True, name="lanewire-cli", console=True, upx=False, icon="lanewire.ico")
coll = COLLECT(gui, cli, a.binaries, a.datas, upx=False, name="Lanewire")
