$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$ff=(Get-ChildItem "$env:TEMP/souvenir87-ffmpeg" -Filter ffmpeg*.exe -Recurse)[0].FullName
if(!$ff){$ff=(Get-Command ffmpeg).Source}
$look='format=gray,eq=contrast=1.025:brightness=0.005,vignette=PI/8,noise=alls=4:allf=t+u,format=yuv420p,setsar=1'
$opts=@('-an','-c:v','libx264','-preset','fast','-crf','17','-movflags','+faststart','-metadata','comment=Reconstitution IA | Ligne 87')
function Export-Scene($name,$file,$start,$frames,$effect){
 & $ff -loglevel error -y -ss $start -i "../../../ai-renders/$file-720p.mov" -frames:v $frames -vf "$look$effect" @opts "$name.mp4"
 if($LASTEXITCODE){throw $name}
 "file '$name.mp4'"
}
$parts=@(
 Export-Scene 01-prairie ogy 2 96 ',fade=in:n=9'
 Export-Scene 02-rue-ogy ogy 9.25 150 ''
 Export-Scene 03-ogy ogy 17.25 114 ''
 Export-Scene 04-hotel flobecq 22 120 ''
 Export-Scene 05-rue-flobecq flobecq 28.5 120 ''
 Export-Scene 06-quai ltx-2.5 0.125 105 ''
 Export-Scene 07-arrivee flobecq 5 216 ',fade=out:s=199:n=17'
)
$parts | Set-Content shots.txt -Encoding ascii
& $ff -loglevel error -y -f concat -safe 0 -i shots.txt -c copy -movflags +faststart -metadata title="Ligne 87 - Ogy et Flobecq | Reconstitution IA" matin-24fps.mp4
if($LASTEXITCODE){throw 'Assembly'}
& $ff -loglevel error -y -loop 1 -framerate 24 -i ../../archive/ellezelles_002.jpg -frames:v 96 -vf "scale=-2:720,pad=1280:720:(ow-iw)/2:0:black,setsar=1,format=yuv420p,fade=in:n=9,fade=out:s=80:n=16" @opts 08-ellezelles-carte.mp4
if($LASTEXITCODE){throw 'Postcard'}
& $ff -hide_banner -xerror -y -i matin-24fps.mp4 -vf "fps=1,scale=256:144,tile=5x8" -frames:v 1 preview.jpg 2>&1 | Select-String 'Duration|Video: h264|Error'
if($LASTEXITCODE){throw 'Decode'}
& $ff -loglevel error -y -i matin-24fps.mp4 -vf "select='between(n,157,168)',crop=240:132:634:442,scale=300:164,tile=4x3" -frames:v 1 pas.jpg
& $ff -loglevel error -y -i 08-ellezelles-carte.mp4 -xerror -f null -
if($LASTEXITCODE){throw 'Decode'}

