# Low-poly props made for Lucky Lure where no matching CC0 asset exists.
# Usage: blender -b --factory-startup -P props.py -- <models_dir> <blend_dir>
# Each prop: flat-shaded, plain coloured materials, metres, origin at its logical pivot, exported +Y up.
import bpy, bmesh, sys, os, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
MODELS, BLENDS = args[0], args[1]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, hexcol, rough=0.7, emit=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    h = hexcol.lstrip('#')
    c = tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
    b.inputs['Base Color'].default_value = (*lin, 1)
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*lin, 1)
        b.inputs['Emission Strength'].default_value = emit
    return m


def flat(o):
    for p in o.data.polygons:
        p.use_smooth = False


def assign(o, m):
    o.data.materials.clear(); o.data.materials.append(m)


def uv_sphere(name, r, seg=10, rings=6, loc=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale
    return o


def cyl(name, r, depth, verts=8, loc=(0, 0, 0), rot=(0, 0, 0), r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name
    return o


def cube(name, size, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=size, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale
    return o


def finish(name, parts, root_name=None, join=True):
    for o in parts:
        flat(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if join:
        bpy.ops.object.join()
        o = bpy.context.object
        o.name = root_name or name
        return o
    return None


def export(name, cat):
    path = os.path.join(MODELS, cat, name + '.glb')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_animations=True, export_animation_mode='ACTIONS',
                              export_cameras=False, export_lights=False)
    os.makedirs(os.path.join(BLENDS, cat), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLENDS, cat, name + '.blend'))
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)
    print('EXPORTED', name, 'tris', tris)


# ------------------------------------------------------------------ bobber (pivot: waterline)
reset()
red, white, blk = mat('Bobber_Red', '#e8402a', 0.35), mat('Bobber_White', '#f4f1ea', 0.35), mat('Bobber_Stick', '#2a2622')
top = uv_sphere('top', 0.06, 12, 6, (0, 0, 0)); bm = bmesh.new(); bm.from_mesh(top.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS'); bm.to_mesh(top.data); bm.free()
assign(top, red)
bot = uv_sphere('bot', 0.06, 12, 6, (0, 0, 0)); bm = bmesh.new(); bm.from_mesh(bot.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 1e-4], context='VERTS'); bm.to_mesh(bot.data); bm.free()
assign(bot, white)
stick = cyl('stick', 0.008, 0.07, 6, (0, 0, 0.085)); assign(stick, blk)
keel = cyl('keel', 0.01, 0.05, 6, (0, 0, -0.08)); assign(keel, blk)
o = finish('bobber', [top, bot, stick, keel])
export('bobber', 'props')

# ------------------------------------------------------------------ rubber duck (pivot: centre)
reset()
yel, ora, blk = mat('Duck_Yellow', '#ffd23a', 0.3), mat('Duck_Beak', '#ff8a1e', 0.4), mat('Duck_Eye', '#1a1a1a', 0.2)
body = uv_sphere('body', 0.1, 10, 7, (0, 0, 0), (1.25, 0.95, 0.75)); assign(body, yel)
tail = cyl('tail', 0.035, 0.06, 6, (0, 0.12, 0.03), (math.radians(-55), 0, 0), r2=0.0); assign(tail, yel)
head = uv_sphere('head', 0.065, 10, 6, (0, -0.07, 0.1)); assign(head, yel)
beak = cube('beak', 0.05, (0, -0.135, 0.09), (0.9, 0.8, 0.35)); assign(beak, ora)
e1 = uv_sphere('e1', 0.012, 6, 4, (0.035, -0.115, 0.12)); assign(e1, blk)
e2 = uv_sphere('e2', 0.012, 6, 4, (-0.035, -0.115, 0.12)); assign(e2, blk)
finish('duck', [body, tail, head, beak, e1, e2])
export('duck', 'fish')

# ------------------------------------------------------------------ old boot (pivot: centre)
reset()
lea, sole, lace = mat('Boot_Leather', '#6b4a2e', 0.8), mat('Boot_Sole', '#2b2520', 0.9), mat('Boot_Lace', '#d8c8a0', 0.8)
shaft = cube('shaft', 1, (0, 0.04, 0.12), (0.11, 0.12, 0.2)); assign(shaft, lea)
foot = cube('foot', 1, (0, -0.06, 0.035), (0.11, 0.26, 0.09)); assign(foot, lea)
toe = uv_sphere('toe', 0.06, 8, 5, (0, -0.18, 0.04), (0.95, 1.0, 0.7)); assign(toe, lea)
so = cube('sole', 1, (0, -0.05, -0.015), (0.12, 0.33, 0.025)); assign(so, sole)
heel = cube('heel', 1, (0, 0.07, -0.035), (0.11, 0.09, 0.03)); assign(heel, sole)
cuff = cyl('cuff', 0.075, 0.03, 8, (0, 0.04, 0.23)); assign(cuff, lea)
l1 = cube('l1', 1, (0, -0.02, 0.1), (0.115, 0.012, 0.012)); assign(l1, lace)
l2 = cube('l2', 1, (0, -0.06, 0.08), (0.115, 0.012, 0.012)); assign(l2, lace)
finish('boot', [shaft, foot, toe, so, heel, cuff, l1, l2])
export('boot', 'fish')

# ------------------------------------------------------------------ snapjaw turtle (pivot: centre)
# Flippers are separate nodes named flip_*; the game flaps them in code.
reset()
shell_m, shell_d, skin = mat('Turtle_Shell', '#5c7a3a', 0.6), mat('Turtle_ShellDark', '#3e5426', 0.6), mat('Turtle_Skin', '#8fa868', 0.7)
eye = mat('Turtle_Eye', '#141414', 0.2)
shell = uv_sphere('shell', 0.3, 8, 5, (0, 0, 0.04), (1.0, 1.25, 0.55)); assign(shell, shell_m)
bm = bmesh.new(); bm.from_mesh(shell.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.05], context='VERTS'); bm.to_mesh(shell.data); bm.free()
rim = cyl('rim', 0.3, 0.05, 10, (0, 0, -0.0)); rim.scale = (1.02, 1.28, 1); assign(rim, shell_d)
belly = cyl('belly', 0.26, 0.06, 10, (0, 0, -0.05)); belly.scale = (1, 1.22, 1); assign(belly, skin)
head = uv_sphere('head', 0.1, 8, 5, (0, -0.42, 0.02), (0.9, 1.2, 0.8)); assign(head, skin)
jaw = cube('jaw', 1, (0, -0.5, -0.02), (0.11, 0.1, 0.04)); assign(jaw, shell_d)
e1 = uv_sphere('e1', 0.02, 6, 4, (0.06, -0.48, 0.06)); assign(e1, eye)
e2 = uv_sphere('e2', 0.02, 6, 4, (-0.06, -0.48, 0.06)); assign(e2, eye)
tail = cyl('tail', 0.04, 0.12, 6, (0, 0.42, -0.01), (math.radians(90), 0, 0), r2=0.0); assign(tail, skin)
body = finish('turtle', [shell, rim, belly, head, jaw, e1, e2, tail])
for name, x, y in [('flip_fl', 0.3, -0.22), ('flip_fr', -0.3, -0.22), ('flip_bl', 0.26, 0.28), ('flip_br', -0.26, 0.28)]:
    f = cube(name, 1, (0, 0, 0), (0.2, 0.09, 0.03)); assign(f, skin); flat(f)
    bpy.ops.object.select_all(action='DESELECT'); f.select_set(True); bpy.context.view_layer.objects.active = f
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for v in f.data.vertices:
        v.co.x += 0.09 if x > 0 else -0.09
    f.location = (x * 0.75, y, -0.02); f.parent = body
    f.rotation_mode = 'XYZ'
export('turtle', 'fish')
