# Usage: blender -b --factory-startup -P contact_sheet.py -- <out.png> <cols> <glb>...
# Imports each GLB, normalises it to fit a 1.6 m cell, labels it, renders one orthographic sheet.
import bpy, sys, os, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
out, cols, files = argv[0], int(argv[1]), argv[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
cell = 2.0
rows = math.ceil(len(files) / cols)
for i, f in enumerate(files):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f)
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in new:
        if o.type != 'MESH': continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    size = max((mx - mn).length, 1e-6)
    s = 1.6 / size
    root = bpy.data.objects.new('root%d' % i, None); sc.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    ctr = (mn + mx) / 2
    cx, cy = (i % cols) * cell, -(i // cols) * cell
    root.scale = (s, s, s)
    root.location = (cx - ctr.x * s, cy - ctr.y * s, -ctr.z * s)
    root.rotation_euler = (0, 0, math.radians(float(os.environ.get('SHEET_ROT', '0'))))
    bpy.ops.object.text_add(location=(cx - 0.9, cy - 0.95, 1.5))
    t = bpy.context.object; t.data.body = os.path.basename(f).split('__')[0][:22]; t.data.size = 0.17
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = max(cols, rows * 1.0) * cell
cam.location = ((cols - 1) * cell / 2, -(rows - 1) * cell / 2, 20)
if os.environ.get('SHEET_VIEW') == 'angle':
    # Stand models up (they were laid flat by the top view): look from the front-top.
    cam.rotation_euler = (math.radians(35), 0, 0)
    cam.location = ((cols - 1) * cell / 2, -(rows - 1) * cell / 2 - 12, 18)
sc.camera = cam
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.rotation_euler = (0.5, 0.3, 0.4); sun.data.energy = 3
sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.6, 0.65, 0.7)
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'
sc.render.resolution_x = cols * 160; sc.render.resolution_y = rows * 160
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
