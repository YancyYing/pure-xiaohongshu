$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$minimumVersion = [version]"7.6.1"
if ($PSVersionTable.PSVersion -lt $minimumVersion) {
    throw "PowerShell 7.6.1 or newer is required."
}

Add-Type -AssemblyName System.IO.Compression.FileSystem

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$textExtensions = @(".css", ".html", ".js", ".json", ".md", ".mjs", ".txt")
$forbiddenManifestProperties = @("key", "update_url", "_metadata")
$forbiddenPathSegments = @(
    ".agents",
    ".codex",
    ".git",
    ".impeccable",
    "_metadata",
    "key",
    "keys",
    "node_modules"
)
$sensitiveContentPatterns = @(
    [regex]::new('(?im)-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),
    [regex]::new('(?i)\b(?:github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9_-]{20,})\b'),
    [regex]::new('(?i)\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|auth[_-]?token)\b\s*[:=]\s*["'']?[A-Za-z0-9_./+=-]{8,}'),
    [regex]::new('(?i)\b[A-Za-z]:[\\/]'),
    [regex]::new('(?i)(?:^|[\\/])(?:Users|home)[\\/][^\\/\s]+[\\/]'),
    [regex]::new('(?i)\.backup-')
)
$binarySensitiveContentPatterns = @(
    [regex]::new('(?im)-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),
    [regex]::new('(?i)\b(?:github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9_-]{20,})\b'),
    [regex]::new('(?i)\b[A-Za-z]:[\\/][A-Za-z0-9 _.-]{1,80}[\\/]'),
    [regex]::new('(?i)(?:^|[\\/])(?:Users|home)[\\/][^\\/\s]+[\\/]'),
    [regex]::new('(?i)\.backup-')
)

function Get-FullPath {
    param([Parameter(Mandatory)][string]$Path)

    return [System.IO.Path]::GetFullPath($Path)
}

function Test-PathEqual {
    param(
        [Parameter(Mandatory)][string]$Left,
        [Parameter(Mandatory)][string]$Right
    )

    return [System.StringComparer]::OrdinalIgnoreCase.Equals(
        (Get-FullPath -Path $Left),
        (Get-FullPath -Path $Right)
    )
}

function Assert-ReleaseRoot {
    param([Parameter(Mandatory)][string]$Path)

    $expected = Get-FullPath -Path (Join-Path $root "release")
    if (-not (Test-PathEqual -Left $Path -Right $expected)) {
        throw "Release root does not resolve to the project's release directory."
    }

    if (Test-Path -LiteralPath $expected) {
        $item = Get-Item -LiteralPath $expected -Force
        if (-not $item.PSIsContainer) {
            throw "The release path exists but is not a directory."
        }
        if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Refusing to use a release directory that is a reparse point."
        }
    }
}

function Assert-ExactReleaseDirectory {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$ExpectedName
    )

    Assert-ReleaseRoot -Path $releaseRoot
    $expected = Get-FullPath -Path (Join-Path $releaseRoot $ExpectedName)
    if (-not (Test-PathEqual -Left $Path -Right $expected)) {
        throw "Refusing to operate on a release directory other than the exact version target."
    }

    $parent = Split-Path -Parent (Get-FullPath -Path $Path)
    if (-not (Test-PathEqual -Left $parent -Right $releaseRoot)) {
        throw "The version directory is not an immediate child of release."
    }
}

function Assert-ExactReleaseFile {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$ExpectedName
    )

    Assert-ReleaseRoot -Path $releaseRoot
    $expected = Get-FullPath -Path (Join-Path $releaseRoot $ExpectedName)
    if (-not (Test-PathEqual -Left $Path -Right $expected)) {
        throw "Refusing to operate on a release file other than the exact version target."
    }

    $parent = Split-Path -Parent (Get-FullPath -Path $Path)
    if (-not (Test-PathEqual -Left $parent -Right $releaseRoot)) {
        throw "The release file is not an immediate child of release."
    }
}

function Remove-ExactReleaseDirectory {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$ExpectedName
    )

    Assert-ExactReleaseDirectory -Path $Path -ExpectedName $ExpectedName
    if (-not (Test-Path -LiteralPath $Path)) {
        return
    }

    $item = Get-Item -LiteralPath $Path -Force
    if (-not $item.PSIsContainer) {
        throw "The exact version target exists but is not a directory."
    }
    if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "Refusing to remove an exact version target that is a reparse point."
    }

    $nestedReparsePoint = Get-ChildItem -LiteralPath $Path -Force -Recurse |
        Where-Object { ($_.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0 } |
        Select-Object -First 1
    if ($null -ne $nestedReparsePoint) {
        throw "Refusing to remove an exact version target that contains a reparse point."
    }

    [System.IO.Directory]::Delete((Get-FullPath -Path $Path), $true)
}

function Remove-ExactReleaseFile {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$ExpectedName
    )

    Assert-ExactReleaseFile -Path $Path -ExpectedName $ExpectedName
    if (-not (Test-Path -LiteralPath $Path)) {
        return
    }

    $item = Get-Item -LiteralPath $Path -Force
    if ($item.PSIsContainer) {
        throw "The exact release file target exists but is a directory."
    }
    if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "Refusing to remove an exact release file that is a reparse point."
    }

    [System.IO.File]::Delete((Get-FullPath -Path $Path))
}

function Get-RelativeSlashPath {
    param(
        [Parameter(Mandatory)][string]$BasePath,
        [Parameter(Mandatory)][string]$Path
    )

    return ([System.IO.Path]::GetRelativePath($BasePath, $Path) -replace "\\", "/")
}

function Write-Utf8NoBom {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$Text
    )

    [System.IO.File]::WriteAllText($Path, $Text, $utf8NoBom)
}

function Get-Sha256 {
    param([Parameter(Mandatory)][string]$Path)

    return (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash.ToLowerInvariant()
}

function Assert-NoForbiddenPath {
    param([Parameter(Mandatory)][string]$RelativePath)

    $normalized = $RelativePath -replace "\\", "/"
    if (
        $normalized.StartsWith("/") -or
        $normalized -match '^[A-Za-z]:' -or
        $normalized -match '(^|/)\.\.(/|$)'
    ) {
        throw "Unsafe path in publishable material: $RelativePath"
    }

    foreach ($segment in $normalized.Split("/", [System.StringSplitOptions]::RemoveEmptyEntries)) {
        $lower = $segment.ToLowerInvariant()
        if ($forbiddenPathSegments -contains $lower) {
            throw "Forbidden path segment in publishable material: $RelativePath"
        }
        if ($lower -eq ".env" -or $lower.StartsWith(".env.")) {
            throw "Environment file is forbidden in publishable material: $RelativePath"
        }
    }

    $leaf = [System.IO.Path]::GetFileName($normalized)
    $extension = [System.IO.Path]::GetExtension($leaf).ToLowerInvariant()
    if ($extension -in @(".crx", ".key", ".pem")) {
        throw "Signing or packaged identity material is forbidden: $RelativePath"
    }
    if ($leaf -match '(?i)(?:^|[-_.])(?:secret|secrets|credential|credentials)(?:[-_.]|$)') {
        throw "Secret or credential file is forbidden: $RelativePath"
    }
}

function Assert-NoSensitiveText {
    param(
        [Parameter(Mandatory)][string]$Text,
        [Parameter(Mandatory)][string]$Label
    )

    foreach ($pattern in $sensitiveContentPatterns) {
        if ($pattern.IsMatch($Text)) {
            throw "Sensitive content or an internal path was detected in $Label."
        }
    }
}

function Assert-PublishableFile {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$RelativePath
    )

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Required publishable file is missing: $RelativePath"
    }

    $item = Get-Item -LiteralPath $Path -Force
    if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "Reparse points are forbidden in publishable material: $RelativePath"
    }

    Assert-NoForbiddenPath -RelativePath $RelativePath
    $extension = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
    if ($textExtensions -contains $extension) {
        $text = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
        Assert-NoSensitiveText -Text $text -Label $RelativePath
    }
    else {
        $bytes = [System.IO.File]::ReadAllBytes($Path)
        $latin1 = [System.Text.Encoding]::Latin1.GetString($bytes)
        foreach ($pattern in $binarySensitiveContentPatterns) {
            if ($pattern.IsMatch($latin1)) {
                throw "Sensitive content or an internal path was detected in $RelativePath."
            }
        }
    }
}

function Assert-ManifestIdentityFieldsAbsent {
    param(
        [Parameter(Mandatory)]$Manifest,
        [Parameter(Mandatory)][string]$Label
    )

    foreach ($property in $Manifest.PSObject.Properties) {
        if ($forbiddenManifestProperties -contains $property.Name.ToLowerInvariant()) {
            throw "Forbidden manifest identity field '$($property.Name)' found in $Label."
        }
    }
}

function Read-ZipEntryText {
    param([Parameter(Mandatory)]$Entry)

    $stream = $Entry.Open()
    try {
        $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::UTF8, $true)
        try {
            return $reader.ReadToEnd()
        }
        finally {
            $reader.Dispose()
        }
    }
    finally {
        $stream.Dispose()
    }
}

function Test-ExtensionArchive {
    param(
        [Parameter(Mandatory)][string]$ArchivePath,
        [Parameter(Mandatory)][string]$ExpectedVersion
    )

    if (-not (Test-Path -LiteralPath $ArchivePath -PathType Leaf)) {
        throw "Run npm run package first; the exact versioned extension ZIP is missing."
    }

    $archiveItem = Get-Item -LiteralPath $ArchivePath -Force
    if (($archiveItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "Refusing to use an extension ZIP that is a reparse point."
    }

    $zip = [System.IO.Compression.ZipFile]::OpenRead($ArchivePath)
    try {
        $manifestEntries = @()
        foreach ($entry in $zip.Entries) {
            $entryPath = $entry.FullName -replace "\\", "/"
            Assert-NoForbiddenPath -RelativePath $entryPath
            if ($entryPath -eq "manifest.json") {
                $manifestEntries += $entry
            }

            if ($entry.Name -and ($textExtensions -contains [System.IO.Path]::GetExtension($entry.Name).ToLowerInvariant())) {
                $entryText = Read-ZipEntryText -Entry $entry
                Assert-NoSensitiveText -Text $entryText -Label "extension/$entryPath"
            }
        }

        if ($manifestEntries.Count -ne 1) {
            throw "The extension ZIP must contain exactly one manifest.json at its root."
        }

        $zipManifestText = Read-ZipEntryText -Entry $manifestEntries[0]
        $zipManifest = $zipManifestText | ConvertFrom-Json
        Assert-ManifestIdentityFieldsAbsent -Manifest $zipManifest -Label "the packaged manifest"
        if ([string]$zipManifest.version -ne $ExpectedVersion) {
            throw "The packaged manifest version does not match the source manifest version."
        }
    }
    finally {
        $zip.Dispose()
    }
}

function Copy-PublishableFile {
    param(
        [Parameter(Mandatory)][string]$Source,
        [Parameter(Mandatory)][string]$Destination,
        [Parameter(Mandatory)][string]$PublishedRelativePath
    )

    Assert-PublishableFile -Path $Source -RelativePath $PublishedRelativePath
    $destinationParent = Split-Path -Parent $Destination
    [System.IO.Directory]::CreateDirectory($destinationParent) | Out-Null
    [System.IO.File]::Copy($Source, $Destination, $true)
    Assert-PublishableFile -Path $Destination -RelativePath $PublishedRelativePath
}

$root = Get-FullPath -Path (Split-Path -Parent $PSScriptRoot)
$manifestPath = Join-Path $root "manifest.json"
$packageJsonPath = Join-Path $root "package.json"
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
    throw "manifest.json is missing from the project root."
}
if (-not (Test-Path -LiteralPath $packageJsonPath -PathType Leaf)) {
    throw "package.json is missing from the project root."
}

$manifest = [System.IO.File]::ReadAllText($manifestPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
$packageJson = [System.IO.File]::ReadAllText($packageJsonPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
Assert-ManifestIdentityFieldsAbsent -Manifest $manifest -Label "manifest.json"

$version = [string]$manifest.version
if ($version -notmatch '^[0-9]+(?:\.[0-9]+){1,3}$') {
    throw "manifest.version must contain two to four dot-separated numeric components."
}
if ([string]$packageJson.version -ne $version) {
    throw "package.json and manifest.json versions do not match."
}

$releaseRoot = Get-FullPath -Path (Join-Path $root "release")
$kitDirectoryName = "chrome-web-store-v$version"
$kitRoot = Get-FullPath -Path (Join-Path $releaseRoot $kitDirectoryName)
$extensionArchiveName = "pure-xiaohongshu-v$version.zip"
$extensionArchive = Get-FullPath -Path (Join-Path $releaseRoot $extensionArchiveName)
$materialsArchiveName = "pure-xiaohongshu-chrome-web-store-materials-v$version.zip"
$materialsArchive = Get-FullPath -Path (Join-Path $releaseRoot $materialsArchiveName)

Assert-ExactReleaseDirectory -Path $kitRoot -ExpectedName $kitDirectoryName
Assert-ExactReleaseFile -Path $extensionArchive -ExpectedName $extensionArchiveName
Assert-ExactReleaseFile -Path $materialsArchive -ExpectedName $materialsArchiveName
Test-ExtensionArchive -ArchivePath $extensionArchive -ExpectedVersion $version
$extensionSourceHash = Get-Sha256 -Path $extensionArchive

[System.IO.Directory]::CreateDirectory($releaseRoot) | Out-Null
Remove-ExactReleaseDirectory -Path $kitRoot -ExpectedName $kitDirectoryName
Remove-ExactReleaseFile -Path $materialsArchive -ExpectedName $materialsArchiveName
[System.IO.Directory]::CreateDirectory($kitRoot) | Out-Null

$copyMap = @(
    @{ Source = "docs/store/LISTING_ZH_CN.md"; Destination = "store-listing/LISTING_ZH_CN.md" },
    @{ Source = "docs/store/LISTING_EN.md"; Destination = "store-listing/LISTING_EN.md" },
    @{ Source = "PRIVACY.md"; Destination = "compliance/PRIVACY.md" },
    @{ Source = "docs/store/PRIVACY_DISCLOSURE.md"; Destination = "compliance/PRIVACY_DISCLOSURE.md" },
    @{ Source = "docs/store/REVIEW_NOTES.md"; Destination = "compliance/REVIEW_NOTES.md" },
    @{ Source = "docs/store/DISTRIBUTION.md"; Destination = "compliance/DISTRIBUTION.md" },
    @{ Source = "docs/store/ASSET_CHECKLIST.md"; Destination = "compliance/ASSET_CHECKLIST.md" },
    @{ Source = "docs/WEB_STORE_RELEASE.md"; Destination = "release-guide/WEB_STORE_RELEASE.md" },
    @{ Source = "manifest.json"; Destination = "release-guide/manifest.json" }
)

foreach ($item in $copyMap) {
    $source = Join-Path $root $item.Source
    $destination = Join-Path $kitRoot $item.Destination
    Copy-PublishableFile -Source $source -Destination $destination -PublishedRelativePath $item.Destination
}

$storeAssetsSource = Join-Path $root "store-assets"
if (-not (Test-Path -LiteralPath $storeAssetsSource -PathType Container)) {
    throw "store-assets is missing; run npm run store-assets first."
}

$actualPageScreenshot = Join-Path $storeAssetsSource "screenshots/zh-CN/01-clean-xiaohongshu-default-1280x800.png"
if (-not (Test-Path -LiteralPath $actualPageScreenshot -PathType Leaf)) {
    throw "The required real-page experience screenshot is missing from store-assets."
}

$assetFiles = @(Get-ChildItem -LiteralPath $storeAssetsSource -Recurse -File | Sort-Object FullName)
if ($assetFiles.Count -eq 0) {
    throw "store-assets contains no files."
}

foreach ($asset in $assetFiles) {
    $assetRelative = Get-RelativeSlashPath -BasePath $storeAssetsSource -Path $asset.FullName
    $publishedRelative = "store-assets/$assetRelative"
    $destination = Join-Path $kitRoot ($publishedRelative -replace "/", [System.IO.Path]::DirectorySeparatorChar)
    Copy-PublishableFile -Source $asset.FullName -Destination $destination -PublishedRelativePath $publishedRelative
}

$kitExtensionRelative = "extension/$extensionArchiveName"
$kitExtensionArchive = Join-Path $kitRoot ($kitExtensionRelative -replace "/", [System.IO.Path]::DirectorySeparatorChar)
Copy-PublishableFile -Source $extensionArchive -Destination $kitExtensionArchive -PublishedRelativePath $kitExtensionRelative
$extensionCopyHash = Get-Sha256 -Path $kitExtensionArchive
if ($extensionCopyHash -ne $extensionSourceHash) {
    throw "The copied Chrome Web Store upload ZIP is not byte-identical to npm run package output."
}
Test-ExtensionArchive -ArchivePath $kitExtensionArchive -ExpectedVersion $version

$readMeLines = @(
    "CHROME WEB STORE UPLOAD MAP",
    "",
    "UPLOAD THIS EXACT FILE ON THE PACKAGE TAB:",
    $kitExtensionRelative,
    "",
    "DO NOT upload $materialsArchiveName on the Package tab.",
    "That archive transports listing copy, compliance notes, images, and the exact package ZIP for review.",
    "It is not an extension package.",
    "",
    "STORE LISTING COPY:",
    "store-listing/LISTING_ZH_CN.md",
    "store-listing/LISTING_EN.md",
    "",
    "PRIVACY, REVIEW, AND DISTRIBUTION COPY:",
    "compliance/PRIVACY.md",
    "compliance/PRIVACY_DISCLOSURE.md",
    "compliance/REVIEW_NOTES.md",
    "compliance/DISTRIBUTION.md",
    "compliance/ASSET_CHECKLIST.md",
    "",
    "RELEASE GUIDE:",
    "release-guide/WEB_STORE_RELEASE.md",
    "release-guide/manifest.json",
    "",
    "STORE IMAGES:",
    "store-assets/",
    "",
    "REQUIRED REAL-PAGE EXPERIENCE SCREENSHOT:",
    "store-assets/screenshots/zh-CN/01-clean-xiaohongshu-default-1280x800.png",
    "",
    "INTEGRITY:",
    "ARTIFACT-MANIFEST.json",
    "SHA256SUMS.txt",
    "",
    "PUBLIC PROJECT:",
    "https://github.com/BeiningYing/pure-xiaohongshu",
    "",
    "IMPORTANT:",
    "Verify the public privacy-policy URL before submitting for review.",
    "Keep publishing deferred until explicit human approval.",
    "Keep the unofficial and no-affiliation notice unchanged.",
    "Do not push, publish a Release, submit the store form, or publish the listing from this script.",
    "",
    "OFFICIAL HELP:",
    "https://developer.chrome.com/docs/webstore/publish",
    "https://developer.chrome.com/docs/webstore/images",
    "https://developer.chrome.com/docs/webstore/review-process"
)
$readMePath = Join-Path $kitRoot "00-READ-ME-FIRST.txt"
Write-Utf8NoBom -Path $readMePath -Text (($readMeLines -join [Environment]::NewLine) + [Environment]::NewLine)

$commit = $null
try {
    $gitResult = & git -C $root rev-parse HEAD 2>$null
    if ($LASTEXITCODE -eq 0 -and $gitResult) {
        $commit = [string]$gitResult.Trim()
    }
}
catch {
    $commit = $null
}

$assetManifest = @(
    Get-ChildItem -LiteralPath (Join-Path $kitRoot "store-assets") -Recurse -File |
        Sort-Object FullName |
        ForEach-Object {
            [ordered]@{
                path = Get-RelativeSlashPath -BasePath $kitRoot -Path $_.FullName
                bytes = $_.Length
                sha256 = Get-Sha256 -Path $_.FullName
            }
        }
)

$artifactManifest = [ordered]@{
    product = "Pure Xiaohongshu"
    version = $version
    commit = $commit
    expectedTag = "v$version"
    publicProjectUrl = "https://github.com/BeiningYing/pure-xiaohongshu"
    privacyPolicyUrl = "https://github.com/BeiningYing/pure-xiaohongshu/blob/main/PRIVACY.md"
    privacyPolicyUrlStatus = "must_be_public_and_verified_before_submission"
    publishingMode = "deferred"
    extensionPackage = [ordered]@{
        path = $kitExtensionRelative
        source = "release/$extensionArchiveName"
        bytes = (Get-Item -LiteralPath $kitExtensionArchive).Length
        sha256 = $extensionCopyHash
        uploadOnChromeWebStorePackageTab = $true
        byteIdenticalToNpmPackageOutput = $true
    }
    materialsArchive = [ordered]@{
        path = "release/$materialsArchiveName"
        purpose = "transport-and-review-only"
        uploadOnChromeWebStorePackageTab = $false
    }
    storeAssets = $assetManifest
    generatedAt = [DateTimeOffset]::UtcNow.ToString("o")
}
$artifactManifestPath = Join-Path $kitRoot "ARTIFACT-MANIFEST.json"
$artifactJson = $artifactManifest | ConvertTo-Json -Depth 8
Write-Utf8NoBom -Path $artifactManifestPath -Text ($artifactJson + [Environment]::NewLine)

$allBeforeSums = @(Get-ChildItem -LiteralPath $kitRoot -Recurse -File | Sort-Object FullName)
foreach ($file in $allBeforeSums) {
    $relative = Get-RelativeSlashPath -BasePath $kitRoot -Path $file.FullName
    Assert-PublishableFile -Path $file.FullName -RelativePath $relative
}

$checksumLines = @(
    $allBeforeSums | ForEach-Object {
        $relative = Get-RelativeSlashPath -BasePath $kitRoot -Path $_.FullName
        "$(Get-Sha256 -Path $_.FullName)  $relative"
    }
)
$checksumPath = Join-Path $kitRoot "SHA256SUMS.txt"
Write-Utf8NoBom -Path $checksumPath -Text (($checksumLines -join [Environment]::NewLine) + [Environment]::NewLine)
Assert-PublishableFile -Path $checksumPath -RelativePath "SHA256SUMS.txt"

Compress-Archive -LiteralPath $kitRoot -DestinationPath $materialsArchive -CompressionLevel Optimal
if (-not (Test-Path -LiteralPath $materialsArchive -PathType Leaf)) {
    throw "The Chrome Web Store materials archive was not created."
}

$materialsZip = [System.IO.Compression.ZipFile]::OpenRead($materialsArchive)
try {
    $expectedReadMeEntry = "$kitDirectoryName/00-READ-ME-FIRST.txt"
    $expectedPackageEntry = "$kitDirectoryName/$kitExtensionRelative"
    $entryNames = @($materialsZip.Entries | ForEach-Object { $_.FullName -replace "\\", "/" })
    if ($entryNames -notcontains $expectedReadMeEntry -or $entryNames -notcontains $expectedPackageEntry) {
        throw "The materials archive does not contain the expected versioned kit root."
    }
    foreach ($entryName in $entryNames) {
        Assert-NoForbiddenPath -RelativePath $entryName
    }
}
finally {
    $materialsZip.Dispose()
}

Write-Output "Created release/$kitDirectoryName/"
Write-Output "Chrome Web Store Package tab upload: release/$extensionArchiveName"
Write-Output "Package SHA-256: $extensionSourceHash"
Write-Output "Created transport-only materials archive: release/$materialsArchiveName"
Write-Output "Materials archive SHA-256: $(Get-Sha256 -Path $materialsArchive)"
Write-Output "Do not upload the materials archive on the Chrome Web Store Package tab."
