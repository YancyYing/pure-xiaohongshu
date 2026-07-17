$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$minimumVersion = [version]"7.6.1"
if ($PSVersionTable.PSVersion -lt $minimumVersion) {
    throw "PowerShell 7.6.1 or newer is required."
}

$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root "dist"
$release = Join-Path $root "release"
$package = Get-Content -LiteralPath (Join-Path $root "package.json") -Raw | ConvertFrom-Json
$manifest = Get-Content -LiteralPath (Join-Path $root "manifest.json") -Raw | ConvertFrom-Json
if ($package.version -ne $manifest.version) {
    throw "package.json and manifest.json versions do not match."
}
$version = [string]$package.version
$archiveName = "pure-xiaohongshu-v$version.zip"
$archive = Join-Path $release $archiveName
$requiredIcons = @(16, 32, 48, 128)

Push-Location $root
try {
    & node "scripts/build.mjs"
    if ($LASTEXITCODE -ne 0) {
        throw "Build failed with exit code $LASTEXITCODE."
    }

    foreach ($size in $requiredIcons) {
        $icon = Join-Path $dist "icons/icon$size.png"
        if (-not (Test-Path -LiteralPath $icon -PathType Leaf)) {
            throw "Missing icon asset: icons/icon$size.png"
        }
    }

    New-Item -ItemType Directory -Path $release -Force | Out-Null
    if (Test-Path -LiteralPath $archive) {
        Remove-Item -LiteralPath $archive -Force
    }

    Compress-Archive -Path (Join-Path $dist "*") -DestinationPath $archive -CompressionLevel Optimal
    Write-Output "Created release/$archiveName"
}
finally {
    Pop-Location
}
