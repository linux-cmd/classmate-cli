Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
Name "ClassMate ${VERSION}"
OutFile "${TARGET}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\ClassMate"
ShowInstDetails show
SetCompressor /SOLID zlib
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_LICENSE "..\.sdk\LICENSE"
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Var test
Function .onInit
  StrCpy $test "0"
  ${GetParameters} $0
  ${GetOptions} $0 "/ISOLATED" $1
  IfErrors normal
  StrCpy $test "1"
  StrCpy $INSTDIR "$LOCALAPPDATA\ClassMateInstallTest-${VERSION}"
  Goto done
normal:
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\ClassMate"
done:
FunctionEnd
Section "ClassMate CLI ${VERSION} (noncommercial)" core
  SectionIn RO
  SetOutPath "$INSTDIR\app-${VERSION}"
  SetOverwrite on
  File /r "${STAGE}\*.*"
  SetOutPath "$INSTDIR"
  FileOpen $0 "$INSTDIR\classmate.cmd.new" w
  FileWrite $0 '@echo off$\r$\nsetlocal$\r$\nset "CLASSMATE_INSTALLED=1"$\r$\nif not defined CLASSMATE_VOICE_HOME set "CLASSMATE_VOICE_HOME=%LOCALAPPDATA%\ClassMate\voice"$\r$\n"%~dp0app-${VERSION}\node.exe" "%~dp0app-${VERSION}\dist\main.js" %*$\r$\n'
  FileClose $0
  Delete "$INSTDIR\classmate.cmd.old"
  Rename "$INSTDIR\classmate.cmd" "$INSTDIR\classmate.cmd.old"
  ClearErrors
  Rename "$INSTDIR\classmate.cmd.new" "$INSTDIR\classmate.cmd"
  IfErrors 0 +2
  Abort "Launcher replacement failed. Close ClassMate and reinstall."
  FileOpen $0 "$INSTDIR\voice-setup.cmd" w
  FileWrite $0 '@echo off$\r$\nsetlocal$\r$\nset "CLASSMATE_INSTALLED=1"$\r$\nif not defined CLASSMATE_VOICE_HOME set "CLASSMATE_VOICE_HOME=%LOCALAPPDATA%\ClassMate\voice"$\r$\n"%~dp0app-${VERSION}\node.exe" "%~dp0app-${VERSION}\voice\manage.mjs" setup %*$\r$\n'
  FileClose $0
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  StrCmp $test "1" done
  CreateShortcut "$SMPROGRAMS\ClassMate.lnk" "$INSTDIR\classmate.cmd"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClassMate" "DisplayName" "ClassMate CLI"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClassMate" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClassMate" "UninstallString" '"$INSTDIR\Uninstall.exe"'
done:
SectionEnd
Section /o "Add launcher to user PATH" path
  StrCmp $test "1" done
  ReadRegStr $0 HKCU "Environment" "Path"
  StrLen $1 $0
  StrCmp $1 0 skip
  IntCmp $1 800 skip +1 skip
  Push $0
  Push "$0;"
  Push "$INSTDIR;"
  Call HasPath
  Pop $2
  Pop $0
  StrCmp $2 "1" done
  WriteRegExpandStr HKCU "Environment" "Path" "$0;$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClassMate" "OriginalPath" "$0"
  SendMessage 0xffff 0x001A 0 "STR:Environment" /TIMEOUT=2000
  Goto done
skip:
  MessageBox MB_OK "PATH left unchanged. Use the Start menu or add the launcher folder manually."
done:
SectionEnd
Function HasPath
  Pop $1
  Pop $0
  StrLen $3 $1
loop:
  StrCpy $2 $0 $3
  StrCmp $2 $1 found
  StrCmp $0 "" absent
  StrCpy $0 $0 "" 1
  Goto loop
found:
  Push "1"
  Return
absent:
  Push "0"
FunctionEnd
Section "Uninstall"
  StrCmp $INSTDIR "$LOCALAPPDATA\ClassMateInstallTest-${VERSION}" files
  StrCmp $INSTDIR "$LOCALAPPDATA\Programs\ClassMate" +2
  Abort
  ReadRegStr $0 HKCU "Environment" "Path"
  ReadRegStr $1 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClassMate" "OriginalPath"
  StrCmp $1 "" keep
  StrCmp $0 "$1;$INSTDIR" 0 keep
  WriteRegExpandStr HKCU "Environment" "Path" "$1"
  SendMessage 0xffff 0x001A 0 "STR:Environment" /TIMEOUT=2000
keep:
  Delete "$SMPROGRAMS\ClassMate.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ClassMate"
files:
  IfFileExists "$INSTDIR\app-${VERSION}\NODE-LICENSE" +2
  Abort
  RMDir /r "$INSTDIR\app-${VERSION}"
  Delete "$INSTDIR\classmate.cmd"
  Delete "$INSTDIR\classmate.cmd.old"
  Delete "$INSTDIR\voice-setup.cmd"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
