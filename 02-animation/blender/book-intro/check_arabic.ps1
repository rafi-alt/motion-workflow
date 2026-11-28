<#
.SYNOPSIS
    Independent check of the verse-2 Arabic (Task 4, step 5).

.DESCRIPTION
    1. GDI+ (Windows' own text stack, independent of HarfBuzz and shape_text.py) loads
       fonts\KFGQPC Hafs V30.ttf with System.Drawing.Text.PrivateFontCollection and draws
       verses["1:2"] right to left, black on white, to text\check_gdi.png.
    2. Blender renders Word_1..Word_4 from moonapp_quran_night.blend flat, black on white, seen
       face-on, at the same scale and baseline, to renders\tests\check_blender.png
       (scripts\render_arabic_check.py).
    3. renders\tests\check_arabic.png stacks GDI+ (top), Blender (middle) and an overlay
       (bottom: black = both, red = GDI+ only, blue = Blender only).

    Compare every join, every diacritic, the dagger alif in the fourth word and the
    shadda + kasra in the second and third words. Any real difference is a FAIL: fix it in
    Task 2's shaping. Run BUILD first.

.EXAMPLE
    pwsh -File scripts\check_arabic.ps1
    pwsh -File scripts\check_arabic.ps1 -SkipBlender      # GDI+ image only
#>
param(
    [switch]$SkipBlender,
    [string]$Blender = 'D:\steam\steamapps\common\Blender\blender.exe'
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

# Shared layout of both images (passed to the Blender script below).
$PxPerEm = 160      # pixels per em
$Width = 1300
$Height = 420
$Margin = 80        # right end of the verse's advance box, from the right edge
$Baseline = 250     # baseline, from the top edge

Add-Type -AssemblyName System.Drawing

$verses = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $root 'text\verses.json') | ConvertFrom-Json
$verse = $verses.'1:2'

$fonts = New-Object System.Drawing.Text.PrivateFontCollection
$fonts.AddFontFile((Join-Path $root 'fonts\KFGQPC Hafs V30.ttf'))
$family = $fonts.Families[0]
$style = [System.Drawing.FontStyle]::Regular
$font = New-Object System.Drawing.Font($family, [single]$PxPerEm, $style, [System.Drawing.GraphicsUnit]::Pixel)
$ascent = $PxPerEm * $family.GetCellAscent($style) / $family.GetEmHeight($style)

$bitmap = New-Object System.Drawing.Bitmap($Width, $Height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
try {
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
    $graphics.Clear([System.Drawing.Color]::White)
    $format = New-Object System.Drawing.StringFormat([System.Drawing.StringFormat]::GenericTypographic)
    $format.FormatFlags = $format.FormatFlags -bor [System.Drawing.StringFormatFlags]::DirectionRightToLeft `
        -bor [System.Drawing.StringFormatFlags]::NoWrap
    # Right to left, the line starts at the rectangle's right edge; its top is one ascent above the baseline.
    $rect = New-Object System.Drawing.RectangleF(0, [single]($Baseline - $ascent), [single]($Width - $Margin), [single]$Height)
    $graphics.DrawString($verse, $font, [System.Drawing.Brushes]::Black, $rect, $format)
    $gdiPath = Join-Path $root 'text\check_gdi.png'
    $bitmap.Save($gdiPath, [System.Drawing.Imaging.ImageFormat]::Png)
}
finally {
    $graphics.Dispose()
    $bitmap.Dispose()
    $font.Dispose()
    $fonts.Dispose()
}
Write-Output "GDI+: drew verses[""1:2""] ($($verse.Length) code points) in '$($family.Name)' -> $gdiPath"

if (-not $SkipBlender) {
    $blend = Join-Path $root 'moonapp_quran_night.blend'
    if (-not (Test-Path -LiteralPath $blend)) { throw "no ${blend}: run BUILD first" }
    & $Blender -b $blend --python-exit-code 1 -P (Join-Path $root 'scripts\render_arabic_check.py') -- `
        --px-per-em $PxPerEm --width $Width --height $Height --margin $Margin --baseline $Baseline --gdi $gdiPath |
        Where-Object { $_ -match '^CHECK' } | Write-Output
    if ($LASTEXITCODE -ne 0) { throw "the Blender check render failed (exit code $LASTEXITCODE)" }
}
