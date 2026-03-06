$ErrorActionPreference = "Stop"

if (-not $env:MONGO_URI) {
    throw "MONGO_URI is required"
}

$backupRoot = if ($env:BACKUP_DIR) { $env:BACKUP_DIR } else { ".\backups" }
$retainDays = if ($env:BACKUP_RETAIN_DAYS) { [int]$env:BACKUP_RETAIN_DAYS } else { 14 }
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$targetDir = Join-Path $backupRoot $timestamp

New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
Write-Host "Creating backup at $targetDir"

mongodump --uri="$env:MONGO_URI" --out="$targetDir"

Get-ChildItem -Path $backupRoot -Directory | Where-Object {
    $_.CreationTime -lt (Get-Date).AddDays(-$retainDays)
} | Remove-Item -Recurse -Force

Write-Host "Backup completed."
