param(
    [string]$Esbuild = ""
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$candidates = @(
    @(
        $Esbuild,
        $env:ESBUILD,
        (Join-Path $root 'node_modules\.bin\esbuild.cmd')
    ) | Where-Object { $_ -and (Test-Path $_) }
)

if ($candidates.Count -eq 0) {
    throw 'esbuild not found. Set ESBUILD or install repository dependencies (npm ci).'
}

$esbuildPath = $candidates[0]
$common = @('--bundle', '--format=cjs', '--target=es2019', '--external:vscode', '--minify')
$desktopOut = Join-Path $root 'dist\extension.js'
$webOut = Join-Path $root 'dist\web\extension.js'
& $esbuildPath (Join-Path $root 'src\extension.ts') @common --platform=node "--outfile=$desktopOut"
if ($LASTEXITCODE -ne 0) { throw "Desktop build failed ($LASTEXITCODE)" }
& $esbuildPath (Join-Path $root 'src\extension.ts') @common --platform=browser "--outfile=$webOut"
if ($LASTEXITCODE -ne 0) { throw "Web build failed ($LASTEXITCODE)" }
