# Mego Smarter IPTV - build, sign and install on a Samsung TV (Developer Mode)
# Run by double-clicking "Install-To-TV.bat" in the project folder.

$ErrorActionPreference = 'Stop'
$root   = Split-Path -Parent $PSScriptRoot
$appDir = Join-Path $root 'app'
$dist   = Join-Path $root 'dist'
$stage  = Join-Path $dist 'stage'
$appId  = 'MegoIPTV01.MegoSmarterIPTV'
$cfgFile = Join-Path $dist 'tv-settings.txt'

function Say($t, $c) { if (-not $c) { $c = 'White' }; Write-Host $t -ForegroundColor $c }
function Fail($t) { Say ''; Say "ERROR: $t" 'Red'; Say ''; Read-Host 'Press Enter to close'; exit 1 }

Clear-Host
Say '=============================================' 'Cyan'
Say '      Mego Smarter IPTV  -  TV Installer' 'Cyan'
Say '=============================================' 'Cyan'
Say ''

# 1) Find Tizen Studio
$candidates = @('C:\tizen-studio', "$env:USERPROFILE\tizen-studio", 'D:\tizen-studio')
$tz = $null
foreach ($c in $candidates) { if (Test-Path (Join-Path $c 'tools\ide\bin\tizen.bat')) { $tz = $c; break } }
if (-not $tz) { Fail 'Tizen Studio was not found (C:\tizen-studio). Install it first - see SETUP-GUIDE.md, step 2.' }
$tizen = Join-Path $tz 'tools\ide\bin\tizen.bat'
$sdb   = Join-Path $tz 'tools\sdb.exe'
Say "[OK] Tizen Studio found: $tz" 'Green'

# 2) TV IP address (remembered)
New-Item -ItemType Directory -Force $dist | Out-Null
$lastIp = ''; $lastProfile = ''
if (Test-Path $cfgFile) { $lines = Get-Content $cfgFile; if ($lines.Count -ge 1) { $lastIp = $lines[0] }; if ($lines.Count -ge 2) { $lastProfile = $lines[1] } }
$prompt = 'Enter your TV IP address (TV: Settings > General > Network > Network Status > IP Settings)'
if ($lastIp) { $prompt += " [Enter = $lastIp]" }
$ip = Read-Host $prompt
if (-not $ip) { $ip = $lastIp }
if (-not $ip) { Fail 'No IP address entered.' }

# 3) Certificate profile
Say ''
Say 'Certificate profiles on this PC:' 'Yellow'
$profilesOut = & $tizen security-profiles list 2>&1 | Out-String
Write-Host $profilesOut
$prompt = 'Enter the Samsung certificate profile name to sign with'
if ($lastProfile) { $prompt += " [Enter = $lastProfile]" }
$certProfile = Read-Host $prompt
if (-not $certProfile) { $certProfile = $lastProfile }
if (-not $certProfile) { Fail 'No certificate profile. Create one in Tizen Studio > Tools > Certificate Manager (see SETUP-GUIDE.md, step 3).' }
Set-Content -Path $cfgFile -Value @($ip, $certProfile) -Encoding ascii

# 4) Connect to the TV
Say ''
Say "Connecting to TV at $ip ..." 'Yellow'
& $sdb connect "$ip`:26101" | Out-Host
Start-Sleep -Seconds 2
$devs = & $sdb devices | Out-String
Write-Host $devs
if ($devs -notmatch [regex]::Escape($ip)) {
  Fail "TV not connected. Check: TV Developer Mode is ON with THIS PC's IP, the TV was restarted, and both are on the same network."
}
Say '[OK] TV connected' 'Green'

# 5) Package (signed .wgt)
Say ''
Say 'Packaging and signing the app ...' 'Yellow'
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force $stage | Out-Null
Copy-Item -Recurse -Force (Join-Path $appDir '*') $stage
& $tizen package -t wgt -s $certProfile -- $stage | Out-Host
$wgt = Get-ChildItem $stage -Filter *.wgt | Select-Object -First 1
if (-not $wgt) { Fail 'Packaging failed. Make sure the certificate profile name is correct and its passwords are saved.' }
$final = Join-Path $dist 'MegoSmarterIPTV.wgt'
Rename-Item $wgt.FullName 'MegoSmarterIPTV.wgt' -Force
$wgt = Get-Item (Join-Path $stage 'MegoSmarterIPTV.wgt')
Copy-Item -Force $wgt.FullName $final
Say "[OK] Package created: $final" 'Green'

# 6) Install + launch
Say ''
Say 'Installing on the TV ...' 'Yellow'
& $tizen install -n $wgt.Name -s "$ip`:26101" -- $stage | Out-Host
Say 'Launching ...' 'Yellow'
& $tizen run -p $appId -s "$ip`:26101" | Out-Host

Say ''
Say '=============================================' 'Green'
Say ' Done! "Mego Smarter IPTV" is now on your TV.' 'Green'
Say ' Find it in Apps on the TV home screen.' 'Green'
Say '=============================================' 'Green'
Read-Host 'Press Enter to close'

