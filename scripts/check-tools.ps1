$ErrorActionPreference = 'Continue'
$tools = @('git','node','npm','python','ffmpeg','yt-dlp')
foreach ($name in $tools) {
  $command = Get-Command $name -ErrorAction SilentlyContinue
  if ($command) {
    $version = switch ($name) {
      'git' { git --version }
      'node' { node --version }
      'npm' { npm --version }
      'python' { python --version }
      'ffmpeg' { ffmpeg -version | Select-Object -First 1 }
      'yt-dlp' { yt-dlp --version }
    }
    [PSCustomObject]@{Tool=$name;Status='OK';Version=($version -join ' ');Path=$command.Source}
  } else {
    [PSCustomObject]@{Tool=$name;Status='MISSING';Version='';Path=''}
  }
}
