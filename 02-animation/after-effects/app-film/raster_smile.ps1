# Rasterises the supplied moonapp-smile SVG, unaltered, for After Effects. Uses Edge because PyMuPDF drops the SVG's luminance masks and paints the body black.
$svg = "<project>"
$out = "<project>"
$tmp = "<scratch>"
New-Item -ItemType Directory -Force $tmp | Out-Null
$url = "file:///" + ($svg -replace ' ', '%20')
Set-Content -LiteralPath "$tmp\page.html" -Encoding utf8 -Value "<!doctype html><html><body style='margin:0;background:transparent'><img src='$url' width='2048' height='2048' style='display:block'></body></html>"
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$page = "file:///" + ("$tmp\page.html" -replace '\\', '/')
Start-Process -FilePath $edge -Wait -ArgumentList @("--headless=new", "--disable-gpu", "--hide-scrollbars", "--user-data-dir=$tmp\profile", "--default-background-color=00000000", "--window-size=2048,2048", "--screenshot=$tmp\smile.png", $page)
Copy-Item -LiteralPath "$tmp\smile.png" -Destination $out -Force
Get-Item -LiteralPath $out | Select-Object Length, LastWriteTime
