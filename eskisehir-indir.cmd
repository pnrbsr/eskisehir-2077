@echo off
setlocal
cd /d "%~dp0"
if exist "map-data\TR-26\boundary.json" (
  call npm run download:province -- --archive
) else (
  call npm run download:province
)
if errorlevel 1 (
  echo Indirme tamamlanamadi. Devam etmek icin tekrar calistirin.
  pause
  exit /b 1
)
echo Harita map-data\TR-26 klasorune kaydedildi.
pause
