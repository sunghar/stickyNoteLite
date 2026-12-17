#Requires -Version 5.1
$ErrorActionPreference = 'Stop'

function Test-Administrator {
	$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
	$principal = New-Object Security.Principal.WindowsPrincipal($identity)
	return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

$resultFile = Join-Path $env:TEMP 'stickyNoteLite-install.exit'
if (-not (Test-Administrator)) {
	# -Verb RunAs -Wait does not return after the elevated process exits.
	if (Test-Path $resultFile) { Remove-Item $resultFile -Force }
	$argumentList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
	try {
		Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $argumentList | Out-Null
	} catch {
		throw "需要管理员权限才能安装到 Program Files。"
	}
	$deadline = (Get-Date).AddMinutes(15)
	while (-not (Test-Path $resultFile)) {
		if ((Get-Date) -gt $deadline) {
			throw "安装超时。请在权限提示上选择允许后再运行一次。"
		}
		Start-Sleep -Milliseconds 500
	}
	exit [int](Get-Content $resultFile -Raw).Trim()
}

function Complete-Install {
	param([int]$Code)
	Set-Content -Path $resultFile -Value $Code -Encoding ascii
	exit $Code
}

$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$SourceDir = Join-Path $ProjectRoot 'outputs\stickyNote-win32-x64'
$InstallDir = Join-Path $env:ProgramFiles 'stickyNoteLite'
$ExePath = Join-Path $InstallDir 'stickyNote.exe'
$RunKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'

$exitCode = 0
try {
Set-Location $ProjectRoot
Write-Host "Stopping a running sticky note so the build can replace its files..."
Get-Process stickyNote -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 1
Write-Host "Building stickyNoteLite..."
& pnpm run package
if ($LASTEXITCODE -ne 0) {
	throw "pnpm run package failed with exit code $LASTEXITCODE"
}
if (-not (Test-Path (Join-Path $SourceDir 'stickyNote.exe'))) {
	throw "Build output is missing: $SourceDir\stickyNote.exe"
}

Write-Host "Stopping a running sticky note so the installed files can be replaced..."
Get-Process stickyNote -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 1

New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
$existingData = Join-Path $InstallDir 'data.json'
$keptData = $null
if (Test-Path $existingData) {
	$keptData = Join-Path $env:TEMP 'stickyNoteLite-data.json'
	Copy-Item $existingData $keptData -Force
}

Write-Host "Installing to $InstallDir"
& robocopy $SourceDir $InstallDir /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP
if ($LASTEXITCODE -ge 8) {
	throw "robocopy failed with exit code $LASTEXITCODE"
}

if ($keptData) {
	Copy-Item $keptData $existingData -Force
} elseif (-not (Test-Path $existingData)) {
	$builtData = Join-Path $SourceDir 'data.json'
	if (Test-Path $builtData) {
		Copy-Item $builtData $existingData -Force
	}
}

# Users need to write data.json next to the exe after a normal logon.
& icacls $InstallDir /grant '*S-1-5-32-545:(OI)(CI)M' /T /Q | Out-Null

if (-not (Test-Path $RunKey)) {
	New-Item -Path $RunKey -Force | Out-Null
}
Set-ItemProperty -Path $RunKey -Name 'stickyNoteLite' -Value "`"$ExePath`""

Write-Host "Installed: $ExePath"
Write-Host "Config: $(Join-Path $InstallDir 'data.json')"
Write-Host "Startup: HKCU\Software\Microsoft\Windows\CurrentVersion\Run\stickyNoteLite"
Start-Process -FilePath $ExePath -WorkingDirectory $InstallDir
} catch {
	$exitCode = 1
	Write-Error $_
} finally {
	Complete-Install -Code $exitCode
}
