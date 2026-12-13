$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$ff=(Get-ChildItem "$env:TEMP/souvenir87-ffmpeg" -Filter ffmpeg*.exe -Recurse)[0].FullName
if(!$ff){$ff=(Get-Command ffmpeg).Source}
Add-Type -TypeDefinition (Get-Content -Raw platform.cs.txt) -CompilerOptions '/optimize'
$old=[Environment]::CurrentDirectory
try{
 [Environment]::CurrentDirectory=$PWD.Path
 foreach($scene in 'ellezelles','flobecq'){
 $src='../../archive/ellezelles_002.jpg'
 $crop='816:459:0:18'
 if($scene -eq 'flobecq'){$src='../../../postcards/flobecq/flobecq-interieur-de-la-gare.jpg';$crop='1280:720:0:25'}
 & $ff -loglevel error -y -i $src -vf "format=gray,crop=$crop,scale=2448:1377" -pix_fmt gray -frames:v 1 -f rawvideo plate.gray
 if($LASTEXITCODE){throw 'plate'}
 $raw="$scene-frames.gray"
 [Platform]::Render($raw,($scene -eq "flobecq"))
 & $ff -loglevel error -y -f rawvideo -video_size 2448x1377 -framerate 24 -pixel_format gray -i $raw -vf "scale=1280:720:flags=lanczos,gblur=sigma=0.56,eq=contrast=1.05:brightness=-0.018,vignette=PI/8,noise=alls=4:allf=t+u,setsar=1,format=yuv420p" -an -c:v libx264 -preset fast -crf 17 -movflags +faststart -metadata comment="Ligne 87 | Reconstitution IA et animation 3D" "$scene.mp4"
 if($LASTEXITCODE){throw 'film'}
 & $ff -loglevel error -y -i "$scene.mp4" -vf "fps=1,scale=512:288,tile=2x3" -frames:v 1 "$scene.jpg"
 $rect=if($scene -eq 'flobecq'){'150:140:1080:438'}else{'150:140:245:566'}
 & $ff -loglevel error -y -i "$scene.mp4" -vf "select='between(n,3,26)',crop=$rect,tile=6x4" -frames:v 1 "steps-$scene.jpg"
 }
}finally{[Environment]::CurrentDirectory=$old}

$listing=@('01-prairie','02-rue-ogy','03-ogy','04-hotel','05-rue-flobecq') | ForEach-Object {"file '../continu/$_.mp4'"}
$listing+=@("file 'flobecq.mp4'","file '../continu/07-arrivee.mp4'","file 'ellezelles.mp4'")
$listing | Set-Content sequence.txt -Encoding ascii
& $ff -loglevel error -y -f concat -safe 0 -i sequence.txt -c copy -movflags +faststart -metadata title="Ligne 87 - Ogy, Flobecq, Ellezelles | Reconstitution" ligne87.mp4
if($LASTEXITCODE){throw 'assembly'}
& $ff -hide_banner -xerror -i ligne87.mp4 -f null - 2>&1 | Select-String 'Duration|Video: h264|Error|frame= *1062 '
if($LASTEXITCODE){throw 'verification'}
foreach($item in 'frames.gray','flobecq-frames.gray','ellezelles-frames.gray','plate.gray'){
 $path=Join-Path $PSScriptRoot $item
 if(Test-Path -LiteralPath $path){Remove-Item -LiteralPath $path -ErrorAction Continue}
}

