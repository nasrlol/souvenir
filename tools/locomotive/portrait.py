"""Rebuild Gaston's transparent portrait with Blender 4.5 in the repo root.

blender -b -t 2 -Y --python tools/locomotive/portrait.py

The source is the four posed meshes packed with the character team's textures.
Reassemble in a temporary directory, load with scripts disabled, render the
greeting pose at full resolution and leave all of the original parts untouched.
"""

from pathlib import Path
import tempfile
import shutil
import sys
import bpy
from mathutils import Vector

repo = Path(__file__).resolve().parents[2]
source = repo / 'Character-Designs/gaston-blender-meshy/_parts'
preview = '--preview' in sys.argv
if '--source' in sys.argv:
    source = Path(sys.argv[sys.argv.index('--source')+1])

with tempfile.TemporaryDirectory() as work:
    scene_path = Path(work) / 'gaston.blend'
    with scene_path.open('wb') as joined:
        for index in range(6):
            with (source / f'gaston_meshy.blend.part{index:02}').open('rb') as part:
                shutil.copyfileobj(part, joined)
    bpy.ops.wm.open_mainfile(filepath=str(scene_path), load_ui=False, use_scripts=False)

scene = bpy.context.scene
gaston = scene.objects['Gaston_Greeting']
for obj in scene.objects:
    if obj.type in ('MESH', 'LIGHT'):
        obj.hide_render = obj != gaston
for mod in gaston.modifiers:
    if mod.type == 'DECIMATE':
        mod.show_render = False

# Portrait lens set at eye level. Warm early sunlight from the platform,
# cool skylight and a thin golden rim on the cap.
focus = gaston.location + Vector((-.002, -.044, 1.402))
cam = scene.camera
cam.data.lens = 86
cam.location = focus + Vector((.18, -1.55, .26))
cam.rotation_euler = (focus - cam.location).to_track_quat('-Z', 'Y').to_euler()


def softbox(name, offset, power, size, color):
    data = bpy.data.lights.new(name, 'AREA')
    data.shape = 'DISK'
    data.energy = power
    data.size = size
    data.color = color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = focus + Vector(offset)
    obj.rotation_euler = (focus - obj.location).to_track_quat('-Z', 'Y').to_euler()


sky = scene.world.node_tree.nodes.get('Background')
sky.inputs[0].default_value = (.58, .69, .82, 1)
sky.inputs[1].default_value = .35
softbox('Platform', (-1.6,-2.05,1.5), 248, 1.8, (1,.82,.67))
softbox('Skylight', (1.45,-1.7,.3), 61, 1.9, (.71,.85,1))
softbox('Warm rim', (1.32,.68,.85), 186, 1.22, (1,.715,.42))
softbox('Catchlight', (-.04,-1.4,-.17), 20, .85, (1,.88,.79))

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 4 if preview else 20
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.resolution_x = 560
scene.render.resolution_y = 600
scene.render.resolution_percentage = 60 if preview else 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = -1.48
scene.render.filepath = str(Path(tempfile.gettempdir()) / 'gaston-preview.png'
                            if preview else repo / 'wwwroot/gaston/portrait.png')
bpy.ops.render.render(write_still=True)
