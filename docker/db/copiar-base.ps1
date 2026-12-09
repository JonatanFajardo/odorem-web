# Copia la base SQLite local (la que usa la API en Windows) a docker/db/DB_Odorem.db para que Docker la use.
# El .db NO se sube a git (tiene los datos reales).
#
#   pwsh docker/db/copiar-base.ps1
#
# Docker solo copia la base si su volumen está vacío. Para reemplazar la de Docker por esta copia nueva:
#   docker compose down -v      (borra el volumen con los datos de Docker)
#   docker compose up -d

$ErrorActionPreference = 'Stop'
$origen = Join-Path $env:USERPROFILE 'DB_Odorem.db'
$destino = Join-Path $PSScriptRoot 'DB_Odorem.db'

if (-not (Test-Path $origen)) { throw "No existe $origen" }
Copy-Item $origen $destino -Force
Write-Host "Listo: $destino"
