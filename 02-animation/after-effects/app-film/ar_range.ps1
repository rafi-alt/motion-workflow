# Renders a run of frames straight from a copy of the saved project with aerender. No After Effects window or queue is involved, so it doesn't matter what's open on the user's screen.
# Then: python -X utf8 <scratch> <scratch> SHEET COLS THUMB_W
param([int]$From, [int]$To, [string]$Comp = "MOONAPP Film", [string]$Prefix = "m", [string]$Project = "<project>")
$copy = "<scratch>"
Copy-Item -LiteralPath $Project -Destination $copy -Force
$dir = "<scratch>"
New-Item -ItemType Directory -Force $dir | Out-Null
$t = Get-Date
$o = & "D:\adobe apps\Adobe After Effects 2026\Support Files\aerender.exe" -project $copy -comp $Comp -s $From -e $To -RStemplate "Best Settings" -OMtemplate "TIFF Sequence with Alpha" -output ($dir + "\" + $Prefix + "[####]_x.tif") -sound OFF 2>&1
$o | Where-Object { $_ -match "rror:" } | Select-Object -First 8
"aerender took {0:n0} s, {1} frames written" -f ((Get-Date) - $t).TotalSeconds, (Get-ChildItem $dir -Filter *.tif).Count
