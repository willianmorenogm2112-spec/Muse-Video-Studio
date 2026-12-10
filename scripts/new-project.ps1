param(
  [Parameter(Mandatory=$true)][string]$Slug,
  [string]$Date = (Get-Date -Format 'yyyy-MM-dd')
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if ($Slug -notmatch '^[a-zA-Z0-9_-]+$') { throw 'Use letras sem acento, números, hífen e underline no slug.' }
$target = Join-Path $root (Join-Path 'projects' ("{0}_{1}" -f $Date,$Slug))
if (Test-Path -LiteralPath $target) { throw "O projeto já existe: $target" }
Copy-Item -LiteralPath (Join-Path $root 'templates/PROJECT_TEMPLATE') -Destination $target -Recurse
Write-Output "Projeto criado: $target"
