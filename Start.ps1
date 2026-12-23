$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (!(Test-Path .venv\Scripts\python.exe)) {
    py -3.12 -m venv .venv
    if ($LASTEXITCODE) { throw "Install Python 3.12 first" }
}
$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
& $python -m pip install -r api/requirements.txt
if ($LASTEXITCODE) { throw "Dependency installation failed" }
if (!$env:DEMO_TOKEN) { $env:DEMO_TOKEN = [guid]::NewGuid().ToString("N") }
Write-Host "Open http://127.0.0.1:8000/desk"
Write-Host "Private local desk token (do not share): $env:DEMO_TOKEN"
Set-Location api
& $python -m uvicorn app:app --host 127.0.0.1 --port 8000
