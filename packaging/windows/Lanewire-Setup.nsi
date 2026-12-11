; Lanewire per-user installer. No admin rights. Installs, then opens the first-run wizard. Built with NSIS 3.
; Uninstall keeps %USERPROFILE%\.config\lanewire (history.db, config.toml). The device key lives in Windows Credential Manager.
Unicode true
!define APPNAME "Lanewire"
!ifndef VERSION
  !error "Pass /DVERSION=<x.y.z>; the build reads it from app/lanewire/__init__.py so the two can never disagree"
!endif
Name "${APPNAME} ${VERSION}"
OutFile "Lanewire-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\Lanewire"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Lanewire"
VIAddVersionKey "FileDescription" "Lanewire: two-way lanes for your Base44 Superagent"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "VCC"
VIAddVersionKey "LegalCopyright" "Apache-2.0"
Icon "lanewire.ico"
Page directory
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Section "Lanewire"
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM Lanewire.exe'
  Sleep 1000
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\_internal"
  File /r "dist\Lanewire\*.*"
  WriteUninstaller "$INSTDIR\Uninstall-Lanewire.exe"
  CreateDirectory "$SMPROGRAMS\Lanewire"
  CreateShortcut "$SMPROGRAMS\Lanewire\Lanewire.lnk" "$INSTDIR\Lanewire.exe"
  CreateShortcut "$SMPROGRAMS\Lanewire\Uninstall Lanewire.lnk" "$INSTDIR\Uninstall-Lanewire.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lanewire" "DisplayName" "Lanewire"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lanewire" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lanewire" "Publisher" "VCC"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lanewire" "UninstallString" '"$INSTDIR\Uninstall-Lanewire.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lanewire" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lanewire" "NoRepair" 1
  Exec '"$INSTDIR\Lanewire.exe"'
SectionEnd
Section "Uninstall"
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM Lanewire.exe'
  Sleep 1000
  RMDir /r "$SMPROGRAMS\Lanewire"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lanewire"
SectionEnd
