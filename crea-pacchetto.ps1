# Rigenera le icone (assets/icon.png e assets/icon.ico) e la cartella
# "TravelCalculator-Installazione" con i file aggiornati dell'app.
# Uso:  powershell -ExecutionPolicy Bypass -File .\crea-pacchetto.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root   = Split-Path -Parent $MyInvocation.MyCommand.Path
$pkg    = Join-Path $root 'TravelCalculator-Installazione'
$app    = Join-Path $pkg 'app'
$assets = Join-Path $root 'assets'

# --- disegno dell'icona: aereo visto dall'alto in due toni di azzurro, in diagonale,
#     con moneta dell'euro sotto; sfondo trasparente.
function New-PolyF($list) {
  return [System.Drawing.PointF[]]($list | ForEach-Object { New-Object System.Drawing.PointF ([single]$_[0]), ([single]$_[1]) })
}
function New-IconBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.Clear([System.Drawing.Color]::Transparent)
  $s = $size / 24.0

  # aereo disegnato con il muso in alto (coordinate -10..10) e poi ruotato di 45°
  $half = @(@(0, -10.4), @(0.75, -10.0), @(1.25, -8.8), @(1.35, -2.6), @(9.6, 2.0), @(9.9, 2.6), @(9.6, 3.2),
            @(1.35, 1.3), @(1.1, 6.6), @(3.9, 8.6), @(4.0, 9.3), @(3.7, 9.6), @(0.6, 8.9), @(0, 9.9))
  $right = New-PolyF $half
  $left  = New-PolyF ($half | ForEach-Object { ,@(-$_[0], $_[1]) })
  $engR = New-PolyF @(@(3.3, -2.0), @(4.5, -2.0), @(4.5, 0.2), @(3.3, 0.2))
  $engR2 = New-PolyF @(@(6.0, -0.5), @(7.1, -0.5), @(7.1, 1.6), @(6.0, 1.6))
  $engL = New-PolyF @(@(-3.3, -2.0), @(-4.5, -2.0), @(-4.5, 0.2), @(-3.3, 0.2))
  $engL2 = New-PolyF @(@(-6.0, -0.5), @(-7.1, -0.5), @(-7.1, 1.6), @(-6.0, 1.6))
  $light = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 47, 170, 226))
  $dark  = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 37, 112, 150))

  $state = $g.Save()
  $g.TranslateTransform([single](12.0 * $s), [single](8.6 * $s))
  $g.RotateTransform(45)
  $g.ScaleTransform([single](0.76 * $s), [single](0.76 * $s))
  $g.FillPolygon($dark, $engL); $g.FillPolygon($dark, $engL2)
  $g.FillPolygon($light, $engR); $g.FillPolygon($light, $engR2)
  $g.FillPolygon($dark, $left)
  $g.FillPolygon($light, $right)
  $g.Restore($state)

  # moneta euro sotto l'aereo
  $cx = 12.0 * $s; $cy = 19.4 * $s; $cr = 4.3 * $s
  $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 245, 158, 11))), [single]($cx - $cr), [single]($cy - $cr), [single](2 * $cr), [single](2 * $cr))
  if ($size -ge 32) {
    $g.DrawEllipse((New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 217, 119, 6)), ([single](0.55 * $s))), [single]($cx - $cr + 0.3 * $s), [single]($cy - $cr + 0.3 * $s), [single](2 * $cr - 0.6 * $s), [single](2 * $cr - 0.6 * $s))
  }
  $font = New-Object System.Drawing.Font 'Segoe UI', ([single](5.5 * $s)), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
  $g.DrawString([string][char]0x20AC, $font, $white, (New-Object System.Drawing.RectangleF ([single]($cx - $cr)), ([single]($cy - $cr + 0.25 * $s)), ([single](2 * $cr)), ([single](2 * $cr))), $sf)
  $g.Dispose()
  return $bmp
}
function Get-PngBytes([int]$size) {
  $bmp = New-IconBitmap $size
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  return ,$ms.ToArray()
}

New-Item -ItemType Directory -Force $assets | Out-Null
[System.IO.File]::WriteAllBytes((Join-Path $assets 'icon.png'), (Get-PngBytes 256))
$sizes = 16, 24, 32, 48, 64, 128, 256
$pngs = @(); foreach ($sz in $sizes) { $pngs += ,(Get-PngBytes $sz) }
$ms = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter $ms
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $sz = $sizes[$i]; $len = $pngs[$i].Length
  $dim = if ($sz -ge 256) { 0 } else { $sz }
  $bw.Write([byte]$dim); $bw.Write([byte]$dim); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32); $bw.Write([UInt32]$len); $bw.Write([UInt32]$offset)
  $offset += $len
}
foreach ($p in $pngs) { $bw.Write($p) }
$bw.Flush()
[System.IO.File]::WriteAllBytes((Join-Path $assets 'icon.ico'), $ms.ToArray())
$bw.Dispose()
Write-Host 'Icone rigenerate in assets\'

# --- copia dell'app nel pacchetto
if (Test-Path $app) { Remove-Item -Recurse -Force $app }
New-Item -ItemType Directory -Force $app | Out-Null
Copy-Item (Join-Path $root 'index.html') $app
Copy-Item (Join-Path $root 'LICENSE')    $app
foreach ($d in 'css', 'js', 'assets') {
  Copy-Item -Recurse (Join-Path $root $d) (Join-Path $app $d)
}
Write-Host "Pacchetto aggiornato in: $pkg"
