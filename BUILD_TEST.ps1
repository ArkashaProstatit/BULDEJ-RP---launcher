$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
npm.cmd ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Установка зависимостей не удалась' }
npm.cmd test
if ($LASTEXITCODE -ne 0) { throw 'Тесты не пройдены' }
npm.cmd run dist
if ($LASTEXITCODE -ne 0) { throw 'Сборка не удалась' }
foreach ($file in @('dist/BULDEJ_Setup.exe','dist/BULDEJ_Setup.exe.blockmap','dist/latest.yml')) {
  if (!(Test-Path $file)) { throw "Файл не создан: $file" }
}
Write-Host 'Сборка готова в dist'
