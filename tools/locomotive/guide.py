"""Export the four packed Gaston poses for the mobile WebGL viewer.

From the repo root, use Blender 4.5 in the background with auto-run disabled.
blender -b -t 2 -Y --python-exit-code 1 --python tools/locomotive/guide.py

By default the split scene is reassembled in a temporary directory.
To read a complete scene and test in a scratch directory, append
-- --source path/to/gaston_meshy.blend --output path/to/scratch
"""

import argparse
from pathlib import Path
import shutil
import struct
import sys
import tempfile

import bpy
import numpy as np


repo = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source', type=Path, help='Complete .blend file')
parser.add_argument('--output', type=Path, default=repo / 'wwwroot/gaston')
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
output = args.output.resolve()
output.mkdir(parents=True, exist_ok=True)

with tempfile.TemporaryDirectory() as work:
    if args.source:
        scene_path = args.source.expanduser().resolve(strict=True)
    else:
        source = repo / 'Character-Designs/gaston-blender-meshy/_parts'
        scene_path = Path(work) / 'gaston.blend'
        with scene_path.open('wb') as joined:
            for index in range(6):
                with (source / f'gaston_meshy.blend.part{index:02}').open('rb') as part:
                    shutil.copyfileobj(part, joined)
    bpy.ops.wm.open_mainfile(filepath=str(scene_path), load_ui=False, use_scripts=False)


def columns(collection, attr, size, dtype=np.float32):
    data = np.empty((len(collection), size), dtype)
    collection.foreach_get(attr, data.ravel())
    return data


def export_mesh(mesh, path):
    mesh.calc_loop_triangles()
    assert len(mesh.loop_triangles) == len(mesh.polygons)
    assert len(mesh.uv_layers) == 1

    # Local Blender X, Z, -Y is a proper rotation. The source faces stay CCW.
    positions = columns(mesh.vertices, 'co', 3)[:, [0, 2, 1]]
    normals = columns(mesh.vertices, 'normal', 3)[:, [0, 2, 1]]
    positions[:, 2] *= -1
    normals[:, 2] *= -1
    positions[:, 1] -= positions[:, 1].min()
    positions *= 1.75 / positions[:, 1].max()
    assert np.allclose(np.linalg.norm(normals, axis=1), 1, atol=1e-4)

    # A corner has one position and one normal but can belong to a UV island
    # boundary. Split only these seams, retaining smooth shading across them.
    vertex = columns(mesh.loops, 'vertex_index', 1, np.int32).ravel()
    uv = columns(mesh.uv_layers.active.data, 'uv', 2)
    uv[:, 1] = 1 - uv[:, 1]  # WebGL uploads browser image rows top first.
    key = np.column_stack((vertex, uv))
    _, first, remap = np.unique(key, axis=0, return_index=True, return_inverse=True)
    ids = vertex[first]
    vertices = np.column_stack((positions[ids], normals[ids], uv[first])).astype('<f4')
    assert len(vertices) <= 65536 and np.isfinite(vertices).all()
    assert uv.min() >= 0 and uv.max() <= 1
    corners = columns(mesh.loop_triangles, 'loops', 3, np.int32)
    indices = remap.ravel()[corners].astype('<u2')
    with path.open('wb') as stream:
        stream.write(struct.pack('<II', len(vertices), indices.size))
        vertices.tofile(stream)
        indices.tofile(stream)
    print(path.name, len(vertices), 'vertices,', len(indices), 'triangles,', path.stat().st_size, 'bytes')


def base_colour(pose):
    material = pose.data.materials[0]
    nodes = material.node_tree.nodes
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    albedo = shader.inputs['Base Color'].links[0].from_node.image
    assert albedo.packed_file and albedo.colorspace_settings.name == 'sRGB'
    return albedo


def export_texture(scene, albedo, path):
    # Keep the original full-resolution UV atlas and encode only the base colour.
    # Standard sRGB conversion preserves albedo without the scene's creative look.
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.render.dither_intensity = 0
    settings = scene.render.image_settings
    settings.file_format = 'WEBP'
    settings.color_mode = 'RGB'
    # At native 2048px the visor, eyes and moustache retain finer UV detail than
    # a smaller atlas with higher quality at the same mobile download budget.
    settings.quality = 59
    albedo.save_render(str(path), scene=scene)
    print(path.name, path.stat().st_size, 'bytes')


scene = bpy.context.scene
poses = {
    'guide': scene.objects['Gaston_Greeting'],
    'guide-pointing': scene.objects['Gaston_Pointing'],
    'guide-remembering': scene.objects['Gaston_Remembering'],
    'guide-watch': scene.objects['Gaston_Watch'],
}
for pose in poses.values():
    modifier = next(m for m in pose.modifiers if m.type == 'DECIMATE')
    modifier.decimate_type = 'COLLAPSE'
    modifier.ratio = 18500 / len(pose.data.polygons)
    modifier.use_collapse_triangulate = True
    modifier.show_viewport = True

# All four poses share one packed atlas, but have distinct geometry and UVs.
atlas = base_colour(poses['guide'])
if any(base_colour(pose) != atlas for pose in poses.values()):
    raise ValueError('Expected one shared Gaston base colour texture')
graph = bpy.context.evaluated_depsgraph_get()
for name, pose in poses.items():
    export_mesh(pose.evaluated_get(graph).data, output / f'{name}.bin')
export_texture(scene, atlas, output / 'guide.webp')
