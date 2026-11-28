# For when the user has After Effects open on something else: runs a .jsx in a second, hidden instance (-m) that opens the film, runs the script and quits. Their window isn't touched.
# Don't use it while they have the film itself open: two instances would be saving the same file.
param([string]$Script, [int]$Timeout = 180)
$dir = "<project>"
$logf = Join-Path $dir "_last_run.txt"
if (Test-Path $logf) { Remove-Item $logf -Force }
$js = ($dir -replace '\\', '/') + "/" + $Script
$aep = "<project>"
$run = "<scratch>"
$exe = "D:\adobe apps\Adobe After Effects 2026\Support Files\AfterFX.exe"
$open = Get-Process AfterFX -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like "*Moonapp_Quran_Film*" }
if ($open) { "REFUSED: the film is open in After Effects, use ae_run.ps1"; return }
$before = @(Get-Process AfterFX -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
Set-Content -LiteralPath $run -Encoding ascii -Value ('app.open(new File("' + $aep + '")); $.evalFile(new File("' + $js + '")); app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); app.quit();')
$p = Start-Process -FilePath $exe -ArgumentList @('-m', '-noui', '-r', $run) -WindowStyle Hidden -PassThru
$t0 = Get-Date
while (-not (Test-Path $logf) -and ((Get-Date) - $t0).TotalSeconds -lt $Timeout) { Start-Sleep -Milliseconds 500 }
if (Test-Path $logf) { "ran in {0:n1}s (second hidden instance)" -f ((Get-Date) - $t0).TotalSeconds; Get-Content $logf -Encoding UTF8 } else { "TIMEOUT after $Timeout s: no log" }
$t1 = Get-Date
while ((Get-Process AfterFX -ErrorAction SilentlyContinue | Where-Object { $before -notcontains $_.Id }) -and ((Get-Date) - $t1).TotalSeconds -lt 45) { Start-Sleep -Milliseconds 500 }
$left = @(Get-Process AfterFX -ErrorAction SilentlyContinue | Where-Object { $before -notcontains $_.Id } | ForEach-Object { $_.Id })
"their instances: " + ($before -join ",") + " | left running from this run: " + ($left -join ",")
