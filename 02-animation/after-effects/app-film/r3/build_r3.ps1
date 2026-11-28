# Builds the whole round 3 project in a hidden After Effects, taking turns with the scene tests, which hold the same lock while they build.
param([int]$Timeout = 420)
$dir = "<scratch>"
New-Item -ItemType Directory -Force $dir | Out-Null
$p = Join-Path $dir "_build1.lock"
$t = Get-Date
$got = $false
while (-not $got -and ((Get-Date) - $t).TotalSeconds -lt 600) {
  if ((Test-Path $p) -and ((Get-Date) - (Get-Item $p).LastWriteTime).TotalMinutes -gt 12) { Remove-Item $p -Force -ErrorAction SilentlyContinue }
  try { $fs = [System.IO.File]::Open($p, 'CreateNew', 'Write', 'None'); $fs.Close(); $got = $true } catch { Start-Sleep -Milliseconds 700 }
}
if (-not $got) { "no build slot free after 600 s"; return }
try { & "<project>" -Script "build_restyle3.jsx" -Timeout $Timeout }
finally { Remove-Item $p -Force -ErrorAction SilentlyContinue }
