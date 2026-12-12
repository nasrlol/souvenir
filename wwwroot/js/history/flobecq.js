// Flobecq, track side. The three bays, courtyard, oculus, staggered wings,
// canopy profile and street openings follow the project's Flobecq scans
// (Place de la Gare c.1910, Hôtel National, La Gare and Intérieur de la Gare).
// Dimensions, finishes and details hidden by the train are inferred.
export function flobecq(model) {
    const box = (...args) => model.box(...args);
    const cyl = (...args) => model.cylinder(...args);
    const tri = (...args) => model.triangle(...args);
    const brick = "#aa6449", darkBrick = "#884735", redBrick = "#b5704e";
    const stone = "#e3c598", chalk = "#f4ddb3", foundation = "#7a7064";
    const slate = "#48525a", roofEdge = "#323e49", zinc = "#657277";
    const ivory = "#fee9bd", glass = "#294553", wood = "#195146", iron = "#253c3c";
    const oak = "#a55931", brass = "#dcac59";
    const halfDepth = 3.6;
    const blocks = [
        { a:-5.3, b:2.2, eave:7.65, rise:2.23 },
        { a:2.2, b:11.2, eave:4.65, rise:2.08 }
    ];

    function gabledBlock({a,b,eave,rise}) {
        const x = (a+b)/2, w = b-a;
        box(x,eave/2,-halfDepth,w,eave,7.2,brick);
        box(x,.24,-halfDepth,w+.08,.48,7.29,foundation);
        const pitch = Math.atan2(rise,halfDepth);
        const slope = Math.hypot(halfDepth,rise);
        for (const [end,side] of [[a,-1],[b,1]]) {
            tri([end,eave,-7.2],[end,eave+rise,-3.6],[end,eave,0],brick);
            const edge = end+side*.14;
            for (const s of [-1,1]) {
                // Dark bargeboards over a narrow, light-painted timber rake.
                box(edge,eave+rise/2-.06,-3.6+s*1.86,.16,.19,slope+.25,stone,0,s*pitch);
                box(edge,eave+rise/2+.065,-3.6+s*1.86,.21,.115,slope+.34,roofEdge,0,s*pitch);
            }
        }
        for (const s of [-1,1]) {
            const z = -3.6+s*halfDepth;
            box(x,eave-.38,z,w+.14,.12,.17,stone);
            box(x,eave-.15,z,w+.24,.19,.28,darkBrick);
            box(x,eave-.015,z+s*.08,w+.4,.14,.45,chalk);
            box(x,eave+rise/2+.027,-3.6+s*1.91,w+.42,.16,slope+.3,slate,0,s*pitch);
            // Horizontal courses on both slopes and a rolled ridge.
            for(let j=1; j<=17; j++) {
                const f=j/16;
                box(x,eave+rise*(1-f)+.223,-3.6+s*halfDepth*f,w+.41,.038,.045,
                    j%3===0 ? "#606b70" : roofEdge,0,s*pitch);
            }
            cyl(x,eave-.055,z+s*.28,.076,w+.55,zinc,"x");
            for(const q of [a+.24,b-.24]) {
                box(q,eave/2,z+s*.048,.43,eave,.14,darkBrick);
                box(q,eave-.48,z+s*.08,.54,.27,.25,redBrick);
                box(q,.32,z+s*.08,.51,.64,.24,foundation);
                for(let k=1; k<eave-.44; k+=.44)
                    box(q,k,z+s*.12,.43,.037,.036,redBrick);
            }
        }
        cyl(x,eave+rise+.145,-3.6,.105,w+.48,roofEdge,"x");
    }
    blocks.forEach(gabledBlock);

    // Low office at the street edge with a walled yard on the platform side.
    box(-8.25,1.8,-5.3,5.9,3.6,3.8,redBrick);
    box(-8.25,.25,-5.3,5.96,.5,3.9,foundation);
    box(-8.25,3.53,-5.3,6,.22,4,stone);
    box(-8.25,3.67,-5.3,6,.11,4,slate);
    box(-8.74,1.09,-.42,4.92,2.18,.28,brick);
    box(-8.74,2.2,-.42,4.99,.13,.38,stone);
    box(-11.04,1.39,-1.96,.32,2.78,3.14,brick);
    box(-11.04,2.82,-1.96,.42,.13,3.2,stone);
    box(-5.79,1.04,-.48,.96,2.08,.14,wood);
    for(let i=0;i<8;i++) box(-6.19+i*.116,1.05,-.403,.022,2.04,.02,iron);
    box(-5.79,2.1,-.46,1.03,.12,.25,stone);
    for(const x of [-11.03,-6.32]) {
        box(x,1.17,-.41,.4,2.34,.4,darkBrick);
        box(x,2.36,-.41,.46,.12,.5,stone);
    }

    // Subtle variations in the exposed facing brick. Paired triangles keep
    // the surface inexpensive to draw even at close inspection.
    let seed = 87;
    const random = () => (seed = seed*16807%2147483647)/2147483647;
    const palette = ["#9f573d","#b96e50","#a66043","#b26b4e","#96523e"];
    function bond(width, top, point) {
        for(let row=0; row*.105<top; row++) {
            const y = row*.105;
            for(let u=.26*(row%2)/2; u+.25<width; u+=.26) {
                if(random()>.19) continue;
                const c = palette[Math.floor(random()*palette.length)];
                const a=point(u,y), b=point(u+.245,y), c1=point(u+.245,y+.091), d=point(u,y+.091);
                tri(a,b,c1,c); tri(a,c1,d,c);
            }
        }
    }
    for (const [x0,x1,h] of [[-5.3,2.2,7.1],[2.2,11.2,4.2]]) {
        bond(x1-x0,h-.6,(u,y)=>[x0+u,y+.5,.006]);
        bond(x1-x0,h-.6,(u,y)=>[x1-u,y+.5,-7.206]);
    }
    bond(7.2,7.04,(u,y)=>[-5.306,y+.5,u-7.2]);
    bond(7.2,4,(u,y)=>[11.206,y+.5,-u]);
    bond(4.5,2.05,(u,y)=>[-10.86+u,y+.08,-.272]);

    // The shallow segmental arches and tall two-leaf sashes are especially
    // legible in the station-square view. s = +1 on the platform.
    function bay(x,bottom,top,s,door=false,depth=s>0?0:-7.2) {
        const h = top-bottom;
        const w = door ? 1.18 : 1.04;
        const y = (bottom+top)/2;
        const trim = (dx,cy,offset,width,height,d,color,angle=0) =>
            box(x+dx,cy,depth+s*offset,width,height,d,color,angle);
        trim(0,y,.031,w+.25,h+.035,.09,darkBrick);
        trim(0,y,.088,w,h,.063,door ? wood : glass);
        for (const q of [-1,1]) {
            trim(q*(w/2+.074),y,.098,.14,h,.08,stone);
            trim(q*(w/2-.041),y,.133,.066,h,.058,door ? iron : ivory);
        }
        // A fan fills the transom up to the curved soffit.
        const crown = f => top+.155*(1-f*f);
        const point = f => [x+f*w/2, crown(f)-.04, depth+s*.127];
        for(let i=0;i<8;i++) {
            const a=point(i/4-1), b=point((i+1)/4-1);
            const center=[x,top-.085,depth+s*.127];
            tri(center,s>0 ? b : a,s>0 ? a : b,glass);
        }
        for(let i=-3;i<=3;i++) {
            const dx=i*(w+.27)/7;
            trim(dx,crown(2*i/7)+.043,.125,(w+.27)/7+.015,.19,.13,
                i===0 ? chalk : stone,Math.atan(-.31*(2*i/7)/(w/2+.14)));
        }
        trim(0,top-.048,.145,w,.085,.044,door ? iron : ivory);
        trim(0,top-.54,.151,w,.083,.045,door ? iron : ivory);
        trim(0,top-.294,.144,w-.14,.39,.043,glass);
        for (const q of [-1,1])
            trim(q*.15,top-.294,.17,.029,.4,.035,ivory);
        if(door) {
            for(const q of [-1,1]) {
                trim(q*.26,y+.105,.141,.434,h-.94,.044,glass);
                trim(q*.26,bottom+.375,.145,.42,.49,.038,iron);
                trim(q*.26,bottom+.375,.176,.33,.396,.028,wood);
                trim(q*.26,y+.1,.17,.427,.046,.032,wood);
            }
            trim(0,bottom+.048,.236,w+.23,.095,.47,foundation);
            trim(.095,bottom+1,.181,.052,.23,.05,brass);
        } else {
            trim(0,y-.22,.151,.062,h-.47,.04,ivory);
            trim(0,y-.215,.151,w,.047,.04,ivory);
            trim(0,bottom+.026,.147,w,.065,.044,ivory);
            trim(0,bottom-.063,.149,w+.35,.135,.3,chalk);
            for (const q of [-1,1]) trim(q*.44,bottom-.181,.108,.124,.139,.17,darkBrick);
        }
    }

    for(const s of [-1,1]) {
        const z=s===1 ? 0 : -7.2;
        box(-1.55,3.96,z+s*.085,7.54,.12,.19,stone);
        box(-1.55,3.82,z+s*.055,7.5,.1,.11,darkBrick);
        for(let j=0; j<3; j++) {
            const x=-3.74+2.19*j;
            bay(x,4.18,6.53,s);
            bay(x,j===1 ? .075: .97,2.88,s,j===1);
            box(x,3.64,z+s*.025,1.13,.3,.083,darkBrick);
            box(x,3.602,z+s*.054,.99,.238,.048,redBrick);
        }
        for(let j=0; j<4; j++) {
            const door=j===0||j===3;
            bay(3.43+2.177*j,door ? .075 : .97,2.88,s,door);
        }
    }
    for(let j=0; j<3; j++) bay(-10.16+1.94*j,.92,2.79,-1);
    bay(-6.57,.075,2.85,1,true,-3.4);
    bay(-8.83,.9,2.85,1,false,-3.4);
    // The railway nameboard on the blind end faces along the rails. Letter
    // strokes lie in YZ, unlike the +Z enamel board above the canopy.
    function endBoard(x,y,out) {
        const board = (offset,width,height,depth,color) =>
            box(x+out*offset,y,-3.6,depth,height,width,color);
        board(.06,3.04,.64,.12,iron);
        board(.135,2.92,.54,.035,ivory);
        const glyphs = {
            F:[[0,0,0,1],[0,1,1,1],[0,.52,.78,.52]],
            L:[[0,0,0,1],[0,0,1,0]],
            O:[[0,.1,0,.9],[0,.9,.18,1],[.18,1,.82,1],[.82,1,1,.9],
                [1,.9,1,.1],[1,.1,.82,0],[.82,0,.18,0],[.18,0,0,.1]],
            B:[[0,0,0,1],[0,1,.78,1],[.78,1,1,.86],[1,.86,1,.62],[1,.62,.78,.5],
                [.78,.5,0,.5],[.78,.5,1,.37],[1,.37,1,.1],[1,.1,.78,0],[.78,0,0,0]],
            E:[[0,0,0,1],[0,1,1,1],[0,.52,.78,.52],[0,0,1,0]],
            C:[[1,.9,.8,1],[.8,1,.18,1],[.18,1,0,.9],[0,.9,0,.1],[0,.1,.18,0],
                [.18,0,.8,0],[.8,0,1,.1]]
        };
        glyphs.Q = [...glyphs.O,[.56,.23,1.08,-.09]];
        [..."FLOBECQ"].forEach((letter,i) => {
            for(const [a,b,c,d] of glyphs[letter]) {
                const dz=-out*(c-a)*.22, dy=(d-b)*.37;
                const z=-3.6-out*((i-3)*.365+((a+c)/2-.5)*.22);
                box(x+out*.166,y+((b+d)/2-.5)*.37,z,.025,.044,
                    Math.hypot(dy,dz)+.022,iron,0,-Math.atan2(dy,dz));
            }
        });
    }
    endBoard(-5.3,5.72,-1);
    endBoard(11.2,4.22,1);
    for(const [x,s] of [[-5.3,-1],[2.2,1]]) {
        const disc = (offset,r,c) => cyl(x+s*offset,7.77,-3.6,r,.085,c,"x",28);
        disc(.054,.62,darkBrick);
        disc(.1,.54,stone);
        disc(.15,.385,iron);
        disc(.196,.32,glass);
        box(x+s*.246,7.77,-3.6,.044,.65,.045,ivory);
        box(x+s*.246,7.77,-3.6,.045,.045,.65,ivory);
        for(let i=0;i<16;i++) {
            const a = i*Math.PI/8;
            box(x+s*.148,7.77+Math.cos(a)*.465,-3.6+Math.sin(a)*.465,.025,.157,.021,
                foundation,0,a);
        }
    }

    function chimney(x,z,start,top,w) {
        box(x,(top+start)/2,z,w,top-start,w*.86,darkBrick);
        for(let y=start+.08; y<top-.25; y+=.145)
            box(x,y,z,w+.016,.118,w*.86+.016,brick);
        box(x,top-.24,z,w+.09,.115,w*.86+.095,redBrick);
        box(x,top-.105,z,w+.16,.135,w*.86+.16,foundation);
        box(x,top-.025,z,w+.2,.059,w*.86+.19,roofEdge);
        box(x,top+.018,z,w*.65,.044,w*.58,iron);
    }
    chimney(-3.9,-3.76,9.37,10.48,.78);
    chimney(.8,-3.76,9.37,10.39,.7);
    chimney(5.64,-3.41,6.11,7.22,.54);
    chimney(-10.16,-5.7,3.58,5.34,.56);
    for (const x of [-5.15,2.02,11.02]) {
        const height=x<2.1 ? 7.61 : 4.65;
        for(const z of [-7.43,.23]) {
            cyl(x,height/2,z,.06,height,zinc);
            for(let y=.45;y<height;y+=1.38)
                cyl(x,y,z,.082,.084,iron);
            cyl(x,.5,z,.082,1,iron);
        }
    }

    // Shallow ridge over the platform, supported by lacy iron half-trusses
    // and a row of slender cast columns pulled back from the drip edge.
    const left = -5.23, right = 10.1, mid = (left+right)/2;
    const depth = 3.55, canopyPitch = Math.atan2(.32,depth/2);
    for(const s of [-1,1]) {
        const z=depth/2+s*depth/4;
        box(mid,3.41,z,right-left,.094,Math.hypot(depth/2,.32),zinc,0,s*canopyPitch);
        for(let x=left+.15;x<right;x+=.55)
            box(x,3.48,z,.026,.046,1.8,"#85908e",0,s*canopyPitch);
        for(const x of [left,right])
            box(x,3.4,z,.112,.16,1.82,ivory,0,s*canopyPitch);
    }
    box(mid,3.6,depth/2,right-left+.14,.105,.12,iron);
    box(mid,3.13,3.51,right-left+.15,.225,.121,wood);
    box(mid,3.22,3.55,right-left+.18,.053,.16,ivory);
    cyl(mid,3.27,3.62,.067,right-left+.28,zinc,"x");
    box(mid,3.01,2.72,right-left,.14,.123,iron);
    for(let i=0;i<6;i++) {
        const x=left+.18+i*(right-left-.36)/5;
        cyl(x,1.52,2.72,.05,3.04,wood);
        cyl(x,.205,2.72,.095,.41,iron);
        for(const y of [.08,.44,2.42,2.92])
            cyl(x,y,2.72,.084,.085,wood);
        box(x,2.95,2.72,.218,.153,.23,iron);
        box(x,3.045,1.79,.084,.14,3.44,iron);
        for(const s of [-1,1]) {
            box(x,3.159,1.8+s*.84,.059,.046,.68,wood,0,s*.39);
            box(x,2.697,2.72+s*.304,.056,.055,.819,wood,0,-s*.74);
            if((s===-1 && i===0)||(s===1 && i===5)) continue;
            box(x+s*.425,2.72,2.72,1.045,.058,.063,wood,s*.562);
            box(x+s*.281,2.896,2.72,.056,.224,.057,wood);
        }
    }
    const signX=-1.55;
    box(signX,3.572,3.533,3.15,.608,.088,iron);
    model.sign(signX,3.572,3.588,3.05,.527,"FLOBECQ");

    function bench(x,z) {
        for(const q of [-1,1]) {
            const u=x+q*.785;
            for(const dz of [-.192,.192])
                box(u,.221,z+dz,.052,.455,.049,iron,0,-dz*.77);
            box(u,.425,z,.064,.065,.56,iron);
            box(u,.687,z-.241,.055,.572,.045,iron,0,-.17);
            box(u,.65,z+.015,.065,.045,.495,iron);
            box(u,.543,z+.211,.056,.204,.059,iron);
        }
        for(const dz of [-.19,-.064,.064,.19])
            box(x,.48,z+dz,1.96,.058,.11,oak);
        for(let j=0;j<3;j++)
            box(x,.635+j*.133,z-.207-j*.022,1.96,.111,.047,oak,0,-.17);
    }
    bench(-3.74,.61);
    bench(5.61,.61);
    bench(7.78,.61);

    // Glass lantern with a four-sided metal hat and finial.
    function lantern(x,z) {
        cyl(x,.17,z,.157,.34,iron);
        cyl(x,1.59,z,.06,2.62,wood);
        for(const [y,r,h] of [[.365,.126,.09],[.45,.089,.084],[2.61,.095,.1],[2.84,.186,.08]])
            cyl(x,y,z,r,h,iron);
        box(x,3.105,z,.302,.452,.302,"#ffe5a0");
        for (const dx of [-.156,.156])
            for (const dz of [-.156,.156])
                box(x+dx,3.106,z+dz,.025,.468,.025,iron);
        box(x,3.36,z,.475,.076,.475,iron);
        for(const s of [-1,1]) {
            tri([x-.238,3.398,z+s*.238],[x+.238,3.398,z+s*.238],[x,3.61,z],wood);
            tri([x+s*.238,3.398,z-.238],[x+s*.238,3.398,z+.238],[x,3.61,z],wood);
        }
        cyl(x,3.635,z,.039,.159,iron);
    }
    lantern(-10.29,2.78);
    lantern(11,2.78);
}
