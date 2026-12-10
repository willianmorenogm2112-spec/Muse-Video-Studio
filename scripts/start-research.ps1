param([string]$Profile = 'muse-studio')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$repo = Join-Path $root 'repos/viral-scout'
$python = Join-Path $repo '.venv/Scripts/python.exe'
if (-not (Test-Path -LiteralPath $python)) { throw 'Ambiente local não encontrado. Consulte repos/README.md para instalar.' }
Push-Location $repo
try { & $python -m viral_scout run $Profile; if ($LASTEXITCODE -ne 0) { throw "viral-scout terminou com erro ($LASTEXITCODE). Consulte o relatório de fontes ignoradas." } }
finally { Pop-Location }
