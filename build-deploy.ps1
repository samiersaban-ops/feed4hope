# Builds an upload-ready copy of Feed4Hope for Apache + PHP + MySQL hosting.
# Usage (from the project folder):   .\build-deploy.ps1
# Result:
#   deploy\public_html\   -> upload the CONTENTS to your website root (e.g. public_html)
#   deploy\schema.sql     -> import once into your MySQL database (phpMyAdmin > Import)

Set-Location $PSScriptRoot

Write-Host 'Building the front end...'
# Docker writes progress to stderr, which Windows PowerShell would treat as an error, so check the exit code instead
$ErrorActionPreference = 'Continue'
docker compose run --rm --no-deps web npm run build 2>&1 | ForEach-Object { "$_" }
if ($LASTEXITCODE -ne 0) { throw 'Front-end build failed' }
$ErrorActionPreference = 'Stop'

$out = Join-Path $PSScriptRoot 'deploy'
$site = Join-Path $out 'public_html'
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Force $site | Out-Null

Copy-Item 'client\dist\*' $site -Recurse
Copy-Item 'hosting\.htaccess' $site
Copy-Item 'api' (Join-Path $site 'api') -Recurse
# Never ship local secrets
Remove-Item (Join-Path $site 'api\config.local.php') -ErrorAction SilentlyContinue
Copy-Item 'database\schema.sql' $out

Write-Host ''
Write-Host "Done. Upload the contents of $site to your website root."
Write-Host "Then copy api\config.local.sample.php to api\config.local.php on the server and fill it in."
Write-Host "Import $out\schema.sql into your MySQL database once."
