$ErrorActionPreference = 'Stop'

$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$os = Get-CimInstance Win32_OperatingSystem
$freeRamGb = $os.FreePhysicalMemory / 1MB
$freeDiskGb = (Get-PSDrive C).Free / 1GB
if ($freeRamGb -lt 3 -or $freeDiskGb -lt 5) {
  throw ('n8n was not started. Free at least 3 GB RAM and 5 GB on C: first. Available: {0:N2} GB RAM, {1:N2} GB disk.' -f $freeRamGb, $freeDiskGb)
}

$install = Join-Path $root '.local\n8n'
$cli = Join-Path $install 'node_modules\n8n\bin\n8n'
if (-not (Test-Path -LiteralPath $cli)) {
  & npm install n8n@2.50.22 --prefix $install --no-save --no-audit --fund=false
  if ($LASTEXITCODE -ne 0) { throw 'The local n8n installation failed. Do not start a partial install.' }
}

$os = Get-CimInstance Win32_OperatingSystem
$freeRamGb = $os.FreePhysicalMemory / 1MB
if ($freeRamGb -lt 3) {
  throw ('n8n was installed but not started. Free at least 3 GB RAM before startup. Available: {0:N2} GB.' -f $freeRamGb)
}

$env:N8N_LISTEN_ADDRESS = '127.0.0.1'
$env:N8N_HOST = '127.0.0.1'
$env:N8N_PORT = '5678'
$env:N8N_USER_FOLDER = Join-Path $root '.local\n8n-user'
$env:GENERIC_TIMEZONE = 'Europe/Moscow'
$env:TZ = 'Europe/Moscow'
$env:EXECUTIONS_DATA_SAVE_ON_SUCCESS = 'none'
$env:EXECUTIONS_DATA_SAVE_ON_ERROR = 'none'
$env:EXECUTIONS_DATA_SAVE_ON_PROGRESS = 'false'
$env:EXECUTIONS_DATA_SAVE_MANUAL_EXECUTIONS = 'false'
$env:N8N_DIAGNOSTICS_ENABLED = 'false'
$env:N8N_VERSION_NOTIFICATIONS_ENABLED = 'false'

& node $cli start
exit $LASTEXITCODE
