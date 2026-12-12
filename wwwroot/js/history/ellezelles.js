// Trackside view, with the Flobecq waiting room to the left. The two
// platform cards in resources/postcards/ellezelles differ at the end of
// the canopy. Use the open ironwork on the card postmarked 1906.
// The building arrangement is also described in La Saga des Gares
// https://www.lasagadesgares.be/wordpress/ellezelles/
// Dimensions, finishes and furnishings are estimates from the photographs.
export function ellezelles(model) {
    const box = model.box.bind(model), cylinder = model.cylinder.bind(model);
    const brick = "#af6248", darkBrick = "#884735", stone = "#e7d4ac";
    const sill = "#bcac92", ivory = "#ffebc1", base = "#706462";
    const slate = "#414e59", iron = "#264344", shade = "#49332b";
    const oak = "#975431", glass = "#315161", gold = "#d79b4a";

    // Fine details use just the exposed face, leaving volume for the
    // projecting courses, sills, bargeboards and cast-iron fittings.
    function quad(a, b, c, d, colour) {
        model.triangle(a, b, c, colour);
        model.triangle(a, c, d, colour);
    }
    function panel(x, y, z, width, height, colour) {
        const a = width / 2, b = height / 2;
        quad([x-a,y-b,z], [x+a,y-b,z], [x+a,y+b,z], [x-a,y+b,z], colour);
    }

    // Stagger the bond and vary the fired clay at a few spots on each course.
    function masonry(x, width, height, z, side = false) {
        const shades = ["#a25740", "#c37454", "#a75b45", "#ba6c50"];
        for (let row = 0; row * .135 < height - .65; row++) {
            const y = .59 + row * .135;
            for (let i = (row * 3) % 7; i * .31 < width - .42; i += 7) {
                const u = x - width / 2 + .22 + (i + .5 * (row % 2)) * .31;
                const colour = shades[(row * 3 + i) % 4];
                if (side) {
                    quad([z,y,u], [z,y,u+.28], [z,y+.106,u+.28], [z,y+.106,u], colour);
                } else panel(u, y, z, .28, .106, colour);
            }
        }
    }

    // Walls and continuous blue-stone plinth. The service wing encloses
    // a small open court alongside the stationmaster's flat-roofed shed.
    box(2, 4.05, -3.8, 7.8, 8.1, 7.6, brick);
    box(-6.8, 2.03, -3.8, 9.8, 4.06, 7.6, brick);
    box(8.8, 1.55, -5.86, 5.8, 3.1, 3.48, brick);
    box(8.8, 3.14, -5.86, 6, .18, 3.7, slate);
    box(8.8, 1.5, -.11, 5.8, 3, .22, brick);
    box(11.57, 1.5, -2.17, .26, 3, 3.95, brick);
    box(8.8, 3.03, -.11, 5.85, .13, .33, base);
    box(11.57, 3.03, -2.17, .34, .13, 3.94, base);
    box(0, .23, -3.8, 23.58, .46, 7.75, base);
    box(0, .48, -3.8, 23.62, .08, 7.8, sill);
    masonry(2, 7.8, 8.1, .012);
    masonry(-6.8, 9.8, 4.06, .012);
    masonry(8.8, 5.8, 3, .012);
    masonry(-3.8, 7.6, 8.1, 5.913, true);
    masonry(-3.8, 7.6, 4.06, -11.713, true);
    for (const x of [-11.56, -1.78, 5.78, 11.56]) {
        const h = x === -11.56 ? 4 : x === 11.56 ? 3 : 8;
        for (const z of [-.08, -7.52]) {
            box(x, h/2+.24, z, .38, h-.48, .38, stone);
            box(x, h-.38, z, .47, .12, .48, sill);
        }
    }
    box(2, 4.36, -3.8, 8.03, .15, 7.89, stone);
    for (const x of [-.6, 2, 4.6]) {
        for (const z of [.035, -7.635]) {
            box(x, 4, z, 1.9, .44, .09, darkBrick);
            box(x, 3.97, z, 1.75, .37, .1, brick);
        }
    }

    // Segmental arches with a slim dark reveal and contrasting keystone.
    function opening(x, back, upper, door) {
        const out = back ? -1 : 1, z = t => (back ? -7.6 : 0) + out * t;
        const top = upper ? 6.78 : 3.1;
        const bottom = upper ? 4.58 : door ? .09 : .85;
        const mid = (top+bottom)/2, h = top-bottom;
        const sash = door ? iron : stone;
        for (const side of [-1, 1]) {
            box(x+side*.735, mid, z(.065), .16, h, .09, darkBrick);
        }
        panel(x, mid, z(.121), 1.36, h, shade);
        panel(x, mid, z(.131), 1.17, h-.08, glass);
        panel(x-.26, top-.35, z(.14), .49, .6, "#77969a");
        panel(x+.26, top-.35, z(.14), .49, .6, "#688991");
        for (const dx of [-.58, 0, .58]) {
            box(x+dx, mid, z(.145), .065, h, .046, sash);
        }
        for (const y of [top-.7, top, bottom+.06]) {
            box(x, y, z(.15), 1.24, .085, .06, sash);
        }
        if (door) {
            box(x, .54, z(.145), 1.25, .92, .075, iron);
            for (const s of [-1, 1]) {
                panel(x+s*.29, .54, z(.19), .45, .68, "#426059");
                box(x+s*.081, 1.2, z(.2), .045, .235, .09, gold);
            }
            box(x, .052, z(.28), 1.65, .104, .55, sill);
        } else {
            box(x, bottom-.07, z(.15), 1.63, .14, .28, stone);
        }

        // Two shallow concentric arcs form the brick head of the opening.
        for (let j = 0; j < 7; j++) {
            const u = j*2/7-1, v = u+2/7;
            const arc = (t, outer) => [x+t*(outer ? .817 : .655),
                top+.146*(1-t*t)+(outer ? .18 : 0), z(.151)];
            const a = arc(u,false), b = arc(v,false);
            quad(a, b, arc(v,true), arc(u,true), j === 3 ? stone : j%2 ? "#924a33" : darkBrick);
            model.triangle([x,top,z(.151)], a, b, glass);
        }
    }
    for (const back of [false, true]) {
        for (const x of [-.6, 2, 4.6]) {
            opening(x, back, true, false);
            opening(x, back, false, x !== 2);
        }
        for (let i = 0; i < 4; i++) {
            opening(-10.475+2.45*i, back, false, back ? i === 0 : i === 0 || i === 3);
        }
    }

    function roof(x, width, eave, rise) {
        const angle = Math.atan(rise / 3.8);
        const ridge = eave + rise;
        const span = 4.12 / Math.cos(angle);
        const courses = Math.round(span / .27);
        for (const side of [-1, 1]) {
            const end = x + side * width/2;
            model.triangle([end,eave,-7.6], [end,eave,0], [end,ridge,-3.8], brick);
            const z = -3.8 + side * 3.86;
            box(x, eave-.21, z, width+.24, .26, .27, sill);
            box(x, eave-.07, z, width+.4, .11, .38, ivory);
            const slope = (d, up) => [ridge - d*Math.sin(angle) + up,
                -3.8 + side*d*Math.cos(angle)];
            const [y0,z0] = slope(span/2, .035);
            box(x, y0, z0, width+.45, .155, span, slate, 0, side*angle);
            for (let i=0; i<courses; i++) {
                const [y,z] = slope((i+.5)*span/courses, .118);
                box(x, y, z, width+.41, .035, span/courses-.022,
                    ["#586774","#535e6c","#51616c"][i%3], 0, side*angle);
            }
            for (const s of [-1, 1]) {
                box(x+s*(width/2+.18), y0-.062, z0, .13, .13, span, stone, 0, side*angle);
            }
        }
        cylinder(x, ridge+.135, -3.8, .128, width+.5, slate, "x", 8);
    }
    roof(-6.8, 9.8, 4.06, 2.06);
    roof(2, 7.8, 8.1, 2.46);
    // Paired stacks on the ridge, with brick shoulders following the rake.
    for (const x of [-.38, 4.51]) {
        box(x, 10.36, -3.8, .75, 1.52, .87, darkBrick);
        for (let i=0; i<6; i++) {
            box(x, 10.24+i*.15, -3.8, .78, .122, .9, brick);
        }
        box(x, 11.14, -3.8, .91, .16, 1.03, darkBrick);
        box(x, 11.24, -3.8, .99, .09, 1.1, sill);
        for (const sign of [-1, 1]) {
            box(x, 11.29, -3.8+sign*.22, .58, .048, .29, shade);
            for (let i=0; i<3; i++) {
                box(x, 10.34-.18*i, -3.8+sign*(.57+i*.27), .68, .18, .32, brick);
            }
        }
    }
    for (const dir of [-1,1]) {
        const x = t => 2+dir*(3.9+t);
        cylinder(x(.05), 8.02, -3.8, .71, .14, darkBrick, "x", 24);
        cylinder(x(.13), 8.02, -3.8, .58, .1, stone, "x", 24);
        cylinder(x(.19), 8.02, -3.8, .365, .05, shade, "x", 20);
        cylinder(x(.22), 8.02, -3.8, .31, .035, glass, "x", 20);
        box(x(.245), 8.02, -3.8, .032, .64, .04, stone);
        box(x(.245), 8.02, -3.8, .032, .04, .64, stone);
    }
    function nameboard(x, y, outward) {
        box(x+outward*.082, y, -3.8, .17, .72, 3.75, sill);
        box(x+outward*.153, y-.36, -3.8, .27, .075, 3.95, stone);
        model.sign(x+outward*.19, y, -3.8, 2.36, .55, "ELLEZELLES", outward*Math.PI/2);
    }
    nameboard(5.9, 5.94, 1);
    nameboard(-11.7, 4.18, -1);

    // Gently raked sheet-metal canopy on the platform. Cross-braced
    // columns stop short of the end bays as in the early platform view.
    const pitch = .088;
    box(-2.9, 3.58, 1.63, 17.65, .098, 3.46, "#68777b", 0, pitch);
    for (let i=0; i<=42; i++) {
        box(-11.67+i*.417, 3.64, 1.63, .028, .038, 3.46, "#a9b5b1", 0, pitch);
    }
    box(-2.9, 3.41, 3.35, 17.78, .14, .11, ivory);
    box(-2.9, 3.34, 2.8, 17.42, .13, .12, iron);
    for (const x of [-10.54, -6.73, -2.92, .89, 4.7]) {
        cylinder(x, 1.67, 2.8, .057, 3.34, iron, "y", 8);
        cylinder(x, .18, 2.8, .119, .36, iron, "y", 8);
        cylinder(x, .37, 2.8, .127, .05, sill, "y", 8);
        cylinder(x, 2.64, 2.8, .096, .095, gold, "y", 8);
        box(x, 3.435, 1.63, .085, .13, 3.46, iron, 0, pitch);
        box(x, 3.085, 2.34, .075, .068, 1.18, iron, 0, .66);
        for (const sign of [-1, 1]) {
            box(x+.33*sign, 3, 2.8, .06, .975, .066, iron, -.76*sign);
            box(x+.305*sign, 3.18, 2.8, .032, .22, .04, iron);
        }
    }
    model.sign(-2.91, 3.165, 3.44, 3.05, .49, "ELLEZELLES");

    // The court entrance opens to the Renaix end of the service wing.
    for (const x of [7.28, 10.1]) {
        box(x, 1.53, -7.65, 1.33, 1.68, .12, stone);
        panel(x, 1.53, -7.73, 1.12, 1.48, glass);
        box(x, 1.53, -7.75, .079, 1.48, .065, stone);
        box(x, 1.8, -7.75, 1.15, .076, .065, stone);
        box(x, .719, -7.76, 1.52, .123, .25, sill);
    }
    box(11.733, 1.12, -2.13, .075, 2.24, 1.47, iron);
    for (let i=0; i<10; i++) {
        box(11.789, 1.12, -2.78+i*.145, .055, 2.16, .117, "#486657");
    }
    box(11.838, 1.08, -1.7, .07, .14, .088, gold);

    // Low courtyard door and the wall-mounted lantern on the 1906 card.
    panel(8.43, 1.18, .114, 1.44, 2.36, darkBrick);
    panel(8.43, 1.15, .132, 1.29, 2.3, iron);
    for (const s of [-1,1]) {
        panel(8.43+s*.31, 1.16, .15, .55, 2.12, "#426059");
        box(8.43+s*.105, 1.11, .17, .06, .17, .06, gold);
        box(8.43+s*.38, 2.4, .115, .83, .14, .13, stone, -.16*s);
    }
    function lantern(x) {
        box(x, 2.37, .334, .07, .08, .58, iron);
        cylinder(x, 2.06, .54, .16, .38, "#ffd690", "y", 6);
        for (const y of [1.86, 2.28]) cylinder(x, y, .54, .207, .08, iron, "y", 6);
        for (const s of [-1,1]) box(x+s*.124, 2.07, .63, .033, .375, .033, iron);
    }
    lantern(10.24);
    lantern(.7);

    for (const x of [-8.04, -5.57, 2]) {
        for (const s of [-1,1]) {
            box(x+s*.76, .23, .62, .094, .46, .42, iron);
            box(x+s*.76, .65, .39, .061, .7, .07, iron, 0, -.13);
        }
        for (let i=0; i<3; i++) {
            box(x, .475, .48+i*.16, 2.05, .077, .145, oak);
            box(x, .63+i*.149, .425-i*.019, 2.05, .124, .055, oak);
        }
    }
}
