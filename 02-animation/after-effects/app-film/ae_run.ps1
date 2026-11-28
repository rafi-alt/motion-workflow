# Runs a .jsx in After Effects and waits for its log. AfterFX -r needs a path with no spaces, so a small runner lives in <scratch>
# With After Effects open, the script runs in that window. With it closed, it runs in a hidden instance that opens the film, runs the script and quits, so nothing pops up on the user's screen.
param([string]$Script, [int]$Timeout = 180)
$dir = "<project>"
$logf = Join-Path $dir "_last_run.txt"
if (Test-Path $logf) { Remove-Item $logf -Force }
$js = ($dir -replace '\\', '/') + "/" + $Script
$aep = "<project>"
$run = "<scratch>"
$exe = "D:\adobe apps\Adobe After Effects 2026\Support Files\AfterFX.exe"
$hidden = -not (Get-Process AfterFX -ErrorAction SilentlyContinue)
if ($hidden) {
  Set-Content -LiteralPath $run -Encoding ascii -Value ('app.open(new File("' + $aep + '")); $.evalFile(new File("' + $js + '")); app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); app.quit();')
  $p = Start-Process -FilePath $exe -ArgumentList @('-noui', '-r', $run) -WindowStyle Hidden -PassThru
} else {
  Set-Content -LiteralPath $run -Encoding ascii -Value ('$.evalFile(new File("' + $js + '"));')
  Start-Process -FilePath $exe -ArgumentList @('-r', $run) -WindowStyle Hidden
}
$t0 = Get-Date
while (-not (Test-Path $logf) -and ((Get-Date) - $t0).TotalSeconds -lt $Timeout) { Start-Sleep -Milliseconds 500 }
if (Test-Path $logf) { "ran in {0:n1}s{1}" -f ((Get-Date) - $t0).TotalSeconds, $(if ($hidden) { " (hidden instance)" } else { "" }); Get-Content $logf -Encoding UTF8 } else { "TIMEOUT after $Timeout s: no log" }
# The next run mustn't land in an instance that's on its way out.
if ($hidden) { $t1 = Get-Date; while ((Get-Process AfterFX -ErrorAction SilentlyContinue) -and ((Get-Date) - $t1).TotalSeconds -lt 45) { Start-Sleep -Milliseconds 500 }; if (Get-Process AfterFX -ErrorAction SilentlyContinue) { "the hidden instance is still running" } }
