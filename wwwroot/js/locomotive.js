// Orthographic 3D model. Local axes run along the rails, across them and up.
export function locomotive(ctx,yaw,roll) {
    const cs=Math.cos(yaw), sn=Math.sin(yaw);
    const faces=[];
    function vertex([x,y,z]){
        const depth=x*sn+y*cs;
        return [x*cs-y*sn,depth*.62-z*.785,depth*.785+z*.62];
    }
    function face(points,fill){
        const vs=points.map(vertex);
        faces.push({vs,fill,z:vs.reduce((sum,v)=>sum+v[2],0)/vs.length});
    }
    function box(x,y,z,l,w,h,side,top){
        const base=[[x,y,z],[x+l,y,z],[x+l,y+w,z],[x,y+w,z]];
        const roof=base.map(([a,b])=>[a,b,z+h]);
        for(let i=0;i<4;i++){
            const j=(i+1)%4;
            face([base[i],base[j],roof[j],roof[i]],side);
        }
        face(roof,top);
    }
    function cylinder(x,y,z,r,len,axis,color,cap){
        const rings=[0,len].map(t=>Array.from({length:16},(_,i)=>{
            const a=i*Math.PI/8, u=r*Math.cos(a),v=r*Math.sin(a);
            return axis===0?[x+t,y+u,z+v]:axis===1?[x+u,y+t,z+v]:[x+u,y+v,z+t];
        }));
        const [a,b]=rings;
        for(let i=0;i<16;i++){
            const j=(i+1)%16;
            face([a[i],a[j],b[j],b[i]],color);
        }
        face(a,cap);face(b,cap);
    }
    const black="#202b30",red="#a53620",gold="#ffc96b",green="#18584e";
    ctx.fillStyle="#46302150";ctx.beginPath();ctx.ellipse(2,3,33,12,yaw,0,7);ctx.fill();
    box(-31,-11,7,62,22,5,red,"#d75432");
    box(-28,-10,12,22,20,20,green,green);
    box(-31,-13,32,28,26,3,black,"#435255");
    cylinder(-6,0,20,9,33,0,black,"#465052");
    for(const x of [1,20]) cylinder(x,0,20,9.3,2,0,gold,gold);
    cylinder(18,0,27,4,10,2,black,black);
    cylinder(18,0,37,6,3,2,black,"#56575a");
    cylinder(27,0,20,4,3,0,gold,"#fff5b9");
    for(const side of [-1,1]){
        box(-24,side*10.4-.3,20,13,.6,9,gold,gold);
        for(const x of [-21,-6,9,23]){
            const y=side*12;
            cylinder(x,y-1,6,6,2,1,black,red);
            cylinder(x+3*Math.cos(roll/6),y+side*2,6+3*Math.sin(roll/6),1.6,1,1,gold,gold);
        }
    }
    faces.sort((a,b)=>a.z-b.z);
    for(const {vs,fill} of faces){
        ctx.beginPath();for(const [x,y] of vs)ctx.lineTo(x,y);
        ctx.closePath();ctx.fillStyle=ctx.strokeStyle=fill;ctx.lineWidth=.65;ctx.fill();ctx.stroke();
    }
}
