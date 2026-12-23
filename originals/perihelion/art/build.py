# blender -b -P art/build.py -- <out.glb> [bake size] [preview.png]   every mesh of the game, original, from code
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix, Euler
A = sys.argv[sys.argv.index('--')+1:]; OUT = A[0]; SIZE = int(A[1]) if len(A)>1 else 1024; PREV = A[2] if len(A)>2 else None
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'
R = random.Random(4)
pi=math.pi
def link(name, bm, mat=0, smooth=True):
    me=bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); S.collection.objects.link(o)
    o['m']=mat
    for p in me.polygons: p.use_smooth=smooth
    return o
def loft(name, secs, n=24, mat=0, cap=True):
    """secs: (y, half width, half height, x, z, exponent)"""
    bm=bmesh.new(); rings=[]
    for y,w,h,x,z,e in secs:
        r=[]
        for i in range(n):
            a=2*pi*(i+.5)/n; c,s=math.cos(a),math.sin(a)
            r.append(bm.verts.new((x+w*math.copysign(abs(c)**(2/e),c), y, z+h*math.copysign(abs(s)**(2/e),s))))
        rings.append(r)
    for a,b in zip(rings,rings[1:]):
        for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    if cap: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return link(name,bm,mat)
def panels(o, seed, frac=.35, d=.014, inset=.018, minA=.02):
    """real cut panels: groups of faces inset and pushed in or out"""
    r=random.Random(seed); bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    todo=[f for f in bm.faces if len(f.verts)==4 and f.calc_area()>minA]; r.shuffle(todo); used=set()
    for f in todo[:int(len(todo)*frac)]:
        if not f.is_valid or f in used: continue
        g=[f]; 
        for _ in range(r.choice([0,1,2,3])):
            nb=[q for e in g[-1].edges for q in e.link_faces if q not in g and q not in used and len(q.verts)==4 and q.normal.dot(f.normal)>.93]
            if not nb: break
            g.append(r.choice(nb))
        used.update(g); res=bmesh.ops.inset_region(bm, faces=g, thickness=inset, depth=r.choice([-d,d,d*.6,-d*1.8]), use_even_offset=True); used.update(res['faces'])
    bm.normal_update(); bm.to_mesh(o.data); bm.free(); return o
def box(name, sx,sy,sz, loc=(0,0,0), rot=(0,0,0), mat=0, taper=None):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:
        t=v.co.y+.5
        if taper: v.co.x*=1+(taper[0]-1)*t; v.co.z*=1+(taper[1]-1)*t
        v.co=Vector((v.co.x*sx,v.co.y*sy,v.co.z*sz))
    bm.transform(Matrix.Translation(loc)@Euler(rot).to_matrix().to_4x4()); return link(name,bm,mat,False)
def lathe(name, prof, n=40, loc=(0,0,0), mat=0, axis='Y', seg=None):
    """prof: (along, radius)"""
    bm=bmesh.new(); rings=[]
    for y,r in prof: rings.append([bm.verts.new((r*math.cos(2*pi*i/n), y, r*math.sin(2*pi*i/n))) for i in range(n)])
    for a,b in zip(rings,rings[1:]):
        for i in range(n):
            if seg and i%seg==0: continue
            bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    M=Matrix.Translation(loc)
    if axis=='Z': M=M@Matrix.Rotation(pi/2,4,'X')
    if axis=='X': M=M@Matrix.Rotation(pi/2,4,'Z')
    bm.transform(M); return link(name,bm,mat)
def tube(name, pts, r=.03, mat=2, n=8):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=2; sp=cu.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u=True; sp.order_u=3
    for p,q in zip(sp.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new(name,cu); S.collection.objects.link(o); bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); o=bpy.data.objects.new(name,me); S.collection.objects.link(o); o['m']=mat
    for p in me.polygons: p.use_smooth=True
    return o
def bevel(o, w=.012, seg=2, ang=32):
    m=o.modifiers.new('b','BEVEL'); m.width=w; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=math.radians(ang); m.harden_normals=True; m.miter_outer='MITER_ARC'
def mirror(objs):
    out=[]
    for o in objs:
        c=o.copy(); c.data=o.data.copy(); S.collection.objects.link(c); c.data.transform(Matrix.Scale(-1,4,(1,0,0))); c.data.flip_normals(); out.append(c)
    return out
def join(objs, name):
    """keeps each piece's paint id in a face attribute"""
    bpy.ops.object.select_all(action='DESELECT'); dg=bpy.context.evaluated_depsgraph_get()
    for o in objs:
        bpy.context.view_layer.objects.active=o; o.select_set(True)
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        at=o.data.attributes.get('pid') or o.data.attributes.new('pid','FLOAT','FACE')
        for d in at.data: d.value=o.get('m',0)
    bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); o=bpy.context.active_object; o.name=name; o.data.name=name; bpy.ops.object.select_all(action='DESELECT'); return o
# paint ids: 0 painted shell, 1 bare titanium, 2 dark mechanics, 3 glass, 4 livery accent, 5 scorched shield, 6 lamp
def nozzle(x,y,z,r,mat=1,k=1):
    L=[]
    L.append(lathe('nz',[(y+.55*k,r*.82),(y+.5*k,r*.95),(y+.2*k,r*1.06),(y+.12*k,r*1.06),(y+.1*k,r*.98)],36,(x,0,z),1))
    bell=lathe('bell',[(y+.12*k,r*.9),(y-.1*k,r*.97),(y-.34*k,r*.9),(y-.36*k,r*.86),(y-.1*k,r*.82),(y+.3*k,r*.5),(y+.34*k,r*.05)],36,(x,0,z),2); L.append(bell)
    for i in range(12):
        a=2*pi*i/12; p=box('pet',r*.34,.36*k,.028,(0,0,r*1.0),(-.16,0,0),1); p.data.transform(Matrix.Translation((x,y-.16*k,z))@Matrix.Rotation(a,4,'Y')); L.append(p)
    return L
def hero():
    P=[]; H=[]
    pod=loft('pod',[(3.7,.10,.05,0,-.12,3),(3.2,.24,.11,0,-.10,3),(2.4,.40,.22,0,-.04,3),(1.5,.52,.34,0,.03,3),(.6,.60,.42,0,.07,3.2),(-.3,.62,.46,0,.08,3.4),(-1.1,.58,.46,0,.08,3.4),(-1.9,.50,.42,0,.07,3),(-2.3,.44,.38,0,.07,2.4)],20); panels(pod,3,.4); P.append(pod)
    shield=loft('shield',[(4.05,.16,.03,0,-.24,4),(3.3,.46,.05,0,-.26,4),(2.2,.72,.06,0,-.30,4),(1.0,.80,.06,0,-.40,4),(.3,.7,.05,0,-.45,4)],16,5); panels(shield,5,.5,.02,.03); P.append(shield)
    can=loft('canopy',[(2.15,.05,.03,0,.17,2),(1.9,.17,.13,0,.22,2.2),(1.4,.27,.23,0,.30,2.2),(.85,.30,.26,0,.36,2.2),(.4,.26,.2,0,.40,2.2),(.1,.16,.1,0,.44,2.2)],20,3); P.append(can)
    for y in (1.62,1.05,.5): P.append(loft('frame',[(y+.03,.305 if y<1.5 else .245,.27 if y<1.5 else .2,0,.33 if y<1.5 else .27,2.2),(y-.03,.31 if y<1.5 else .255,.275 if y<1.5 else .21,0,.335 if y<1.5 else .28,2.2)],20,2))
    spine=box('spine',.22,2.2,.16,(0,-.95,.56),(.03,0,0),0,(.6,1.2)); P.append(spine)
    for i in range(5): P.append(box('fin',.34,.07,.09,(0,-.35-i*.28,.63),(0,0,0),2))
    P.append(box('dorsal',.05,.9,.42,(0,-1.75,.86),(-.5,0,0),0,(.6,.4))); P.append(box('dcap',.07,.3,.05,(0,-2.02,1.17),(-.5,0,0),4))
    # coil at the tail: the frame of the charge gauge
    P.append(lathe('coilf',[(-2.2,.52),(-2.35,.66),(-2.62,.66),(-2.66,.60),(-2.66,.40),(-2.5,.34)],40,(0,0,.07),2)); P.append(lathe('coilin',[(-2.45,.36),(-2.7,.30),(-2.72,.24),(-2.5,.18),(-2.46,.02)],32,(0,0,.07),1))
    side=[]
    boom=loft('boom',[(3.05,.05,.10,1.42,-.06,3),(2.6,.13,.20,1.44,-.06,3.4),(1.8,.22,.29,1.48,-.04,3.6),(.8,.29,.36,1.52,-.02,3.8),(-.2,.34,.40,1.55,0,3.8),(-1.3,.36,.42,1.56,0,3.8),(-2.2,.38,.40,1.56,0,3),(-2.6,.40,.40,1.56,0,2)],20); panels(boom,8,.42); side.append(boom)
    side.append(loft('tip',[(3.5,.02,.03,1.41,-.06,2.4),(3.0,.075,.13,1.42,-.06,3)],14,5))
    for y,w,zz in ((1.35,.8,-.08),(-1.1,1.1,.02)):
        st=loft('strut',[(0,w/2,.085,0,0,2.6),(.5,w*.42,.07,0,0,2.6),(1.0,w*.46,.09,0,0,2.6)],16); st.data.transform(Matrix.Translation((.5,y,zz))@Matrix.Rotation(-pi/2,4,'Z')); panels(st,int(y*9)+30,.3,.008,.012,.01); side.append(st)
    side+=nozzle(1.56,-2.75,0,.42)
    side.append(lathe('band',[(-2.05,.40),(-2.05,.435),(-2.2,.44),(-2.2,.40)],32,(1.56,0,0),4))
    side.append(box('gun',.10,1.5,.12,(1.12,1.0,-.24),(0,0,0),2)); side.append(lathe('barrel',[(1.6,.055),(2.75,.045),(2.78,.06),(2.95,.06),(2.95,.03),(2.6,.02)],14,(1.12,0,-.24),1))
    side.append(box('intake',.34,.5,.10,(1.52,.65,.40),(.12,0,0),2,(.7,.4))); side.append(box('fairing',.26,1.5,.14,(1.56,-1.2,.44),(0,0,0),0,(.6,.7)))
    for i in range(4): side.append(box('slot',.30,.05,.05,(1.56,-.75-i*.22,.52),(.5,0,0),2))
    side.append(tube('pipe',[(1.24,.4,-.1),(1.14,.0,-.22),(1.14,-.9,-.22),(1.26,-1.6,-.1)],.03)); side.append(tube('pipe2',[(.55,-.4,.30),(.9,-.5,.34),(1.1,-.9,.30),(1.3,-1.0,.28)],.028)); side.append(tube('pipe3',[(.55,-.55,.26),(.9,-.65,.28),(1.12,-1.02,.24),(1.3,-1.1,.22)],.02))
    for a in (4,36,68):
        t=math.radians(a); side.append(lathe('hub',[(-.55,.07),(-.5,.12),(-1.75,.12),(-1.8,.07)],16,(1.56+math.cos(t)*.42,0,math.sin(t)*.44),1))
    for y in (2.1,-1.9): side.append(box('rcs',.09,.12,.09,(1.80-(.12 if y>0 else -.12),y,.12),(0,.4,0),2))
    side.append(box('mark',.02,.42,.13,(1.905,-.1,.10),(0,0,0),4))
    for o in side: 
        if o.name.split('.')[0] not in('pipe','pipe2','pipe3'): bevel(o,.010)
    for o in P: bevel(o,.012)
    side=[o for o in side]; allp=P+side+mirror(side); return join(allp,'hero')
def blade(name, L, c0, c1, mir=False):
    # radiator blade: root at origin, spans +x, chord along y (swept back), glowing louvres between spars
    P=[]; bm=bmesh.new(); N=9; M=6
    def pt(u,v,z): c=c0+(c1-c0)*u; y=(.5-v)*c-u*u*.75-u*.18; return bm.verts.new((u*L,y,z*(1-u*.5)))
    for z in(.03,-.03):
        G=[[pt(i/N,j/M,z) for j in range(M+1)] for i in range(N+1)]
        for i in range(N):
            for j in range(M):
                f=bm.faces.new((G[i][j],G[i+1][j],G[i+1][j+1],G[i][j+1]) if z<0 else (G[i][j+1],G[i+1][j+1],G[i+1][j],G[i][j]))
        if z>0: T=G
        else: B=G
    edge=lambda g:[g[i][0] for i in range(N+1)]+[g[N][j] for j in range(1,M+1)]+[g[i][M] for i in range(N-1,-1,-1)]+[g[0][j] for j in range(M-1,0,-1)]
    a,b=edge(T),edge(B)
    for i in range(len(a)): bm.faces.new((a[i],a[(i+1)%len(a)],b[(i+1)%len(b)],b[i]))
    uv=bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops:
            u=l.vert.co.x/L; c=c0+(c1-c0)*u; l[uv].uv=(u,.5-(l.vert.co.y+u*u*.75+u*.18)/c)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=link(name,bm,7,False)
    if mir: o.data.transform(Matrix.Scale(-1,4,(1,0,0))); o.data.flip_normals()
    return o
def coil():
    bm=bmesh.new(); n=12; uv=bm.loops.layers.uv.new('UVMap')
    for i in range(n):
        a0=pi/2-2*pi*(i+.12)/n; a1=pi/2-2*pi*(i+.88)/n; q=5; ri,ro=.45,.585; V=[]
        for k in range(q+1):
            a=a0+(a1-a0)*k/q; V.append([bm.verts.new((math.cos(a)*r,y,math.sin(a)*r+.07)) for r,y in((ri,-2.66),(ri,-2.71),(ro,-2.71),(ro,-2.66))])
        fs=[]
        for k in range(q):
            for j in range(3): fs.append(bm.faces.new((V[k][j],V[k+1][j],V[k+1][j+1],V[k][j+1])))
        fs.append(bm.faces.new(V[0])); fs.append(bm.faces.new(V[-1][::-1]))
        for f in fs:
            for l in f.loops: l[uv].uv=((i+.5)/n,.5)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return link('coil',bm,6,False)
# ---- others: one shared look, ambient occlusion in vertex colour
def needle():
    b=loft('b',[(6.2,.03,.03,0,0,2),(4,.2,.16,0,0,2.6),(1.5,.42,.36,0,0,3),(-1,.55,.5,0,0,3),(-2.8,.5,.5,0,0,2.4)],20); panels(b,2,.4); L=[b]+nozzle(0,-3,0,.5,k=1.3)
    L.append(loft('c',[(2.6,.03,.02,0,.24,2),(1.7,.2,.2,0,.32,2),(.6,.2,.18,0,.44,2),(.1,.05,.05,0,.5,2)],14,3)); s=[]
    w=box('w',.05,2.6,1.9,(.0,-1.7,1.15),(-.75,0,0),0,(1,.45)); s=[w]
    for i in (1,2): 
        c=w.copy(); c.data=w.data.copy(); S.collection.objects.link(c); c.data.transform(Matrix.Rotation(2*pi/3*i,4,'Y')); s.append(c)
    L+=s; L.append(lathe('ring',[(-2.6,1.75),(-2.5,1.82),(-3.3,1.82),(-3.4,1.75),(-2.6,1.72)],48,(0,0,0),4)); L.append(box('can',1.5,.4,.05,(0,3.2,0),(0,0,0),4,(.3,1)))
    for o in L: bevel(o,.012)
    return join(L,'needle')
def bulwark():
    b=loft('b',[(3,.9,.28,0,0,5),(2.2,1.3,.6,0,0,6),(.2,1.5,.75,0,.05,6),(-1.8,1.4,.75,0,.05,6),(-2.5,1.2,.6,0,.05,5)],24); panels(b,6,.6,.03,.03); ram=loft('ram',[(3.7,1.2,.2,0,-.05,5),(3.35,1.75,.62,0,-.05,5),(3.0,1.8,.7,0,-.05,5),(2.9,1.7,.6,0,-.05,5)],24,5); panels(ram,4,.5,.03,.04); L=[b,ram,box('cab',.7,.9,.35,(0,.7,.9),(0,0,0),3,(.7,.6))]
    for x in(-1.0,1.0):
        for z in(-.36,.44): L+=nozzle(x,-2.7,z,.42)
        L.append(box('pod',.55,3.4,.5,(x*1.9,-.6,-.1),(0,0,0),0,(.7,.7))); L.append(box('arm',.8,.8,.24,(x*1.6,-.4,.0),(0,0,0),2)); L.append(box('st',.57,.5,.52,(x*1.9,-1.2,-.1),(0,0,0),4))
    for i in range(6): L.append(box('g',.9,.12,.12,(0,-.1-i*.3,.86),(0,0,0),2))
    for o in L: bevel(o,.02)
    return join(L,'bulwark')
def skitter():
    b=loft('b',[(3,.05,.05,0,0,2),(1.8,.32,.24,0,0,2.4),(.3,.5,.4,0,0,2.6),(-1.4,.4,.36,0,0,2.4),(-2,.3,.3,0,0,2)],18); panels(b,9,.4); L=[b]+nozzle(0,-2.2,0,.34)
    ring=lathe('ring',[(.55,1.98),(.75,2.08),(.5,2.16),(-.7,2.12),(-.85,2.06),(-.6,2.0),(.55,1.98)],8,(0,0,0),0); panels(ring,3,.7,.02,.05,.1); L.append(ring)
    for i in range(4):
        st=box('st',.07,.7,1.7,(0,-.2,1.2),(0,0,0),1,(1,1)); st.data.transform(Matrix.Rotation(pi/4+i*pi/2,4,'Y')); L.append(st); q=box('t',.3,.9,.3,(0,-.4,2.1),(0,0,0),4,(.6,.6)); q.data.transform(Matrix.Rotation(pi/4+i*pi/2,4,'Y')); L.append(q)
    L.append(loft('c',[(1.9,.04,.03,0,.18,2),(1.2,.2,.18,0,.26,2),(.5,.18,.15,0,.36,2),(.2,.05,.05,0,.4,2)],14,3))
    for o in L: bevel(o,.014)
    return join(L,'skitter')
def wing():
    b=loft('b',[(3.4,.06,.05,0,0,2.4),(2.4,.26,.2,0,0,3),(.6,.5,.4,0,0,3.4),(-1.4,.5,.42,0,0,3.4),(-2.2,.42,.4,0,0,2.4)],20); panels(b,12,.4); L=[b]+nozzle(0,-2.4,0,.4); L.append(loft('c',[(2.2,.04,.03,0,.14,2),(1.5,.2,.18,0,.24,2),(.7,.22,.2,0,.36,2),(.2,.08,.08,0,.42,2)],14,3)); s=[]
    for a in(8,52): w=box('w',2.3,1.0,.06,(1.5,-.9,0),(0,0,-.35),0,(.45,1)); w.data.transform(Matrix.Rotation(-math.radians(a),4,'Y')); s.append(w)
    s.append(box('e',.12,1.2,.12,(2.45,-1.3,.33),(0,0,0),4,(.5,.5)))
    for o in s: bevel(o,.012)
    for o in L: bevel(o,.012)
    return join(L+s+mirror(s),'wing')
def mite():
    b=loft('b',[(1.1,.5,.4,0,0,3),(.6,.8,.62,0,0,4),(-.5,.85,.66,0,0,4),(-1.1,.5,.4,0,0,3)],16); panels(b,2,.7,.04,.04); L=[b]
    for i in range(3):
        M=Matrix.Rotation(2*pi*i/3,4,'Y')
        for o in(box('a',.2,1.3,.24,(0,-.2,1.05),(-.5,0,0),2,(.7,.7)),box('k',.16,1.5,.2,(0,-1.4,1.35),(.42,0,0),1,(1.2,1.6)),box('tip',.12,.5,.12,(0,-2.2,1.06),(.6,0,0),5),box('v',.7,.8,.1,(0,.4,.78),(0,0,0),0)): o.data.transform(M); L.append(o)
    L.append(lathe('eyer',[(-1.05,.42),(-1.25,.44),(-1.28,.36),(-1.1,.32)],24,(0,0,0),1)); L.append(lathe('eye',[(-1.12,.33),(-1.2,.26),(-1.24,.12),(-1.25,.01)],24,(0,0,0),6))
    for o in L: bevel(o,.02)
    return join(L,'mite')
def turret():
    L=[lathe('base',[(-.4,1.5),(.3,1.4),(.45,1.15),(.8,1.05),(.9,.8)],10,(0,0,0),2,'Y')]; 
    for i in range(5): l=box('leg',.3,.5,1.2,(0,-.1,1.5),(.5,0,0),1,(1,.6)); l.data.transform(Matrix.Rotation(2*pi*i/5,4,'Y')); L.append(l)
    h=loft('h',[(.7,.7,.7,0,0,4),(1.6,.75,.75,0,0,4),(2.1,.4,.4,0,0,3)],14); panels(h,2,.6,.04,.04); L.append(h)
    for x in(-.3,.3): L.append(lathe('br',[(1.9,.14),(3.3,.11),(3.32,.16),(3.6,.16),(3.6,.06),(3.2,.04)],14,(x,0,0),1))
    L.append(lathe('eye',[(2.1,.24),(2.2,.18),(2.24,.01)],20,(0,0,.0),6))
    for o in L: bevel(o,.02)
    o=join(L,'turret'); return o
def mine():
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1.0); L=[link('m',bm,2,False)]; panels(L[0],1,.0)
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1.0); vs=[v.co.copy() for v in bm.verts][:12]; bm.free()
    for v in vs[:12]:
        s=lathe('s',[(.8,.24),(1.05,.2),(1.7,.05),(1.75,.01)],10,(0,0,0),1); q=Vector((0,1,0)).rotation_difference(v); s.data.transform(q.to_matrix().to_4x4()); L.append(s)
        s=lathe('l',[(1.02,.30),(1.08,.30),(1.08,.21)],16,(0,0,0),6); s.data.transform(q.to_matrix().to_4x4()); L.append(s)
    return join(L,'mine')
def gate():
    L=[]; n=6
    for i in range(n):
        a=2*pi*i/n; M=Matrix.Rotation(a,4,'Y')
        for o in(box('s',5.7,.55,.42,(0,0,5.9),(0,0,0),0),box('k',.95,.95,.8,(3.3,0,5.72),(0,pi/6,0),1),box('l',4.0,.62,.12,(0,0,5.66),(0,0,0),6),box('f',1.1,.7,.6,(0,0,6.25),(0,0,0),2)): o.data.transform(M); L.append(o)
    for o in L: bevel(o,.03)
    return join(L,'gate')
def petal():
    # exactly the occluder's ellipsoid (unit sphere here, scaled in game), carved only inwards
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=48,v_segments=24,radius=1.0); o=link('petal',bm,5); panels(o,4,.5,.0,.012,.004); return join([o],'petal')
def hub():
    L=[]; b=loft('b',[(9,1.2,1.2,0,0,3),(6,2.2,2.2,0,0,4),(2,3.0,3.0,0,0,4),(-1.2,3.4,3.4,0,0,3),(-2.2,2.6,2.6,0,0,2)],28); panels(b,3,.6,.1,.1,.2); L.append(b)
    for i in range(6):
        M=Matrix.Rotation(pi/6*2*i,4,'Y')
        for o in(box('arm',.7,1.0,7.5,(0,.9,6.6),(0,0,0),2,(1,1)),box('arm2',.35,.5,6.5,(.8,1.2,6.4),(0,.05,0),1),box('kn',1.5,1.6,1.4,(0,.9,3.8),(0,0,0),0)): o.data.transform(M); L.append(o)
    for i in range(3):
        M=Matrix.Rotation(2*pi/3*i+.5,4,'Y')
        for o in(box('tail',1.1,9,1.3,(0,8,2.6),(-.12,0,0),0,(.3,.3)),box('tk',.8,3,.8,(0,6.5,3.6),(0,0,0),2)): o.data.transform(M); L.append(o)
    L.append(lathe('jaw',[(-2,2.7),(-2.7,2.9),(-3.0,2.6),(-2.6,2.2),(-1.6,2.0)],36,(0,0,0),1))
    for o in L: bevel(o,.05)
    return join(L,'hub')
def core(): return join([lathe('c',[(-2.0,2.1),(-2.5,1.8),(-2.85,1.1),(-3.0,.3),(-3.0,.01)],36,(0,0,0),6)],'core')

O={}
for f in (hero,coil,needle,bulwark,skitter,wing,mite,turret,mine,gate,petal,hub,core): O[f.__name__]=f()
O['blade0']=blade('blade0',2.7,1.15,.55); O['blade1']=blade('blade1',2.4,1.05,.5); O['blade2']=blade('blade2',1.9,.95,.45)
print('TRIS',{k:sum(len(p.vertices)-2 for p in o.data.polygons) for k,o in O.items()})

# ---- hero textures: paint, wear, grime, scorch and occlusion, baked from node materials
def nt(m): m.use_nodes=True; t=m.node_tree; t.nodes.clear(); return t
def make_mat():
    m=bpy.data.materials.new('hero'); t=nt(m); N=t.nodes; K=t.links
    def n(ty,**k):
        o=N.new(ty)
        for a,v in k.items():
            if a=='i':
                for q,w in v.items():
                    if hasattr(w,'is_output'): K.new(w,o.inputs[q])
                    else: o.inputs[q].default_value=w
            else: setattr(o,a,v)
        return o
    def math_(op,a,b=0,c=0,cl=False): return n('ShaderNodeMath',operation=op,use_clamp=cl,i={0:a,1:b,2:c}).outputs[0]
    def mixc(f,a,b): o=n('ShaderNodeMix',data_type='RGBA',i={0:f}); 
    def mixc(f,a,b):
        o=n('ShaderNodeMix',data_type='RGBA'); 
        for i,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'is_output'): K.new(v,o.inputs[i])
            else: o.inputs[i].default_value=v
        return o.outputs[2]
    def mixf(f,a,b): return math_('ADD',math_('MULTIPLY',a,math_('SUBTRACT',1,f)),math_('MULTIPLY',b,f))
    pid=n('ShaderNodeAttribute',attribute_name='pid').outputs['Fac']; eq=lambda k: math_('COMPARE',pid,k,.4)
    co=n('ShaderNodeTexCoord').outputs['Object']; geo=n('ShaderNodeNewGeometry'); point=geo.outputs['Pointiness']
    ns=lambda s,d=6,r=.6: n('ShaderNodeTexNoise',i={'Vector':co,'Scale':s,'Detail':d,'Roughness':r}).outputs['Fac' if 'Fac' in n('ShaderNodeTexNoise').outputs else 0]
    ramp=lambda v,a,b: math_('MULTIPLY',math_('SUBTRACT',v,a),1/(b-a),cl=True)
    sep=n('ShaderNodeSeparateXYZ',i={0:co}); y=sep.outputs[1]; x=sep.outputs[0]; z=sep.outputs[2]
    # panel seams: planes across the hull plus staggered lengthwise cuts
    def seam(c,step,off,w): f=math_('PINGPONG',math_('ADD',c,off),step/2); return math_('LESS_THAN',f,w)
    s1=seam(y,.62,.13,.0075); s2=seam(math_('ABSOLUTE',x),.36,.06,.005); cell=math_('FLOOR',math_('DIVIDE',math_('ADD',y,.13),.31)); wn=n('ShaderNodeTexWhiteNoise',noise_dimensions='1D',i={'W':cell}).outputs[0]
    seams=math_('MAXIMUM',s1,math_('MULTIPLY',s2,math_('GREATER_THAN',wn,.45)))
    rivet=math_('MULTIPLY',math_('LESS_THAN',math_('PINGPONG',y,.035),.007),math_('LESS_THAN',math_('ABSOLUTE',math_('SUBTRACT',math_('PINGPONG',math_('ADD',y,.13+.31),.31),.285)),.3)); 
    tone=n('ShaderNodeTexWhiteNoise',noise_dimensions='2D',i={'Vector':n('ShaderNodeCombineXYZ',i={0:cell,1:math_('FLOOR',math_('DIVIDE',x,.36))}).outputs[0]}).outputs[0]
    ao=n('ShaderNodeAmbientOcclusion',samples=16,i={'Distance':.5}).outputs[1]
    edge=math_('MULTIPLY',ramp(math_('ADD',point,math_('MULTIPLY',math_('SUBTRACT',ns(9),.5),.10)),.525,.60),ramp(ns(3.1),.36,.60),cl=True)
    chips=ramp(math_('ADD',ns(17,8,.72),math_('MULTIPLY',ramp(y,0,4),.11)),.665,.69)
    front=ramp(y,1.2,3.9); aft=ramp(math_('MULTIPLY',y,-1),1.7,2.9)
    streak=n('ShaderNodeTexNoise',i={'Vector':n('ShaderNodeMapping',i={'Vector':co,'Scale':(9,.55,9)}).outputs[0],'Scale':1.6,'Detail':6,'Roughness':.62}).outputs[0]
    scorch=math_('MULTIPLY',math_('MAXIMUM',front,aft),ramp(streak,.30,.62),cl=True)
    shell=mixc(tone,(.50,.49,.46,1),(.62,.61,.58,1)); shell=mixc(math_('MULTIPLY',math_('LESS_THAN',tone,.16),.8),shell,(.13,.135,.14,1))
    metal=(.50,.48,.45,1); dark=(.045,.047,.05,1)
    grime=ramp(math_('ADD',streak,math_('MULTIPLY',math_('SUBTRACT',1,ao),.45)),.52,.92)
    paint=mixc(math_('MULTIPLY',grime,.62),shell,(.10,.085,.07,1)); wear=math_('MAXIMUM',edge,chips)
    paint=mixc(wear,paint,metal); acc=mixc(math_('MAXIMUM',math_('MULTIPLY',wear,.9),math_('MULTIPLY',grime,.4)),(.045,.42,.13,1),(.16,.16,.15,1))
    ti=mixc(ramp(streak,.35,.7),(.42,.39,.36,1),(.20,.145,.115,1)); ti=mixc(math_('MULTIPLY',aft,ramp(ns(2.2),.45,.62)),ti,(.17,.19,.30,1))
    sh=mixc(ramp(ns(5,8,.7),.38,.66),(.035,.032,.03,1),(.17,.145,.125,1)); mech=mixc(edge,mixc(grime,dark,(.09,.075,.06,1)),(.33,.32,.30,1))
    col=paint
    for k,c in((1,ti),(2,mech),(3,(.012,.014,.016,1)),(4,acc),(5,sh)): col=mixc(eq(k),col,c)
    notglass=math_('SUBTRACT',1,eq(3)); col=mixc(math_('MULTIPLY',math_('MULTIPLY',scorch,.82),notglass),col,(.022,.018,.016,1)); col=mixc(math_('MULTIPLY',math_('MULTIPLY',seams,.85),notglass),col,(.012,.012,.012,1))
    rough=mixf(wear,mixf(grime,.46,.78),.30); rough=mixf(eq(1),rough,mixf(ramp(streak,.3,.7),.26,.5)); rough=mixf(eq(2),rough,.5); rough=mixf(eq(5),rough,.86); rough=mixf(math_('MULTIPLY',scorch,.7),rough,.88); rough=mixf(eq(3),rough,.05)
    met=mixf(wear,.0,1); met=mixf(eq(1),met,1); met=mixf(eq(2),met,.7); met=mixf(eq(5),met,0); met=mixf(eq(3),met,0); met=mixf(math_('MULTIPLY',scorch,.8),met,0)
    h=math_('ADD',math_('MULTIPLY',seams,-1),math_('ADD',math_('MULTIPLY',wear,-.18),math_('ADD',math_('MULTIPLY',ns(60,4),.05),math_('MULTIPLY',math_('MULTIPLY',eq(5),ns(14,8,.7)),.9))))
    bump=n('ShaderNodeBump',i={'Strength':.9,'Distance':.012,'Height':h})
    bs=n('ShaderNodeBsdfPrincipled',i={'Base Color':col,'Roughness':rough,'Metallic':met,'Normal':bump.outputs[0]}); out=n('ShaderNodeOutputMaterial'); K.new(bs.outputs[0],out.inputs[0])
    em=n('ShaderNodeEmission'); orm=n('ShaderNodeCombineColor',i={0:ao,1:rough,2:met}).outputs[0]
    img=n('ShaderNodeTexImage'); return m,dict(col=col,orm=orm,bs=bs,em=em,out=out,img=img,K=K,N=N)
h=O['hero']; mat,X=make_mat(); h.data.materials.clear(); h.data.materials.append(mat)
bpy.context.view_layer.objects.active=h; h.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(55),island_margin=.0016,area_weight=.2); bpy.ops.object.mode_set(mode='OBJECT')
S.cycles.samples=8; S.render.bake.margin=6; imgs={}
def bake(name,kind):
    im=bpy.data.images.new(name,SIZE,SIZE,float_buffer=False); im.colorspace_settings.name='sRGB' if name=='col' else 'Non-Color'; imgs[name]=im; X['img'].image=im; X['N'].active=X['img']; X['img'].select=True
    if kind=='EMIT': X['K'].new(X[name],X['em'].inputs[0]); X['K'].new(X['em'].outputs[0],X['out'].inputs[0]); bpy.ops.object.bake(type='EMIT')
    else: X['K'].new(X['bs'].outputs[0],X['out'].inputs[0]); bpy.ops.object.bake(type='NORMAL')
    print('BAKED',name)
bake('col','EMIT'); bake('orm','EMIT'); bake('nor','NORMAL')
fm=bpy.data.materials.new('heroPBR'); t=nt(fm); b=t.nodes.new('ShaderNodeBsdfPrincipled'); o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(b.outputs[0],o.inputs[0])
ti={k:t.nodes.new('ShaderNodeTexImage') for k in imgs}
for k,i in ti.items(): i.image=imgs[k]
t.links.new(ti['col'].outputs[0],b.inputs['Base Color']); s=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(ti['orm'].outputs[0],s.inputs[0]); t.links.new(s.outputs[1],b.inputs['Roughness']); t.links.new(s.outputs[2],b.inputs['Metallic']); nm=t.nodes.new('ShaderNodeNormalMap'); t.links.new(ti['nor'].outputs[0],nm.inputs[1]); t.links.new(nm.outputs[0],b.inputs['Normal'])
h.data.materials.clear(); h.data.materials.append(fm)
# ---- the rest: occlusion in R, paint id in G, as vertex colour
S.cycles.samples=24
for k,o in O.items():
    if k in('hero','coil') or k.startswith('blade'): continue
    bpy.ops.object.select_all(action='DESELECT'); 
    for q in O.values(): q.hide_render=q is not o
    bpy.context.view_layer.objects.active=o; o.select_set(True); m=bpy.data.materials.new(k); nt(m); ou=m.node_tree.nodes.new('ShaderNodeOutputMaterial'); d=m.node_tree.nodes.new('ShaderNodeBsdfPrincipled'); m.node_tree.links.new(d.outputs[0],ou.inputs[0]); o.data.materials.clear(); o.data.materials.append(m)
    a=o.data.color_attributes.new('Col','BYTE_COLOR','CORNER'); o.data.color_attributes.active_color=a; bpy.ops.object.bake(type='AO',target='VERTEX_COLORS'); pid=[p.value for p in o.data.attributes['pid'].data]
    for p in o.data.polygons:
        for l in p.loop_indices: c=a.data[l].color_srgb; a.data[l].color_srgb=(c[0],pid[p.index]/8,0,1)
for o in O.values(): o.hide_render=False
for k,o in O.items():
    at=o.data.attributes.get('pid')
    if at: o.data.attributes.remove(at)
# glTF +Y up export turns +y forward into -z
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_image_format='WEBP',export_image_quality=88,export_vertex_color='ACTIVE',export_apply=True,export_tangents=False,export_cameras=False,export_lights=False)
print('DONE')
if PREV:
    for k,o in O.items():
        if k not in('hero','coil') and not k.startswith('blade'): o.hide_render=True
    dk=bpy.data.materials.new('dk'); t=nt(dk); b=t.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value=(.03,.03,.03,1); b.inputs['Emission Color'].default_value=(1,.25,.05,1); b.inputs['Emission Strength'].default_value=.3; t.links.new(b.outputs[0],t.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    for i,a in enumerate((4,36,68)):
        for s in(1,-1):
            o=O['blade%d'%i].copy(); S.collection.objects.link(o); o.data=o.data.copy(); o.data.materials.append(dk)
            t=math.radians(a); M=Matrix.Translation((1.56+math.cos(t)*.42,-1.15,math.sin(t)*.44))@Matrix.Rotation(-t,4,'Y')@Matrix.Rotation(-.5,4,'X'); o.matrix_world=(Matrix.Scale(-1,4,(1,0,0)) if s<0 else Matrix())@M
        O['blade%d'%i].hide_render=True
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.05,.06,.075,1)
    l=bpy.data.lights.new('s','SUN'); l.energy=5; l.angle=.02; lo=bpy.data.objects.new('s',l); S.collection.objects.link(lo); lo.rotation_euler=(math.radians(50),math.radians(35),math.radians(200))
    ca=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',ca); S.collection.objects.link(co); S.camera=co; S.render.resolution_x=960; S.render.resolution_y=540; S.cycles.samples=40; S.cycles.use_denoising=True; S.view_settings.view_transform='AgX'
    for n,p,ln in(('back',(0,-9.5,3.0),45),('q',(-6.5,-6.5,3.6),50),('front',(5.5,7.5,2.5),50)):
        co.location=p; co.rotation_euler=(Vector((0,0,.1))-Vector(p)).to_track_quat('-Z','Y').to_euler(); ca.lens=ln; S.render.filepath=PREV.replace('.png','_%s.png'%n); bpy.ops.render.render(write_still=True)
