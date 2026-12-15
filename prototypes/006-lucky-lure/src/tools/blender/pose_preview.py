# Usage: blender -b --factory-startup -P pose_preview.py -- <glb> <action substring> <frame> <out.png>
# Renders a character at one frame of an action from front, side and back, side by side.
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
glb, act_name, frame, out = a[0], a[1], int(a[2]), a[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
act = [x for x in bpy.data.actions if act_name in x.name][0]
arm.animation_data_create(); arm.animation_data.action = act
if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
sc = bpy.context.scene; sc.frame_set(frame)
bpy.context.view_layer.update()
mesh = [o for o in bpy.data.objects if o.type == 'MESH'][0]
dg = bpy.context.evaluated_depsgraph_get(); ev = mesh.evaluated_get(dg)
pts = [ev.matrix_world @ v.co for v in ev.to_mesh().vertices]
mn = Vector([min(p[i] for p in pts) for i in range(3)]); mx = Vector([max(p[i] for p in pts) for i in range(3)])
print('BOUNDS', tuple(round(v, 3) for v in mn), tuple(round(v, 3) for v in mx))
c = (mn + mx) / 2; R = (mx - mn).length
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
cam.data.type = 'ORTHO'; cam.data.ortho_scale = R * 1.1; sc.camera = cam
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun); sun.rotation_euler = (0.6, 0.2, 0.5)
sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.7, 0.75, 0.8)
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.color_type = 'MATERIAL'
sc.render.resolution_x = 320; sc.render.resolution_y = 320
import os
views = {'front_-Y': (Vector((0, -1, 0))), 'side_+X': Vector((1, 0, 0)), 'top_+Z': Vector((0, 0, 1)), 'front_+Y': Vector((0, 1, 0))}
for name, d in views.items():
    cam.location = c + d * R * 2
    cam.rotation_euler = (d * -1).to_track_quat('-Z', 'Z' if name.startswith('front') or name.startswith('side') else 'Y').to_euler()
    sc.render.filepath = out.replace('.png', f'_{name}.png')
    bpy.ops.render.render(write_still=True)
