# Invoked by Test-Family.ps1 with the same isolated API and database.
param([Parameter(Mandatory)][string]$Url, [Parameter(Mandatory)][string]$Directory)
$ErrorActionPreference = 'Stop'
if (!([uri]$Url).IsLoopback -or !(Test-Path -LiteralPath "$Directory/photos.db")) { throw 'Expected an isolated local archive' }
$api = "$Url/photos/ogy"
$assembly = Join-Path $PSScriptRoot 'bin/Release/net11.0/Family.dll'
$oldPath = $env:PhotoData
$env:PhotoData = $Directory
$client = [Net.Http.HttpClient]::new()
function Send-TestPhoto([byte[]]$Bytes, $Year='1950', $Consent='public', $Type='image/jpeg', $Caption='Rail crossing') {
    $form = [Net.Http.MultipartFormDataContent]::new()
    try {
        $body = [Net.Http.ByteArrayContent]::new($Bytes)
        $body.Headers.ContentType = [Net.Http.Headers.MediaTypeHeaderValue]::new($Type)
        $form.Add($body, 'photo', 'private-file-name.jpg')
        $form.Add([Net.Http.StringContent]::new([string]$Year), 'year')
        $form.Add([Net.Http.StringContent]::new($Consent), 'consent')
        $form.Add([Net.Http.StringContent]::new($Caption), 'caption')
        return $client.PostAsync($api,$form).GetAwaiter().GetResult()
    } finally { $form.Dispose() }
}
function Send-TestReport($Path, $Reason='privacy') {
    $json = @{reason=$Reason} | ConvertTo-Json -Compress
    $body = [Net.Http.StringContent]::new($json, [Text.Encoding]::UTF8, 'application/json')
    try { return $client.PostAsync("$Path/report",$body).GetAwaiter().GetResult().StatusCode }
    finally { $body.Dispose() }
}
try {
    if ($client.GetAsync("$Url/photos/unknown").Result.StatusCode -ne 404) { throw 'Unknown station accepted' }
    if ($client.GetAsync("${api}?page=-1").Result.StatusCode -ne 400) { throw 'Negative page accepted' }
    $fake = [byte[]](255,216,1,2,3,255,217)
    if ((Send-TestPhoto $fake -Consent 'no').StatusCode -ne 400) { throw 'Consent required' }
    if ((Send-TestPhoto $fake -Year '2999').StatusCode -ne 400) { throw 'Future year accepted' }
    if ((Send-TestPhoto $fake -Caption ('a'*121)).StatusCode -ne 400) { throw 'Caption limit not enforced' }
    if ((Send-TestPhoto $fake -Type 'text/plain').StatusCode -ne 415) { throw 'Content type not checked' }
    if ((Send-TestPhoto $fake).StatusCode -ne 422) { throw 'Corrupt JPEG accepted' }
    if ((Send-TestPhoto ([byte[]]::new(2097153))).StatusCode -ne 413) { throw 'Oversized photo accepted' }
    $original = [IO.File]::ReadAllBytes("$PSScriptRoot/../wwwroot/puzzles/img/flobecq-la-gare-train.jpg")
    $marker = [Text.Encoding]::ASCII.GetBytes('strip-this-private-comment')
    $jpeg = [byte[]](@(255,216,255,254,0,($marker.Length + 2)) + $marker + $original[2..($original.Length-1)])
    $response = Send-TestPhoto $jpeg
    if ($response.StatusCode -ne 201) { throw "Upload failed $($response.StatusCode)" }
    $id = ($response.Content.ReadAsStringAsync().Result | ConvertFrom-Json).id
    if ((Send-TestPhoto $jpeg).StatusCode -ne 409) { throw 'Duplicate photo accepted' }
    $listed = (Invoke-RestMethod $api).items
    if ($listed.Count -ne 1 -or $listed[0].year -ne 1950 -or $listed[0].id -ne $id) { throw 'Year or ID missing' }
    if ($client.GetAsync("$Url/photos/lessines/$id").Result.StatusCode -ne 404) { throw 'Station mismatch' }
    $full = $client.GetByteArrayAsync("$api/$id").Result
    $small = $client.GetByteArrayAsync("$api/$id/thumbnail").Result
    if (!$small.Length -or $small.Length -ge $full.Length -or
        [Text.Encoding]::ASCII.GetString($full).Contains('strip-this-private-comment')) { throw 'Thumbnail or metadata error' }
    $second = [IO.File]::ReadAllBytes("$PSScriptRoot/../wwwroot/puzzles/img/ellezelles-la-gare-1906.jpg")
    if ((Send-TestPhoto $second -Year '1906').StatusCode -ne 201 -or
        ((Invoke-RestMethod $api).items.year -join ',') -ne '1906,1950') { throw 'Expected oldest photo first' }
    if ((Send-TestReport "$Url/photos/lessines/$id") -ne 404 -or
        (Send-TestReport "$api/$id" 'invalid') -ne 400) { throw 'Invalid report accepted' }
    foreach ($reason in 'privacy','privacy','inaccurate') {
        if ((Send-TestReport "$api/$id" $reason) -ne 204) { throw 'Reporting failed' }
    }
    $reports = (dotnet $assembly photos reports) -join "`n"
    if (!$reports.Contains("dismiss $id") -or !$reports.Contains('inaccurate') -or
        ([regex]::Matches($reports, 'privacy')).Count -ne 1) { throw 'Report summary missing or duplicated' }
    if ((Invoke-RestMethod $api).items.Count -ne 2 -or $client.GetStringAsync($api).Result.Contains('privacy')) {
        throw 'A report changed the gallery or exposed the reason'
    }
    dotnet $assembly photos dismiss $id
    if ($LASTEXITCODE -ne 0 -or ((dotnet $assembly photos reports) -join '').Contains($id) -or
        (Send-TestReport "$api/$id" 'rights') -ne 204) { throw 'Report dismissal failed' }
    dotnet $assembly photos remove $id
    if ($LASTEXITCODE -ne 0 -or $client.GetAsync("$api/$id").Result.StatusCode -ne 404 -or
        $client.GetAsync("$api/$id/thumbnail").Result.StatusCode -ne 404 -or
        (Send-TestReport "$api/$id") -ne 404) { throw 'Removal failed' }
    'Photo validation, instant publication, year order, reporting, duplicates, metadata, isolation and removal passed'
} finally {
    $client.Dispose()
    $env:PhotoData = $oldPath
}
