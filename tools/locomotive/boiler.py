"""Render the passenger locomotive foreground with Blender 4.5 Cycles.
From repository root: blender -b -t 4 --factory-startup --python tools/locomotive/boiler.py
Pass -- --preview to test framing at half resolution in the system temp folder.

This is an original period interpretation. General tank locomotive proportions
informed by the Belgian State Railways Type 15 drawings (SNCB archive C3525).
The camera is raised over the boiler to keep the track ahead in view.
"""
import sys
import tempfile
from pathlib import Path
from math import sin, cos, pi
import bpy
from mathutils import Vector

preview = "--preview" in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 4 if preview else 12
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.045
scene.render.resolution_x = 1116
scene.render.resolution_y = 720
scene.render.resolution_percentage = 50 if preview else 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.film_transparent = True
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.25
scene.render.filepath = str(Path(tempfile.gettempdir()) / "steam-preview.png"
                            if preview else Path(__file__).resolve().parents[2] / "wwwroot/train/boiler.png")


def link(data, name, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = location
    return obj


def ramp(tree, source, stops):
    node = tree.nodes.new("ShaderNodeValToRGB")
    tree.links.new(source, node.inputs[0])
    colors = node.color_ramp.elements
    for i, (position, rgb) in enumerate(stops):
        el = colors[i] if i < 2 else colors.new(position)
        el.position, el.color = position, (*rgb, 1)
    return node.outputs[0]


# A broad strip of olive and brown below the sky reflects in the polished brass.
world = scene.world = bpy.data.worlds.new("Morning in the hills")
world.use_nodes = True
tree = world.node_tree
nodes = tree.nodes
xyz = nodes.new("ShaderNodeSeparateXYZ")
tree.links.new(nodes.new("ShaderNodeTexCoord").outputs["Normal"], xyz.inputs[0])
scale = nodes.new("ShaderNodeMapRange")
tree.links.new(xyz.outputs["Z"], scale.inputs[0])
scale.inputs[1].default_value = -1
env = ramp(tree, scale.outputs[0], [
    (0, (0.36, 0.58, 0.84)), (0.40, (1.05, 1.22, 1.33)),
    (0.484, (1.8, 1.77, 1.51)), (0.515, (0.32, 0.34, 0.18)),
    (0.65, (0.09, 0.075, 0.06)), (1, (0.045, 0.042, 0.034))])
tree.links.new(env, nodes.get('Background').inputs[0])
nodes.get('Background').inputs[1].default_value = 0.72


def material(name, color, metal, rough, patina=0.30, coat=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    make, bind = tree.nodes.new, tree.links.new
    bs = tree.nodes.get("Principled BSDF")
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Coat Weight"].default_value = coat
    bs.inputs["Coat Roughness"].default_value = .18

    pos = make("ShaderNodeNewGeometry").outputs["Position"]
    def grain(frequency, octaves):
        tex = make("ShaderNodeTexNoise")
        bind(pos, tex.inputs[0])
        tex.inputs["Scale"].default_value = frequency
        tex.inputs["Detail"].default_value = octaves
        tex.inputs["Roughness"].default_value = .69
        return tex.outputs["Fac"]

    wear = grain(8, 6)
    worn = tuple(value * (1 - patina) for value in color)
    bind(ramp(tree, wear, [(.27, worn), (.66, color)]), bs.inputs["Base Color"])
    bind(ramp(tree, wear, [(.22, (rough + patina * .48,) * 3),
                           (.61, (rough,) * 3)]), bs.inputs["Roughness"])
    bump = make("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .14
    bump.inputs["Distance"].default_value = .003 * patina
    bind(grain(125, 3), bump.inputs["Height"])
    bind(bump.outputs["Normal"], bs.inputs["Normal"])
    return mat


iron = material("Sooted iron", (.042, .046, .051), .72, .39, .58)
steel = material("Dark gunmetal", (.094, .111, .124), .84, .29)
brass = material("Aged brass", (.86, .47, .124), .94, .22, .45)
copper = material("Forged copper", (.654, .222, .066), .94, .24, .45)
green = material("Brunswick enamel", (.009, .082, .049), .44, .278, .58, .24)
black = material("Soot", (.003, .003, .004), .2, .79)
red = material("Vermilion lining", (.5, .065, .012), .32, .32, .36)
gold = material("Straw lining", (.75, .48, .137), .49, .27)
plate = material("Running board", (.056, .054, .05), .48, .51, .66)


def mesh(name, verts, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    return link(data, name)


def lathe(name, origin, profile, mat, barrel=False, n=96):
    # Local axial length, radius, optional material for the next strip.
    verts, faces = [], []
    for z, r, *_ in profile:
        for i in range(n):
            angle = 2*pi*i/n
            verts.append((r*cos(angle), r*sin(angle), z))
    for j in range(len(profile)-1):
        for i in range(n):
            a, b = j*n+i, j*n+(i+1)%n
            faces.append((a, b, b+n, a+n))
    obj = mesh(name, verts, faces, mat)
    obj.location = origin
    if barrel:
        obj.rotation_euler.x = -pi/2
    for f in obj.data.polygons:
        row = profile[f.index//n]
        f.use_smooth = n > 8
        if len(row) == 3:
            alt = row[2]
            if alt.name not in obj.data.materials:
                obj.data.materials.append(alt)
            f.material_index = obj.data.materials.find(alt.name)
    return obj


def sleeve(pos, r, h, mat, barrel=False, b=.003, n=80):
    b = min(b, r*.4, h*.35)
    return lathe(mat.name, pos, [(0,0), (0,r-b), (b*.3,r-.3*b), (b,r),
                                  (h-b,r), (h-b*.3,r-.3*b), (h,r-b), (h,0)],
                 mat, barrel, n)


def box(pos, size, mat, bevel=.008):
    x,y,z = [a*.5 for a in size]
    obj = mesh(mat.name, [(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),
                          (-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],
               [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], mat)
    obj.location = pos
    mod = obj.modifiers.new("Eased edges", "BEVEL")
    mod.width = bevel
    mod.segments = 3
    return obj


def pipe(points, radius, mat):
    data = bpy.data.curves.new("Feed", "CURVE")
    data.dimensions = '3D'
    data.bevel_depth = radius
    data.bevel_resolution = 4
    spline = data.splines.new("BEZIER")
    spline.bezier_points.add(len(points)-1)
    for p,xyz in zip(spline.bezier_points, points):
        p.co = xyz
        p.handle_left_type = p.handle_right_type = "AUTO"
    data.materials.append(mat)
    return link(data, "Feed")


def stud(pos, mat=steel, r=.015):
    obj = lathe("Rivet", pos, [(.65*r*sin(i*pi/10),r*cos(i*pi/10)) for i in range(6)], mat, n=12)
    return obj

# Lagging, jackets, and the soot-stained smoke box.
sleeve((0,.7,0), .824, 4.93, green, True, .015, 144)
sleeve((0,5.55,0), .838, 1.49, iron, True, .02, 144)
for y in (2.91,4.27,5.545,6.91):
    sleeve((0,y,0), .845, .082, steel, True, .006, 144)
    if y < 5.55:
        sleeve((0,y+.021,0), .849, .04, brass, True, .004, 144)
        for offset in (-.043, .115):
            sleeve((0,y+offset,0), .825, .009, gold, True)
            sleeve((0,y+offset+.011,0), .825, .014, red, True)
for y in (2.84,5.70,6.85):
    for i in range(-18,19):
        theta = .076*i
        r=.824 if y<5.55 else .837
        stud((r*sin(theta),y,r*cos(theta)), steel,.017).rotation_euler.y = theta

# Hollow flared chimney. Segment profiles avoid a black cap over the mouth.
lathe("Chimney", (0,6.23,0), [
    (.68,.476),(.773,.476),(.809,.470),(.843,.436),(.881,.365),
    (.931,.313),(.973,.299),(1.05,.292),(1.69,.314),(1.75,.327),
    (1.80,.352),(1.805,.352, copper),(1.836,.37,copper),(1.905,.425,copper),
    (1.923,.434,copper),(1.934,.434,copper),(1.943,.430,copper),
    (1.95,.392,iron),(1.95,.35,iron),(1.939,.339,black),(.886,.249,black),(.88,0)], iron)
for z,r,h,m in [(1.775,.356,.046,steel),(1.79,.366,.018,brass),(1.039,.306,.02,steel)]:
    lathe("Collar",(0,6.23,z),[(0,r-.015),(0,r-.003),(.003,r),(h-.003,r),(h,r-.003),(h,r-.015)],m)
for y,r,z in [(3.66,.47,.797),(6.23,.46,.805)]:
    for i in range(24):
        angle=i*pi/12
        x=r*cos(angle)
        sleeve((x,y+r*sin(angle),z-x*x*.32),.025,.034,steel,n=6)

# Dome skirts, rounded shoulders and center cap.
lathe("Steam dome",(0,3.66,0),[
    (.641,.514),(.775,.514),(.811,.478),(.849,.435),(.896,.399),
    (.93,.395),(.95,.395,brass),(.975,.395),(.983,.386),(1.148,.386),
    (1.17,.392,brass),(1.186,.398,brass),(1.21,.398,brass),
    (1.226,.385,brass),(1.232,.373), (1.245,.36),
    (1.287,.337),(1.325,.288),(1.354,.231),(1.37,.166),
    (1.38,.093),(1.38,0)], green)
sleeve((0,3.66,1.37),.122,.034,brass,b=.008)
sleeve((0,3.66,1.405),.061,.044,steel,n=6)
for i in range(6):
    a=pi*i/3
    stud((.092*cos(a),3.66+.092*sin(a),1.403),steel,.012)

for s in (-1,1):
    # Side water tanks, running boards, and their brass handrails.
    box((s*1.12,3.55,-.68),(.71,6.9,.12), iron)
    box((s*1.07,2.9,-.35),(.584,5.44,.946), green, .034)
    box((s*1.07,2.9,.133),(.592,5.45,.048), iron)
    box((s*1.07,2.9,.157),(.557,5.423,.022), green)
    box((s*1.411,3.88,-.601),(.131,6.17,.041), plate)
    box((s*1.466,3.88,-.655),(.039,6.17,.19),red)
    for x in (.84,1.302):
        for i in range(28):
            stud((s*x,2.642+.106*i,.166),iron,.016)
    for i in range(5):
        stud((s*(.886+i*.093),5.535,.166),iron)
    for y in (2.88,4.155,5.535):
        box((s*1.072,y,.17),(.57,.059,.014),steel)
        for j in range(6):
            stud((s*(.838+j*.0928),y,.177),steel)
    for r,z,h,metal in [(.211,.163,.052,iron),(.166,.211,.09,steel),(.192,.303,.025,brass),(.18,.329,.029,green)]:
        sleeve((s*1.07,4.90,z),r,h,metal,b=.009)
    box((s*1.07,4.90,.381),(.27,.042,.062),iron)
    sleeve((s*1.07,4.90,.40),.043,.038,brass,n=6)
    for y in (2.48,3.53,4.73,5.497):
        sleeve((s*1.301,y,.159),.055,.066,iron)
        sleeve((s*1.301,y,.225),.033,.454,steel)
        sleeve((s*1.301,y,.649),.043,.085,brass)
    sleeve((s*1.301,1.13,.731),.039,4.45,brass,True)
    # Twin injector lines and unions.
    for x,z,r,metal in ((.675,.571,.032,copper),(.767,.45,.026,steel)):
        sleeve((s*x,1.431,z),r,4.55,metal,True)
        for y in (2.88,4.155,5.535):
            sleeve((s*x,y,z),r+.015,.105,brass,True,n=6)
            sleeve((s*x,y+.105,z),r+.011,.052,steel,True)
            box((s*x,y+.115,z-.084),(.042,.065,.127),iron)
        pipe([(s*x,5.93,z),(s*x,6.09,z-.04),(s*.82,6.22,.19),(s*.78,6.22,.16)],r,metal)

# Sun across the boiler and long soft reflections along the jacket.
def light(name, loc, power, color, size, width):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size = size
    data.size_y = width
    data.color = color
    data.energy = power
    obj = link(data,name,loc)
    obj.rotation_euler = (Vector((0,4,.5))-obj.location).to_track_quat("-Z","Y").to_euler()


light("Warm light",(-4,6,5),805,(1,.79,.53),2.6,6)
light("Cool rim",(5,4,3),427,(.66,.82,1),2,7)
sun = bpy.data.lights.new("Morning", "SUN")
sun.color=(1,.811,.612)
sun.energy=3.0
sun.angle=.099
link(sun,"Morning").rotation_euler=Vector((.85,-.55,-.98)).to_track_quat("-Z","Y").to_euler()

cam = bpy.data.cameras.new("Forward")
cam.lens,cam.sensor_width,cam.shift_y=36,36,-.412
scene.camera = link(cam,"Forward",(0,0,2.7))
scene.camera.rotation_euler.x = pi/2
bpy.ops.render.render(write_still=True)
