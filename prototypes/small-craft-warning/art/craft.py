# blender -b -P art/craft.py -- assets/craft.glb [preview prefix]   the two boats and their crews, original, from code
# One material for everything: COLOR = base colour + baked occlusion, UV0 = (roughness, metalness), UV1 = (paint slot, clearcoat). Livery is added in src/craft.js
import bpy, bmesh, math, sys, random
from mathutils import Vector, Matrix, Euler
A = sys.argv[sys.argv.index('--')+1:]; OUT = A[0]; PREV = A[1] if len(A) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; pi = math.pi
#        colour, roughness, metal, paint slot (0 none, 1 hull, 2 second, 3 suit), clearcoat
M = dict(paint=((1,1,1),.32,0,1,1), paint2=((1,1,1),.34,0,2,1), black=((.012,.013,.015),.42,0,0,.4), rubber=((.018,.018,.019),.86,0,0,0), seat=((.03,.031,.034),.72,0,0,0), mat=((.07,.072,.075),.93,0,0,0),
         metal=((.62,.63,.64),.28,1,0,0), dark=((.10,.10,.105),.45,1,0,0), glass=((.008,.010,.012),.06,0,0,1), suit=((.022,.024,.028),.66,0,0,0), suit2=((1,1,1),.62,0,3,0), vest=((1,1,1),.7,0,2,0), skin=((.42,.23,.15),.55,0,0,0), helmet=((1,1,1),.22,0,1,1), white=((.75,.76,.76),.4,0,0,.6), red=((.55,.02,.01),.3,0,0,1), cream=((.55,.52,.46),.7,0,0,0))
def link(name, bm, mat, smooth=True):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); o['m'] = mat
    for p in me.polygons: p.use_smooth = smooth
    return o
def cat(a, b, c, d, t): return .5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)
def hull(name, secs, n, mats, close_top=True):
    """secs: (y, keel z, [(x,z)...], centre z). Catmull-Rom along y; mats: paint per strip from the keel up"""
    ys = [s[0] for s in secs]; prof = [[(0, s[1])]+s[2]+[(0, s[3])] for s in secs]; K = len(prof[0]); rings = []; Y = []
    for i in range(len(secs)-1):
        m = max(2, round(n*(ys[i+1]-ys[i])/(ys[-1]-ys[0])))
        for j in range(m+(i == len(secs)-2)):
            t = j/m; q = [prof[max(0, min(len(prof)-1, i+k))] for k in (-1, 0, 1, 2)]; Y.append(ys[i]+(ys[i+1]-ys[i])*t); rings.append([(max(0, cat(*[q[k][p][0] for k in range(4)], t)), cat(*[q[k][p][1] for k in range(4)], t)) for p in range(K)])
    objs = []
    for m in dict.fromkeys(mats):
        bm = bmesh.new()
        for sx in (1, -1):
            V = {}
            def v(r, p):
                if (r, p) not in V: x, z = rings[r][p]; V[r, p] = bm.verts.new((sx*x, Y[r], z))
                return V[r, p]
            for r in range(len(rings)-1):
                for p in range(K-1):
                    if mats[p] == m:
                        try: bm.faces.new((v(r, p), v(r+1, p), v(r+1, p+1), v(r, p+1)))
                        except ValueError: pass
        if m == mats[0]:   # transom
            ring = [bm.verts.new((x, Y[0], z)) for x, z in rings[0]]+[bm.verts.new((-x, Y[0], z)) for x, z in rings[0][-2:0:-1]]; bm.faces.new(ring)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bmesh.ops.dissolve_degenerate(bm, dist=.0005, edges=bm.edges); objs.append(link(name+m, bm, m))
    return objs
def loft(name, secs, n=20, mat='black', cap=True, sub=0):
    """secs: (y, half w, half h, x, z, exponent)"""
    bm = bmesh.new(); rings = []
    for y, w, h, x, z, e in secs:
        rings.append([bm.verts.new((x+w*math.copysign(abs(math.cos(a))**(2/e), math.cos(a)), y, z+h*math.copysign(abs(math.sin(a))**(2/e), math.sin(a)))) for a in [2*pi*(i+.5)/n for i in range(n)]])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i]))
    if cap: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    o = link(name, bm, mat)
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub
    return o
def box(sx, sy, sz, loc, rot=(0, 0, 0), mat='black', b=.01, taper=(1, 1)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        t = v.co.y+.5; v.co = Vector((v.co.x*sx*(1+(taper[0]-1)*t), v.co.y*sy, v.co.z*sz*(1+(taper[1]-1)*t)))
    bm.transform(Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4()); o = link('box', bm, mat)
    if b: m = o.modifiers.new('b', 'BEVEL'); m.width = b; m.segments = 3; m.limit_method = 'ANGLE'
    return o
def lathe(prof, loc, axis='Y', mat='metal', n=28):
    bm = bmesh.new(); rings = [[bm.verts.new((r*math.cos(2*pi*i/n), y, r*math.sin(2*pi*i/n))) for i in range(n)] for y, r in prof]
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i]))
    if axis == 'Z': bm.transform(Matrix.Rotation(pi/2, 4, 'X'))
    if axis == 'X': bm.transform(Matrix.Rotation(-pi/2, 4, 'Z'))
    bm.transform(Matrix.Translation(loc)); return link('lathe', bm, mat)
def tube(pts, r=.02, mat='metal', n=10):
    """r: radius or one per point"""
    P = [Vector(p) for p in pts]; R = r if isinstance(r, (list, tuple)) else [r]*len(P); out = []; rr = []
    for i in range(len(P)-1):
        for j in range(8):
            t = j/8; q = [P[max(0, min(len(P)-1, i+k))] for k in (-1, 0, 1, 2)]; out.append(Vector([cat(*[v[c] for v in q], t) for c in range(3)])); rr.append(R[i]+(R[i+1]-R[i])*t)
    out.append(P[-1]); rr.append(R[-1]); bm = bmesh.new(); rings = []; up = Vector((0, 0, 1)); side = None
    for i, p in enumerate(out):
        d = (out[min(i+1, len(out)-1)]-out[max(i-1, 0)]).normalized(); side = (d.cross(up) if side is None else side-d*side.dot(d)); side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0)); u = side.cross(d)
        rings.append([bm.verts.new(p+(side*math.cos(2*pi*k/n)+u*math.sin(2*pi*k/n))*rr[i]) for k in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return link('tube', bm, mat)
def ball(loc, s, mat, seg=24, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg//2+2, radius=1); bm.transform(Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))); return link('ball', bm, mat)
def mir(objs):
    out = []
    for o in objs:
        c = o.copy(); c.data = o.data.copy(); S.collection.objects.link(c); c.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); c.data.flip_normals(); out.append(c)
    return objs+out
def apply(objs):
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def fuse(objs, voxel, mat, smooth=6):
    """melts parts into one organic body"""
    apply(objs); bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.active_object
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True; m = o.modifiers.new('s', 'SMOOTH'); m.factor = .6; m.iterations = smooth; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .34; apply([o]); o['m'] = mat; return o
def join(objs, name, origin=(0, 0, 0), ang=34):
    apply(objs)
    for o in objs:   # clean paint edges: slice the mesh where its zones change
        if o.get('cuts'):
            bm = bmesh.new(); bm.from_mesh(o.data)
            for ax, at in eval(o['cuts']): n = [0, 0, 0]; n['xyz'.index(ax)] = 1; bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=[at*k for k in n], plane_no=n, dist=1e-5)
            bm.to_mesh(o.data); bm.free()
    for o in objs:
        me = o.data; c, r, me_, slot, cc = M[o['m']]; at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); a, b = me.uv_layers.new(name='rm'), me.uv_layers.new(name='pc')
        zone = o.get('zone')
        for p in me.polygons:
            q = M[eval(zone, {'x': p.center.x, 'y': p.center.y, 'z': p.center.z, 'abs': abs})] if zone else (c, r, me_, slot, cc)
            for li in p.loop_indices: at.data[li].color = (*q[0], 1); a.data[li].uv = (q[1], 1-q[2]); b.data[li].uv = (q[3]/4, 1-q[4])
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.active_object; o.name = o.data.name = name
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang)); 
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.data.transform(Matrix.Translation(-Vector(origin))); o.location = origin; o['o'] = origin; return o

# ------------------------------------------------------------------ jet ski, 3.35 m
def ski():
    P = hull('ski', [
        (-1.60, .06, [(.25,.12),(.47,.22),(.505,.225),(.555,.42),(.575,.44),(.575,.50),(.555,.52),(.50,.55),(.40,.42),(.25,.42),(.21,.52)], .54),
        (-1.00, .02, [(.25,.10),(.50,.22),(.545,.225),(.60,.44),(.62,.46),(.62,.52),(.60,.54),(.54,.58),(.42,.40),(.25,.40),(.20,.60)], .64),
        (-.30, .02, [(.25,.11),(.51,.24),(.55,.245),(.61,.47),(.63,.49),(.63,.55),(.61,.57),(.55,.64),(.42,.40),(.26,.40),(.20,.64)], .68),
        (.30, .05, [(.22,.15),(.46,.29),(.50,.295),(.585,.52),(.605,.54),(.605,.60),(.585,.62),(.52,.73),(.40,.60),(.30,.68),(.20,.86)], .89),
        (.80, .14, [(.17,.25),(.36,.39),(.40,.395),(.505,.60),(.525,.62),(.525,.68),(.505,.70),(.44,.81),(.35,.87),(.25,.93),(.13,.97)], .98),
        (1.25, .32, [(.10,.42),(.22,.52),(.255,.525),(.365,.69),(.385,.71),(.385,.76),(.365,.78),(.30,.85),(.23,.89),(.16,.915),(.08,.925)], .93),
        (1.60, .56, [(.03,.62),(.08,.67),(.10,.675),(.16,.75),(.175,.765),(.175,.80),(.16,.815),(.12,.85),(.09,.86),(.06,.865),(.03,.87)], .87),
        (1.74, .72, [(.006,.74),(.012,.76),(.02,.765),(.03,.78),(.035,.785),(.035,.80),(.03,.805),(.02,.82),(.016,.825),(.01,.83),(.005,.83)], .83)],
        46, ['paint2','paint2','paint2','paint','paint','rubber','rubber','paint','paint','mat','paint2','paint2'])
    P.append(loft('seat', [(-1.42,.13,.05,0,.60,2.6),(-1.36,.19,.13,0,.68,2.8),(-1.0,.215,.17,0,.73,2.9),(-.72,.205,.165,0,.735,2.9),(-.62,.20,.20,0,.76,2.8),(-.52,.20,.215,0,.775,2.8),(-.15,.185,.21,0,.765,2.7),(.12,.165,.20,0,.80,2.6),(.24,.13,.14,0,.85,2.4)], 26, 'seat', sub=1))
    P += mir([tube([(.175,-1.3,.79),(.20,-1.0,.86),(.192,-.6,.92),(.178,-.2,.92),(.155,.12,.95)], .009, 'paint2', 6)])
    P.append(loft('cowl', [(.10,.15,.05,0,.95,2.4),(.22,.20,.10,0,.97,2.5),(.42,.215,.12,0,.99,2.6),(.70,.19,.09,0,.985,2.6),(1.0,.13,.04,0,.965,2.4)], 26, 'paint', sub=1))
    P.append(loft('dash', [(.26,.10,.03,0,1.085,3),(.32,.12,.045,0,1.10,3),(.44,.11,.03,0,1.10,3)], 20, 'glass', sub=1))
    P.append(loft('screen', [(.44,.17,.012,0,1.20,2.2),(.52,.19,.02,0,1.15,2.3),(.62,.19,.025,0,1.09,2.4),(.76,.15,.02,0,1.04,2.4)], 24, 'glass', sub=1))
    P += [tube([(0,.36,1.02),(0,.30,1.12)], .035, 'black'), box(.16,.09,.06,(0,.285,1.13),(-.3,0,0),'black',.015)]
    P += mir([tube([(.05,.285,1.135),(.20,.27,1.16),(.40,.19,1.15)], .014, 'black', 8), tube([(.27,.245,1.16),(.42,.182,1.15)], .021, 'rubber', 10), tube([(.25,.285,1.155),(.36,.27,1.15),(.41,.24,1.145)], .006, 'metal', 6),
              box(.13,.05,.075,(.40,.62,1.06),(.1,0,-.25),'paint',.018), tube([(.28,.62,.98),(.40,.63,1.03)], .018, 'black', 8), box(.105,.006,.055,(.402,.592,1.06),(.1,0,-.25),'glass',.002),
              box(.10,.34,.05,(.565,-1.15,.30),(0,.5,.02),'black',.015,(.5,.7)), loft('vent', [(.35,.012,.045,.485,.74,3),(.60,.014,.04,.465,.79,3),(.78,.006,.02,.43,.82,3)], 12, 'black'),
              box(.018,.10,.022,(.548,-1.0,.565),(0,0,0),'metal',.006), box(.018,.10,.022,(.33,1.12,.845),(0,.3,.28),'metal',.006)])
    for k in range(5): P += mir([box(.05,.018,.006,(.40-.005*k,.66+.045*k,.895+.008*k),(0,-.5,.4),'black',.002)])
    P += [lathe([(-1.60,.13),(-1.66,.125),(-1.70,.10),(-1.84,.082),(-1.84,.07),(-1.72,.08),(-1.68,.01)], (0,0,.20), 'Y', 'dark'), box(.56,.10,.022,(0,-1.66,.50),(0,0,0),'mat',.008), tube([(-.14,-1.44,.62),(-.13,-1.52,.70),(.13,-1.52,.70),(.14,-1.44,.62)], .014, 'black', 8), box(.10,.02,.04,(0,-1.612,.36),(0,0,0),'red',.006), lathe([(-1.62,.04),(-1.635,.042),(-1.64,.03),(-1.64,.0)], (.33,0,.36), 'Y', 'dark', 16)]
    return join(P, 'ski')

# ------------------------------------------------------------------ offshore speedboat, 7.6 m
def boat():
    ff = lambda y, k, pts, c: (y, k, pts, c)
    P = hull('boat', [
        (-3.60, .06, [(.42,.24),(.46,.23),(.84,.42),(1.00,.44),(1.10,.80),(1.13,.84),(1.13,.92),(1.10,.95),(1.02,1.00),(.90,.98),(.88,.70),(.80,.62)], .62),
        (-2.40, .02, [(.42,.21),(.46,.20),(.86,.40),(1.02,.42),(1.15,.84),(1.18,.88),(1.18,.96),(1.15,.99),(1.06,1.06),(.92,1.05),(.88,.52),(.80,.46)], .46),
        (-1.00, .00, [(.42,.20),(.46,.19),(.86,.42),(1.02,.44),(1.17,.90),(1.20,.94),(1.20,1.02),(1.17,1.05),(1.07,1.13),(.92,1.13),(.88,.52),(.80,.46)], .46),
        (.30, .03, [(.39,.25),(.43,.24),(.80,.50),(.96,.52),(1.14,.97),(1.17,1.01),(1.17,1.09),(1.14,1.12),(1.03,1.21),(.88,1.24),(.82,.60),(.74,.50)], .50),
        (.62, .05, [(.37,.28),(.41,.27),(.77,.54),(.93,.56),(1.12,1.00),(1.15,1.04),(1.15,1.11),(1.12,1.14),(1.00,1.24),(.82,1.29),(.60,1.33),(.34,1.36)], 1.37),
        (1.60, .20, [(.29,.45),(.33,.44),(.60,.70),(.74,.72),(.96,1.10),(.99,1.14),(.99,1.20),(.96,1.23),(.84,1.31),(.66,1.36),(.44,1.39),(.22,1.41)], 1.41),
        (2.70, .54, [(.17,.74),(.20,.735),(.36,.92),(.45,.935),(.64,1.20),(.665,1.23),(.665,1.28),(.64,1.30),(.54,1.36),(.42,1.39),(.28,1.41),(.14,1.42)], 1.42),
        (3.60, .98, [(.04,1.06),(.055,1.06),(.10,1.12),(.13,1.13),(.21,1.27),(.23,1.29),(.23,1.32),(.21,1.335),(.17,1.36),(.13,1.37),(.09,1.375),(.045,1.38)], 1.38),
        (3.92, 1.22, [(.01,1.24),(.012,1.24),(.02,1.26),(.025,1.265),(.035,1.29),(.04,1.30),(.04,1.32),(.035,1.33),(.03,1.335),(.02,1.34),(.012,1.34),(.006,1.34)], 1.34)],
        64, ['paint2','paint2','paint2','paint2','paint','rubber','rubber','rubber','paint','paint','cream','cream','mat'])
    # deck hatch lines, wrap screen, dash
    P.append(loft('screen', [(-.02,.80,.02,0,1.60,3.4),(.12,.80,.03,0,1.56,3.2),(.40,.74,.05,0,1.46,3),(.72,.60,.04,0,1.37,2.8),(.95,.38,.02,0,1.36,2.6)], 40, 'glass', sub=1))
    P += [box(1.56,.34,.5,(0,.16,1.06),(-.25,0,0),'black',.05), box(1.3,.05,.22,(0,-.03,1.20),(-.5,0,0),'glass',.02), tube([(-.80,-.03,1.62),(-.4,.02,1.635),(0,.03,1.64),(.4,.02,1.635),(.80,-.03,1.62)], .016, 'black', 8)]
    for i in range(3): P.append(lathe([(0,.05),(.02,.052),(.024,.044),(.018,.042),(.018,0)], (-.62+i*.15,-.075,1.23), 'Y', 'metal', 18))
    # seats, wheel, throttles
    for x in (-.42, .42):
        P += [loft('sb', [(-1.62,.26,.05,x,1.10,4),(-1.56,.29,.33,x,1.16,4),(-1.42,.30,.36,x,1.14,4),(-1.36,.25,.30,x,1.13,4)], 28, 'seat', sub=1), loft('sq', [(-1.5,.28,.09,x,.88,4),(-1.1,.29,.10,x,.90,4),(-.95,.24,.05,x,.90,4)], 24, 'seat', sub=1), box(.5,.5,.44,(x,-1.25,.64),(0,0,0),'white',.04), tube([(x-.22,-1.64,1.30),(x-.2,-1.65,1.46),(x+.2,-1.65,1.46),(x+.22,-1.64,1.30)], .02, 'metal')]
    a = [(-.42+.19*math.cos(t*pi/12), -.36+.09*math.sin(t*pi/12), 1.22+.17*math.sin(t*pi/12)) for t in range(25)]; P += [tube(a, .016, 'rubber', 8), tube([(-.42,-.36,1.22),(-.42,-.08,1.14)], .025, 'metal'), box(.34,.02,.03,(-.42,-.355,1.22),(0,0,0),'metal',.005)]
    P += [box(.12,.24,.22,(0,-.30,1.02),(0,0,0),'black',.03)]+[tube([(x,-.30,1.12),(x,-.24,1.26)], .012, 'metal', 8) for x in (-.03,.03)]+[ball((x,-.235,1.275),(.022,.022,.022),'red',10) for x in (-.03,.03)]
    # stern bench, swim deck, arch with lights
    P += [loft('sun', [(-3.45,.80,.05,0,.98,6),(-3.36,.90,.16,0,.94,6),(-2.65,.90,.17,0,.97,6),(-2.52,.84,.08,0,.96,6)], 36, 'cream', sub=1), box(1.7,.55,.05,(0,-3.80,.50),(0,0,0),'mat',.02)]
    P += mir([box(.05,.015,.10,(.4,-3.61,.80),(0,0,0),'red',.006), tube([(1.05,-2.55,1.04),(1.00,-2.62,1.55),(.80,-2.72,1.98),(.35,-2.78,2.06),(0,-2.79,2.07)], .038, 'paint', 12), tube([(1.05,-2.05,1.05),(.99,-2.35,1.52),(.80,-2.55,1.93),(.4,-2.66,2.04),(0,-2.68,2.05)], .028, 'black', 10),
              lathe([(0,.0),(0,.06),(-.05,.065),(-.09,.03),(-.09,0)], (.5,-2.70,2.12), 'Y', 'metal', 18), box(.05,.16,.04,(1.10,-2.1,1.03),(0,0,0),'metal',.01), box(.05,.16,.04,(.60,2.7,1.36),(0,.3,.3),'metal',.01),
              tube([(.86,1.0,1.29),(.80,1.2,1.52),(.62,2.2,1.60),(.30,3.2,1.58),(0,3.62,1.55)], .014, 'metal', 8), tube([(.70,1.7,1.35),(.71,1.72,1.57)], .011, 'metal', 6), tube([(.46,2.65,1.38),(.48,2.66,1.60)], .011, 'metal', 6), tube([(.24,3.2,1.37),(.28,3.22,1.58)], .011, 'metal', 6)])
    P += [box(.62,.50,.022,(0,1.9,1.425),(-.01,0,0),'glass',.03), tube([(0,-2.74,2.06),(0,-2.8,2.75)], .010, 'white', 6), ball((0,-2.8,2.77),(.03,.03,.04),'white',10)]
    # twin outboards
    for x in (-.40, .40):
        P += [loft('cw', [(-4.52,.10,.10,x,1.34,3),(-4.46,.19,.25,x,1.33,3),(-4.20,.235,.33,x,1.36,3.2),(-3.92,.225,.31,x,1.37,3.2),(-3.74,.16,.20,x,1.33,3)], 28, 'paint', sub=1), loft('cb', [(-4.42,.17,.07,x,1.05,3),(-4.15,.225,.085,x,1.04,3),(-3.80,.18,.07,x,1.05,3)], 24, 'black', sub=1),
              box(.15,.34,.95,(x,-4.12,.58),(0,0,0),'black',.05), box(.36,.42,.03,(x,-4.18,.16),(0,0,0),'black',.01), loft('gc', [(-4.50,.05,.05,x,-.10,2),(-4.35,.085,.085,x,-.10,2),(-4.0,.09,.09,x,-.10,2),(-3.80,.02,.02,x,-.10,2)], 18, 'black', sub=1), box(.035,.28,.34,(x,-4.14,-.30),(0,0,0),'black',.01,(1,.6)), box(.20,.22,.34,(x,-3.80,.80),(0,0,0),'dark',.03), box(.30,.012,.05,(x,-4.525,1.33),(0,0,0),'black',.01), box(.468,.40,.018,(x,-4.14,1.24),(0,0,0),'paint2',.006)]
        for k in range(3): P.append(box(.16,.03,.10,(x+.10*math.cos(k*2.094),-4.53,-.10+.10*math.sin(k*2.094)),(.0,-k*2.094,.0),'metal',.01))
    return join(P, 'boat')

# ------------------------------------------------------------------ crew. Hips at the origin, torso leans in the game, arms follow by IK
def capsule(a, b, ra, rb, mat='suit'): return tube([a, tuple((Vector(a)+Vector(b))/2), b], [ra, (ra+rb)/2*1.06, rb], mat, 14)
def crew():
    legs = fuse([ball((0,-.02,.0),(.185,.15,.14),'suit')]+mir([capsule((.10,.0,-.02),(.33,.42,-.13),.105,.075), ball((.33,.42,-.13),(.075,.075,.08),'suit'), capsule((.33,.42,-.13),(.345,.15,-.50),.078,.048), loft('boot', [(.02,.045,.05,.35,-.56,2.6),(.12,.05,.075,.35,-.54,2.6),(.24,.052,.05,.355,-.57,2.8),(.36,.03,.03,.36,-.585,2.6)], 14, 'rubber')]), .02, 'suit', 5)
    legs['zone'] = "'rubber' if z<-.45 else ('suit2' if (.03<y<.36 and z>-.17 and abs(x)>.26) else 'suit')"; legs['cuts'] = "[('z',-.45),('z',-.17),('y',.03),('y',.36),('x',.26),('x',-.26)]"; legs = join([legs], 'legs', ang=80)
    body = fuse([loft('t', [(-.02,.10,.06,0,0,2),(0,.165,.12,0,0,2.3)], 20)], .02, 'suit') if False else None
    def ring(z, w, d, y): return (z, w, d, 0, y, 2.4)
    def vert(secs, mat, n=28):   # lofts along z
        o = loft('v', secs, n, mat); o.data.transform(Matrix.Rotation(pi/2, 4, 'X')); o.data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); o.data.flip_normals(); return o
    core = fuse([vert([ring(-.06,.15,.11,0), ring(.05,.155,.115,0), ring(.20,.165,.12,.005), ring(.34,.185,.13,.0), ring(.44,.17,.115,-.005), ring(.50,.09,.08,.0), ring(.57,.06,.065,.015)], 'suit')]+mir([ball((.20,-.005,.425),(.085,.085,.085),'suit')]), .018, 'suit', 4)
    vest = fuse([vert([ring(.02,.175,.135,0), ring(.05,.19,.155,0), ring(.20,.197,.165,.005), ring(.35,.20,.168,.0), ring(.42,.165,.15,-.005), ring(.45,.13,.12,-.005)], 'vest')], .016, 'vest', 5); vest['zone'] = "'black' if (abs(z-.13)<.016 or abs(z-.30)<.016) else ('suit' if abs(x)>.175 else 'vest')"
    vest['cuts'] = "[('z',.114),('z',.146),('z',.284),('z',.316),('x',.175),('x',-.175)]"
    P = [core, vest]+[box(.05,.02,.035,(0,.166,z),(0,0,0),'black',.006) for z in (.13,.30)]
    torso = join(P, 'torso', ang=70)
    sh = fuse([ball((0,-.012,.13),(.128,.152,.14),'helmet',32), loft('chin', [(.02,.12,.055,0,.04,2.6),(.10,.105,.05,0,.03,2.6),(.165,.06,.04,0,.03,2.6)], 20)], .013, 'helmet', 5); sh['zone'] = "'glass' if (y>.055 and .075<z<.175 and abs(x)<.118) else ('black' if (y>.04 and .06<z<.19 and abs(x)<.13) or z<.0 else 'helmet')"
    sh['cuts'] = "[('y',.055),('y',.04),('z',.075),('z',.175),('z',.06),('z',.19),('z',0),('x',.118),('x',-.118)]"
    peak = loft('pk', [(.08,.10,.012,0,.225,2.6),(.17,.095,.010,0,.225,2.6),(.225,.06,.006,0,.215,2.4)], 20, 'black', sub=1); head = join([sh, peak]+mir([tube([(.128,.02,.12),(.132,-.05,.11),(.09,-.15,.10),(0,-.168,.10)], .012, 'black', 6)]), 'head', ang=70)
    up = fuse([tube([(0,0,0),(0,.15,0),(0,.30,0)], [.068,.060,.047], 'suit', 16), ball((0,0,0),(.07,.06,.07),'suit')], .014, 'suit', 3); up['zone'] = "'suit2' if .07<y<.20 else 'suit'"; up['cuts'] = "[('y',.07),('y',.20)]"; join([up], 'armU', ang=80)
    fo = fuse([tube([(0,0,0),(0,.12,0),(0,.25,0)], [.049,.047,.034], 'suit', 14), ball((0,.29,-.002),(.042,.052,.036),'rubber'), tube([(-.045,.31,-.03),(0,.325,-.032),(.045,.31,-.03)], .018, 'rubber', 8)], .011, 'suit', 2); fo['zone'] = "'rubber' if y>.225 else 'suit'"; fo['cuts'] = "[('y',.225)]"; join([fo], 'armF', ang=80)
ski(); boat(); crew()
objs = [o for o in S.collection.objects]
# baked occlusion into the colour alpha
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 24; w = bpy.data.worlds.new('w'); S.world = w; w.light_settings.distance = .7
mt = bpy.data.materials.new('craft')
for i, o in enumerate(objs): o.data.materials.clear(); o.data.materials.append(mt); o.location = Vector((i*20, 0, 0))
for o in objs:
    ao = o.data.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = ao; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; S.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO')
    c = o.data.color_attributes['Col']; v = [ao.data[i].color[0] for i in range(len(ao.data))]
    for l in o.data.loops: q = c.data[l.index].color; c.data[l.index].color = (q[0], q[1], q[2], max(.0, min(1, v[l.vertex_index])))
    o.data.color_attributes.remove(o.data.color_attributes['AO']); o.data.color_attributes.active_color = o.data.color_attributes['Col']; o.location = (0, 0, 0); print(o.name, len(o.data.loop_triangles) or sum(len(p.vertices)-2 for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_vertex_color='ACTIVE', export_apply=True, export_tangents=False, export_yup=True)
if PREV:
    m = mt; m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; t.links.new(a.outputs['Color'], b.inputs['Base Color']); u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'rm'; s = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(u.outputs[0], s.inputs[0]); t.links.new(s.outputs[0], b.inputs['Roughness'])
    w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .6, .75, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7; L = bpy.data.lights.new('s', 'SUN'); L.energy = 4; l = bpy.data.objects.new('s', L); l.rotation_euler = (.7, .5, .3); S.collection.objects.link(l)
    D = {o.name: o for o in objs}; D['boat'].location = (6, 0, 0); D['legs'].location = (0, -.42, 1.0); D['torso'].location = (-3, 0, 0); D['head'].location = (-3, .02, .55); D['armU'].location = (-3.6, 0, .4); D['armF'].location = (-4, 0, .4)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; S.render.resolution_x, S.render.resolution_y = 960, 540; S.cycles.samples = 12; S.view_settings.view_transform = 'AgX'
    for n, p, q, f in (('ski', (3.2, -4.2, 2.4), (0, 0, .55), 50), ('ski2', (-3.4, 3.6, 1.6), (0, 0, .55), 50), ('boat', (12, -8.5, 4.5), (6, 0, .8), 45), ('boat2', (1, 7.5, 2.2), (6, 0, .8), 45), ('crew', (-3.4, 2.6, .7), (-3.4, 0, .3), 60)):
        c.location = p; c.rotation_euler = (Vector(q)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = f; S.render.filepath = f'{PREV}_{n}.png'; bpy.ops.render.render(write_still=True)
