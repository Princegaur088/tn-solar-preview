# Builds the homepage "deal to switched on" 3D journey in Blender and renders it.
#
#   Blender -b -P tools/journey.py -- test 0.5 desk      one frame at t=0.5 -> scratch png
#   Blender -b -P tools/journey.py -- render desk         all frames -> build/journey-desk/
#   Blender -b -P tools/journey.py -- render phone
#
# t runs 0..1 over the whole story. BEATS below say what happens when; story.js
# maps the homepage chapters onto the same t values, so change both together.
import bpy, bmesh, math, sys, os
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['test', '0.5', 'desk']
MODE, ARG, KIND = args[0], args[1], args[2] if len(args) > 2 else 'desk'
if MODE == 'render':
    KIND = ARG
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRAMES = 241  # t = frame / 240; every frame is rendered
F = lambda t: round(t * (FRAMES - 1))

# ---- Story beats (t) --------------------------------------------------------
BEATS = dict(
    call=0.00, survey=0.10, design=0.20, deal=0.30, deliver=0.38,
    structure=0.50, panels=0.62, wiring=0.76, meter=0.84, on=0.90, end=1.0,
)

# ---- Scene reset ------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 0, FRAMES - 1

def hexrgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1,)

def mat(name, color, rough=0.7, metal=0.0, emit=None, alpha=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color if len(color) == 4 else hexrgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = hexrgb(emit) if isinstance(emit, str) else emit
        b.inputs['Emission Strength'].default_value = 0.0
    if alpha is not None:
        b.inputs['Alpha'].default_value = alpha
    return m

def box(name, size, loc, material, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o

def cyl(name, r, h, loc, material, verts=24, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(material)
    return o

def appear(o, t0, t1, final_scale=(1, 1, 1), axis=None):
    """Scale from nothing to full between t0 and t1 (axis='z' grows upward only)."""
    start = list(final_scale)
    if axis is None:
        start = [0.0001] * 3
    else:
        start['xyz'.index(axis)] = 0.0001
    o.scale = start
    o.keyframe_insert('scale', frame=max(0, F(t0)))
    o.scale = final_scale
    o.keyframe_insert('scale', frame=F(t1))
    if F(t0) > 0:
        o.scale = [0.0001] * 3 if axis is None else start
        o.keyframe_insert('scale', frame=0)

# ---- Materials -------------------------------------------------------------------
M = dict(
    wall=mat('wall', '#ecebe4', 0.85),
    trim=mat('trim', '#d9d6cc', 0.8),
    blue=mat('blue', '#1c5c9c', 0.6),
    navy=mat('navy', '#0a111e', 0.5),
    glass=mat('glass', (0.03, 0.05, 0.07, 1), 0.08, 0.3, emit='#ffcf8a'),
    door=mat('door', '#6b3b1e', 0.6),
    soil=mat('soil', '#8a4a2a', 0.95),
    grass=mat('grass', '#4d6b2a', 0.9),
    road=mat('road', '#3a3b3d', 0.9),
    steel=mat('steel', '#b9bec4', 0.35, 1.0),
    panel=mat('panel', '#0f1d33', 0.12, 0.2),
    frame=mat('frame', '#c9ced3', 0.3, 1.0),
    tank=mat('tank', '#121212', 0.5),
    trunk=mat('trunk', '#7a6650', 0.9),
    leaf=mat('leaf', '#3f6b1f', 0.6),
    orange=mat('orange', '#f26a1b', 0.5),
    tape=mat('tape', '#f5c21b', 0.4),
    box=mat('carton', '#b88a58', 0.85),
    white=mat('white', '#f4f4f2', 0.5),
    tyre=mat('tyre', '#111111', 0.8),
    led=mat('led', '#2bd46b', 0.3, emit='#2bd46b'),
    ghost=mat('ghost', '#4aa3ff', 0.2, emit='#4aa3ff', alpha=0.0),
    cable=mat('cable', '#222222', 0.6),
    meter=mat('meterbox', '#e9e9e4', 0.5),
)

# Solar cell grid on the panel: brick texture with no offset makes a grid.
nt = M['panel'].node_tree
br = nt.nodes.new('ShaderNodeTexBrick')
br.offset = 0.0
br.inputs['Color1'].default_value = hexrgb('#13284a')
br.inputs['Color2'].default_value = hexrgb('#0e1f3b')
br.inputs['Mortar'].default_value = hexrgb('#8fa3bd')
br.inputs['Scale'].default_value = 1.0
br.inputs['Mortar Size'].default_value = 0.012
br.inputs['Brick Width'].default_value = 1 / 6
br.inputs['Row Height'].default_value = 1 / 12
tc = nt.nodes.new('ShaderNodeTexCoord')
nt.links.new(tc.outputs['Generated'], br.inputs['Vector'])
nt.links.new(br.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])

# Soil with a little variation.
nt = M['soil'].node_tree
nz = nt.nodes.new('ShaderNodeTexNoise')
nz.inputs['Scale'].default_value = 0.05
ramp = nt.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = hexrgb('#7a3f22')
ramp.color_ramp.elements[1].color = hexrgb('#6f7a3a')
nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
nt.links.new(ramp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])

# ---- World: physical sky that sets at the end ------------------------------------
world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
sky = wn.new('ShaderNodeTexSky')
sky.sky_type = 'MULTIPLE_SCATTERING'
sky.sun_rotation = math.radians(200)
sky.altitude = 100
bg = wn['Background']
world.node_tree.links.new(sky.outputs['Color'], bg.inputs['Color'])
sky.sun_disc = False

def sky_at(frame, elev, strength):
    sky.sun_elevation = math.radians(elev)
    sky.keyframe_insert('sun_elevation', frame=frame)
    bg.inputs['Strength'].default_value = strength
    bg.inputs['Strength'].keyframe_insert('default_value', frame=frame)

sky_at(0, 32, 0.22)
sky_at(F(BEATS['on']), 26, 0.22)
sky_at(F(0.97), 2.5, 0.2)
sky_at(F(1.0), 0.5, 0.15)

bpy.ops.object.light_add(type='SUN', location=(0, 0, 20))
sun = bpy.context.object
sun.data.angle = math.radians(1.2)
def sun_at(frame, elev, energy, color):
    sun.rotation_euler = (math.radians(90 - elev), 0, math.radians(200 - 180))
    sun.keyframe_insert('rotation_euler', frame=frame)
    sun.data.energy = energy
    sun.data.keyframe_insert('energy', frame=frame)
    sun.data.color = color
    sun.data.keyframe_insert('color', frame=frame)
sun_at(0, 32, 6.5, (1, 0.93, 0.82))
sun_at(F(BEATS['on']), 26, 6.0, (1, 0.9, 0.78))
sun_at(F(0.97), 2.5, 1.2, (1, 0.55, 0.3))
sun_at(F(1.0), 0.5, 0.3, (1, 0.45, 0.25))

# ---- Ground, road, compound ----------------------------------------------------------
bpy.ops.mesh.primitive_plane_add(size=3000, location=(0, 0, 0))
g = bpy.context.object; g.data.materials.append(M['soil'])
box('road', (160, 7, 0.04), (0, -15, 0.02), M['road'])
box('lawn', (16.6, 19.4, 0.03), (-0.5, -1.5, 0.02), M['grass'])
box('drive', (3.2, 6, 0.05), (3.2, -8.5, 0.03), M['trim'])
# Compound wall with a gap for the gate.
for name, size, loc in [
    ('wall_front_l', (11.5, 0.22, 1.5), (-3.25, -11.5, 0.75)),
    ('wall_front_r', (2.3, 0.22, 1.5), (6.85, -11.5, 0.75)),
    ('wall_left', (0.22, 20, 1.5), (-9, -1.5, 0.75)),
    ('wall_right', (0.22, 20, 1.5), (8, -1.5, 0.75)),
    ('wall_back', (17, 0.22, 1.5), (-0.5, 8.5, 0.75)),
]:
    box(name, size, loc, M['wall'])
    box(name + '_cap', (size[0] + 0.08, size[1] + 0.08, 0.08), (loc[0], loc[1], 1.54), M['blue'])
box('gate', (3.2, 0.08, 1.4), (4.1, -11.5, 0.8), M['blue'])

# ---- The house: two floors, flat terrace with parapet ---------------------------------
W, D, FL = 10.0, 8.0, 3.3
for i in range(2):
    z0 = i * FL
    box(f'floor{i}', (W, D, FL), (0, 0, z0 + FL / 2), M['wall'])
    box(f'slab{i}', (W + 0.5, D + 0.5, 0.22), (0, 0, z0 + FL), M['trim'])
    box(f'band{i}', (W + 0.52, D + 0.52, 0.08), (0, 0, z0 + FL - 0.15), M['blue'])
    # Windows with sunshades on the front, back and sides.
    for x in (-3.2, 0.2, 3.2):
        if i == 0 and x == 0.2:
            box('door', (1.2, 0.1, 2.2), (x, -D / 2 - 0.03, 1.1), M['door'])
            box('porch', (3.4, 1.6, 0.15), (x, -D / 2 - 0.8, 2.7), M['trim'])
            continue
        box(f'win{i}{x}', (1.6, 0.1, 1.3), (x, -D / 2 - 0.03, z0 + 1.6), M['glass'])
        box(f'winf{i}{x}', (1.75, 0.12, 0.1), (x, -D / 2 - 0.05, z0 + 0.92), M['blue'])
        box(f'shade{i}{x}', (2.0, 0.6, 0.08), (x, -D / 2 - 0.3, z0 + 2.45), M['trim'])
    for y in (-1.8, 1.8):
        box(f'swin{i}{y}', (0.1, 1.4, 1.2), (W / 2 + 0.03, y, z0 + 1.6), M['glass'])
        box(f'swinL{i}{y}', (0.1, 1.4, 1.2), (-W / 2 - 0.03, y, z0 + 1.6), M['glass'])
    box(f'bwin{i}', (1.6, 0.1, 1.2), (-1, D / 2 + 0.03, z0 + 1.6), M['glass'])
box('balcony', (4.0, 1.4, 0.18), (-2.2, -D / 2 - 0.7, FL + 0.05), M['trim'])
box('balcony_rail', (4.0, 0.06, 0.9), (-2.2, -D / 2 - 1.38, FL + 0.55), M['blue'])
TOP = 2 * FL + 0.11
# Parapet
for name, size, loc in [
    ('par_f', (W + 0.5, 0.2, 1.0), (0, -D / 2 - 0.15, TOP + 0.5)),
    ('par_b', (W + 0.5, 0.2, 1.0), (0, D / 2 + 0.15, TOP + 0.5)),
    ('par_l', (0.2, D + 0.5, 1.0), (-W / 2 - 0.15, 0, TOP + 0.5)),
    ('par_r', (0.2, D + 0.5, 1.0), (W / 2 + 0.15, 0, TOP + 0.5)),
]:
    box(name, size, loc, M['wall'])
    box(name + 'c', (size[0] + 0.06, size[1] + 0.06, 0.07), (loc[0], loc[1], TOP + 1.03), M['blue'])
# Stair room and water tank at the back left.
box('headroom', (3.2, 3.2, 2.7), (-3.2, 2.2, TOP + 1.35), M['wall'])
box('headroom_slab', (3.6, 3.6, 0.15), (-3.2, 2.2, TOP + 2.75), M['trim'])
box('headroom_door', (1.0, 0.08, 2.0), (-2.6, 0.58, TOP + 1.0), M['blue'])
cyl('tank', 0.75, 1.3, (-3.4, 2.4, TOP + 3.5), M['tank'], 32)

# ---- Trees and neighbours -----------------------------------------------------------
def palm(name, base, height, lean):
    bm = bmesh.new()
    seg = 14
    top = None
    rings = []
    for k in range(seg + 1):
        t = k / seg
        c = Vector((base[0] + lean[0] * t * t, base[1] + lean[1] * t * t, height * t))
        r = 0.2 - 0.07 * t
        ring = [bm.verts.new(c + Vector((r * math.cos(a), r * math.sin(a), 0))) for a in [j * math.pi / 4 for j in range(8)]]
        rings.append(ring)
        top = c
    for a, b in zip(rings, rings[1:]):
        for j in range(8):
            bm.faces.new((a[j], a[(j + 1) % 8], b[(j + 1) % 8], b[j]))
    trunk = bpy.data.meshes.new(name + 't')
    bm.to_mesh(trunk); bm.free()
    o = bpy.data.objects.new(name + '_trunk', trunk); bpy.context.collection.objects.link(o)
    o.data.materials.append(M['trunk'])
    # Fronds: an arched spine with leaflets on both sides.
    bm = bmesh.new()
    n = 13
    for f in range(n):
        ang = f * 2 * math.pi / n + 0.3 * math.sin(f * 7)
        length = 3.4 + 0.5 * math.sin(f * 3.1)
        droop = 0.45 + 0.35 * ((f * 37) % 10) / 10
        d = Vector((math.cos(ang), math.sin(ang), 0))
        side = Vector((-d.y, d.x, 0))
        pts = []
        for s in range(13):
            u = s / 12
            pts.append(top + d * length * u + Vector((0, 0, 0.9 * u - droop * 2.4 * u * u)))
        for s in range(1, 12):
            u = s / 12
            p, q = pts[s], pts[s + 1]
            lw = 0.9 * math.sin(math.pi * min(1, u * 1.15)) + 0.05
            for sgn in (1, -1):
                tip = p + side * sgn * lw + (q - p) * 0.9 + Vector((0, 0, -0.35 * lw))
                v1, v2, v3 = bm.verts.new(p), bm.verts.new(q), bm.verts.new(tip)
                bm.faces.new((v1, v2, v3))
    me = bpy.data.meshes.new(name + 'f')
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name + '_fronds', me); bpy.context.collection.objects.link(o)
    o.data.materials.append(M['leaf'])

palm('p1', (-8.3, -10.6, 0), 9.5, (-0.9, -0.2))
palm('p2', (6.6, 5.5, 0), 11, (-0.5, 0.4))
palm('p3', (-7.8, 6.5, 0), 10, (0.4, 0.3))
palm('p4', (-19, -19, 0), 9, (-0.3, 0.2))
palm('p5', (16, -19.5, 0), 10.5, (0.5, 0.2))
for i, (x, y) in enumerate([(-6.5, -10), (7, -10.2), (-8, 0.5), (7.2, 1.5)]):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(x, y, 0.7))
    b = bpy.context.object; b.scale = (1.3, 0.9, 0.8); b.data.materials.append(M['grass'])
for i, (x, y, w, d, h, c) in enumerate([
    (-20, 2, 9, 9, 6.6, '#cfe3c0'), (19, 1, 9, 8, 3.4, '#f1dca0'), (-21, 22, 10, 9, 6.6, '#f2c9c3'),
 (21, 21, 10, 10, 6.6, '#e9e2cf'), (-30, -27, 10, 8, 3.4, '#f0d7b0'),
    (30, -28, 9, 8, 6.6, '#cbe0e6'), (-22, 9, 8, 8, 3.4, '#e7eed7'), (22, 10, 8, 8, 3.4, '#f3e1c8'),
]):
    m = mat(f'n{i}', c, 0.85)
    box(f'nb{i}', (w, d, h), (x, y, h / 2), m)
    box(f'nbs{i}', (w + 0.4, d + 0.4, 0.2), (x, y, h), M['trim'])

# ---- Survey markers and tape (beat: survey) ------------------------------------------------
PX0, PX1, PY0, PY1 = -3.6, 3.6, -3.4, -1.0  # area the panels will cover on the terrace
for i, (x, y) in enumerate([(PX0, PY0), (PX1, PY0), (PX0, PY1), (PX1, PY1)]):
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.28, depth=0.7, location=(x, y, TOP + 0.35))
    c = bpy.context.object; c.data.materials.append(M['orange'])
    appear(c, BEATS['survey'] + 0.01 + i * 0.012, BEATS['survey'] + 0.03 + i * 0.012)
    c.scale = (1, 1, 1); c.keyframe_insert('scale', frame=F(BEATS['structure'] - 0.02))
    c.scale = (0.0001,) * 3; c.keyframe_insert('scale', frame=F(BEATS['structure']))
tape = box('tape', (PX1 - PX0, 0.12, 0.03), ((PX0 + PX1) / 2, PY0, TOP + 0.03), M['tape'])
tape2 = box('tape2', (0.12, PY1 - PY0, 0.03), (PX1, (PY0 + PY1) / 2, TOP + 0.03), M['tape'])
for tp, ax, t0 in ((tape, 'x', 0.06), (tape2, 'y', 0.075)):
    appear(tp, BEATS['survey'] + t0, BEATS['survey'] + t0 + 0.03, axis=ax)
    tp.keyframe_insert('scale', frame=F(BEATS['structure'] - 0.02))
    tp.scale = (0.0001,) * 3; tp.keyframe_insert('scale', frame=F(BEATS['structure']))

# ---- Panel layout: one row of six portrait panels on an elevated structure ----------------------
N, PW, PL, TILT = 6, 1.134, 2.278, math.radians(12)
H0 = 2.1  # clear height under the low edge, so the terrace stays usable
cx = [(-N / 2 + 0.5 + i) * (PW + 0.02) for i in range(N)]
ymid = (PY0 + PY1) / 2
zmid = TOP + H0 + math.sin(TILT) * PL / 2
def panel_at(i):
    return Vector((cx[i], ymid, zmid))

ghost = []
for i in range(N):
    g = box(f'ghost{i}', (PW, PL, 0.04), panel_at(i), M['ghost'])
    g.rotation_euler = (TILT, 0, 0)
    ghost.append(g)
# Ghost fades in for the design beat and out as the real panels land.
gb = M['ghost'].node_tree.nodes['Principled BSDF']
for t, a, e in ((BEATS['design'], 0.0, 0.0), (BEATS['design'] + 0.04, 0.45, 1.5), (BEATS['panels'], 0.45, 1.5), (BEATS['panels'] + 0.1, 0.0, 0.0)):
    gb.inputs['Alpha'].default_value = a
    gb.inputs['Alpha'].keyframe_insert('default_value', frame=F(t))
    gb.inputs['Emission Strength'].default_value = e
    gb.inputs['Emission Strength'].keyframe_insert('default_value', frame=F(t))

# Structure: legs rise, then rafters and purlins slide in.
s0 = BEATS['structure']
xs = [cx[0] - PW / 2 + 0.15, -1.15, 1.15, cx[-1] + PW / 2 - 0.15]
yf, yb = ymid - math.cos(TILT) * PL / 2 + 0.2, ymid + math.cos(TILT) * PL / 2 - 0.2
for j, x in enumerate(xs):
    for k, (y, h) in enumerate(((yf, H0 + 0.05), (yb, H0 + math.sin(TILT) * (PL - 0.4) + 0.05))):
        leg = box(f'leg{j}{k}', (0.08, 0.08, h), (x, y, TOP + h / 2), M['steel'])
        # Grow from the floor: origin at the bottom.
        leg.data.transform(__import__('mathutils').Matrix.Translation((0, 0, h / 2)))
        leg.location.z = TOP
        appear(leg, s0 + 0.01 + j * 0.012, s0 + 0.04 + j * 0.012, axis='z')
        box(f'base{j}{k}', (0.25, 0.25, 0.05), (x, y, TOP + 0.025), M['steel'])
    raf = box(f'rafter{j}', (0.07, PL - 0.2, 0.07), (x, ymid, zmid - 0.08), M['steel'])
    raf.rotation_euler = (TILT, 0, 0)
    appear(raf, s0 + 0.06 + j * 0.008, s0 + 0.08 + j * 0.008, axis='y')
for k, off in enumerate((-0.6, 0.6)):
    y = ymid + math.cos(TILT) * off
    z = zmid + math.sin(TILT) * off - 0.03
    pur = box(f'purlin{k}', (cx[-1] - cx[0] + PW, 0.06, 0.06), (0, y, z), M['steel'])
    appear(pur, s0 + 0.09 + k * 0.01, s0 + 0.11 + k * 0.01, axis='x')

# Delivery: a mini truck drives to the gate, cartons appear on the terrace, truck leaves.
d0 = BEATS['deliver']
truck = bpy.data.objects.new('truck', None); bpy.context.collection.objects.link(truck)
box('cab', (1.6, 1.6, 1.5), (1.4, 0, 1.15), M['white'], truck)
box('cabglass', (0.05, 1.3, 0.6), (2.21, 0, 1.45), M['glass'], truck)
box('bed', (2.6, 1.7, 0.12), (-0.8, 0, 0.62), M['blue'], truck)
box('bedside', (2.6, 1.7, 0.5), (-0.8, 0, 0.92), M['blue'], truck)
box('load', (2.3, 1.2, 0.5), (-0.8, 0, 1.3), M['box'], truck)
for x in (1.4, -1.4):
    for y in (0.8, -0.8):
        w = cyl('wheel', 0.33, 0.25, (x, y, 0.33), M['tyre'], 20, (math.pi / 2, 0, 0)); w.parent = truck
truck.rotation_euler = (0, 0, math.pi)  # cab faces -x (driving left)
for t, x in ((0, 40), (d0, 40), (d0 + 0.05, 4.2), (d0 + 0.09, 4.2), (d0 + 0.12, -40), (1, -40)):
    truck.location = (x, -13.6, 0)
    truck.keyframe_insert('location', frame=F(t))
cartons = []
for i in range(N):
    c = box(f'carton{i}', (1.2, 2.35, 0.07), (2.0, 1.4, TOP + 0.08 + i * 0.075), M['box'])
    appear(c, d0 + 0.07 + i * 0.006, d0 + 0.08 + i * 0.006)
    cartons.append(c)
rails = box('rails', (0.5, 3.0, 0.3), (3.6, 2.0, TOP + 0.15), M['steel'])
appear(rails, d0 + 0.1, d0 + 0.11)
rails.keyframe_insert('scale', frame=F(s0 + 0.08)); rails.scale = (0.0001,) * 3; rails.keyframe_insert('scale', frame=F(s0 + 0.1))

# Panels drop onto the rails one by one; a carton goes each time.
p0 = BEATS['panels']
for i in range(N):
    pan = bpy.data.objects.new(f'panel{i}', None); bpy.context.collection.objects.link(pan)
    box(f'pv{i}', (PW, PL, 0.035), (0, 0, 0), M['panel'], pan)
    box(f'pf{i}', (PW + 0.02, PL + 0.02, 0.03), (0, 0, -0.02), M['frame'], pan)
    pan.rotation_euler = (TILT, 0, 0)
    t_land = p0 + 0.015 + i * 0.018
    final = panel_at(i)
    pan.location = final + Vector((0, 0, 0.9)); pan.scale = (0.0001,) * 3
    pan.keyframe_insert('location', frame=0); pan.keyframe_insert('scale', frame=0)
    pan.keyframe_insert('location', frame=F(t_land - 0.015)); pan.keyframe_insert('scale', frame=F(t_land - 0.016))
    pan.scale = (1, 1, 1); pan.keyframe_insert('scale', frame=F(t_land - 0.015))
    pan.location = final; pan.keyframe_insert('location', frame=F(t_land))
    c = cartons[N - 1 - i]
    c.scale = (1, 1, 1); c.keyframe_insert('scale', frame=F(t_land - 0.016))
    c.scale = (0.0001,) * 3; c.keyframe_insert('scale', frame=F(t_land - 0.015))

# Wiring: conduit from the array down the right wall to the inverter, then to the meter.
w0 = BEATS['wiring']
inv = box('inverter', (0.12, 0.6, 0.8), (W / 2 + 0.07, -2.4, 1.7), M['white'])
appear(inv, w0 + 0.02, w0 + 0.035)
led = box('led', (0.02, 0.08, 0.08), (W / 2 + 0.14, -2.4, 1.95), M['led'])
appear(led, w0 + 0.02, w0 + 0.035)
lb = M['led'].node_tree.nodes['Principled BSDF']
for t, e in ((0, 0.0), (w0 + 0.04, 0.0), (w0 + 0.05, 25.0), (1, 25.0)):
    lb.inputs['Emission Strength'].default_value = e
    lb.inputs['Emission Strength'].keyframe_insert('default_value', frame=F(t))
runs = [
    ((W / 2 + 0.06, -2.4, TOP + 1.0), (W / 2 + 0.06, -2.4, 2.1)),
    ((cx[-1] + 0.4, ymid, TOP + H0), (W / 2 + 0.06, ymid, TOP + H0)),
    ((W / 2 + 0.06, ymid, TOP + H0), (W / 2 + 0.06, -2.4, TOP + 1.0)),
]
for i, (a, b) in enumerate(runs):
    a, b = Vector(a), Vector(b)
    mid, vec = (a + b) / 2, b - a
    c = cyl(f'conduit{i}', 0.03, vec.length, mid, M['cable'], 8)
    c.rotation_euler = vec.to_track_quat('Z', 'Y').to_euler()
    appear(c, w0 + i * 0.012, w0 + 0.012 + i * 0.012, axis='z')
# Net meter on the front wall by the door.
m0 = BEATS['meter']
box('meterboard', (0.7, 0.1, 0.9), (1.6, -D / 2 - 0.06, 1.6), M['meter'])
nm = box('netmeter', (0.32, 0.1, 0.42), (1.6, -D / 2 - 0.13, 1.6), M['navy'])
appear(nm, m0 + 0.01, m0 + 0.025)
ml = box('meterled', (0.06, 0.02, 0.06), (1.6, -D / 2 - 0.19, 1.72), M['led'])
appear(ml, m0 + 0.02, m0 + 0.03)

# Evening: windows glow, porch light on.
gl = M['glass'].node_tree.nodes['Principled BSDF']
for t, e in ((0, 0.0), (0.93, 0.0), (0.98, 6.0), (1, 7.0)):
    gl.inputs['Emission Strength'].default_value = e
    gl.inputs['Emission Strength'].keyframe_insert('default_value', frame=F(t))
bpy.ops.object.light_add(type='POINT', location=(0.2, -D / 2 - 1.0, 2.5))
porch = bpy.context.object
porch.data.color = (1, 0.75, 0.45)
for t, e in ((0, 0.0), (0.93, 0.0), (0.98, 250.0), (1, 300.0)):
    porch.data.energy = e
    porch.data.keyframe_insert('energy', frame=F(t))

# ---- Camera -----------------------------------------------------------------------------------
target = bpy.data.objects.new('target', None); bpy.context.collection.objects.link(target)
bpy.ops.object.camera_add()
cam = bpy.context.object
scene.camera = cam
tr = cam.constraints.new('TRACK_TO'); tr.target = target; tr.track_axis = 'TRACK_NEGATIVE_Z'; tr.up_axis = 'UP_Y'
cam.data.lens = 32
# (t, camera, target). Holds are repeated keys.
SHOTS = [
    (0.00, (-15, -30, 3.2), (0, 0, 4.5)),
    (0.07, (-12, -26, 3.6), (0, 0, 4.8)),
    (0.13, (-10, -15, 15), (0, -1.5, TOP)),
    (0.20, (-7, -12.5, 15.5), (0, -2, TOP + 1)),
    (0.28, (-4, -12, 16), (0.5, -2, TOP + 1.5)),
    (0.33, (9, -27, 3.5), (2, -8, 2.5)),
    (0.38, (12, -26, 4), (2, -9, 2.2)),
    (0.45, (12, -25, 4.5), (3, -10, 2.2)),
    (0.50, (11, -13, 15), (0.5, -0.5, TOP + 0.5)),
    (0.60, (8, -14, 14.5), (0, -1.5, TOP + 1.5)),
    (0.66, (3, -15, 14), (0, -2, TOP + 2)),
    (0.75, (-4, -15, 13.5), (0, -2, TOP + 2)),
    (0.79, (14, -10, 4.5), (5, -2.4, 3.0)),
    (0.84, (12, -12, 3.2), (4, -3.5, 2.0)),
    (0.89, (7, -13, 2.4), (2, -4, 1.7)),
    (0.93, (-10, -25, 5), (0, 0, 5.2)),
    (1.00, (-15, -31, 4), (0, 0, 5.0)),
]
for t, c, tg in SHOTS:
    cam.location = c; cam.keyframe_insert('location', frame=F(t))
    target.location = tg; target.keyframe_insert('location', frame=F(t))

# ---- Render settings -----------------------------------------------------------------------------
r = scene.render
r.engine = 'CYCLES'
scene.cycles.samples = int(os.environ.get('SAMPLES', 40))
scene.cycles.use_denoising = True
scene.cycles.device = 'GPU'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for dvc in prefs.devices:
    dvc.use = True
scene.view_settings.view_transform = 'AgX'
for look in ('AgX - Punchy', 'AgX - High Contrast', 'AgX - Medium High Contrast'):
    try:
        scene.view_settings.look = look
        break
    except TypeError:
        pass
# Soft bevels catch the light on every edge, which reads far more real than sharp boxes.
for o in scene.objects:
    if o.type == 'MESH' and not o.name.startswith(('p1', 'p2', 'p3', 'p4', 'p5', 'Plane')) and 'fronds' not in o.name:
        b = o.modifiers.new('bevel', 'BEVEL'); b.width = 0.025; b.segments = 2; b.limit_method = 'ANGLE'
cam.data.dof.use_dof = True
cam.data.dof.focus_object = target
cam.data.dof.aperture_fstop = 5.6
r.image_settings.file_format = 'PNG'
if KIND == 'phone':
    r.resolution_x, r.resolution_y = 720, 1280
    cam.data.sensor_fit = 'HORIZONTAL'
    cam.data.lens = 24  # a little wider so the house still fits a narrow screen
else:
    r.resolution_x, r.resolution_y = 1600, 900
r.resolution_percentage = int(os.environ.get('PCT', 100))

if MODE == "probe":
    exec(open(os.environ["PROBE"]).read())
elif MODE == "test":
    scene.frame_set(F(float(ARG)))
    r.filepath = os.path.join(os.environ.get('OUT', '/tmp'), f'test-{KIND}-{ARG}.png')
    bpy.ops.render.render(write_still=True)
elif MODE == 'render':
    out = os.path.join(ROOT, 'build', f'journey-{KIND}')
    os.makedirs(out, exist_ok=True)
    r.filepath = os.path.join(out, 'f')
    start = int(os.environ.get('START', 0))
    scene.frame_start = start
    bpy.ops.render.render(animation=True)
elif MODE == 'save':
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'build', 'journey.blend'))
