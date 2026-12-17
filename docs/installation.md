# Installation and recovery

## Windows x64

Use the [Connected Learning preview](https://github.com/linux-cmd/classmate-cli/releases/tag/v0.4.0-preview.1) for personal noncommercial study. Review [third-party terms](../THIRD_PARTY_NOTICES.md). The NSIS installer is **unsigned**. Download the executable and the same-name .sha256 file directly from that release. Check both names and the hash in PowerShell before deciding whether to run the installer.

```powershell
$file = "ClassMate-0.4.0-preview.1-win-x64.exe"
$expected = (Get-Content "$file.sha256" -Raw).Split(" ")[0]
if ((Get-FileHash $file -Algorithm SHA256).Hash -ne $expected) { throw "Checksum mismatch" }
```

A checksum detects file changes. It does not authenticate the publisher independently of GitHub. Do not bypass Windows security warnings. Use the source workflow if installation is blocked.

Install per user. The package includes its own Node runtime and native keyring addon. Launch from Start or use the following in PowerShell.

```powershell
& "$env:LOCALAPPDATA\Programs\ClassMate\classmate.cmd"
```

Optional user PATH registration applies to new terminals. Long or empty PATH values may require adding the folder yourself. If a previous npm link takes priority, use the full path or inspect `Get-Command classmate.cmd -All`. The source and standalone launchers share the default learning database and official credential store. Close all other instances before upgrading.

For voice, install Python 3.12 with the Windows launcher. The following command requests permission through the download flag and installs several GB of optional dependencies and models outside the app directory.

```powershell
& "$env:LOCALAPPDATA\Programs\ClassMate\voice-setup.cmd" --download
```

If you already trust and maintain a compatible source checkout, set `CLASSMATE_VOICE_HOME` to the absolute path of its existing .voice folder before starting the launcher. This directory contains executable files. Never point it at an untrusted folder. The default installer voice environment is under %LOCALAPPDATA%\ClassMate\voice. The optional browser Python runtime and Office parsers still require the development checkout. The standalone app includes the bundled browser viewer, math, graphs and simulations.

## Updates and removal

Settings → Software updates checks the latest 30 GitHub releases only on request. Preview visibility is opt-in. Open the official release page and download manually. Where GitHub provides a SHA-256 digest, choose Verify downloaded file and give the original filename. Close ClassMate before upgrading. No downloaded process is started by the checker.

The installer switches the launcher after copying a version-specific app folder. Re-run it for repair. Earlier version folders may remain after an upgrade. Remove via Windows Installed apps. The uninstaller removes the current version and its shortcuts. It preserves changed PATH values, learning data, credentials and external models. Disconnect school, sign out and delete local data inside ClassMate separately if desired.

Create an encrypted backup in Settings before first launch. Keep a separate pre-upgrade copy for rollback. Use an older release only with its own compatible database under CLASSMATE_HOME. Never downgrade by editing SQLite pragmas. No prior ClassMate installer was available for cross-version installer testing.

## Developers

Use Node 26, Git and `npm run install:local` in a clean checkout. For packaging on Windows use the official Node 26.13.1 x64 binary, NSIS 3 with makensis on PATH and `npm run build`, then `npm run package:windows`. The staging directory is created under .classmate/package and release files go under release. The script stages only the compiled app, reviewed local SDK distribution, notices, static voice scripts and freshly installed production dependencies. Run packaging/test-install.ps1 in a separate PowerShell process. The isolated switch bypasses registration, shortcuts and PATH modifications. It verifies launch with no system Node or Git on PATH, same-version repair and uninstallation. It does not simulate an entirely fresh OS.
