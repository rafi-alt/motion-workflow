# Rasterises the supplied Moonapp SVG with only its eyes and mouth taken out, so the rig's own eyes and mouth can sit on it. Uses Edge because PyMuPDF drops the SVG's luminance masks. See raster_smile.ps1.
$svg = "<scratch>"
$out = "<project>"
$tmp = "<scratch>"
New-Item -ItemType Directory -Force $tmp | Out-Null
$url = "file:///" + ($svg -replace ' ', '%20')
Set-Content -LiteralPath "$tmp\page.html" -Encoding utf8 -Value "<!doctype html><html><body style='margin:0;background:transparent'><img src='$url' width='2048' height='2048' style='display:block'></body></html>"
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$page = "file:///" + ("$tmp\page.html" -replace '\\', '/')
Start-Process -FilePath $edge -Wait -ArgumentList @("--headless=new", "--disable-gpu", "--hide-scrollbars", "--user-data-dir=$tmp\profile", "--default-background-color=00000000", "--window-size=2048,2048", "--screenshot=$tmp\body.png", $page)
Copy-Item -LiteralPath "$tmp\body.png" -Destination $out -Force
Get-Item -LiteralPath $out | Select-Object Length, LastWriteTime
