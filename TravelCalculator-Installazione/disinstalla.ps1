# Rimuove "TravelCalculator by MG" installato per l'utente corrente.
# Le stime salvate nel browser restano: esportale prima in JSON se vuoi conservarle.
$ErrorActionPreference = 'Stop'
$desktop  = [Environment]::GetFolderPath('Desktop')
$programs = [Environment]::GetFolderPath('Programs')
$targets = @(
  (Join-Path $desktop 'TravelCalculator by MG V0.lnk'),
  (Join-Path $programs 'TravelCalculator by MG V0.lnk'),
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\TravelCalculatorByMG'
)
foreach ($t in $targets) { if (Test-Path $t) { Remove-Item -Recurse -Force $t } }
$dest = Join-Path $env:LOCALAPPDATA 'TravelCalculator'
if (Test-Path $dest) {
  # Se lo script gira dalla cartella installata, la rimozione avviene dopo la chiusura.
  if ($PSScriptRoot -and ($PSScriptRoot.TrimEnd('\') -ieq $dest.TrimEnd('\'))) {
    Start-Process -WindowStyle Hidden -FilePath 'cmd.exe' -ArgumentList "/c timeout /t 2 /nobreak >nul & rmdir /s /q `"$dest`""
  } else {
    Remove-Item -Recurse -Force $dest
  }
}
Write-Host 'TravelCalculator by MG disinstallato.'
