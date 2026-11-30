# Rigenera le icone (assets/icon.png e assets/icon.ico) e la cartella
# "TravelCalculator-Installazione" con i file aggiornati dell'app.
# Uso:  powershell -ExecutionPolicy Bypass -File .\crea-pacchetto.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root   = Split-Path -Parent $MyInvocation.MyCommand.Path
$pkg    = Join-Path $root 'TravelCalculator-Installazione'
$app    = Join-Path $pkg 'app'
$assets = Join-Path $root 'assets'

# --- disegno dell'icona (aereo di carta + simbolo euro su sfondo indaco/viola)
function New-IconBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.Clear([System.Drawing.Color]::Transparent)
  $s = $size / 24.0
  $r = 5.5 * $s
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $w = $size - 1
  $path.AddArc(0, 0, 2 * $r, 2 * $r, 180, 90)
  $path.AddArc($w - 2 * $r, 0, 2 * $r, 2 * $r, 270, 90)
  $path.AddArc($w - 2 * $r, $w - 2 * $r, 2 * $r, 2 * $r, 0, 90)
  $path.AddArc(0, $w - 2 * $r, 2 * $r, 2 * $r, 90, 90)
  $path.CloseFigure()
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point $size, $size), ([System.Drawing.Color]::FromArgb(255, 79, 70, 229)), ([System.Drawing.Color]::FromArgb(255, 168, 85, 247))
  $g.FillPath($brush, $path)
  # aereo
  $pts = @(@(3.2, 12.4), @(20.8, 4.6), @(16.0, 19.4), @(11.6, 14.6), @(7.0, 17.2), @(7.9, 12.6)) | ForEach-Object { New-Object System.Drawing.PointF ([single]($_[0] * $s)), ([single]($_[1] * $s)) }
  $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
  $g.FillPolygon($white, [System.Drawing.PointF[]]$pts)
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 124, 58, 237)), ([single](0.9 * $s))
  $g.DrawLine($pen, [single](11.6 * $s), [single](14.6 * $s), [single](20.8 * $s), [single](4.6 * $s))
  # moneta euro
  if ($size -ge 24) {
    $cx = 6.2 * $s; $cy = 18.6 * $s; $cr = 4.3 * $s
    $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 245, 158, 11))), [single]($cx - $cr), [single]($cy - $cr), [single](2 * $cr), [single](2 * $cr))
    $g.DrawEllipse((New-Object System.Drawing.Pen ([System.Drawing.Color]::White), ([single](0.7 * $s))), [single]($cx - $cr), [single]($cy - $cr), [single](2 * $cr), [single](2 * $cr))
    $font = New-Object System.Drawing.Font 'Segoe UI', ([single](5.2 * $s)), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $g.DrawString([string][char]0x20AC, $font, $white, (New-Object System.Drawing.RectangleF ([single]($cx - $cr)), ([single]($cy - $cr + 0.2 * $s)), ([single](2 * $cr)), ([single](2 * $cr))), $sf)
  }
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
