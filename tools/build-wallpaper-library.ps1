param(
  [string]$SourceRoot = 'D:\04_Game\Steam\steamapps\workshop\content\431960',
  [int]$Limit = 20
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$targetRoot = Join-Path $projectRoot 'static\wallpapers\library'
$manifestPath = Join-Path $projectRoot 'static\wallpapers\library.json'

if (-not (Test-Path -LiteralPath $SourceRoot)) {
  throw "Wallpaper Engine Workshop directory was not found: $SourceRoot"
}

New-Item -ItemType Directory -Force -Path $targetRoot | Out-Null
Get-ChildItem -LiteralPath $targetRoot -File | Remove-Item -Force

$entries = @()
foreach ($directory in Get-ChildItem -LiteralPath $SourceRoot -Directory) {
  if ($entries.Count -ge $Limit) { break }
  $projectPath = Join-Path $directory.FullName 'project.json'
  if (-not (Test-Path -LiteralPath $projectPath)) { continue }

  try { $project = Get-Content -Raw -LiteralPath $projectPath | ConvertFrom-Json }
  catch { continue }

  $previewName = [string]$project.preview
  if ([string]::IsNullOrWhiteSpace($previewName)) { continue }
  $previewPath = Join-Path $directory.FullName $previewName
  if (-not (Test-Path -LiteralPath $previewPath)) { continue }

  $preview = Get-Item -LiteralPath $previewPath
  $extension = $preview.Extension.ToLowerInvariant()
  if ($extension -notmatch '^\.(jpg|jpeg|png|gif|webp|avif)$') { continue }

  $assetName = $directory.Name + $extension
  Copy-Item -LiteralPath $preview.FullName -Destination (Join-Path $targetRoot $assetName) -Force

  $tags = @($project.tags | ForEach-Object { [string]$_ })
  $entries += [ordered]@{
    id = $directory.Name
    title = if ([string]::IsNullOrWhiteSpace([string]$project.title)) { $directory.Name } else { [string]$project.title }
    type = if ([string]::IsNullOrWhiteSpace([string]$project.type)) { 'scene' } else { [string]$project.type }
    tags = $tags
    rating = if ([string]::IsNullOrWhiteSpace([string]$project.contentrating)) { '未分级' } else { [string]$project.contentrating }
    description = [string]$project.description
    workshopId = $directory.Name
    url = "/wallpapers/library/$assetName"
  }
}

$entries | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $manifestPath -Encoding utf8
Write-Output "Generated $($entries.Count) wallpaper previews"
Write-Output "Manifest $manifestPath"
