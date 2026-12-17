$ErrorActionPreference = "Stop"
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+(-preview\.\d+)?$') { throw "Unexpected version" }
$binary = (Resolve-Path "release\ClassMate-$version-win-x64.exe").Path
$sum = (Get-Content "$binary.sha256" -Raw).Split(" ")[0]
if ((Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash -ne $sum) { throw "Installer digest mismatch" }
$install = Join-Path $env:LOCALAPPDATA "ClassMateInstallTest-$version"
if ((Test-Path -LiteralPath $install) -and (Get-ChildItem -LiteralPath $install -Force | Where-Object Name -ne "Uninstall.exe")) { throw "Nonempty test directory" }
$env:CLASSMATE_HOME = Join-Path $env:TEMP ("cm-clean-" + [guid]::NewGuid())
$env:Path = Join-Path $env:SystemRoot "System32"
if ((Get-Command node,git -ErrorAction SilentlyContinue)) { throw "Test environment has Node or Git on PATH" }
function Invoke-IsolatedSetup {
  $process = Start-Process -FilePath $binary -ArgumentList '/ISOLATED','/S' -Wait -PassThru -WindowStyle Hidden
  if ($process.ExitCode) { throw "Installer failed" }
}
$cli = Join-Path $install "classmate.cmd"
Invoke-IsolatedSetup
if (!(Test-Path -LiteralPath $cli)) {throw "Launcher missing"}
& $cli /note "Installation fixture"
if ($LASTEXITCODE) {throw "Launcher failed"}
& $cli /plan
if ($LASTEXITCODE) {throw "Planner failed"}
Invoke-IsolatedSetup
$out = & $cli /search "Installation"
if ($LASTEXITCODE -or ($out -notmatch "fixture")) {throw "Repair lost note"}
& $cli /calc "diff x^2"
if ($LASTEXITCODE) {throw "Calculation failed"}
$process = Start-Process -FilePath (Join-Path $install "Uninstall.exe") -ArgumentList "/S","_?=$install" -Wait -PassThru -WindowStyle Hidden
if ($process.ExitCode -or (Test-Path -LiteralPath $cli) -or (Test-Path -LiteralPath (Join-Path $install "app-$version"))) {throw "Removal failed"}
if (!(Test-Path -LiteralPath "$env:CLASSMATE_HOME\study.db")) {throw "Uninstall removed study data"}
Write-Output "Standalone install, launch, repair and uninstall passed without Node or Git on PATH."
