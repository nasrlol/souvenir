// Ogy, seen from the railway. Sources in resources/postcards/ogy:
// 1 (far gable and chimneys), 3 (street elevation and huts), 4 (platform).
// The scans give proportions only. Colours, hidden openings and spacing are estimates.
export function ogy(model) {
    const box = model.box.bind(model);
    const cylinder = model.cylinder.bind(model);
    const triangle = model.triangle.bind(model);
    const brick = "#ac654a", shadow = "#794338", trim = "#ebd6ae", stone = "#a99e8d";
    const slate = "#465264", edge = "#344050", iron = "#294143", glass = "#486574";
    const wood = "#39605c", dark = "#20323b", brass = "#d4a854";
    const depth = 7.3, mid = -depth / 2;

    // Both elevations have tall openings with shallow segmental arches.
    function bay(x, side, upper, door) {
        const bottom = upper ? 4.83 : door ? .13 : .85;
        const spring = upper ? 6.95 : 2.98;
        const height = spring - bottom;
        const face = (offset, y, w, h, z, color) =>
            box(x + offset, y, side > 0 ? z : -depth - z, w, h, .065, color);
        const center = (bottom + spring) / 2;
        face(0, center, 1.27, height, .025, trim);
        face(0, center, 1.07, height, .066, dark);
        face(0, center, .91, height - .16, .102, glass);
        for (const [radius, rise, offset, color] of [[.635, .255, .058, trim], [.535, .146, .099, dark]]) {
            const z = side > 0 ? offset : -depth - offset;
            const point = t => [x + radius * Math.cos(t), spring + rise * Math.sin(t), z];
            for (let i = 0; i < 6; i++)
                triangle([x, spring, z], point(i * Math.PI / 6), point((i + 1) * Math.PI / 6), color);
        }
        face(0, bottom - .045, 1.39, .115, .105, stone);
        face(0, center, .06, height, .15, wood);
        face(0, spring - .53, 1.01, .09, .15, wood);
        if (door) {
            face(0, .66, 1.01, 1, .147, wood);
            for (const dx of [-.235, .235]) face(dx, .66, .35, .72, .19, iron);
            face(.092, 1.13, .134, .05, .222, brass);
        } else {
            face(0, center - .15, .96, .05, .15, wood);
        }
    }

    function block(left, right, eaves, rise, bays, tall) {
        const center = (left + right) / 2, width = right - left;
        const top = eaves + rise, pitch = Math.atan2(rise, depth / 2);
        const length = (depth / 2 + .24) / Math.cos(pitch);
        box(center, eaves / 2, mid, width, eaves, depth, brick);
        box(center, .25, mid, width + .06, .5, depth + .04, stone);
        box(center, .53, mid, width + .09, .085, depth + .07, trim);
        if (tall) {
            box(center, 4.46, mid, width + .085, .13, depth + .1, shadow);
            box(center, 4.57, mid, width + .115, .085, depth + .13, trim);
        }
        for (const x of [left, right])
            triangle([x, eaves, -depth], [x, eaves, 0], [x, top, mid], brick);

        for (const side of [-1, 1]) {
            const z = mid + side * depth / 2;
            for (const x of [left + .14, right - .14]) {
                box(x, eaves / 2, z, .37, eaves, .25, trim);
                box(x, .31, z, .44, .62, .32, stone);
                box(x, eaves - .56, z, .45, .16, .36, trim);
            }
            for (let i = 0; i < bays; i++) {
                const x = left + (i + .5) * width / bays;
                bay(x, side, false, side < 0 || i !== 1);
                if (tall) bay(x, side, true, false);
            }
            box(center, eaves - .34, z, width + .23, .21, .29, shadow);
            box(center, eaves - .2, z, width + .42, .12, .48, trim);
            const pipe = tall ? left + .415 : right - .415;
            cylinder(pipe, eaves / 2, z + side * .17, .055, eaves, iron);
            // A slate roof with a projecting verge and a rolled ridge.
            const plane = (d, w, h, len, color, lift) =>
                box(center, top - d * Math.sin(pitch) + lift, mid + side * d * Math.cos(pitch),
                    w, h, len, color, 0, side * pitch);
            plane(length / 2, width + .38, .155, length, slate, .025);
            for (let i = 1; i < 10; i++) plane(length * i / 10, width + .35, .025, .04, edge, .122);
            plane(length - .04, width + .43, .22, .09, edge, 0);
            for (const x of [left - .16, right + .16])
                box(x, top - length * Math.sin(pitch) / 2, mid + side * length * Math.cos(pitch) / 2,
                    .1, .24, length, edge, 0, side * pitch);
        }
        cylinder(center, top + .09, mid, .115, width + .42, edge, "x");
    }

    block(-9, -1.1, 8.04, 2.42, 3, true);
    block(-1.1, 9, 4.72, 2.42, 4, false);

    // Round attic windows in the two gables of the taller building.
    for (const [x, side] of [[-9, -1], [-1.1, 1]]) {
        for (const [offset, radius, color] of [[.03, .57, shadow], [.068, .505, trim], [.11, .355, dark]])
            cylinder(x + side * offset, 8.12, mid, radius, .074, color, "x", 20);
        box(x + side * .16, 8.12, mid, .03, .64, .05, iron);
        box(x + side * .16, 8.12, mid, .03, .05, .64, iron);
    }
    for (const [x, y, side] of [[9, 4.52, 1], [-9, 6.05, -1]]) {
        box(x + side * .055, y, mid, .11, .71, 2.11, dark);
        model.sign(x + side * .125, y, mid, 2, .6, "OGY", side * Math.PI / 2);
    }
    for (const [x, top] of [[-7.5, 10.96], [-4.94, 10.87], [1.25, 7.51]]) {
        box(x, top - .8, mid + .33, .71, 1.6, .7, shadow);
        box(x, top - .38, mid + .33, .74, .54, .74, brick);
        box(x, top - .066, mid + .33, .86, .13, .86, stone);
        box(x, top + .014, mid + .33, .53, .028, .52, dark);
    }

    // Long ribbed platform canopy and slender forked iron supports on card 4.
    const drop = Math.atan2(.45, 3.04);
    box(0, 3.845, 1.52, 17.6, .115, 3.075, "#6e8187", 0, drop);
    for (let i = 0; i <= 44; i++) box(-8.8 + .4 * i, 3.915, 1.52, .042, .055, 3.075, "#465e66", 0, drop);
    box(0, 3.58, 3.04, 17.7, .17, .1, edge);
    box(0, 3.66, 3.095, 17.72, .048, .06, trim);
    box(0, 3.49, 2.75, 17.65, .17, .16, iron);
    for (const x of [-8.52, -3.76, 1.4, 6.48, 8.52]) {
        cylinder(x, 1.74, 2.75, .065, 3.48, iron);
        cylinder(x, .21, 2.75, .12, .42, iron);
        box(x, 3.72, 1.52, .105, .135, 3.07, iron, 0, drop);
        for (const s of [-1, 1]) {
            if (Math.abs(x + s * .75) > 8.8) continue;
            box(x + s * .37, 3.02, 2.75, .07, 1.11, .09, iron, -s * .705);
        }
        box(x, 3.04, 2.25, .085, 1.52, .09, iron, 0, -.735);
    }

    // A seat in the shade of the platform roof.
    for (const x of [1.86, 3.52]) {
        box(x, .25, .68, .1, .5, .47, iron);
        box(x, .7, .43, .1, .64, .07, iron, 0, -.1);
    }
    for (let i = 0; i < 3; i++) {
        box(2.69, .5, .51 + i * .17, 2.14, .065, .145, "#ba8051");
        box(2.69, .63 + i * .15, .49 - i * .015, 2.14, .126, .07, "#9f633a", 0, -.1);
    }

    // Low extension glimpsed beyond the tall block from the road.
    box(-10.04, 1.20, mid, 2.08, 2.4, 4.86, brick);
    for (const z of [-6.08, -1.22])
        triangle([-11.08, 2.4, z], [-9, 2.4, z], [-9, 2.79, z], brick);
    box(-10.04, 2.62, mid, 2.32, .17, 5.12, slate, .18);
    box(-10.04, 1.38, -1.18, .99, 1.17, .14, trim);
    box(-10.04, 1.38, -1.1, .84, 1.02, .08, glass);
    box(-10.04, 1.38, -1.05, .06, 1.04, .06, wood);

    // The pair of small detached buildings behind the wire fence on card 3.
    function pyramidalRoof(x, y, z, radius, height, color) {
        const corners = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) =>
            [x + u * radius, y, z + v * radius]);
        for (let i = 0; i < 4; i++)
            triangle(corners[i], corners[(i + 1) % 4], [x, y + height, z], color);
        box(x, y - .055, z, 2 * radius, .11, 2 * radius, edge);
    }
    box(12.37, 1.29, -2.37, 2.6, 2.58, 2.6, shadow);
    for (const x of [11.07, 13.67])
        for (const z of [-3.67, -1.07]) box(x, 1.29, z, .185, 2.58, .185, brick);
    for (const z of [-3.7, -1.04]) {
        box(12.37, .98, z, .94, 1.96, .14, iron);
        box(12.37, 2.02, z, 1.04, .125, .17, trim);
    }
    pyramidalRoof(12.37, 2.62, -2.37, 1.6, .57, slate);
    box(14.55, .91, -5.69, 1.55, 1.82, 1.55, "#634c3c");
    for (let i = 0; i < 7; i++)
        box(14.55, .16 + i * .24, -5.69, 1.61, .15, 1.61, "#a78360");
    pyramidalRoof(14.55, 1.86, -5.69, .99, .48, "#68777b");
    for (let i = 0; i < 5; i++) box(9.18 + i * 1.56, .64, -7.52, .12, 1.28, .12, stone);
    for (const y of [.34, .68, 1.02]) box(12.3, y, -7.46, 6.24, .025, .025, iron);
    for (const y of [.27, 1.23]) box(10.47, y, -.2, 2.65, .12, .09, trim);
    for (let i = 0; i < 13; i++) {
        const x = 9.18 + i * .218;
        box(x, .73, -.13, .136, 1.43, .082, "#f5ead1");
        box(x, 1.445, -.13, .096, .096, .082, "#f5ead1", Math.PI / 4);
    }

    // The ladder-shaped telegraph pole and a platform lantern in the meadow view.
    for (const s of [-1, 1]) box(-13, 5.5, 1.41 + s * .49, .18, 11, .17, "#674b35", 0, -s * .033);
    for (const y of [2.4, 5.6, 8.8]) box(-13, y, 1.41, .15, .16, 1.71 - .065 * y, "#70513c");
    for (const y of [9.78, 10.26, 10.74]) {
        box(-13, y, 1.41, .094, .086, 1.73, iron);
        for (const s of [-1, 1]) cylinder(-13, y + .09, 1.41 + s * .79, .062, .16, trim);
    }
    cylinder(-10.85, 1.67, 2.35, .074, 3.34, iron);
    cylinder(-10.85, .32, 2.35, .15, .64, iron);
    cylinder(-10.85, 3.3, 2.35, .225, .14, iron, "y", 8);
    box(-10.85, 3.61, 2.35, .39, .53, .39, "#ffd797");
    for (const x of [-11.045, -10.655])
        for (const z of [2.155, 2.545]) box(x, 3.61, z, .044, .54, .044, iron);
    pyramidalRoof(-10.85, 3.935, 2.35, .3, .19, iron);
    cylinder(-10.85, 4.14, 2.35, .041, .16, iron);
}
