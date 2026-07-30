param(
  [string]$OutputDirectory = (Join-Path $PSScriptRoot "..\store-assets")
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

function New-RoundedPath {
  param(
    [System.Drawing.RectangleF]$Rectangle,
    [float]$Radius
  )

  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $diameter = $Radius * 2
  $path.AddArc($Rectangle.X, $Rectangle.Y, $diameter, $diameter, 180, 90)
  $path.AddArc($Rectangle.Right - $diameter, $Rectangle.Y, $diameter, $diameter, 270, 90)
  $path.AddArc($Rectangle.Right - $diameter, $Rectangle.Bottom - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($Rectangle.X, $Rectangle.Bottom - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

function Fill-RoundedRectangle {
  param(
    [System.Drawing.Graphics]$Graphics,
    [System.Drawing.Brush]$Brush,
    [System.Drawing.RectangleF]$Rectangle,
    [float]$Radius
  )

  $path = New-RoundedPath -Rectangle $Rectangle -Radius $Radius
  try {
    $Graphics.FillPath($Brush, $path)
  } finally {
    $path.Dispose()
  }
}

function Draw-BrandBackground {
  param(
    [System.Drawing.Graphics]$Graphics,
    [int]$Width,
    [int]$Height
  )

  $canvas = [System.Drawing.Rectangle]::new(0, 0, $Width, $Height)
  $gradient = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    $canvas,
    [System.Drawing.ColorTranslator]::FromHtml("#171717"),
    [System.Drawing.ColorTranslator]::FromHtml("#5A1520"),
    18
  )
  try {
    $Graphics.FillRectangle($gradient, $canvas)
  } finally {
    $gradient.Dispose()
  }

  $glow = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(44, 215, 160, 170))
  try {
    $diameter = [Math]::Max($Width, $Height) * 0.82
    $Graphics.FillEllipse(
      $glow,
      [float]($Width * 0.58),
      [float](-$Height * 0.46),
      [float]$diameter,
      [float]$diameter
    )
  } finally {
    $glow.Dispose()
  }

  $linePen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(55, 215, 160, 170), [Math]::Max(1, $Height / 280))
  try {
    for ($index = 0; $index -lt 5; $index += 1) {
      $offset = $index * ($Height * 0.09)
      $Graphics.DrawBezier(
        $linePen,
        [System.Drawing.PointF]::new([float]($Width * 0.48), [float]($Height * 0.85 + $offset)),
        [System.Drawing.PointF]::new([float]($Width * 0.67), [float]($Height * 0.42 + $offset)),
        [System.Drawing.PointF]::new([float]($Width * 0.83), [float]($Height * 0.48 + $offset)),
        [System.Drawing.PointF]::new([float]($Width * 1.05), [float]($Height * 0.12 + $offset))
      )
    }
  } finally {
    $linePen.Dispose()
  }
}

function Draw-BrandMark {
  param(
    [System.Drawing.Graphics]$Graphics,
    [float]$X,
    [float]$Y,
    [float]$Size
  )

  $iconPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\store-assets\icon-master.png"))
  $icon = [System.Drawing.Image]::FromFile($iconPath)
  try {
    $Graphics.DrawImage($icon, [System.Drawing.RectangleF]::new($X, $Y, $Size, $Size))
  } finally {
    $icon.Dispose()
  }
}

function Draw-Text {
  param(
    [System.Drawing.Graphics]$Graphics,
    [string]$Text,
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$FontSize,
    [System.Drawing.FontStyle]$Style,
    [System.Drawing.Color]$Color
  )

  $font = [System.Drawing.Font]::new("Segoe UI", $FontSize, $Style, [System.Drawing.GraphicsUnit]::Pixel)
  $brush = [System.Drawing.SolidBrush]::new($Color)
  $format = [System.Drawing.StringFormat]::new()
  try {
    $format.Alignment = [System.Drawing.StringAlignment]::Near
    $format.LineAlignment = [System.Drawing.StringAlignment]::Near
    $format.Trimming = [System.Drawing.StringTrimming]::EllipsisCharacter
    $Graphics.DrawString($Text, $font, $brush, [System.Drawing.RectangleF]::new($X, $Y, $Width, $Height), $format)
  } finally {
    $format.Dispose()
    $brush.Dispose()
    $font.Dispose()
  }
}

function New-Canvas {
  param(
    [int]$Width,
    [int]$Height
  )

  $bitmap = [System.Drawing.Bitmap]::new($Width, $Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  Draw-BrandBackground -Graphics $graphics -Width $Width -Height $Height

  return @{
    Bitmap = $bitmap
    Graphics = $graphics
  }
}

function Draw-MatchPanel {
  param(
    [System.Drawing.Graphics]$Graphics,
    [System.Drawing.RectangleF]$Panel,
    [float]$Scale
  )

  $panelBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(238, 255, 255, 255))
  try {
    Fill-RoundedRectangle -Graphics $Graphics -Brush $panelBrush -Rectangle $Panel -Radius (24 * $Scale)
  } finally {
    $panelBrush.Dispose()
  }

  $dark = [System.Drawing.ColorTranslator]::FromHtml("#171717")
  $muted = [System.Drawing.ColorTranslator]::FromHtml("#6F6465")
  $blue = [System.Drawing.ColorTranslator]::FromHtml("#A6192E")
  Draw-Text -Graphics $Graphics -Text "Explainable match" -X ($Panel.X + 30 * $Scale) -Y ($Panel.Y + 25 * $Scale) -Width ($Panel.Width - 60 * $Scale) -Height (40 * $Scale) -FontSize (24 * $Scale) -Style ([System.Drawing.FontStyle]::Bold) -Color $dark

  $labels = @("Major relevance", "Skills", "Interests")
  $values = @(0.92, 0.84, 0.78)
  for ($index = 0; $index -lt $labels.Count; $index += 1) {
    $rowY = $Panel.Y + (84 + $index * 64) * $Scale
    Draw-Text -Graphics $Graphics -Text $labels[$index] -X ($Panel.X + 30 * $Scale) -Y $rowY -Width (170 * $Scale) -Height (28 * $Scale) -FontSize (17 * $Scale) -Style ([System.Drawing.FontStyle]::Regular) -Color $muted
    $track = [System.Drawing.RectangleF]::new($Panel.X + 210 * $Scale, $rowY + 5 * $Scale, 205 * $Scale, 14 * $Scale)
    $trackBrush = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml("#E9DADD"))
    $fillBrush = [System.Drawing.SolidBrush]::new($blue)
    try {
      Fill-RoundedRectangle -Graphics $Graphics -Brush $trackBrush -Rectangle $track -Radius (7 * $Scale)
      $fill = [System.Drawing.RectangleF]::new($track.X, $track.Y, [float]($track.Width * $values[$index]), $track.Height)
      Fill-RoundedRectangle -Graphics $Graphics -Brush $fillBrush -Rectangle $fill -Radius (7 * $Scale)
    } finally {
      $fillBrush.Dispose()
      $trackBrush.Dispose()
    }
  }

  $badge = [System.Drawing.RectangleF]::new($Panel.Right - 126 * $Scale, $Panel.Bottom - 74 * $Scale, 94 * $Scale, 44 * $Scale)
  $badgeBrush = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml("#F4E5E8"))
  try {
    Fill-RoundedRectangle -Graphics $Graphics -Brush $badgeBrush -Rectangle $badge -Radius (22 * $Scale)
  } finally {
    $badgeBrush.Dispose()
  }
  Draw-Text -Graphics $Graphics -Text "88%" -X $badge.X -Y ($badge.Y + 6 * $Scale) -Width $badge.Width -Height (34 * $Scale) -FontSize (22 * $Scale) -Style ([System.Drawing.FontStyle]::Bold) -Color ([System.Drawing.ColorTranslator]::FromHtml("#A6192E"))
}

function Save-Png {
  param(
    [System.Drawing.Bitmap]$Bitmap,
    [string]$Path
  )

  $Bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
}

New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$white = [System.Drawing.Color]::White
$softWhite = [System.Drawing.Color]::FromArgb(220, 255, 255, 255)

$small = New-Canvas -Width 440 -Height 280
try {
  $graphics = $small.Graphics
  Draw-BrandMark -Graphics $graphics -X 28 -Y 28 -Size 58
  Draw-Text -Graphics $graphics -Text "PolyU Job Assistant" -X 104 -Y 27 -Width 306 -Height 44 -FontSize 25 -Style ([System.Drawing.FontStyle]::Bold) -Color $white
  Draw-Text -Graphics $graphics -Text "Smarter, private job matching" -X 105 -Y 64 -Width 300 -Height 28 -FontSize 14 -Style ([System.Drawing.FontStyle]::Regular) -Color $softWhite
  Draw-Text -Graphics $graphics -Text "Match. Explain. Rank." -X 28 -Y 124 -Width 360 -Height 46 -FontSize 30 -Style ([System.Drawing.FontStyle]::Bold) -Color $white
  Draw-Text -Graphics $graphics -Text "Local-first profile matching with optional AI." -X 30 -Y 171 -Width 370 -Height 32 -FontSize 16 -Style ([System.Drawing.FontStyle]::Regular) -Color $softWhite

  $pill = [System.Drawing.RectangleF]::new(28, 224, 202, 34)
  $pillBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(42, 255, 255, 255))
  try {
    Fill-RoundedRectangle -Graphics $graphics -Brush $pillBrush -Rectangle $pill -Radius 17
  } finally {
    $pillBrush.Dispose()
  }
  Draw-Text -Graphics $graphics -Text "EN  |  ZH-CN  |  ZH-TW" -X 43 -Y 230 -Width 180 -Height 24 -FontSize 13 -Style ([System.Drawing.FontStyle]::Bold) -Color $white

  $smallPath = Join-Path $OutputDirectory "promo-small-440x280.png"
  Save-Png -Bitmap $small.Bitmap -Path $smallPath
} finally {
  $small.Graphics.Dispose()
  $small.Bitmap.Dispose()
}

$marquee = New-Canvas -Width 1400 -Height 560
try {
  $graphics = $marquee.Graphics
  Draw-BrandMark -Graphics $graphics -X 90 -Y 72 -Size 92
  Draw-Text -Graphics $graphics -Text "PolyU Job Assistant" -X 215 -Y 72 -Width 560 -Height 62 -FontSize 43 -Style ([System.Drawing.FontStyle]::Bold) -Color $white
  Draw-Text -Graphics $graphics -Text "Smarter, private job matching" -X 218 -Y 132 -Width 520 -Height 40 -FontSize 24 -Style ([System.Drawing.FontStyle]::Regular) -Color $softWhite
  Draw-Text -Graphics $graphics -Text "Find better-fit opportunities." -X 90 -Y 252 -Width 720 -Height 74 -FontSize 48 -Style ([System.Drawing.FontStyle]::Bold) -Color $white
  Draw-Text -Graphics $graphics -Text "Local-first matching  |  Explainable ranking  |  Optional AI" -X 94 -Y 337 -Width 710 -Height 42 -FontSize 22 -Style ([System.Drawing.FontStyle]::Regular) -Color $softWhite

  $languagePill = [System.Drawing.RectangleF]::new(92, 421, 260, 50)
  $languageBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(42, 255, 255, 255))
  try {
    Fill-RoundedRectangle -Graphics $graphics -Brush $languageBrush -Rectangle $languagePill -Radius 25
  } finally {
    $languageBrush.Dispose()
  }
  Draw-Text -Graphics $graphics -Text "EN  |  ZH-CN  |  ZH-TW" -X 122 -Y 431 -Width 210 -Height 32 -FontSize 17 -Style ([System.Drawing.FontStyle]::Bold) -Color $white

  Draw-MatchPanel -Graphics $graphics -Panel ([System.Drawing.RectangleF]::new(855, 72, 455, 395)) -Scale 1
  Draw-Text -Graphics $graphics -Text "Unofficial student tool" -X 94 -Y 502 -Width 310 -Height 28 -FontSize 16 -Style ([System.Drawing.FontStyle]::Regular) -Color ([System.Drawing.Color]::FromArgb(175, 255, 255, 255))

  $marqueePath = Join-Path $OutputDirectory "promo-marquee-1400x560.png"
  Save-Png -Bitmap $marquee.Bitmap -Path $marqueePath
} finally {
  $marquee.Graphics.Dispose()
  $marquee.Bitmap.Dispose()
}

Write-Output "Generated Chrome Web Store promotional assets in $OutputDirectory"
