param(
  [string]$OutputDirectory = (Join-Path $PSScriptRoot "..\public\icons"),
  [string]$StoreIconPath = (Join-Path $PSScriptRoot "..\store-assets\icon-master.png")
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

function New-RoundedDiamondPath {
  param(
    [float]$CenterX,
    [float]$CenterY,
    [float]$Radius,
    [float]$Corner
  )

  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $path.StartFigure()
  $path.AddBezier(
    $CenterX - $Corner, $CenterY - $Radius + $Corner,
    $CenterX - ($Corner * 0.38), $CenterY - $Radius,
    $CenterX + ($Corner * 0.38), $CenterY - $Radius,
    $CenterX + $Corner, $CenterY - $Radius + $Corner
  )
  $path.AddLine($CenterX + $Corner, $CenterY - $Radius + $Corner, $CenterX + $Radius - $Corner, $CenterY - $Corner)
  $path.AddBezier(
    $CenterX + $Radius - $Corner, $CenterY - $Corner,
    $CenterX + $Radius, $CenterY - ($Corner * 0.38),
    $CenterX + $Radius, $CenterY + ($Corner * 0.38),
    $CenterX + $Radius - $Corner, $CenterY + $Corner
  )
  $path.AddLine($CenterX + $Radius - $Corner, $CenterY + $Corner, $CenterX + $Corner, $CenterY + $Radius - $Corner)
  $path.AddBezier(
    $CenterX + $Corner, $CenterY + $Radius - $Corner,
    $CenterX + ($Corner * 0.38), $CenterY + $Radius,
    $CenterX - ($Corner * 0.38), $CenterY + $Radius,
    $CenterX - $Corner, $CenterY + $Radius - $Corner
  )
  $path.AddLine($CenterX - $Corner, $CenterY + $Radius - $Corner, $CenterX - $Radius + $Corner, $CenterY + $Corner)
  $path.AddBezier(
    $CenterX - $Radius + $Corner, $CenterY + $Corner,
    $CenterX - $Radius, $CenterY + ($Corner * 0.38),
    $CenterX - $Radius, $CenterY - ($Corner * 0.38),
    $CenterX - $Radius + $Corner, $CenterY - $Corner
  )
  $path.AddLine($CenterX - $Radius + $Corner, $CenterY - $Corner, $CenterX - $Corner, $CenterY - $Radius + $Corner)
  $path.CloseFigure()
  return $path
}

function New-Icon {
  param(
    [int]$Size,
    [string]$Path
  )

  $bitmap = [System.Drawing.Bitmap]::new($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.Clear([System.Drawing.Color]::White)

  $center = $Size / 2.0
  $red = [System.Drawing.ColorTranslator]::FromHtml("#A6192E")
  $rose = [System.Drawing.ColorTranslator]::FromHtml("#D7A0AA")
  $black = [System.Drawing.ColorTranslator]::FromHtml("#171717")

  try {
    if ($Size -ge 48) {
      $outer = New-RoundedDiamondPath -CenterX $center -CenterY $center -Radius ($Size * 0.405) -Corner ($Size * 0.055)
      $outerPen = [System.Drawing.Pen]::new($rose, [Math]::Max(1.6, $Size * 0.029))
      try {
        $outerPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
        $graphics.DrawPath($outerPen, $outer)
      } finally {
        $outerPen.Dispose()
        $outer.Dispose()
      }

      $cornerPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(100, $black), [Math]::Max(1.25, $Size * 0.017))
      try {
        $cornerPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $cornerPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
        $inner = $Size * 0.285
        $outerEdge = $Size * 0.405
        $graphics.DrawLines($cornerPen, @(
          [System.Drawing.PointF]::new($center - $outerEdge, $center - ($Size * 0.16)),
          [System.Drawing.PointF]::new($center - $inner, $center - ($Size * 0.16)),
          [System.Drawing.PointF]::new($center - $inner, $center - $outerEdge)
        ))
        $graphics.DrawLines($cornerPen, @(
          [System.Drawing.PointF]::new($center + $outerEdge, $center - ($Size * 0.16)),
          [System.Drawing.PointF]::new($center + $inner, $center - ($Size * 0.16)),
          [System.Drawing.PointF]::new($center + $inner, $center - $outerEdge)
        ))
        $graphics.DrawLines($cornerPen, @(
          [System.Drawing.PointF]::new($center + $outerEdge, $center + ($Size * 0.16)),
          [System.Drawing.PointF]::new($center + $inner, $center + ($Size * 0.16)),
          [System.Drawing.PointF]::new($center + $inner, $center + $outerEdge)
        ))
        $graphics.DrawLines($cornerPen, @(
          [System.Drawing.PointF]::new($center - $outerEdge, $center + ($Size * 0.16)),
          [System.Drawing.PointF]::new($center - $inner, $center + ($Size * 0.16)),
          [System.Drawing.PointF]::new($center - $inner, $center + $outerEdge)
        ))
      } finally {
        $cornerPen.Dispose()
      }
    }

    $markRadius = if ($Size -lt 48) { $Size * 0.405 } else { $Size * 0.305 }
    $cornerRadius = $markRadius * 0.16
    $shadowOffset = [Math]::Max(0.8, $Size * 0.022)
    $shadow = New-RoundedDiamondPath -CenterX ($center + $shadowOffset) -CenterY ($center + $shadowOffset) -Radius $markRadius -Corner $cornerRadius
    $mark = New-RoundedDiamondPath -CenterX $center -CenterY $center -Radius $markRadius -Corner $cornerRadius
    $shadowBrush = [System.Drawing.SolidBrush]::new($black)
    $redBrush = [System.Drawing.SolidBrush]::new($red)
    try {
      $graphics.FillPath($shadowBrush, $shadow)
      $graphics.FillPath($redBrush, $mark)
    } finally {
      $redBrush.Dispose()
      $shadowBrush.Dispose()
      $mark.Dispose()
      $shadow.Dispose()
    }

    $glyphPen = [System.Drawing.Pen]::new([System.Drawing.Color]::White, [Math]::Max(1.45, $Size * 0.057))
    try {
      $glyphPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
      $glyphPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
      $glyphPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

      $pX = $center - ($markRadius * 0.34)
      $top = $center - ($markRadius * 0.43)
      $bottom = $center + ($markRadius * 0.44)
      $pMid = $center - ($markRadius * 0.01)
      $pRight = $center + ($markRadius * 0.02)
      $pPath = [System.Drawing.Drawing2D.GraphicsPath]::new()
      try {
        $pPath.StartFigure()
        $pPath.AddLine($pX, $bottom, $pX, $top)
        $pPath.AddLine($pX, $top, $pRight, $top)
        $pPath.AddBezier(
          $pRight, $top,
          $center + ($markRadius * 0.26), $top,
          $center + ($markRadius * 0.26), $pMid,
          $pRight, $pMid
        )
        $pPath.AddLine($pRight, $pMid, $pX, $pMid)
        $graphics.DrawPath($glyphPen, $pPath)
      } finally {
        $pPath.Dispose()
      }

      $jX = $center + ($markRadius * 0.31)
      $jTopLeft = $center + ($markRadius * 0.12)
      $jBottom = $center + ($markRadius * 0.23)
      $jPath = [System.Drawing.Drawing2D.GraphicsPath]::new()
      try {
        $jPath.StartFigure()
        $jPath.AddLine($jTopLeft, $top, $jX, $top)
        $jPath.AddLine($jX, $top, $jX, $jBottom)
        $jPath.AddBezier(
          $jX, $jBottom,
          $jX, $center + ($markRadius * 0.54),
          $center - ($markRadius * 0.02), $center + ($markRadius * 0.54),
          $center - ($markRadius * 0.12), $center + ($markRadius * 0.32)
        )
        $graphics.DrawPath($glyphPen, $jPath)
      } finally {
        $jPath.Dispose()
      }
    } finally {
      $glyphPen.Dispose()
    }

    $bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $graphics.Dispose()
    $bitmap.Dispose()
  }
}

New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$OutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path
foreach ($size in @(16, 32, 48, 128)) {
  New-Icon -Size $size -Path (Join-Path $OutputDirectory "icon$size.png")
}
$storeIconDirectory = Split-Path -Parent $StoreIconPath
New-Item -ItemType Directory -Path $storeIconDirectory -Force | Out-Null
$StoreIconPath = [System.IO.Path]::GetFullPath($StoreIconPath)
New-Icon -Size 1024 -Path $StoreIconPath

Write-Output "Generated high-contrast extension icons in $OutputDirectory and $StoreIconPath"
