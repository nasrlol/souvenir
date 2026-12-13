$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$ff=(Get-ChildItem "$env:TEMP/souvenir87-ffmpeg" -Filter ffmpeg*.exe -Recurse)[0].FullName
$cards=@('archive/lessines_carrieres_005.jpg','../postcards/ogy/ogy-3-la-station.jpg','../postcards/flobecq/flobecq-la-gare-train.jpg','../postcards/ellezelles/ellezelles-la-gare-1906.jpg')
$inputs=@();$filters='';$end=''
$i=0
foreach($s in 'lessines','ogy','flobecq','ellezelles'){
 $a=2*$i;$b=$a+1
 $inputs+=@('-loop','1','-framerate','24','-t','2.5','-i',$cards[$i],'-i',"$s.mp4")
 $filters+="[$a`:v]scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=0x211d19,setsar=1,format=yuv444p,settb=AVTB[p$i];[$b`:v]format=yuv444p,settb=AVTB[q$i];[p$i][q$i]xfade=duration=0.5:offset=2,fade=in:d=0.25,fade=out:st=8.5:d=0.5[v$i];[$b`:a]adelay=2000,apad,atrim=duration=9[a$i];"
 $end+="[v$i][a$i]";$i++
}
$filters+=$end+'concat=n=4:v=1:a=1[out][sound]'
& $ff -loglevel error -y @inputs -filter_complex $filters -map '[out]' -map '[sound]' -c:v libx264 -crf 17 -preset fast -pix_fmt yuv420p -c:a aac -movflags +faststart -metadata title='Ligne 87 | Cartes postales et reconstitutions IA' ligne87.mp4
if($LASTEXITCODE){throw 'Reel failed'}
foreach($f in Get-ChildItem *.mp4){$f.Name; & $ff -hide_banner -xerror -i $f.FullName -f null - 2>&1 | Select-String 'Duration|Error|Video: h264|Audio: aac';if($LASTEXITCODE){throw $f.Name}}
& $ff -loglevel error -y -i ligne87.mp4 -vf 'fps=1/3,scale=360:-2,tile=3x4' -frames:v 1 preview.jpg

