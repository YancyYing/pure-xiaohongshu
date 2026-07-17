[CmdletBinding()]
param(
    [string]$SourceRoot = (Split-Path -Parent $PSScriptRoot),
    [string]$OutputRoot = "",
    [switch]$IncludeUntracked,
    [switch]$SkipAudit
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Invoke-NativeText {
    param(
        [Parameter(Mandatory)]
        [string]$FileName,
        [Parameter(Mandatory)]
        [string[]]$Arguments
    )

    $startInfo = [System.Diagnostics.ProcessStartInfo]::new()
    $startInfo.FileName = $FileName
    $startInfo.UseShellExecute = $false
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $startInfo.StandardOutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $startInfo.StandardErrorEncoding = [System.Text.UTF8Encoding]::new($false)

    foreach ($argument in $Arguments) {
        [void]$startInfo.ArgumentList.Add($argument)
    }

    $process = [System.Diagnostics.Process]::new()
    $process.StartInfo = $startInfo
    [void]$process.Start()
    $stdout = $process.StandardOutput.ReadToEnd()
    $stderr = $process.StandardError.ReadToEnd()
    $process.WaitForExit()

    if ($process.ExitCode -ne 0) {
        $summary = $stderr.Trim()
        if ([string]::IsNullOrWhiteSpace($summary)) {
            $summary = "native command failed without diagnostic output"
        }
        throw "$FileName failed with exit code $($process.ExitCode): $summary"
    }

    return $stdout
}

function Get-FullPath {
    param(
        [Parameter(Mandatory)]
        [string]$Path
    )

    return [System.IO.Path]::GetFullPath($Path).TrimEnd(
        [System.IO.Path]::DirectorySeparatorChar,
        [System.IO.Path]::AltDirectorySeparatorChar
    )
}

function Test-PathWithin {
    param(
        [Parameter(Mandatory)]
        [string]$Candidate,
        [Parameter(Mandatory)]
        [string]$Parent
    )

    $candidateFull = Get-FullPath -Path $Candidate
    $parentFull = Get-FullPath -Path $Parent
    $boundary = $parentFull + [System.IO.Path]::DirectorySeparatorChar

    return $candidateFull.StartsWith(
        $boundary,
        [System.StringComparison]::OrdinalIgnoreCase
    )
}

if ($PSVersionTable.PSVersion -lt [version]"7.6.1") {
    throw "PowerShell 7.6.1 or newer is required. Run this script with pwsh."
}

$sourceFull = Get-FullPath -Path $SourceRoot
$repoRootRaw = Invoke-NativeText -FileName "git" -Arguments @(
    "-C",
    $sourceFull,
    "rev-parse",
    "--show-toplevel"
)
$repoRoot = Get-FullPath -Path $repoRootRaw.Trim()

if (-not [string]::Equals(
    $sourceFull,
    $repoRoot,
    [System.StringComparison]::OrdinalIgnoreCase
)) {
    throw "SourceRoot must be the root of the Git worktree."
}

$outputsRoot = Get-FullPath -Path (Join-Path $repoRoot "outputs")
if ([string]::IsNullOrWhiteSpace($OutputRoot)) {
    $outputFull = Get-FullPath -Path (Join-Path $outputsRoot "public-candidate")
} else {
    if ([System.IO.Path]::IsPathRooted($OutputRoot)) {
        $outputFull = Get-FullPath -Path $OutputRoot
    } else {
        $outputFull = Get-FullPath -Path (Join-Path $repoRoot $OutputRoot)
    }
}

if (-not (Test-PathWithin -Candidate $outputFull -Parent $outputsRoot)) {
    throw "OutputRoot must be a child directory of the repository outputs directory."
}

if (Test-Path -LiteralPath $outputFull) {
    $existing = Get-Item -LiteralPath $outputFull -Force
    if (-not $existing.PSIsContainer) {
        throw "OutputRoot already exists and is not a directory."
    }

    $firstChild = Get-ChildItem -LiteralPath $outputFull -Force | Select-Object -First 1
    if ($null -ne $firstChild) {
        throw "OutputRoot already exists and is not empty. Choose a new directory."
    }
} else {
    [void][System.IO.Directory]::CreateDirectory($outputFull)
}

$gitArguments = [System.Collections.Generic.List[string]]::new()
foreach ($argument in @(
    "-C",
    $repoRoot,
    "-c",
    "core.quotepath=false",
    "ls-files",
    "-z",
    "--cached"
)) {
    [void]$gitArguments.Add($argument)
}

if ($IncludeUntracked) {
    [void]$gitArguments.Add("--others")
    [void]$gitArguments.Add("--exclude-standard")
}

$fileListRaw = Invoke-NativeText -FileName "git" -Arguments $gitArguments.ToArray()
$relativeFiles = $fileListRaw.Split(
    [char]0,
    [System.StringSplitOptions]::RemoveEmptyEntries
) | Sort-Object -Unique

$excludedDirectoryNames = [System.Collections.Generic.HashSet[string]]::new(
    [System.StringComparer]::OrdinalIgnoreCase
)
foreach ($name in @(
    ".git",
    ".codex",
    ".agents",
    ".impeccable",
    "dist",
    "release",
    "outputs",
    "node_modules",
    "coverage",
    ".cache",
    "backup",
    "backups",
    "key",
    "keys"
)) {
    [void]$excludedDirectoryNames.Add($name)
}

$publicLedgerOverrides = [System.Collections.Generic.HashSet[string]]::new(
    [System.StringComparer]::OrdinalIgnoreCase
)
foreach ($ledgerPath in @(
    "docs/context/AGENT_LEDGER.md",
    "docs/context/HUMAN_DECISION_LEDGER.md"
)) {
    [void]$publicLedgerOverrides.Add($ledgerPath)
}

$copiedCount = 0
$excludedCount = 0
foreach ($relativeFile in $relativeFiles) {
    $normalized = $relativeFile.Replace("\", "/")
    if ([string]::IsNullOrWhiteSpace($normalized)) {
        continue
    }
    if ([System.IO.Path]::IsPathRooted($normalized)) {
        throw "Git returned an unexpected absolute path."
    }

    $segments = $normalized.Split("/", [System.StringSplitOptions]::RemoveEmptyEntries)
    if ($segments.Count -eq 0 -or $segments -contains "..") {
        throw "Git returned an unsafe relative path."
    }

    if ($publicLedgerOverrides.Contains($normalized)) {
        $excludedCount += 1
        continue
    }

    $isExcluded = $false
    foreach ($segment in $segments) {
        if ($excludedDirectoryNames.Contains($segment) -or $segment -match "\.backup-") {
            $isExcluded = $true
            break
        }
    }
    if ($isExcluded) {
        $excludedCount += 1
        continue
    }

    $sourcePath = Get-FullPath -Path (Join-Path $repoRoot $normalized)
    if (-not (Test-PathWithin -Candidate $sourcePath -Parent $repoRoot)) {
        throw "A selected source path escaped the repository root."
    }
    if (-not (Test-Path -LiteralPath $sourcePath -PathType Leaf)) {
        throw "A selected source file is missing from the worktree: $normalized"
    }

    $sourceItem = Get-Item -LiteralPath $sourcePath -Force
    if (($sourceItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "Symbolic links and reparse points are not allowed in a public snapshot: $normalized"
    }

    $destinationPath = Get-FullPath -Path (Join-Path $outputFull $normalized)
    if (-not (Test-PathWithin -Candidate $destinationPath -Parent $outputFull)) {
        throw "A selected destination path escaped OutputRoot."
    }

    $destinationDirectory = Split-Path -Parent $destinationPath
    [void][System.IO.Directory]::CreateDirectory($destinationDirectory)
    Copy-Item -LiteralPath $sourcePath -Destination $destinationPath
    $copiedCount += 1
}

$templateRoot = Join-Path $repoRoot "scripts/public-ledger-templates"
$ledgerDestinationRoot = Join-Path $outputFull "docs/context"
[void][System.IO.Directory]::CreateDirectory($ledgerDestinationRoot)

foreach ($ledgerName in @("AGENT_LEDGER.md", "HUMAN_DECISION_LEDGER.md")) {
    $templatePath = Join-Path $templateRoot $ledgerName
    if (-not (Test-Path -LiteralPath $templatePath -PathType Leaf)) {
        throw "Required public ledger template is missing: $ledgerName"
    }
    Copy-Item -LiteralPath $templatePath -Destination (Join-Path $ledgerDestinationRoot $ledgerName) -Force
}

if (-not $SkipAudit) {
    $auditScript = Join-Path $repoRoot "scripts/audit-public-tree.mjs"
    if (-not (Test-Path -LiteralPath $auditScript -PathType Leaf)) {
        throw "Public tree audit script is missing."
    }

    $auditResult = Invoke-NativeText -FileName "node" -Arguments @(
        $auditScript,
        $outputFull
    )
    Write-Host $auditResult.TrimEnd()
}

$selection = if ($IncludeUntracked) { "tracked and non-ignored untracked" } else { "tracked" }
Write-Host "Public snapshot created from $selection files."
Write-Host "Copied files: $copiedCount"
Write-Host "Excluded paths: $excludedCount"
Write-Host "Output: $outputFull"
