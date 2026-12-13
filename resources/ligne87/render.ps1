$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$ff=(Get-ChildItem "$env:TEMP/souvenir87-ffmpeg" -Filter ffmpeg*.exe -Recurse)[0].FullName
Add-Type -AssemblyName System.Drawing
function New-MistSprite($rgb){
 $img=[Drawing.Bitmap]::new(120,120)
 $g=[Drawing.Graphics]::FromImage($img)
 for($i=59;$i -gt 3;$i-=2){
 $brush=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(2,$rgb))
 $g.FillEllipse($brush,60-$i,60-$i,2*$i,2*$i);$brush.Dispose()
 };$g.Dispose();return $img
}
$mist=New-MistSprite ([Drawing.Color]::FloralWhite)
$soot=New-MistSprite ([Drawing.Color]::FromArgb(72,72,72))
function Add-Plume($x,$y,$dx,$dy,$size,$sprite,$offset){
 for($j=0;$j -lt 90;$j++){
 $u=(($t+$j*0.047+$offset)%4.23)/4.23
 $r=$size*(0.14+$u)*(.8+.2*[math]::Cos(12*$j))
 $a=$x+$dx*$u*$u+$r*.55*[math]::Sin(4*$j+5*$u)
 $b=$y-$dy*$u+$r*.32*[math]::Cos(14*$j+4*$u)
 $matrix.Matrix33=[float](.38*(1-$u)*[math]::Min(1,16*$u));$alpha.SetColorMatrix($matrix)
 $g.DrawImage($sprite,[Drawing.Rectangle]::new($a-$r,$b-$r,2*$r,2*$r),0,0,120,120,[Drawing.GraphicsUnit]::Pixel,$alpha)
 }
}
$alpha=[Drawing.Imaging.ImageAttributes]::new()
$matrix=[Drawing.Imaging.ColorMatrix]::new()
$pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb(185,49,43,38),1.6)
foreach($s in 'lessines','ogy','flobecq','ellezelles'){
 $src=[Drawing.Bitmap]::new((Resolve-Path "$s.png").Path)
 $frame=[Drawing.Bitmap]::new(1280,720,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
 $g=[Drawing.Graphics]::FromImage($frame);$g.SmoothingMode='AntiAlias'
 $g.DrawImage($src,0,0,1280,720)
 $base=$frame.Clone()
 $freq=@{lessines=440;ogy=659;flobecq=494;ellezelles=587}[$s]
 $snd="anoisesrc=color=pink:amplitude=0.16:d=7:r=48000,lowpass=f=1400,volume='0.8+0.2*sin(2*t)':eval=frame[a];aevalsrc='0.06*(sin(2*PI*$freq*t)+0.4*sin(2*PI*$freq*2.013*t)+0.2*sin(2*PI*$freq*3.91*t))*exp(-2.2*mod(t,3.8))':d=7:s=48000,adelay=900[b];[a][b]amix=inputs=2:duration=first:normalize=0,afade=in:d=0.35,afade=out:st=6:d=1"
 $p=[Diagnostics.Process]::new()
 $p.StartInfo.FileName=$ff
 $p.StartInfo.Arguments="-loglevel error -y -f image2pipe -framerate 24 -vcodec bmp -i pipe:0 -f lavfi -i `"$snd`" -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -c:a aac -movflags +faststart -metadata title=`"$s - Ligne 87 - Reconstitution IA`" $s.mp4"
 $p.StartInfo.RedirectStandardInput=$true;$p.StartInfo.UseShellExecute=$false;$p.StartInfo.CreateNoWindow=$true
 $p.StartInfo.WorkingDirectory=$PWD.Path
 $null=$p.Start()
 $ms=[IO.MemoryStream]::new()
 for($n=0;$n -lt 168;$n++){
 $t=$n/24.0
 $g.DrawImageUnscaled($base,0,0)
 if($s -eq 'flobecq'){Add-Plume 906 200 185 190 96 $soot 0;Add-Plume 1006 506 110 110 72 $mist .8}
 if($s -eq 'lessines'){Add-Plume 55 325 80 220 104 $mist 0}
 if($s -eq 'ellezelles'){Add-Plume 493 462 65 80 29 $soot 0}
 if($s -in 'ogy','ellezelles'){
 for($j=0;$j -lt 5;$j++){
 $x=1360-230*$t+35*$j;$y=42+7*$j+19*[math]::Sin(1.7*$t+$j)
 if($s -eq 'ogy'){$x=-170+232*$t+38*$j;$y=65+6*$j+20*[math]::Sin($t+$j);if($x -lt 550){continue}}
 $h=4*[math]::Sin(24*$t+$j)+1
 $g.DrawBezier($pen,$x-7,$y - $h,$x-3,$y - $h-1,$x-2,$y,$x,$y)
 $g.DrawBezier($pen,$x,$y,$x+2,$y,$x+3,$y - $h-1,$x+7,$y - $h)
 }}
 $ms.SetLength(0);$frame.Save($ms,[Drawing.Imaging.ImageFormat]::Bmp);$ms.WriteTo($p.StandardInput.BaseStream)
 }
 $p.StandardInput.Close();$p.WaitForExit();if($p.ExitCode){throw $s}
 $ms.Dispose();$g.Dispose();$frame.Dispose();$base.Dispose();$src.Dispose();$s
}

