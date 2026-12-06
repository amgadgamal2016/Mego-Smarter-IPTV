# Waits until the TV accepts developer connections, then installs and launches the app.
param([Parameter(Mandatory = $true)][string]$Ip, [string]$CertProfile = 'MegoTizen', [int]$Minutes = 20)
$sdb   = 'C:\tizen-studio\tools\sdb.exe'
$tizen = 'C:\tizen-studio\tools\ide\bin\tizen.bat'
$stage = Join-Path (Split-Path -Parent $PSScriptRoot) 'dist\stage'
$deadline = (Get-Date).AddMinutes($Minutes)
Write-Output "Waiting for TV $Ip (port 26101) for up to $Minutes minutes..."
while ((Get-Date) -lt $deadline) {
  $c = New-Object Net.Sockets.TcpClient
  $ok = $false
  try { $ok = $c.ConnectAsync($Ip, 26101).Wait(1500) -and $c.Connected } catch { }
  $c.Close()
  if ($ok) { break }
  Start-Sleep -Seconds 5
}
if (-not $ok) { Write-Output "TIMEOUT: TV never opened port 26101 (Developer Mode off, TV off, or wrong IP/network)."; exit 2 }
Write-Output "TV found. Connecting..."
& $sdb connect "$Ip`:26101"
Start-Sleep -Seconds 3
& $sdb devices
$wgt = Get-ChildItem $stage -Filter *.wgt | Select-Object -First 1
if (-not $wgt) { & $tizen package -t wgt -s $CertProfile -- $stage; $wgt = Get-ChildItem $stage -Filter *.wgt | Select-Object -First 1 }
if ($wgt.Name -ne 'MegoSmarterIPTV.wgt') { Rename-Item $wgt.FullName 'MegoSmarterIPTV.wgt' -Force; $wgt = Get-Item (Join-Path $stage 'MegoSmarterIPTV.wgt') }
Write-Output "Installing $($wgt.Name)..."
& $tizen install -n $wgt.Name -s "$Ip`:26101" -- $stage
Write-Output "Launching..."
& $tizen run -p MegoIPTV01.MegoSmarterIPTV -s "$Ip`:26101"
Write-Output "FINISHED"
