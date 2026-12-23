param(
    [string]$Esbuild = ""
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$candidates = @(
    @(
        $Esbuild,
        $env:ESBUILD,
        (Join-Path $root 'node_modules\.bin\esbuild.cmd'),
        'C:\Work\10-19-development\11-axelor\11.06-axelor-bridge\node_modules\.bin\esbuild.cmd'
    ) | Where-Object { $_ -and (Test-Path $_) }
)

if ($candidates.Count -eq 0) {
    throw 'esbuild introuvable. Definir ESBUILD ou installer les dependances du depot (npm install).'
}

$esbuildPath = $candidates[0]
$common = @('--bundle', '--format=cjs', '--target=es2019', '--external:vscode', '--minify')
$desktopOut = Join-Path $root 'dist\extension.js'
$webOut = Join-Path $root 'dist\web\extension.js'
& $esbuildPath (Join-Path $root 'src\extension.ts') @common --platform=node "--outfile=$desktopOut"
if ($LASTEXITCODE -ne 0) { throw "Echec build desktop ($LASTEXITCODE)" }
& $esbuildPath (Join-Path $root 'src\extension.ts') @common --platform=browser "--outfile=$webOut"
if ($LASTEXITCODE -ne 0) { throw "Echec build web ($LASTEXITCODE)" }
