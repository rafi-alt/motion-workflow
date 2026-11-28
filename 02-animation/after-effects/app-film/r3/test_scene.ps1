# Tries one scene: builds its animated picture in a throwaway project in a hidden After Effects, renders every Step-th frame with aerender and makes a contact sheet.
# Several can run at once: builds queue for one lock, renders for three.
# & test_scene.ps1 -Scene r05 -From 600 -To 800 -Step 6        then read <scratch>
# -NoBuild re-renders the last build. -Only 620,640,660 renders exactly those frames. Full-size TIFFs land in r3_test\<scene>\f_#####.tif
param([string]$Scene, [int]$From = 0, [int]$To = 0, [int]$Step = 6, [switch]$NoBuild, [string]$Only = "", [int]$Cols = 5, [int]$Thumb = 480)
$dir = "<scratch>"
New-Item -ItemType Directory -Force $dir | Out-Null
$exe = "D:\adobe apps\Adobe After Effects 2026\Support Files\AfterFX.exe"
$aer = "D:\adobe apps\Adobe After Effects 2026\Support Files\aerender.exe"
$film = "<project>"
$js = "<project>"
$names = @{r03="R03 Highlight"; r04="R04 al-hamdu"; r05="R05 lillahi"; r06="R06 rabbi"; r07="R07 al-alamin"; r08="R08 Together"; r10="R10 End"}

function Get-Slot($prefix, $count, $waitSec) {
  $t = Get-Date
  while (((Get-Date) - $t).TotalSeconds -lt $waitSec) {
    for ($i = 1; $i -le $count; $i++) {
      $p = Join-Path $dir ("_" + $prefix + $i + ".lock")
      if ((Test-Path $p) -and ((Get-Date) - (Get-Item $p).LastWriteTime).TotalMinutes -gt 12) { Remove-Item $p -Force -ErrorAction SilentlyContinue }
      try { $fs = [System.IO.File]::Open($p, 'CreateNew', 'Write', 'None'); $fs.Close(); return $p } catch { }
    }
    Start-Sleep -Milliseconds 700
  }
  throw "no $prefix slot free after $waitSec s"
}

if (-not $NoBuild) {
  $lock = Get-Slot "build" 1 600
  try {
    $logf = Join-Path $dir ($Scene + ".log")
    if (Test-Path $logf) { Remove-Item $logf -Force }
    $run = Join-Path $dir ("run_" + $Scene + ".jsx")
    Set-Content -LiteralPath $run -Encoding ascii -Value ('var R3_SCENE = "' + $Scene + '"; app.open(new File("' + $film + '")); $.evalFile(new File("' + $js + '")); app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); app.quit();')
    $p = Start-Process -FilePath $exe -ArgumentList @('-m', '-noui', '-r', $run) -WindowStyle Hidden -PassThru
    $t0 = Get-Date
    while (-not (Test-Path $logf) -and ((Get-Date) - $t0).TotalSeconds -lt 300) { Start-Sleep -Milliseconds 400 }
    if (Test-Path $logf) { "built in {0:n0} s" -f ((Get-Date) - $t0).TotalSeconds; Get-Content $logf -Encoding UTF8 } else { "BUILD TIMEOUT: no log after 300 s"; try { $p.Kill() } catch {} ; return }
    $null = $p.WaitForExit(45000)
    if (-not $p.HasExited) { try { $p.Kill() } catch {} }
  } finally { Remove-Item $lock -Force -ErrorAction SilentlyContinue }
  if (Select-String -Path $logf -Pattern "^ERR" -Quiet) { return }
}
if ($To -le 0 -and -not $Only) { return }

$out = Join-Path $dir $Scene
New-Item -ItemType Directory -Force $out | Out-Null
Get-ChildItem $out -Filter "f_*.tif" -ErrorAction SilentlyContinue | Remove-Item -Force
$copy = Join-Path $dir ($Scene + "_render.aep")
Copy-Item -LiteralPath (Join-Path $dir ($Scene + ".aep")) -Destination $copy -Force
$slot = Get-Slot "render" 3 900
try {
  $t1 = Get-Date
  if ($Only) {
    foreach ($f in ($Only -split ",")) {
      & $aer -project $copy -comp $names[$Scene] -s $f -e $f -RStemplate "Best Settings" -OMtemplate "TIFF Sequence with Alpha" -output ($out + "\f_[#####].tif") -sound OFF 2>&1 | Where-Object { $_ -match "rror:" } | Select-Object -First 4
    }
  } else {
    & $aer -project $copy -comp $names[$Scene] -s $From -e $To -i $Step -RStemplate "Best Settings" -OMtemplate "TIFF Sequence with Alpha" -output ($out + "\f_[#####].tif") -sound OFF 2>&1 | Where-Object { $_ -match "rror:" } | Select-Object -First 4
    # aerender numbers the files one apart whatever the step: give each its film frame.
    if ($Step -gt 1) {
      $fs = Get-ChildItem $out -Filter "f_*.tif" | Sort-Object Name
      for ($k = $fs.Count - 1; $k -ge 0; $k--) { Rename-Item -LiteralPath $fs[$k].FullName -NewName ("t_{0:d5}.tif" -f ($From + $k * $Step)) }
      Get-ChildItem $out -Filter "t_*.tif" | ForEach-Object { Rename-Item -LiteralPath $_.FullName -NewName ($_.Name -replace "^t_", "f_") }
    }
  }
  "rendered {0} frames in {1:n0} s" -f (Get-ChildItem $out -Filter "f_*.tif").Count, ((Get-Date) - $t1).TotalSeconds
} finally { Remove-Item $slot -Force -ErrorAction SilentlyContinue }
python -X utf8 "<project>" $out (Join-Path $dir ($Scene + "_sheet.jpg")) $Cols $Thumb
