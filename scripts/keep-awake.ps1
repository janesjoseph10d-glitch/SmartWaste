# Keeps the free Supabase project from being paused for lack of use.
#
# It opens the live site's status page, which reads the database and the newest photo. No password or key is needed.
# Supabase pauses a free project after a week with too few database requests, and says that a few a day are
# typically enough. Each run makes three. Windows Task Scheduler runs it a minute after you log in to Windows and
# every 4 hours while the computer is on. A run that was missed while it was off is made up for when it is back on.
#
#   powershell -ExecutionPolicy Bypass -File scripts\keep-awake.ps1 -Install     set it up (again after moving the folder)
#   powershell -ExecutionPolicy Bypass -File scripts\keep-awake.ps1 -Status      last runs and the next one
#   powershell -ExecutionPolicy Bypass -File scripts\keep-awake.ps1 -Uninstall   remove it
#   powershell -ExecutionPolicy Bypass -File scripts\keep-awake.ps1              one run, now
param(
  [switch]$Install,
  [switch]$Uninstall,
  [switch]$Status,
  [string]$Url = 'https://smart-waste-wine.vercel.app/api/v1/health',
  [int]$Reads = 3,
  [int]$Tries = 10,
  [int]$WaitSeconds = 35
)
$ErrorActionPreference = 'Stop'
$task = 'Smart Waste Watch - keep Supabase awake'
$folder = Join-Path $env:LOCALAPPDATA 'SmartWasteWatch'
$log = Join-Path $folder 'keep-awake.log'

function Write-Log([string]$text) {
  New-Item -ItemType Directory -Force $folder | Out-Null
  $line = '{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $text
  # The newest 200 lines are plenty.
  $old = @(if (Test-Path $log) { Get-Content $log -Tail 199 })
  Set-Content -Path $log -Value ($old + $line) -Encoding UTF8
  Write-Output $line
}

if ($Install) {
  $me = [Security.Principal.WindowsIdentity]::GetCurrent().Name
  # conhost --headless: no black window appears on the screen.
  $action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument ('--headless "{0}\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "{1}"' -f $env:SystemRoot, $PSCommandPath)
  $login = New-ScheduledTaskTrigger -AtLogOn -User $me
  $login.Delay = 'PT1M'
  $daily = New-ScheduledTaskTrigger -Daily -At '00:30'
  $daily.Repetition = (New-ScheduledTaskTrigger -Once -At '00:30' -RepetitionInterval (New-TimeSpan -Hours 4) -RepetitionDuration (New-TimeSpan -Hours 24)).Repetition
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
  $principal = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $task -Action $action -Trigger $login, $daily -Settings $settings -Principal $principal -Force -Description 'Opens the Smart Waste Watch status page so that the free Supabase project is not paused.' | Out-Null
  Write-Output "Installed: '$task'"
  return
}
if ($Uninstall) {
  Unregister-ScheduledTask -TaskName $task -Confirm:$false
  Write-Output "Removed: '$task'"
  return
}
if ($Status) {
  $t = Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue
  if ($t) { "State: $($t.State)   Next run: $(($t | Get-ScheduledTaskInfo).NextRunTime)" } else { 'Not installed.' }
  if (Test-Path $log) { Get-Content $log -Tail 10 } else { 'No runs yet.' }
  return
}

# Older Windows PowerShell does not offer TLS 1.2 by itself.
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$done = 0
$failed = 0
while ($done -lt $Reads -and $failed -lt $Tries) {
  try {
    $answer = Invoke-RestMethod -Uri $Url -TimeoutSec 60
    # The status page only answers "ok" after it has read from the database.
    if ($answer.data.database -eq 'ok') { $done++ } else { $failed++; $problem = "database: $($answer.data.database)" }
  } catch {
    # Just after the computer starts, the Wi-Fi may not be connected yet.
    $failed++
    $problem = $_.Exception.Message
  }
  # The status page remembers its answer for 30 seconds; asking sooner would not reach the database.
  if ($done -lt $Reads -and $failed -lt $Tries) { Start-Sleep -Seconds $WaitSeconds }
}
if ($done -ge $Reads) {
  Write-Log "OK - database read $done times"
  exit 0
}
Write-Log "FAILED - $done of $Reads reads, last problem: $problem"
exit 1
