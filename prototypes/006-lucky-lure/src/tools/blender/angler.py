# Builds the Lucky Lure angler: Quaternius "Man" (CC0) + fishing animations authored here.
# Usage: blender -b --factory-startup -P angler.py -- <man_source.glb> <out.glb> <out.blend> [preview_dir]
#
# Poses are written as world-space rotations (degrees) applied on top of the rig's own Idle pose,
# bone by bone, parents first. World frame of the character: +Z up, faces -Y, his left hand is +X.
# Rotation about +X by a NEGATIVE angle swings a hanging arm FORWARD and leans the torso BACK.
import bpy, sys, math, os
from mathutils import Matrix, Vector, Quaternion

args = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT_GLB, OUT_BLEND = args[0], args[1], args[2]
PREVIEW = args[3] if len(args) > 3 else None
FPS = 30

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'):
        bpy.data.objects.remove(o)
sc = bpy.context.scene
sc.render.fps = FPS
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
arm.animation_data_create()
idle = [a for a in bpy.data.actions if 'Man_Idle' in a.name][0]


def set_action(act):
    arm.animation_data.action = act
    if hasattr(arm.animation_data, 'action_slot') and act.slots:
        arm.animation_data.action_slot = act.slots[0]


# Capture the Idle pose (frame 0) as the base for every authored pose.
set_action(idle)
sc.frame_set(0)
bpy.context.view_layer.update()
BASE = {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy(), pb.scale.copy()) for pb in arm.pose.bones}
for pb in arm.pose.bones:
    pb.rotation_mode = 'QUATERNION'
ORDER = []
def walk(b):
    ORDER.append(b.name)
    for c in b.children: walk(c)
for b in arm.data.bones:
    if b.parent is None: walk(b)

Wrot = arm.matrix_world.to_3x3().normalized()
Winv = Wrot.inverted()
Wscale = arm.matrix_world.to_scale()[0]


def apply_pose(spec):
    """spec: {bone: [('x'|'y'|'z', deg), ...] or {'rot': [...], 'move': (x,y,z) metres-in-world}}"""
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        l, r, s = BASE[pb.name]
        pb.location, pb.rotation_quaternion, pb.scale = l.copy(), r.copy(), s.copy()
    bpy.context.view_layer.update()
    for name in ORDER:
        if name not in spec: continue
        d = spec[name]
        rots = d.get('rot', []) if isinstance(d, dict) else d
        move = d.get('move') if isinstance(d, dict) else None
        pb = arm.pose.bones[name]
        M = pb.matrix.copy()
        head = M.to_translation()
        for axis, deg in rots:
            ax = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}[axis]
            R = (Winv @ Matrix.Rotation(math.radians(deg), 3, ax) @ Wrot).to_4x4()
            M = Matrix.Translation(head) @ R @ Matrix.Translation(-head) @ M
        if move:
            M = Matrix.Translation(Winv @ Vector(move) / Wscale) @ M
        pb.matrix = M
        bpy.context.view_layer.update()


def key_all(frame):
    for pb in arm.pose.bones:
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        pb.keyframe_insert('location', frame=frame)


def make_action(name, keys):
    """keys: list of (seconds, spec); loops repeat their first pose last. Returns the action."""
    act = bpy.data.actions.new(name)
    for t, spec in keys:
        apply_pose(spec)
        set_action(act)
        key_all(round(t * FPS))
    act.use_fake_user = True
    return act


# ---------------------------------------------------------------- poses
# The rod sits in the right hand (Palm.R), angled forward-up by the game code.
HOLD = {
    'Torso': [('x', -6)],
    'UpperArm.R': [('x', -55), ('z', 18)],
    'LowerArm.R': [('x', -45)],
    'UpperArm.L': [('x', -40), ('z', -28)],
    'LowerArm.L': [('x', -50), ('z', -20)],
}

def add(base, extra):
    out = {k: list(v) for k, v in base.items()}
    for k, v in extra.items():
        if isinstance(v, dict):
            out[k] = {'rot': list(out.get(k, [])) + v.get('rot', []), 'move': v.get('move')}
        else:
            out[k] = list(out.get(k, [])) + v
    return out

BREATHE = add(HOLD, {'Torso': [('x', -3)], 'Head': [('x', 3)]})
WIND = add(HOLD, {'UpperArm.R': [('x', 120)], 'LowerArm.R': [('x', 30)], 'Torso': [('z', 18), ('x', 8)], 'UpperArm.L': [('x', 25)]})
WHIP = add(HOLD, {'UpperArm.R': [('x', -30)], 'LowerArm.R': [('x', -10)], 'Torso': [('z', -8), ('x', -8)]})
JIGGLE = add(HOLD, {'LowerArm.R': [('x', -6)], 'Palm.R': [('x', -8)]})
JERK = add(HOLD, {'UpperArm.R': [('x', -45)], 'LowerArm.R': [('x', -35)], 'Torso': [('x', -10)], 'Head': [('x', -6)]})
REEL_A = add(HOLD, {'Torso': [('x', -10)], 'UpperArm.R': [('x', -20)], 'LowerArm.L': [('x', -25), ('y', 20)]})
REEL_B = add(HOLD, {'Torso': [('x', -13)], 'UpperArm.R': [('x', -24)], 'LowerArm.L': [('x', 15), ('y', -20)]})
PUMP_UP = add(HOLD, {'UpperArm.L': [('x', -120), ('z', 40)], 'LowerArm.L': [('x', -40)], 'Head': [('x', -10)]})
PUMP_DN = add(HOLD, {'UpperArm.L': [('x', -90), ('z', 40)], 'LowerArm.L': [('x', -80)]})
CROUCH = add(HOLD, {'Body': {'move': (0, 0, -0.25)}, 'UpperLeg.L': [('x', -30)], 'UpperLeg.R': [('x', -30)], 'LowerLeg.L': [('x', 45)], 'LowerLeg.R': [('x', 45)]})
JUMP = {
    'Body': {'move': (0, 0, 0.55)},
    'UpperArm.R': [('x', -150), ('z', 10)], 'LowerArm.R': [('x', -10)],
    'UpperArm.L': [('x', -150), ('z', -10)], 'LowerArm.L': [('x', -10)],
    'Head': [('x', -15)], 'UpperLeg.L': [('x', -15)], 'LowerLeg.L': [('x', 30)],
}
SHRUG = add(HOLD, {'Shoulder.L': [('y', 14)], 'Shoulder.R': [('y', -14)], 'Head': [('y', 12), ('x', 8)],
                   'LowerArm.L': [('z', -40)], 'Torso': [('x', 4)]})

make_action('idle', [(0, HOLD), (1.0, BREATHE), (2.0, HOLD)])
make_action('cast', [(0, HOLD), (0.18, WIND), (0.32, WHIP), (0.55, HOLD)])
make_action('wait', [(0, HOLD), (0.25, JIGGLE), (0.5, HOLD), (0.75, JIGGLE), (1.0, HOLD)])
make_action('hook', [(0, HOLD), (0.08, JERK), (0.3, JERK), (0.45, HOLD)])
make_action('reel', [(0, REEL_A), (0.2, REEL_B), (0.4, REEL_A)])
make_action('celebrate_small', [(0, HOLD), (0.15, PUMP_UP), (0.3, PUMP_DN), (0.45, PUMP_UP), (0.6, PUMP_DN), (0.9, HOLD)])
make_action('celebrate_big', [(0, HOLD), (0.15, CROUCH), (0.4, JUMP), (0.65, JUMP), (0.85, CROUCH), (1.1, HOLD)])
make_action('miss', [(0, HOLD), (0.2, SHRUG), (0.6, SHRUG), (0.85, HOLD)])

# Drop the source clips; keep only ours.
for a in list(bpy.data.actions):
    if '|' in a.name:
        bpy.data.actions.remove(a)

# ---------------------------------------------------------------- preview renders
if PREVIEW:
    os.makedirs(PREVIEW, exist_ok=True)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 7.5
    sc.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
    sun.rotation_euler = (0.7, 0.2, 0.6)
    sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.7, 0.75, 0.8)
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.color_type = 'MATERIAL'
    sc.render.resolution_x = 240; sc.render.resolution_y = 260
    shots = [('idle', 0), ('cast', 0.18), ('cast', 0.32), ('hook', 0.1), ('reel', 0.2), ('celebrate_small', 0.15), ('celebrate_big', 0.5), ('miss', 0.4)]
    for i, (an, t) in enumerate(shots):
        set_action(bpy.data.actions[an]); sc.frame_set(round(t * FPS)); bpy.context.view_layer.update()
        for vi, (loc, rot) in enumerate([((-6, -6, 4.5), (math.radians(75), 0, math.radians(-45))), ((7, 1, 4.5), (math.radians(75), 0, math.radians(95)))]):
            cam.location = loc; cam.rotation_euler = rot
            sc.render.filepath = os.path.join(PREVIEW, f'{i}_{an}_{vi}.png')
            bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- export
set_action(bpy.data.actions['idle'])
sc.frame_set(0)
for o in bpy.data.objects:
    o.select_set(o.type in ('ARMATURE', 'MESH'))
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB, export_format='GLB', use_selection=True, export_animations=True,
    export_animation_mode='ACTIONS', export_force_sampling=True, export_cameras=False, export_lights=False,
    export_yup=True, export_apply=False,
)
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
print('DONE', [a.name for a in bpy.data.actions])
