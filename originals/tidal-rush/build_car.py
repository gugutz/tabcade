"""blender -b --factory-startup --python-exit-code 1 -P build_car.py"""
from pathlib import Path
from math import pi, sin, cos
import bpy
import bmesh

# Model in race coordinates, +Z towards the chase camera.
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
for name, rgb in dict(lacquer='fa5804', window='09152a', rubber='11111a', carbon='191c28',
                      alloy='89909a', white='fff8ed', brake='ff1424', core='fff5c8', lens='72001a',
                      exhaust='35ebff', inset='06080f').items():
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = tuple((int(rgb[i:i+2], 16)/255)**2.2 for i in (0,2,4)) + (1,)
    mat.use_nodes = True
    mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = mat.diffuse_color
    materials[name] = mat

def part(name, vertices, faces, material, bevel=0, smooth=False):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata([(x,-z,y) for x,y,z in vertices], [], faces)
    bm = bmesh.new()
    bm.from_mesh(geo)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(geo)
    bm.free()
    for poly in geo.polygons:
        poly.use_smooth = smooth
    obj=bpy.data.objects.new(name,geo)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(materials[material])
    if bevel:
        mod=obj.modifiers.new('Edge highlights','BEVEL')
        mod.width=bevel
        mod.segments=3
        mod.harden_normals=True
        mod.limit_method='ANGLE'
        obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    return obj

def loft(name,rings,material,radius=0,smooth=False):
    k=len(rings[0])
    end=(len(rings)-1)*k
    faces=[list(range(k)),list(range(end,end+k))]
    for j in range(0,end,k):
        for i in range(k):
            a=j+i
            b=j+(i+1)%k
            faces.append((a,b,b+k,a+k))
    return part(name,sum(rings,[]),faces,material,radius,smooth)

def trim(name,m,x,y,z,w,h,d,r=0,slant=0,slope=0):
    rings=[[(x+i*w/2+j*slant,y+j*h/2+t*slope,z+t*d/2) for i,j in
           [(-1,-1),(1,-1),(1,1),(-1,1)]] for t in [-1,1]]
    return loft(name,rings,m,r)

def shell(name,mat,sections,bevel):
    rings=[]
    for z,w,b,t,roof in sections:
        half=[(.88*w,b),(w,b+.095),(w,t-.1),(.96*w,t-.042),(roof,t-.012),(.48*roof,t+.008),(0,t+.012)]
        rings.append([(x,y,z) for x,y in half]+[(-x,y,z) for x,y in reversed(half[:-1])])
    loft(name,rings,mat,bevel,True)

shell('Monocoque','lacquer',[
 (-2.43,.86,.26,.57,.65),(-2.22,1.08,.23,.73,.8),(-1.46,1.14,.24,.91,.86),
 (-.72,1.05,.2,.875,.84),(.15,1.02,.22,.88,.89),(.94,1.16,.245,1.03,.91),
 (1.48,1.235,.27,1.068,.85),(1.95,1.19,.32,1.005,.9),(2.24,1.086,.44,.96,.94)],.035)
shell('Panoramic glass','window',[(-1.46,.88,.63,.893,.76),(-.62,.91,.69,1.335,.66),
 (-.34,.925,.70,1.396,.68),(.42,.936,.72,1.372,.7),(1.51,.895,.64,1.0,.73)],.022)
shell('Roof','lacquer',[(-.72,.68,1.18,1.33,.55),(-.36,.754,1.22,1.423,.655),
 (.42,.764,1.22,1.4,.68),(.59,.75,1.19,1.36,.69)],.016)
for side in (-1,1):
    def bar(name,m,x,*args,**kwargs):
        trim(name,m,x*side,*args,**kwargs)
    for z in (-1.45,1.42):
        for index,(x,r,width,mat) in enumerate([(1.012,.413,.392,'rubber'),(1.21,.32,.018,'alloy'),(1.22,.295,.018,'inset'),(1.23,.115,.02,'alloy')]):
            loft('Wheel', [[(side*(x+v*width/2),.423+r*sin(i*pi/20),z+r*cos(i*pi/20)) for i in range(40)] for v in (-1,1)],mat,.009,True)
        for i in range(8):
            angle=i*pi/4
            loft('Spokes',[[(side*x,.423+r*sin(angle+a),z+r*cos(angle+a)) for r,a in [(.1,-.29),(.3,-.1),(.3,.1),(.1,.29)]] for x in (1.228,1.242)],'alloy')
    # Buttresses extend down from the roof, framing the louvres.
    loft('Sail', [[(side*(x+dx),y+dy,z) for dx,dy in [(-.065,-.105),(.14,-.21),(.074,-.012),(0,0)]]
        for x,y,z in [(.69,1.386,.43),(.83,1.215,1.11),(.9,1.048,1.84)]],'lacquer',.023)
    bar('Sill','carbon',1.043,.226,0,.18,.16,2.18,.045)
    bar('Mirror stalk','carbon',1,.991,-.66,.39,.049,.11,.015)
    bar('Mirror','lacquer',1.19,1.055,-.66,.29,.136,.19,.058)
    bar('Mirror glass','window',1.19,1.054,-.558,.216,.09,.014,.006)
    bar('Wing mount','carbon',.731,1.139,1.895,.059,.28,.2,.014)
    bar('Endplate','carbon',1.155,1.27,1.919,.036,.12,.434,.015,slope=.033)
    bar('Side fins','carbon',.843,.393,2.15,.505,.163,.19,.045)
    for j in range(3):
        bar('Vents','inset',.834,.35+j*.047,2.251,.396,.023,.017,.005)
    for j in range(5):
        bar('Slashed LEDs','brake',.419+j*.128,.756,2.3,.107,.116,.028,.009,slant=side*.029)
        bar('LED filaments','core',.419+j*.128,.764,2.317,.086,.017,.006,.002)
    bar('Lower trim','lacquer',.825,.555,2.216,.54,.08,.095,.031,slant=.032*side)
    bar('Titanium tip','alloy',.191,.342,2.285,.357,.215,.25,.05)
    bar('Socket','inset',.191,.342,2.415,.315,.172,.03,.015)
    bar('Nozzle','exhaust',.191,.342,2.436,.256,.104,.01,.004)
    for i in range(3):
        bar('Strakes','carbon',.46+i*.207,.201,2.118,.031,.198,.58,.009,slant=-side*.039,slope=-.044)
    for j in range(4):
        bar('Shoulder vents','carbon',1.025,1.043-j*.009,1.47+j*.078,.138,.014,.047,.006)
trim('Rear fascia','carbon',0,.749,2.199,2.143,.328,.151,.068)
trim('Smoked lens','lens',0,.762,2.263,2.056,.178,.048,.021)
trim('Stop strip','brake',0,.728,2.294,1.99,.029,.018,.008)
trim('Diffuser','carbon',0,.285,2.057,1.911,.23,.42,.065)
trim('Wing','carbon',0,1.258,1.92,2.318,.065,.363,.024,slope=.027)
trim('Blade','lacquer',0,1.302,1.92,2.307,.03,.352,.013,slope=.027)
trim('Third brake light','brake',0,1.262,2.107,1.19,.025,.017,.005)
for i in range(6):
    trim('Louvers','carbon',0,1.37-i*.066,.626+i*.178,1.396+i*.032,.039,.16,.012,slope=-.018)
for x,w in [(.322,.171),(.478,.058)]:
    for y,z,d,slope in [(1.43,.031,.756,-.012),(1.327,1.92,.34,.026),(.989,2.092,.265,-.019),(1.024,1.738,.317,-.021)]:
        trim('Race stripe','white',x,y,z,w,.009,d,slope=slope)
# Join evaluated bodies by material for fewer submissions.
for mat in materials.values():
    group=[ob for ob in bpy.context.scene.objects if ob.active_material==mat]
    if not group: continue
    bpy.ops.object.select_all(action='DESELECT')
    for ob in group: ob.select_set(True)
    bpy.context.view_layer.objects.active=group[0]
    bpy.ops.object.convert(target='MESH')
    if len(group)>1: bpy.ops.object.join()
    bpy.context.object.name=mat.name
out=str(Path(__file__).with_name('tempest.glb'))
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_texcoords=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=out)
print('Reimported',len(bpy.context.scene.objects),'parts')
