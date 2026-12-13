[CmdletBinding()]
param(
    [ValidateSet('All', 'Buildings', 'Elevation')]
    [string]$Source = 'All'
)

$ErrorActionPreference = 'Stop'
$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$pilot = Join-Path $project 'map-data/adalar-odunpazari'
$null = New-Item -Path $pilot -ItemType Directory -Force
$failures = [System.Collections.Generic.List[string]]::new()

if ($Source -in 'All', 'Buildings') {
    try {
        $environment = Join-Path $project 'map-data/overture-venv'
        $python = Join-Path $environment 'Scripts/python.exe'
        if (-not (Test-Path -LiteralPath $python)) {
            & python.exe -m venv --without-pip $environment
            if ($LASTEXITCODE -ne 0) { throw 'Python ortamı oluşturulamadı.' }
        }
        $overture = Join-Path $environment 'Scripts/overturemaps.exe'
        if (-not (Test-Path -LiteralPath $overture)) {
            & python.exe -m pip --python $python install 'overturemaps==1.0.2'
            if ($LASTEXITCODE -ne 0) { throw 'Overture CLI kurulamadı.' }
        }
        $geojson = Join-Path $pilot 'overture-buildings.geojson'
        $partial = Join-Path $pilot 'overture-buildings.part.geojson'
        & $overture download '--bbox=30.510,39.762,30.526,39.779' -f geojson --type=building -o $partial
        if ($LASTEXITCODE -ne 0) { throw 'Overture indirmesi başarısız.' }
        $check = Get-Content -LiteralPath $partial -Raw | ConvertFrom-Json
        if ($check.type -ne 'FeatureCollection' -or -not $check.features.Count) {
            throw 'Overture geçerli bina kaydı döndürmedi.'
        }
        Move-Item -LiteralPath $partial -Destination $geojson -Force
        Write-Host "Overture bina kayıtları: $($check.features.Count) · $geojson"
    } catch {
        $failures.Add("Overture: $($_.Exception.Message)")
    }
}

if ($Source -in 'All', 'Elevation') {
    try {
        $tile = 'Copernicus_DSM_COG_10_N39_00_E030_00_DEM'
        $url = "https://copernicus-dem-30m.s3.amazonaws.com/$tile/$tile.tif"
        $tiff = Join-Path $pilot 'copernicus-glo30-N39E030.tif'
        $partial = "$tiff.part"
        & curl.exe --fail --silent --show-error --location --connect-timeout 10 --max-time 180 --output $partial $url
        if ($LASTEXITCODE -ne 0) { throw "Copernicus indirmesi başarısız. curl çıkış kodu $LASTEXITCODE." }
        $stream = [System.IO.File]::OpenRead($partial)
        try {
            $signature = [byte[]]::new(4)
            $read = $stream.Read($signature, 0, 4)
            if ($read -ne 4 -or [BitConverter]::ToString($signature) -notin '49-49-2A-00', '4D-4D-00-2A', '49-49-2B-00', '4D-4D-00-2B') {
                throw 'Copernicus yanıtı bir GeoTIFF değil.'
            }
        } finally {
            $stream.Dispose()
        }
        Move-Item -LiteralPath $partial -Destination $tiff -Force
        Write-Host "Copernicus GLO-30: $tiff"
    } catch {
        $failures.Add("Copernicus: $($_.Exception.Message)")
    }
}

if ($failures.Count) { throw ($failures -join [Environment]::NewLine) }
