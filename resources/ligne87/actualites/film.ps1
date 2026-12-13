$ErrorActionPreference='Stop'
Set-Location C:/dev/souvenir/resources/ligne87
$ff=(Get-ChildItem "$env:TEMP/souvenir87-ffmpeg" -Filter ffmpeg*.exe -Recurse)[0].FullName
Set-Location actualites
Add-Type -AssemblyName System.Drawing
$actors=@{}
foreach($pair in @('man 4448f97e','woman db877ce3','case d91d5cae','bike 8db9a06e')){
 $name,$id=$pair.Split(' ')
 if(!(Test-Path "poses/$name.png")){
 & $ff -loglevel error -y -i "poses/$id.png" -vf "format=rgba,colorkey=0xffffff:0.065:0.18,lutrgb=r='val*0.85':g='val*0.85':b='val*0.85'" -frames:v 1 "poses/$name.png"
 }
 $atlas=[Drawing.Bitmap]::new((Resolve-Path "poses/$name.png").Path)
 $w=$atlas.Width/4;$h=$atlas.Height/2
 for($k=0;$k -lt 8;$k++){
 $box=[Drawing.Rectangle]::new([math]::Round(($k%4)*$w),[math]::Floor($k/4)*$h,[math]::Floor($w),[math]::Floor($h))
 $im=$atlas.Clone($box,$atlas.PixelFormat)
 $actors["$name$k"]=$im
 $mirror=$im.Clone();$mirror.RotateFlip('RotateNoneFlipX')
 $actors["R$name$k"]=$mirror
 }
 $atlas.Dispose()
}
function Add-Traveller($name,$x,$y,$height,$phase,$width=1.0){
 $k=[int][math]::Floor(8*($phase%1))
 $a=$actors["$name$k"]
 $bicycle=$name.EndsWith('bike')
 $wide=if($bicycle){1.12}else{0.51}
 for($m=1;$m -le 5;$m++){
 $shade=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(20,12,12,12))
 $r=$height*$wide*(0.6+0.12*$m)
 $g.FillEllipse($shade,[float]($x-$r*.5),[float]($y-$height*.006*$m),[float]$r,[float]($height*.012*$m));$shade.Dispose()
 }
 $bob=if($bicycle){0}else{0.012*[math]::Cos(4*[math]::PI*$phase)}
 $s=$height*(1.053-$bob)
 $g.DrawImage($a,[Drawing.RectangleF]::new($x-$s*$width/2,$y-$s*.98,$s*$width,$s))
}
$film="format=gray,scale=960:720:flags=lanczos,setsar=1,gblur=sigma=0.56,eq=contrast=1.03:brightness='0.006*sin(29*t)+0.004*cos(17*t)':eval=frame,vignette=PI/6,noise=alls=6:allf=t+u,format=yuv420p"
function Save-Scene($name,$file,$left,$top,$cw,$ch,$count){
 $src=[Drawing.Bitmap]::new((Resolve-Path $file).Path)
 $frame=[Drawing.Bitmap]::new($cw,$ch,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
 $g=[Drawing.Graphics]::FromImage($frame);$g.InterpolationMode='HighQualityBicubic'
 $g.TranslateTransform(-$left,-$top)
 $p=[Diagnostics.Process]::new();$p.StartInfo.FileName=$ff
 $p.StartInfo.Arguments="-loglevel error -y -f image2pipe -framerate 16 -vcodec bmp -i pipe:0 -vf `"$film`" -c:v libx264 -preset fast -crf 20 -movflags +faststart -metadata title=`"$name | Reconstitution IA`" $name.mp4"
 $p.StartInfo.RedirectStandardInput=$true;$p.StartInfo.UseShellExecute=$false;$p.StartInfo.CreateNoWindow=$true
 $p.StartInfo.WorkingDirectory=$PWD.Path;$null=$p.Start()
 $ms=[IO.MemoryStream]::new()
 for($n=0;$n -lt $count;$n++){
 $t=$n/16.0
 $g.DrawImage($src,[Drawing.Rectangle]::new(0,0,$src.Width,$src.Height),0,0,$src.Width,$src.Height,[Drawing.GraphicsUnit]::Pixel)
 switch($name){
 '02-rue-ogy'{
 $q=1/(1+.095*$t)
 Add-Traveller man (590+480*$q) (628+137*$q) (146*$q) ($t*.94) 
 $q=1/(1-.058*$t)
 Add-Traveller Rwoman (590+420*$q) (622+111*$q) (106*$q) ($t*.83+.45)
 }
 '03-ogy'{
 $q=1/(1+.082*$t)
 Add-Traveller man (1800-700*$q) (630+104*$q) (100*$q) ($t*.96+.14)
 $x=1680-275*$t
 Add-Traveller Rbike $x (807-.079*($x-780)) (144-.042*($x-780)) ($t*.89)
 }
 '05-flobecq'{
 $q=1/(1+.07*$t)
 Add-Traveller man (1010+174*$q) (444+144*$q) (146*$q) ($t*.98+.3)
 $q=1/(1-.054*$t)
 Add-Traveller woman (1010-353*$q) (442+64*$q) (69*$q) ($t*.84+.7)
 $q=1/(1+.123*$t)
 Add-Traveller case (1010-590*$q) (446+95*$q) (98*$q) ($t*.89) .84
 }
 '07-ellezelles'{
 $q=1/(1+.145*$t)
 Add-Traveller man (258-54*$q) (319+144*$q) (160*$q) ($t*1.01+.7)
 $q=1/(1+.142*$t)
 Add-Traveller Rcase (325+439*$q) (334+47*$q) (80*$q) ($t*.94+.2) .88
 }
 }
 $ms.SetLength(0);$frame.Save($ms,[Drawing.Imaging.ImageFormat]::Bmp);$ms.WriteTo($p.StandardInput.BaseStream)
 }
 $p.StandardInput.Close();$p.WaitForExit();if($p.ExitCode){throw $name}
 $ms.Dispose();$g.Dispose();$frame.Dispose();$src.Dispose();$name
}
Save-Scene 02-rue-ogy ../../postcards/ogy/ogy-2-rue-de-la-station.jpg 410 197 1040 780 80
Save-Scene 03-ogy ../../postcards/ogy/ogy-3-la-station.jpg 362 134 1144 858 88
Save-Scene 05-flobecq ../../postcards/flobecq/flobecq-interieur-de-la-gare.jpg 278 46 936 702 88
Save-Scene 07-ellezelles ../archive/ellezelles_002.jpg 129 22 608 456 80
function Export-Cut($name,$file,$start,$length,$x){
 & $ff -loglevel error -y -ss $start -i "../../ai-renders/$file-720p.mov" -t $length -an -vf "fps=16,crop=960:720:$x`:0,$film" -c:v libx264 -preset fast -crf 20 -movflags +faststart -metadata title="$name | Reconstitution IA" "$name.mp4"
 if($LASTEXITCODE){throw $name}
}
Export-Cut 01-prairie ogy 2 4.5 110
Export-Cut 04-hotel flobecq 22 5 320
Export-Cut 06-arrivee flobecq 5 8 210
$clips=Get-ChildItem 0*.mp4 | Sort-Object Name
$clips | ForEach-Object {"file '$($_.Name)'"} | Set-Content shots.txt -Encoding ascii
& $ff -loglevel error -y -f concat -safe 0 -i shots.txt -c copy -movflags +faststart -metadata title="Ligne 87 - Une matinee | Reconstitution IA" matin.mp4
if($LASTEXITCODE){throw 'assembly'}
& $ff -hide_banner -xerror -y -i matin.mp4 -vf "fps=1,scale=268:200,tile=5x8" -frames:v 1 preview.jpg 2>&1 | Select-String 'Duration|Error'

foreach($clip in $clips){ & $ff -loglevel error -xerror -i $clip.FullName -f null -;if($LASTEXITCODE){throw $clip.Name}}
& $ff -loglevel error -y -i matin.mp4 -vf "select='eq(n,103)+eq(n,199)+eq(n,362)+eq(n,584)',scale=600:450,tile=2x2" -frames:v 1 stills.jpg
