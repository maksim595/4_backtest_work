$ErrorActionPreference = 'Stop'
$tools = 'C:\Users\zoro\tools'
New-Item -ItemType Directory -Force -Path $tools | Out-Null
Write-Host 'Querying latest git-for-windows release...'
$rel = Invoke-RestMethod -Uri 'https://api.github.com/repos/git-for-windows/git/releases/latest' -Headers @{ 'User-Agent' = 'qwen-setup' }
$asset = $rel.assets | Where-Object { $_.name -match '^MinGit-.*-64-bit\.zip$' -and $_.name -notmatch 'busybox' } | Select-Object -First 1
if (-not $asset) { throw 'MinGit 64-bit zip asset not found in latest release' }
$url = $asset.browser_download_url
$zip = Join-Path $tools 'mingit.zip'
Write-Host ('Downloading: ' + $url)
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
$dest = Join-Path $tools 'mingit'
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
Write-Host 'Extracting...'
Expand-Archive -Path $zip -DestinationPath $dest -Force
$git = Join-Path $dest 'cmd\git.exe'
if (-not (Test-Path $git)) { $git = Join-Path $dest 'mingw64\bin\git.exe' }
if (-not (Test-Path $git)) { throw 'git.exe not found after extraction' }
& $git --version
Write-Host ('GIT_PATH=' + $git)