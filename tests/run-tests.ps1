# Sparsame Testausführung: startet Testseiten headless in Edge und gibt NUR eine Zusammenfassung aus.
#
#   Alle Seiten (vor „Patch hochladen“):  powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1
#   Einzelne Seiten (während der Arbeit):  powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1 -Only talents,abilities
#
# Ausgabe pro Seite: "talents: 20/20 bestanden" – bei Fehlern zusätzlich nur die fehlgeschlagenen Prüfungen.
# Seiten mit eingebettetem Spiel (iframe) laufen in Echtzeit über die DevTools-Schnittstelle, alle anderen
# per --dump-dom mit virtueller Zeit. Keine kompletten DOM-Ausgaben. Exit-Code 1, wenn etwas fehlschlägt.
param(
  [string[]]$Only = @(),
  [int]$Timeout = 300   # Sekunden je Echtzeit-Seite
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
if (-not (Test-Path $edge)) { $edge = 'C:\Program Files\Microsoft\Edge\Application\msedge.exe' }
if (-not (Test-Path $edge)) { throw 'Microsoft Edge nicht gefunden.' }
$work = Join-Path $env:TEMP 'magierballerung-tests'
New-Item -ItemType Directory -Force $work | Out-Null
$baseFlags = @('--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required')

function Stop-Profile([string]$profile) {
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like "*$profile*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

# Ergebnis aus dem Text der Seite lesen: "x / y Tests bestanden" + Liste der fehlgeschlagenen Prüfungen
function Read-Result([string]$total, [string[]]$fails) {
  $m = [regex]::Match($total, '(\d+) / (\d+)')
  if (-not $m.Success) { return @{ ok = $false; passed = 0; count = 0; fails = @('KEIN ERGEBNIS (Seite hat nicht zu Ende geladen)') } }
  return @{ ok = $m.Groups[1].Value -eq $m.Groups[2].Value; passed = [int]$m.Groups[1].Value; count = [int]$m.Groups[2].Value; fails = $fails }
}

# Seite per --dump-dom (virtuelle Zeit) – für Seiten ohne eingebettetes Spiel
function Invoke-DumpDom([string]$url, [string]$name) {
  $profile = Join-Path $work ('p-' + $name + '-' + [DateTime]::Now.Ticks)
  $file = Join-Path $work ($name + '.dom.html')
  $args = $baseFlags + @("--user-data-dir=`"$profile`"", '--virtual-time-budget=15000', '--dump-dom', "`"$url`"")
  $p = Start-Process -FilePath $edge -ArgumentList $args -RedirectStandardOutput $file -NoNewWindow -PassThru
  [void]$p.WaitForExit(120000)
  Stop-Profile $profile
  Start-Sleep -Milliseconds 300
  $html = $null
  for ($i = 0; $i -lt 40 -and $null -eq $html; $i++) { try { $html = [IO.File]::ReadAllText($file, [Text.Encoding]::UTF8) } catch { Start-Sleep -Milliseconds 300 } }
  Remove-Item $profile -Recurse -Force -ErrorAction SilentlyContinue
  $total = [regex]::Match([string]$html, 'id="total">([^<]*)').Groups[1].Value
  $fails = @([regex]::Matches([string]$html, 'class="fail">(.*?)</li>') | ForEach-Object { $_.Groups[1].Value -replace '<[^>]+>', '' })
  return Read-Result $total $fails
}

# Seite in Echtzeit über DevTools – für Seiten mit eingebettetem Spiel (iframe)
function Send-Cdp($ws, [int]$id, [string]$method, $params) {
  $msg = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Compress -Depth 5
  $bytes = [Text.Encoding]::UTF8.GetBytes($msg)
  $ws.SendAsync((New-Object ArraySegment[byte] -ArgumentList @(, $bytes)), 'Text', $true, [Threading.CancellationToken]::None).Wait()
  $buf = New-Object byte[] 1048576
  $sb = New-Object Text.StringBuilder
  while ($true) {
    [void]$sb.Clear()
    do {
      $res = $ws.ReceiveAsync((New-Object ArraySegment[byte] -ArgumentList @(, $buf)), [Threading.CancellationToken]::None).Result
      [void]$sb.Append([Text.Encoding]::UTF8.GetString($buf, 0, $res.Count))
    } while (-not $res.EndOfMessage)
    $o = $sb.ToString() | ConvertFrom-Json
    if ($o.id -eq $id) { return $o }
  }
}
function Invoke-Realtime([string]$url, [string]$name, [int]$port) {
  $profile = Join-Path $work ('p-' + $name + '-' + [DateTime]::Now.Ticks)
  $args = $baseFlags + @("--user-data-dir=`"$profile`"", '--window-size=1280,800', "--remote-debugging-port=$port", "`"$url`"")
  $null = Start-Process -FilePath $edge -ArgumentList $args -PassThru -WindowStyle Hidden
  $expr = "(function(){ var t = document.getElementById('total'); if (!t) return ''; return JSON.stringify({ total: t.textContent, fails: Array.prototype.map.call(document.querySelectorAll('#results li.fail'), function (l) { return l.textContent; }) }); })()"
  try {
    $ws = $null
    for ($i = 0; $i -lt 40 -and -not $ws; $i++) {
      Start-Sleep -Milliseconds 500
      try {
        $page = (Invoke-RestMethod "http://127.0.0.1:$port/json" -TimeoutSec 2) | Where-Object { $_.type -eq 'page' } | Select-Object -First 1
        if ($page) {
          $ws = New-Object Net.WebSockets.ClientWebSocket
          $ws.ConnectAsync([Uri]$page.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait()
        }
      } catch { $ws = $null }
    }
    if (-not $ws) { return @{ ok = $false; passed = 0; count = 0; fails = @('KEINE VERBINDUNG zu Edge (DevTools)') } }
    $deadline = (Get-Date).AddSeconds($Timeout)
    $id = 1
    while ((Get-Date) -lt $deadline) {
      Start-Sleep -Seconds 2
      $r = Send-Cdp $ws ($id++) 'Runtime.evaluate' @{ expression = $expr; returnByValue = $true }
      $v = $r.result.result.value
      if ($v) { $o = $v | ConvertFrom-Json; return Read-Result $o.total @($o.fails) }
    }
    return @{ ok = $false; passed = 0; count = 0; fails = @("ZEITÜBERSCHREITUNG nach $Timeout s") }
  } finally {
    Stop-Profile $profile
    Start-Sleep -Milliseconds 300
    Remove-Item $profile -Recurse -Force -ErrorAction SilentlyContinue
  }
}

# ---------- Ablauf ----------
$pages = Get-ChildItem (Join-Path $root 'tests') -Filter '*.test.html' | Sort-Object Name
if ($Only.Count) {
  $want = $Only | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() -replace '\.test(\.html)?$', '' } | Where-Object { $_ }
  $pages = $pages | Where-Object { $want -contains ($_.BaseName -replace '\.test$', '') }
  if (-not $pages) { throw "Keine passende Testseite für: $($Only -join ', ')" }
}
$sumPassed = 0; $sumCount = 0; $failedPages = 0; $port = 9400
foreach ($t in $pages) {
  $name = $t.BaseName -replace '\.test$', ''
  $url = 'file:///' + ($t.FullName -replace '\\', '/')
  $realtime = (Get-Content -Raw -Encoding UTF8 $t.FullName) -match '<iframe|createElement\(.iframe.\)'
  $res = if ($realtime) { Invoke-Realtime $url $name ($port++) } else { Invoke-DumpDom $url $name }
  $sumPassed += $res.passed; $sumCount += $res.count
  if ($res.ok) {
    Write-Output ('{0}: {1}/{2} bestanden' -f $name, $res.passed, $res.count)
  } else {
    $failedPages++
    Write-Output ('{0}: {1}/{2} bestanden – FEHLER:' -f $name, $res.passed, $res.count)
    foreach ($f in $res.fails) { Write-Output ('  ✘ ' + ($f -replace '^\s*✘\s*', '')) }
  }
}
Write-Output ('GESAMT: {0}/{1} bestanden{2}' -f $sumPassed, $sumCount, $(if ($failedPages) { " – $failedPages Seite(n) mit Fehlern" } else { '' }))
Remove-Item (Join-Path $work '*.dom.html') -Force -ErrorAction SilentlyContinue
if ($failedPages) { exit 1 }
