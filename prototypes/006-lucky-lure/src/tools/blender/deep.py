# Low-poly creatures for the Deep Sea and the Abyss where no CC0 model fits: eel, octopus/squid,
# jelly and the Deepmaw (the final catch, GDD §6.6 / §11).
# Usage: blender -b --factory-startup -P deep.py -- <models_dir> <blend_dir>
# Same conventions as props.py: metres, flat shaded, head toward -Y (glTF +Z), pivot at the centre.
# Neutral body colours so the game's per-species tint reads well.
import bpy, bmesh, sys, os, math

# Reuse props.py's helpers (everything above its first model).
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'props.py'), encoding='utf-8').read()
exec(_src[:_src.index('# ------------------------------------------------------------------ bobber')])


def taper_body(name, length, radii, verts=10, squash=(1.0, 1.0)):
    """A tube along -Y→+Y through rings of the given radii (head first)."""
    bm = bmesh.new()
    rings = []
    n = len(radii)
    for i, r in enumerate(radii):
        y = -length / 2 + length * i / (n - 1)
        ring = []
        for k in range(verts):
            a = 2 * math.pi * k / verts
            ring.append(bm.verts.new((math.cos(a) * r * squash[0], y, math.sin(a) * r * squash[1])))
        rings.append(ring)
    for i in range(n - 1):
        for k in range(verts):
            a, b = rings[i][k], rings[i][(k + 1) % verts]
            c, d = rings[i + 1][(k + 1) % verts], rings[i + 1][k]
            bm.faces.new((a, b, c, d))
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        if ring[0].co.x != 0 or ring[0].co.z != 0:
            f = bm.faces.new(list(reversed(ring)) if flip else ring)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def fin(name, pts, thick=0.01):
    """A flat fin from a list of (y, z) points in the x=0 plane, given a little thickness."""
    bm = bmesh.new()
    a = [bm.verts.new((-thick, y, z)) for y, z in pts]
    b = [bm.verts.new((thick, y, z)) for y, z in pts]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return o


# ------------------------------------------------------------------ eel (1.0 m)
reset()
skin, belly, eye, finm = mat('Eel_Skin', '#7a7f6a', 0.5), mat('Eel_Belly', '#c8c4a0', 0.5), mat('Eel_Eye', '#101010', 0.2), mat('Eel_Fin', '#5a5f4e', 0.6)
radii = [0.035, 0.055, 0.06, 0.058, 0.055, 0.05, 0.045, 0.038, 0.03, 0.02, 0.01, 0.002]
body = taper_body('body', 1.0, radii, 10, (0.8, 1.0)); assign(body, skin)
jaw = cube('jaw', 1, (0, -0.5, -0.02), (0.06, 0.08, 0.025)); assign(jaw, belly)
e1 = uv_sphere('e1', 0.012, 6, 4, (0.03, -0.45, 0.03)); assign(e1, eye)
e2 = uv_sphere('e2', 0.012, 6, 4, (-0.03, -0.45, 0.03)); assign(e2, eye)
dors = fin('dorsal', [(-0.25, 0.05), (0.5, 0.0), (0.5, 0.02), (0.2, 0.08), (-0.1, 0.085)], 0.006); assign(dors, finm)
anal = fin('anal', [(0.0, -0.045), (0.5, -0.0), (0.5, -0.02), (0.25, -0.07), (0.05, -0.07)], 0.006); assign(anal, finm)
p1 = cube('pec1', 1, (0.06, -0.33, -0.01), (0.05, 0.03, 0.006), (0, math.radians(20), 0)); assign(p1, finm)
p2 = cube('pec2', 1, (-0.06, -0.33, -0.01), (0.05, 0.03, 0.006), (0, math.radians(-20), 0)); assign(p2, finm)
finish('eel', [body, jaw, e1, e2, dors, anal, p1, p2])
export('eel', 'fish')

# ------------------------------------------------------------------ octopus / squid (0.8 m)
# One model for octopus, giant squid and glass squid: a long mantle with fins and eight arms trailing forward.
reset()
sk, sk2, eye, glow = mat('Oct_Skin', '#c0b8b0', 0.45), mat('Oct_Sucker', '#e8dcd0', 0.5), mat('Oct_Eye', '#141414', 0.15), mat('Oct_Glint', '#ffffff', 0.1)
mantle = taper_body('mantle', 0.42, [0.06, 0.085, 0.09, 0.085, 0.07, 0.05, 0.025, 0.004], 10)
mantle.location = (0, 0.12, 0.0); assign(mantle, sk)
head = uv_sphere('head', 0.075, 10, 6, (0, -0.12, 0.0), (1.1, 0.9, 0.9)); assign(head, sk)
e1 = uv_sphere('e1', 0.025, 8, 5, (0.07, -0.13, 0.02)); assign(e1, eye)
e2 = uv_sphere('e2', 0.025, 8, 5, (-0.07, -0.13, 0.02)); assign(e2, eye)
g1 = uv_sphere('g1', 0.008, 5, 3, (0.088, -0.145, 0.035)); assign(g1, glow)
g2 = uv_sphere('g2', 0.008, 5, 3, (-0.088, -0.145, 0.035)); assign(g2, glow)
f1 = fin('fin', [(0.26, 0.0), (0.36, 0.0), (0.33, 0.0)], 0.01)
bpy.data.objects.remove(f1)
finL = cube('finL', 1, (0.07, 0.3, 0), (0.09, 0.08, 0.008), (0, 0, math.radians(-25))); assign(finL, sk)
finR = cube('finR', 1, (-0.07, 0.3, 0), (0.09, 0.08, 0.008), (0, 0, math.radians(25))); assign(finR, sk)
arms = []
for k in range(8):
    a = 2 * math.pi * k / 8 + math.pi / 8
    ln = 0.34 if k not in (1, 5) else 0.46
    arm = cyl('arm%d' % k, 0.018, ln, 6, (0, 0, 0), (math.radians(90), 0, 0), r2=0.002)
    arm.location = (math.cos(a) * 0.04, -0.19 - ln / 2, math.sin(a) * 0.04)
    arm.rotation_euler = (math.radians(90) + math.sin(a) * 0.25, 0, -math.cos(a) * 0.25)
    assign(arm, sk2 if k % 2 else sk)
    arms.append(arm)
finish('octopus', [mantle, head, e1, e2, g1, g2, finL, finR] + arms)
export('octopus', 'fish')

# ------------------------------------------------------------------ jelly (0.5 m tall, bell up)
reset()
bell_m = mat('Jelly_Bell', '#ffb0f0', 0.2, emit=0.8)
core_m = mat('Jelly_Core', '#ff60d0', 0.3, emit=1.5)
tent_m = mat('Jelly_Tentacle', '#ffd0f8', 0.3, emit=0.6)
bell = uv_sphere('bell', 0.16, 12, 7, (0, 0, 0.1), (1, 1, 0.7))
bm = bmesh.new(); bm.from_mesh(bell.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.02], context='VERTS'); bm.to_mesh(bell.data); bm.free()
assign(bell, bell_m)
core = uv_sphere('core', 0.07, 8, 5, (0, 0, 0.1), (1, 1, 0.6)); assign(core, core_m)
rim = cyl('rim', 0.165, 0.02, 12, (0, 0, 0.085)); assign(rim, bell_m)
parts = [bell, core, rim]
for k in range(8):
    a = 2 * math.pi * k / 8
    ln = 0.3 + 0.08 * (k % 3)
    t = cyl('t%d' % k, 0.01, ln, 4, (math.cos(a) * 0.12, math.sin(a) * 0.12, 0.08 - ln / 2), (math.sin(a) * 0.12, -math.cos(a) * 0.12, 0), r2=0.002)
    assign(t, tent_m); parts.append(t)
for k in range(4):
    a = 2 * math.pi * k / 4 + 0.4
    t = cube('arm%d' % k, 1, (math.cos(a) * 0.03, math.sin(a) * 0.03, -0.05), (0.025, 0.012, 0.22), (0, 0, a)); assign(t, core_m); parts.append(t)
finish('jelly', parts)
export('jelly', 'fish')

# ------------------------------------------------------------------ the Deepmaw (9 m, the final catch)
# A leviathan anglerfish-eel: huge jaw with fangs, a crown of glowing eyes, a lure on a long stalk,
# a long ridged body with glowing side spots. Lure and eyes are emissive so they read in the dark.
reset()
hide = mat('Maw_Hide', '#2a2238', 0.55)
hide2 = mat('Maw_Belly', '#4a3a52', 0.6)
mouth = mat('Maw_Mouth', '#6a0c24', 0.5)
tooth = mat('Maw_Tooth', '#f0ead8', 0.3)
eyem = mat('Maw_Eye', '#ffe04a', 0.2, emit=4.0)
lure = mat('Maw_Lure', '#7af0ff', 0.2, emit=6.0)
spot = mat('Maw_Spot', '#c060ff', 0.3, emit=3.0)
finm = mat('Maw_Fin', '#3a2c4a', 0.6)
L = 9.0
radii = [0.9, 1.25, 1.4, 1.38, 1.3, 1.2, 1.08, 0.96, 0.84, 0.72, 0.6, 0.48, 0.38, 0.28, 0.2, 0.12, 0.05]
body = taper_body('body', L, radii, 18, (0.85, 1.0))
# Lift the back and sag the belly a little, and a slow S along the length.
for v in body.data.vertices:
    t = (v.co.y + L / 2) / L
    v.co.x += math.sin(t * math.pi * 1.6) * 0.35 * t
    if v.co.z > 0:
        v.co.z *= 1.08
assign(body, hide)
belly = taper_body('belly', L * 0.7, [r * 0.78 for r in radii[:12]], 12, (0.8, 0.6))
belly.location = (0, -L * 0.15 + 0.2, -0.38); assign(belly, hide2)
# Jaws: an upper skull and a hanging lower jaw, mouth interior between them.
skull = uv_sphere('skull', 1.3, 16, 9, (0, -4.6, 0.35), (1.0, 1.15, 0.62)); assign(skull, hide)
jaw = uv_sphere('jaw', 1.25, 16, 8, (0, -4.75, -0.75), (0.95, 1.2, 0.45)); jaw.rotation_euler = (math.radians(-16), 0, 0); assign(jaw, hide2)
maw = uv_sphere('maw', 1.05, 14, 8, (0, -5.0, -0.2), (0.9, 0.9, 0.55)); assign(maw, mouth)
parts = [body, belly, skull, jaw, maw]
# Fangs around the gape: upper row pointing down, lower row up, longest at the front.
for row, (z, d, flip) in enumerate([(-0.05, -1, False), (-0.45, 1, True)]):
    for k in range(13):
        a = math.radians(-80 + 160 * k / 12)
        x, y = math.sin(a) * 1.0, -4.85 - math.cos(a) * 0.95
        ln = 0.28 + 0.42 * (math.cos(a) ** 3)
        t = cyl('fang%d_%d' % (row, k), 0.07, ln, 5, (x, y, z + d * ln / 2 * -1), (0 if not flip else math.pi, 0, 0), r2=0.0)
        assign(t, tooth); parts.append(t)
# A crown of six glowing eyes.
for k, (x, y, z, r) in enumerate([(0.62, -5.0, 0.72, 0.17), (-0.62, -5.0, 0.72, 0.17), (0.82, -4.55, 0.62, 0.12),
                                    (-0.82, -4.55, 0.62, 0.12), (0.5, -4.2, 0.85, 0.09), (-0.5, -4.2, 0.85, 0.09)]):
    e = uv_sphere('eye%d' % k, r, 10, 6, (x, y, z)); assign(e, eyem); parts.append(e)
    lid = uv_sphere('lid%d' % k, r * 1.25, 8, 5, (x, y + 0.03, z + r * 0.45), (1.1, 1.0, 0.45)); assign(lid, hide); parts.append(lid)
# The lure: a curved stalk out of the forehead with a bright bulb.
stalk_pts = [(0, -4.3, 1.0), (0, -4.6, 1.8), (0, -5.3, 2.35), (0, -6.1, 2.4), (0, -6.6, 2.05)]
for k in range(len(stalk_pts) - 1):
    (x0, y0, z0), (x1, y1, z1) = stalk_pts[k], stalk_pts[k + 1]
    ln = math.dist((x0, y0, z0), (x1, y1, z1))
    s = cyl('stalk%d' % k, 0.09 - 0.015 * k, ln, 6, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    s.rotation_euler = (math.atan2(y1 - y0, z1 - z0) * -1, 0, 0)
    assign(s, hide); parts.append(s)
bulb = uv_sphere('bulb', 0.3, 12, 8, (0, -6.65, 1.82)); assign(bulb, lure); parts.append(bulb)
halo = uv_sphere('halo', 0.42, 10, 6, (0, -6.65, 1.82)); assign(halo, lure); parts.append(halo)
# Dorsal ridge spines and fins.
for k in range(14):
    t = 0.12 + 0.8 * k / 13
    y = -L / 2 + L * t
    r = radii[min(len(radii) - 1, int(t * (len(radii) - 1)))]
    sp = cyl('spine%d' % k, 0.12 * r + 0.03, 0.5 * r + 0.15, 5, (math.sin(t * math.pi * 1.6) * 0.35 * t, y, r * 1.05 + 0.2 * r), (math.radians(25), 0, 0), r2=0.0)
    assign(sp, finm); parts.append(sp)
pecL = fin('pecL', [(0, 0), (1.4, -0.3), (1.6, 0.4), (0.7, 0.6)], 0.04)
pecL.rotation_euler = (0, math.radians(90), math.radians(-30)); pecL.location = (1.15, -2.9, -0.3); assign(pecL, finm)
pecR = fin('pecR', [(0, 0), (1.4, -0.3), (1.6, 0.4), (0.7, 0.6)], 0.04)
pecR.rotation_euler = (0, math.radians(-90), math.radians(30)); pecR.location = (-1.15, -2.9, -0.3); assign(pecR, finm)
tail = fin('tail', [(4.3, 0.0), (5.4, 1.2), (5.1, 0.0), (5.4, -1.2)], 0.05); assign(tail, finm)
parts += [pecL, pecR, tail]
# Glowing spots along both flanks.
for side in (1, -1):
    for k in range(9):
        t = 0.22 + 0.62 * k / 8
        y = -L / 2 + L * t
        r = radii[min(len(radii) - 1, int(t * (len(radii) - 1)))]
        sx = math.sin(t * math.pi * 1.6) * 0.35 * t
        d = uv_sphere('spot%d_%d' % (side, k), 0.07 + 0.05 * r, 6, 4, (sx + side * r * 0.84, y, -0.1 * r)); assign(d, spot); parts.append(d)
finish('deepmaw', parts)
export('deepmaw', 'fish')
