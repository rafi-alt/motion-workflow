# Builds the whole round 3 project to another file (-Out) in a hidden After Effects that opens the film, builds, saves to -Out and quits.
# For a test, or a version beside the one the user has open: nothing they have open is touched, and the stamped round 3 project isn't written.
# & build_r3_to.ps1 -Out "<scratch>"
param([string]$Out, [int]$Timeout = 900)
$exe = "D:\adobe apps\Adobe After Effects 2026\Support Files\AfterFX.exe"
$film = "<project>"
$js = "<project>"
$logf = "<project>"
if (-not $Out) { "give -Out"; return }
$leaf = Split-Path $Out -Leaf
if ($leaf -eq "Moonapp_Quran_Film_restyle3.aep" -or $leaf -eq "Moonapp_Quran_Film.aep") { "REFUSED: -Out is a project the stamped build or the film owns"; return }
if (Get-Process AfterFX -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like ("*" + $leaf + "*") }) { "REFUSED: $leaf is open in After Effects"; return }
$dir = "<scratch>"
New-Item -ItemType Directory -Force $dir | Out-Null
$lock = Join-Path $dir "_build1.lock"
$t = Get-Date; $got = $false
while (-not $got -and ((Get-Date) - $t).TotalSeconds -lt 600) {
  if ((Test-Path $lock) -and ((Get-Date) - (Get-Item $lock).LastWriteTime).TotalMinutes -gt 12) { Remove-Item $lock -Force -ErrorAction SilentlyContinue }
  try { $fs = [System.IO.File]::Open($lock, 'CreateNew', 'Write', 'None'); $fs.Close(); $got = $true } catch { Start-Sleep -Milliseconds 700 }
}
if (-not $got) { "no build slot free after 600 s"; return }
try {
  if (Test-Path $logf) { Remove-Item $logf -Force }
  $run = "<scratch>"
  Set-Content -LiteralPath $run -Encoding ascii -Value ('var R3_OUT = "' + ($Out.Replace([string][char]92, '/')) + '"; app.open(new File("' + $film + '")); $.evalFile(new File("' + $js + '")); app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); app.quit();')
  $p = Start-Process -FilePath $exe -ArgumentList @('-m', '-noui', '-r', $run) -WindowStyle Hidden -PassThru
  $t0 = Get-Date
  while (-not (Test-Path $logf) -and ((Get-Date) - $t0).TotalSeconds -lt $Timeout) { Start-Sleep -Milliseconds 700 }
  if (Test-Path $logf) { "built in {0:n0} s (hidden instance)" -f ((Get-Date) - $t0).TotalSeconds; Get-Content $logf -Encoding UTF8 } else { "TIMEOUT after $Timeout s: no log" }
  $null = $p.WaitForExit(60000)
  if (-not $p.HasExited) { "still running after 60 s, left alone: " + $p.Id }
} finally { Remove-Item $lock -Force -ErrorAction SilentlyContinue }
