# Renders stretches of a comp from copies of the saved round 3 project with aerender, several at once, and lays the frames out as a contact sheet. Nothing opens on screen.
# & film_strip.ps1 -Comp "R3 Verse" -Ranges "282-330:6","400-450:5" -Tag lift    then read <scratch>
# A range is from-to:step, or a single frame. Full-size TIFFs land in r3_film\<Tag>\f_#####.tif, named by comp frame.
param([string]$Comp = "R3 Verse", [string[]]$Ranges, [string]$Tag = "strip", [int]$Cols = 5, [int]$Thumb = 480, [string]$Project = "<project>", [int]$Par = 4, [int]$Timeout = 590)
$root = "<scratch>"
$out = Join-Path $root $Tag
New-Item -ItemType Directory -Force $out | Out-Null
Get-ChildItem $out -Filter "f_*.tif" -ErrorAction SilentlyContinue | Remove-Item -Force
$aer = "D:\adobe apps\Adobe After Effects 2026\Support Files\aerender.exe"
$t0 = Get-Date
$jobs = @()
$n = 0
foreach ($r in ($Ranges -join ",") -split ",") {
  $m = [regex]::Match($r.Trim(), '^(\d+)(?:-(\d+))?(?::(\d+))?$')
  if (-not $m.Success) { "bad range $r"; return }
  $from = [int]$m.Groups[1].Value; $to = if ($m.Groups[2].Success) { [int]$m.Groups[2].Value } else { $from }; $step = if ($m.Groups[3].Success) { [int]$m.Groups[3].Value } else { 1 }
  $n++
  $sub = Join-Path $out ("_r" + $n)
  New-Item -ItemType Directory -Force $sub | Out-Null
  Get-ChildItem $sub -Filter "f_*.tif" -ErrorAction SilentlyContinue | Remove-Item -Force
  $copy = Join-Path $root ($Tag + "_" + $n + ".aep")
  Copy-Item -LiteralPath $Project -Destination $copy -Force
  $a = @("-project", "`"$copy`"", "-comp", "`"$Comp`"", "-s", $from, "-e", $to, "-i", $step, "-RStemplate", "`"Best Settings`"", "-OMtemplate", "`"TIFF Sequence with Alpha`"", "-output", "`"$sub\f_[#####].tif`"", "-sound", "OFF")
  $jobs += [pscustomobject]@{from = $from; step = $step; sub = $sub; args = $a; log = (Join-Path $sub "log.txt"); proc = $null}
}
$next = 0
while ($true) {
  $running = @($jobs | Where-Object { $_.proc -and -not $_.proc.HasExited }).Count
  while ($running -lt $Par -and $next -lt $jobs.Count) {
    $j = $jobs[$next]
    $j.proc = Start-Process -FilePath $aer -ArgumentList $j.args -WindowStyle Hidden -PassThru -RedirectStandardOutput $j.log
    $next++; $running++
  }
  if ($next -ge $jobs.Count -and $running -eq 0) { break }
  if (((Get-Date) - $t0).TotalSeconds -gt $Timeout) { "TIMEOUT after $Timeout s"; break }
  Start-Sleep -Milliseconds 400
}
foreach ($j in $jobs) {
  # aerender numbers the files one apart whatever the step: give each its comp frame.
  $fs = Get-ChildItem $j.sub -Filter "f_*.tif" | Sort-Object Name
  for ($k = 0; $k -lt $fs.Count; $k++) { Move-Item -LiteralPath $fs[$k].FullName -Destination (Join-Path $out ("f_{0:d5}.tif" -f ($j.from + $k * $j.step))) -Force }
  Select-String -Path $j.log -Pattern "rror:" -ErrorAction SilentlyContinue | Select-Object -First 3 | ForEach-Object { $_.Line }
}
"rendered {0} frames in {1:n0} s" -f (Get-ChildItem $out -Filter "f_*.tif").Count, ((Get-Date) - $t0).TotalSeconds
python -X utf8 "<project>" $out (Join-Path $root ($Tag + "_sheet.jpg")) $Cols $Thumb
