param(
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\vsix')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$package = Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
$version = $package.version
$displayName = if ($package.displayName) { $package.displayName } else { $package.name }
$repoUrl = $package.repository.url
$bugsUrl = $package.bugs.url
$homepageUrl = $package.homepage
$outputDir = [System.IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
$vsixPath = Join-Path $outputDir "$($package.name)-$version.vsix"
if (Test-Path $vsixPath) { Remove-Item $vsixPath -Force }

$description = [System.Security.SecurityElement]::Escape($package.description)
$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
    <Metadata>
        <Identity Language="en-US" Id="$($package.name)" Version="$version" Publisher="$($package.publisher)" />
        <DisplayName>$displayName</DisplayName>
        <Description xml:space="preserve">$description</Description>
        <Tags>__web_extension</Tags>
        <Categories>$($package.categories -join ',')</Categories>
        <GalleryFlags>Public</GalleryFlags>
        <Properties>
            <Property Id="Microsoft.VisualStudio.Code.Engine" Value="$($package.engines.vscode)" />
            <Property Id="Microsoft.VisualStudio.Code.ExtensionDependencies" Value="" />
            <Property Id="Microsoft.VisualStudio.Code.ExtensionPack" Value="" />
            <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace,web" />
            <Property Id="Microsoft.VisualStudio.Code.LocalizedLanguages" Value="" />
            <Property Id="Microsoft.VisualStudio.Code.EnabledApiProposals" Value="" />
            <Property Id="Microsoft.VisualStudio.Code.ExecutesCode" Value="true" />
            <Property Id="Microsoft.VisualStudio.Services.Links.Source" Value="$repoUrl" />
            <Property Id="Microsoft.VisualStudio.Services.Links.Getstarted" Value="$repoUrl" />
            <Property Id="Microsoft.VisualStudio.Services.Links.GitHub" Value="$repoUrl" />
            <Property Id="Microsoft.VisualStudio.Services.Links.Support" Value="$bugsUrl" />
            <Property Id="Microsoft.VisualStudio.Services.Links.Learn" Value="$homepageUrl" />
            <Property Id="Microsoft.VisualStudio.Services.GitHubFlavoredMarkdown" Value="true" />
            <Property Id="Microsoft.VisualStudio.Services.Content.Pricing" Value="Free" />
        </Properties>
        <License>extension/LICENSE.txt</License>
        <Icon>extension/assets/icon.png</Icon>
    </Metadata>
    <Installation>
        <InstallationTarget Id="Microsoft.VisualStudio.Code" />
    </Installation>
    <Dependencies />
    <Assets>
        <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" />
        <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true" />
        <Asset Type="Microsoft.VisualStudio.Services.Content.Changelog" Path="extension/CHANGELOG.md" Addressable="true" />
        <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt" Addressable="true" />
        <Asset Type="Microsoft.VisualStudio.Services.Icons.Default" Path="extension/assets/icon.png" Addressable="true" />
    </Assets>
</PackageManifest>
"@
$contentTypes = @"
<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension=".js" ContentType="application/javascript"/><Default Extension=".json" ContentType="application/json"/><Default Extension=".md" ContentType="text/markdown"/><Default Extension=".png" ContentType="image/png"/><Default Extension=".txt" ContentType="text/plain"/><Default Extension=".vsixmanifest" ContentType="text/xml"/></Types>
"@

$zip = [System.IO.Compression.ZipFile]::Open($vsixPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    $entries = [ordered]@{
        'extension.vsixmanifest' = $manifest
        '[Content_Types].xml' = $contentTypes
        'extension/package.json' = (Get-Content (Join-Path $root 'package.json') -Raw)
        'extension/README.md' = (Get-Content (Join-Path $root 'README.md') -Raw)
        'extension/CHANGELOG.md' = (Get-Content (Join-Path $root 'CHANGELOG.md') -Raw)
        'extension/LICENSE.txt' = (Get-Content (Join-Path $root 'LICENSE.txt') -Raw)
    }
    foreach ($entryName in $entries.Keys) {
        $entry = $zip.CreateEntry($entryName, [System.IO.Compression.CompressionLevel]::Optimal)
        $writer = New-Object System.IO.StreamWriter($entry.Open(), [System.Text.UTF8Encoding]::new($false))
        try { $writer.Write($entries[$entryName]) } finally { $writer.Dispose() }
    }
    $files = @(
        'assets/icon.png',
        'assets/example.png',
        'dist/extension.js',
        'dist/web/extension.js'
    )
    foreach ($relative in $files) {
        $source = Join-Path $root $relative
        $entryName = 'extension/' + $relative.Replace('\', '/')
        $entry = $zip.CreateEntry($entryName, [System.IO.Compression.CompressionLevel]::Optimal)
        $inputStream = [System.IO.File]::OpenRead($source)
        $outputStream = $entry.Open()
        try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose(); $inputStream.Dispose() }
    }
}
finally {
    $zip.Dispose()
}

Write-Output $vsixPath
