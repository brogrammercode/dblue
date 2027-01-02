param(
  [ValidateSet('install', 'start', 'stop', 'status', 'run')]
  [string] $Action = 'status'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $root '.dblue-dev'
$stopFile = Join-Path $logDir 'stop'
$logFile = Join-Path $logDir 'supervisor.log'
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$hash = [Security.Cryptography.SHA256]::Create()
$id = [BitConverter]::ToString($hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($root.ToLowerInvariant()))).Replace('-', '').Substring(0, 8)
$hash.Dispose()
$taskName = "Dblue Local Dev $id"

if ($Action -eq 'install') {
  $launcher = New-ScheduledTaskAction -Execute "$PSHOME\powershell.exe" `
    -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Action run" `
    -WorkingDirectory $root
  $trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
  $principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
  $settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) `
    -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1)
  Register-ScheduledTask -TaskName $taskName -Action $launcher -Trigger $trigger -Principal $principal `
    -Settings $settings -Description 'Run Dblue Web, Admin, and API locally for this workspace.' -Force | Out-Null
  $Action = 'start'
}

if ($Action -eq 'start') {
  if (Test-Path -LiteralPath $stopFile) { Remove-Item -LiteralPath $stopFile }
  Start-ScheduledTask -TaskName $taskName
  return
}

if ($Action -eq 'stop') {
  New-Item -ItemType Directory -Path $logDir -Force | Out-Null
  New-Item -ItemType File -Path $stopFile -Force | Out-Null
  for ($attempt = 0; $attempt -lt 20; $attempt++) {
    if ((Get-ScheduledTask -TaskName $taskName).State -ne 'Running') { return }
    Start-Sleep -Seconds 1
  }
  throw 'The local dev task has not stopped yet. Check .dblue-dev/supervisor.log.'
}

if ($Action -eq 'status') {
  $task = Get-ScheduledTask -TaskName $taskName
  $info = Get-ScheduledTaskInfo -TaskName $taskName
  [pscustomobject]@{
    TaskName = $task.TaskName
    State = $task.State
    LastRunTime = $info.LastRunTime
    LastTaskResult = $info.LastTaskResult
    Logs = $logDir
  }
  return
}

Set-Location -LiteralPath $root
New-Item -ItemType Directory -Path $logDir -Force | Out-Null

function Write-DevLog([string] $Message) {
  Add-Content -LiteralPath $logFile -Value "$(Get-Date -Format o) $Message"
}

function Test-DockerReady {
  $ErrorActionPreference = 'SilentlyContinue'
  & $docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
  return $LASTEXITCODE -eq 0
}

function Start-DevProcess([string] $Name, [string] $Directory, [string[]] $Arguments) {
  $commandLine = ($Arguments | ForEach-Object { '"' + $_ + '"' }) -join ' '
  $child = Start-Process -FilePath $node -ArgumentList $commandLine -WorkingDirectory $Directory `
    -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logDir "$Name.log") `
    -RedirectStandardError (Join-Path $logDir "$Name.error.log")
  Write-DevLog "Started $Name (PID $($child.Id))."
  return $child
}

$children = @()
try {
  if (Test-Path -LiteralPath $stopFile) { return }
  $node = (Get-Command node.exe).Source
  $docker = (Get-Command docker.exe).Source
  $envFile = Join-Path $root '.env.local'
  if (-not (Test-Path -LiteralPath $envFile)) { throw 'Create .env.local with pnpm env:local first.' }
  & $node "--env-file=$envFile" -e "const u=new URL(process.env.DATABASE_URL); if (!['127.0.0.1','localhost'].includes(u.hostname) || u.pathname !== '/dblue' || u.port !== '55432') process.exit(1)"
  if ($LASTEXITCODE -ne 0) { throw 'Expected the local dblue database on port 55432 in .env.local.' }

  if (-not (Test-DockerReady)) {
    & $docker desktop start --detach
    if ($LASTEXITCODE -ne 0) { throw 'Could not start Docker Desktop.' }
    for ($attempt = 0; $attempt -lt 40 -and -not (Test-DockerReady); $attempt++) {
      if (Test-Path -LiteralPath $stopFile) { return }
      Start-Sleep -Seconds 3
    }
    if (-not (Test-DockerReady)) { throw 'Docker Desktop did not become ready.' }
  }

  & $docker compose --env-file $envFile up -d --wait --wait-timeout 30 db
  if ($LASTEXITCODE -ne 0) { throw 'Local PostgreSQL did not become healthy.' }
  & $docker compose --env-file $envFile run --rm migrate
  if ($LASTEXITCODE -ne 0) { throw 'The local database migration failed.' }
  & $node 'node_modules/typescript/bin/tsc' -p 'packages/constants/tsconfig.json'
  if ($LASTEXITCODE -ne 0) { throw 'Could not compile the shared constants.' }
  if (Test-Path -LiteralPath $stopFile) { return }

  $env:NODE_ENV = 'development'
  $env:PORT = '3000'
  $children += Start-DevProcess 'api' (Join-Path $root 'apps/api') @("--env-file=$envFile", 'node_modules/@nestjs/cli/bin/nest.js', 'start', '--watch')
  $children += Start-DevProcess 'web' (Join-Path $root 'apps/web') @('node_modules/vite/bin/vite.js', '--host', 'localhost')
  $children += Start-DevProcess 'admin' (Join-Path $root 'apps/admin') @('node_modules/vite/bin/vite.js', '--host', 'localhost')

  while (-not (Test-Path -LiteralPath $stopFile)) {
    foreach ($child in $children) {
      if ($child.HasExited) { throw "A local dev process exited (PID $($child.Id), status $($child.ExitCode))." }
    }
    Start-Sleep -Seconds 2
  }
} catch {
  Write-DevLog $_.Exception.Message
  exit 1
} finally {
  foreach ($child in $children) {
    if (-not $child.HasExited) { & taskkill.exe /pid $child.Id /t /f | Out-Null }
    $child.Dispose()
  }
  Write-DevLog 'Local dev processes stopped.'
}
