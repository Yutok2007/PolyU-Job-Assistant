param(
  [string]$Version = "2.0.0",
  [string]$DistributionDirectory = (Join-Path $PSScriptRoot "..\dist"),
  [string]$OutputPath = (Join-Path $PSScriptRoot "..\polyu-job-assistant-v2.0.0.zip")
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem

$distribution = (Resolve-Path -LiteralPath $DistributionDirectory).Path
$manifestPath = Join-Path $distribution "manifest.json"
if (-not (Test-Path -LiteralPath $manifestPath)) {
  throw "dist/manifest.json is missing. Run pnpm build first."
}

$manifest = Get-Content -Raw -LiteralPath $manifestPath | ConvertFrom-Json
if ($manifest.version -ne $Version) {
  throw "Built manifest version '$($manifest.version)' does not match release version '$Version'."
}

$gmailClientId = [string]$manifest.oauth2.client_id
if ([string]::IsNullOrWhiteSpace($gmailClientId) -or $gmailClientId.StartsWith("000000000000-")) {
  throw "Gmail OAuth is not configured. Set POLYU_GMAIL_OAUTH_CLIENT_ID, rebuild, and then package v$Version."
}

$outputFullPath = [System.IO.Path]::GetFullPath($OutputPath)
$workspaceRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
if (-not $outputFullPath.StartsWith($workspaceRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Release ZIP must stay inside the project workspace."
}

$staging = Join-Path ([System.IO.Path]::GetTempPath()) "polyu-job-assistant-release-$Version-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Path $staging | Out-Null

try {
  Get-ChildItem -LiteralPath $distribution -Force | ForEach-Object {
    if ($_.PSIsContainer) {
      Copy-Item -LiteralPath $_.FullName -Destination $staging -Recurse
    } elseif ($_.Extension -ne ".map") {
      Copy-Item -LiteralPath $_.FullName -Destination $staging
    }
  }

  Get-ChildItem -LiteralPath $staging -Recurse -File -Filter "*.map" | Remove-Item -Force
  Compress-Archive -Path (Join-Path $staging "*") -DestinationPath $outputFullPath -CompressionLevel Optimal -Force

  $archive = [System.IO.Compression.ZipFile]::OpenRead($outputFullPath)
  try {
    $entryNames = @($archive.Entries | ForEach-Object { $_.FullName.Replace("\", "/") })
    if ($entryNames -notcontains "manifest.json") {
      throw "Release ZIP does not contain manifest.json at its root."
    }
    if ($entryNames | Where-Object { $_.EndsWith(".map", [System.StringComparison]::OrdinalIgnoreCase) }) {
      throw "Release ZIP unexpectedly contains source maps."
    }
  } finally {
    $archive.Dispose()
  }

  $hash = Get-FileHash -LiteralPath $outputFullPath -Algorithm SHA256
  Write-Output "Created $outputFullPath"
  Write-Output "SHA256 $($hash.Hash)"
} finally {
  $resolvedTempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
  $resolvedStaging = [System.IO.Path]::GetFullPath($staging)
  if ($resolvedStaging.StartsWith($resolvedTempRoot, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $resolvedStaging)) {
    Remove-Item -LiteralPath $resolvedStaging -Recurse -Force
  }
}
