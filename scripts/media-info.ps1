param([Parameter(Mandatory=$true)][string]$Path)
$ErrorActionPreference = 'Stop'
$file = (Resolve-Path -LiteralPath $Path).Path
ffprobe -v error -show_format -show_streams -of json "$file"
if ($LASTEXITCODE -ne 0) { throw 'ffprobe não conseguiu ler o arquivo.' }
