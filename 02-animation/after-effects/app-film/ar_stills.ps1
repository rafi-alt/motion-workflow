# Renders <scratch> with aerender from a copy of the saved project: its own process, so the open After Effects isn't blocked, and a problem in that window's render engine doesn't stop it.
# Don't rebuild the project while it runs. Then: python -X utf8 <scratch> <scratch> SHEET COLS THUMB_W
$dir = "<project>"
$out = & (Join-Path $dir "ae_run.ps1") stills_queue.jsx 120
$out
# Never render a queue left over from an earlier run.
if (-not ($out -match "queued [1-9]\d* stills in a copy: true")) { "nothing rendered"; return }
$t = Get-Date
$o = & "D:\adobe apps\Adobe After Effects 2026\Support Files\aerender.exe" -project "<scratch>" -sound OFF 2>&1
$o | Where-Object { $_ -match "rror:" } | Select-Object -First 8
"seconds per frame: " + (($o | ForEach-Object { if ($_ -match '\(1\): (\d+) Seconds?') { $matches[1] } }) -join ",")
"aerender took {0:n0} s, {1} frames written" -f ((Get-Date) - $t).TotalSeconds, (Get-ChildItem <scratch> -Filter *.tif).Count
