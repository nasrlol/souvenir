# Run from PowerShell 7.3 or later. Uses an isolated folder and ephemeral loopback port.
$ErrorActionPreference = 'Stop'
dotnet build "$PSScriptRoot/Family.csproj" --configuration Release --verbosity quiet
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
$cards = 'ellezelles', 'flobecq', 'ogy', 'junction', 'square', 'timetable', 'crossing', 'finale'

function Start-FamilyTestServer {
    $assembly = Join-Path $PSScriptRoot 'bin/Release/net11.0/Family.dll'
    $origins = 'http://localhost:5161,https://game.example.org'
    $process = Start-Process dotnet -ArgumentList "`"$assembly`" --urls $url --FamilyData `"$dir`" --PhotoData `"$dir/photos`" --FamilyOrigin $origins" -PassThru -WindowStyle Hidden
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
    if (!$response.Headers.CacheControl.NoStore) { throw 'Room data must not be cached' }
    $headers = @{ Origin = 'https://game.example.org'; 'Access-Control-Request-Method' = 'POST'; 'Access-Control-Request-Headers' = 'Content-Type' }
    $preflight = Invoke-WebRequest $endpoint -Method Options -Headers $headers
    if ($preflight.Headers['Access-Control-Allow-Origin'][0] -ne $headers.Origin) { throw 'Configured origin blocked' }
    $headers.Origin = 'https://outside.example.org'
    $preflight = Invoke-WebRequest $endpoint -Method Options -Headers $headers
    if ($preflight.Headers['Access-Control-Allow-Origin']) { throw 'Unexpected origin allowed' }
    if ($http.GetAsync("$url/family/bad").Result.StatusCode -ne 400) { throw 'Invalid room' }
    if ((Send-FamilyTestCard 'X' 'Anne' 'ogy').Result.StatusCode -ne 400) { throw 'Invalid player' }
    if ((Send-FamilyTestCard $first ('x'*21) 'ogy').Result.StatusCode -ne 400) { throw 'Long name' }
    if ((Send-FamilyTestCard $first '  ' 'ogy').Result.StatusCode -ne 400) { throw 'Empty name' }
    if ((Send-FamilyTestCard $first "Anne`n" 'ogy').Result.StatusCode -ne 400) { throw 'Invalid character' }
    if ((Send-FamilyTestCard $first 'Anne' 'other').Result.StatusCode -ne 400) { throw 'Invalid card' }
    if ((Send-FamilyTestCard $first ('x'*2500) 'ogy').Result.StatusCode -ne 413) { throw 'Body limit not enforced' }
    if (Test-Path -LiteralPath (Join-Path $dir "$room.json")) { throw 'No awards yet, no data expected' }

    $pending = foreach ($i in 1..4) {
        foreach ($card in $cards[0..6]) {
            Send-FamilyTestCard $first 'Anne' $card
            Send-FamilyTestCard $second 'Zoé' $card
        }
    }
    foreach ($request in $pending) {
        if ($request.Result.StatusCode -ne 200) { throw 'Award request failed' }
    }
    $board = Invoke-RestMethod $endpoint
    if ($board.Count -ne 2 -or $board[0].name -ne 'Anne' -or
        $board[0].cards.Count -ne 7 -or $board[1].cards.Count -ne 7) { throw 'Tie or duplicate error' }
    if ((Send-FamilyTestCard $second 'Changed' 'finale').Result.StatusCode -ne 200) { throw 'Finale error' }
    $otherRoom = [guid]::NewGuid().ToString('N')
    if ($http.GetStringAsync("$url/family/$otherRoom").Result -ne '[]') { throw 'Room isolation error' }
    $server.Kill()
    $server.WaitForExit()
    $server = Start-FamilyTestServer
    $board = Invoke-RestMethod $endpoint
    if ($board[0].player -ne $second -or $board[0].name -ne 'Zoé' -or
        (Compare-Object $cards $board[0].cards)) { throw 'Persistence, name or ordering error' }
    $pending = foreach ($i in 1..62) {
        Send-FamilyTestCard ([guid]::NewGuid().ToString('N')) "Player $i" 'crossing'
    }
    foreach ($request in $pending) {
        if ($request.Result.StatusCode -ne 200) { throw 'Failed to fill the room' }
    }
    if ((Send-FamilyTestCard $otherRoom 'Extra' 'ogy').Result.StatusCode -ne 409) { throw 'Room limit failed' }
    if ((Send-FamilyTestCard $first 'Anne' 'finale').Result.StatusCode -ne 200) { throw 'Existing player blocked' }
    $board = Invoke-RestMethod $endpoint
    if ($board.Count -ne 64 -or $board[0].player -ne $first -or $board[1].player -ne $second -or
        (Compare-Object $cards $board[0].cards)) { throw 'Complete collection or tie error' }
    'Family service checks passed for all eight cards, concurrent ties, room limits, privacy and persistence'
    & "$PSScriptRoot/Test-PhotoArchive.ps1" -Url $url -Directory "$dir/photos"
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
    if (Test-Path -LiteralPath "$dir/photos") {
        foreach ($name in 'photos.db','photos.db-journal','photos.db-shm','photos.db-wal') {
            [IO.File]::Delete((Join-Path "$dir/photos" $name))
        }
        [IO.Directory]::Delete("$dir/photos")
    }
    [IO.Directory]::Delete($dir)
}
