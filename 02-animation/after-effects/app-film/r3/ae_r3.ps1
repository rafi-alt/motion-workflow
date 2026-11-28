# Runs a .jsx on the round 3 project in a second, hidden After Effects that opens it, runs the script and quits. Nothing opens on screen and the project isn't saved unless the script saves it.
# Don't use it while the user has that project open: two instances would be holding the same file.
# -Project runs it on a version built beside round 3 (Moonapp_Quran_Film_restyle3_<name>.aep) instead.
param([string]$Script, [int]$Timeout = 180, [string]$Project = "<project>")
$dir = "<project>"
$logf = Join-Path $dir "_last_run.txt"
if (Test-Path $logf) { Remove-Item $logf -Force }
$js = ($dir -replace '\\', '/') + "/" + $Script
$aep = $Project.Replace([string][char]92, "/")
$run = "<scratch>"
$exe = "D:\adobe apps\Adobe After Effects 2026\Support Files\AfterFX.exe"
$leaf = Split-Path $Project -Leaf
$open = Get-Process AfterFX -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like ("*" + $leaf + "*") }
if ($open) { "REFUSED: $leaf is open in After Effects"; return }
Set-Content -LiteralPath $run -Encoding ascii -Value ('app.open(new File("' + $aep + '")); $.evalFile(new File("' + $js + '")); app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); app.quit();')
$p = Start-Process -FilePath $exe -ArgumentList @('-m', '-noui', '-r', $run) -WindowStyle Hidden -PassThru
$t0 = Get-Date
while (-not (Test-Path $logf) -and ((Get-Date) - $t0).TotalSeconds -lt $Timeout) { Start-Sleep -Milliseconds 500 }
if (Test-Path $logf) { "ran in {0:n1}s (second hidden instance)" -f ((Get-Date) - $t0).TotalSeconds; Get-Content $logf -Encoding UTF8 } else { "TIMEOUT after $Timeout s: no log" }
$null = $p.WaitForExit(45000)
if (-not $p.HasExited) { "still running after 45 s, left alone: " + $p.Id }
