# Run from PowerShell 7 or later. Uses an isolated folder and ephemeral loopback port.
$ErrorActionPreference = 'Stop'
dotnet build "$PSScriptRoot/Family.csproj" --verbosity quiet
if ($LASTEXITCODE) { throw 'Build failed' }

$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$listener.Start()
$url = "http://127.0.0.1:$($listener.LocalEndpoint.Port)"
$listener.Stop()
$dir = [IO.Directory]::CreateTempSubdirectory('family-test-').FullName
$room = [guid]::NewGuid().ToString('N')
$endpoint = "$url/family/$room"
$http = [Net.Http.HttpClient]::new()
$http.DefaultRequestHeaders.Add('Origin', 'http://localhost:5161')
$first = [guid]::NewGuid().ToString('N')
$second = [guid]::NewGuid().ToString('N')

function Start-FamilyTestServer {
    $assembly = Join-Path $PSScriptRoot 'bin/Debug/net11.0/Family.dll'
    $process = Start-Process dotnet -ArgumentList "`"$assembly`" --urls $url --FamilyData `"$dir`"" -PassThru -WindowStyle Hidden
    for ($i=0; $i -lt 50; $i++) {
        if ($process.HasExited) { throw 'API failed to launch' }
        try {
            if ($http.GetAsync($endpoint).Result.IsSuccessStatusCode) { return $process }
        } catch {}
        Start-Sleep -Milliseconds 100
    }
    $process.Kill()
    throw 'API failed to respond'
}

function Send-FamilyTestCard($player, $name, $card) {
    $json = @{ player=$player; name=$name; card=$card } | ConvertTo-Json -Compress
    $body = [Net.Http.StringContent]::new($json, [Text.Encoding]::UTF8, 'application/json')
    return $http.PostAsync($endpoint, $body)
}

try {
    $server = Start-FamilyTestServer
    $response = $http.GetAsync($endpoint).Result
    if ($response.Content.ReadAsStringAsync().Result -ne '[]') { throw 'Expected empty room' }
    if (!$response.Headers.Contains('Access-Control-Allow-Origin')) { throw 'Missing CORS header' }
    if ($http.GetAsync("$url/family/bad").Result.StatusCode -ne 400) { throw 'Invalid room' }
    if ((Send-FamilyTestCard 'X' 'Anne' 'ogy').Result.StatusCode -ne 400) { throw 'Invalid player' }
    if ((Send-FamilyTestCard $first ('x'*21) 'ogy').Result.StatusCode -ne 400) { throw 'Long name' }
    if ((Send-FamilyTestCard $first 'Anne' 'other').Result.StatusCode -ne 400) { throw 'Invalid card' }

    $pending = foreach ($i in 1..8) {
        foreach ($card in 'ellezelles', 'flobecq', 'ogy') {
            Send-FamilyTestCard $first 'Anne' $card
            Send-FamilyTestCard $second 'Zoé' $card
        }
    }
    foreach ($request in $pending) {
        if ($request.Result.StatusCode -ne 200) { throw 'Award request failed' }
    }
    $board = Invoke-RestMethod $endpoint
    if ($board.Count -ne 2 -or $board[0].name -ne 'Anne' -or
        $board[0].cards.Count -ne 3 -or $board[1].cards.Count -ne 3) { throw 'Tie or duplicate error' }
    if ((Send-FamilyTestCard $second 'Zoé' 'finale').Result.StatusCode -ne 200) { throw 'Finale error' }
    $server.Kill()
    $server.WaitForExit()
    $server = Start-FamilyTestServer
    $board = Invoke-RestMethod $endpoint
    if ($board[0].player -ne $second -or $board[0].cards.Count -ne 4) { throw 'Persistence or ordering error' }
    'Family service checks passed'
}
finally {
    if ($server -and !$server.HasExited) {
        $server.Kill()
        $server.WaitForExit()
    }
    $http.Dispose()
    foreach ($file in "$room.json", "$room.json.tmp") {
        $path = Join-Path $dir $file
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path }
    }
    [IO.Directory]::Delete($dir)
}
