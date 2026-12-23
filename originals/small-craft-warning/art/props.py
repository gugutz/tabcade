# blender -b -P art/props.py -- <download dir> assets/props.glb assets/fir.webp   CC0 scans cut down to game size, plus a fir impostor sheet
import bpy, os, sys, math, numpy as np
from mathutils import Vector
D, OUT, FIR = sys.argv[sys.argv.index('--')+1:]; what = 'fir' if OUT == '-' else 'props'; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def load(n):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{D}/{n}/{n}.gltf'); return [o for o in bpy.data.objects if o not in old and o.type == 'MESH']
def one(objs, name, tris):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.active_object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.parent = None
    n = sum(len(p.vertices)-2 for p in o.data.polygons)
    if n > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris/n; bpy.ops.object.modifier_apply(modifier='d')
    o.name = o.data.name = name; m = o.data.materials[0]; m.name = name; o.data.materials.clear(); o.data.materials.append(m); print(name, n, '->', sum(len(p.vertices)-2 for p in o.data.polygons), [round(v, 2) for v in o.dimensions]); return o
if what == 'props':
    one(load('namaqualand_cliff_02'), 'cliff', 7000); one(load('lateral_sea_marker'), 'mark', 4500); b = load('namaqualand_boulder_02'); print([(o.name, [round(v, 2) for v in o.dimensions]) for o in b]); one(b, 'boulder', 3200)
    for n, k in (('cliff', 1500), ('cliff', 330), ('boulder', 700), ('boulder', 160)):
        o = bpy.data.objects[n]; c = o.copy(); c.data = o.data.copy(); S.collection.objects.link(c); m = c.modifiers.new('d', 'DECIMATE'); m.ratio = k/sum(len(p.vertices)-2 for p in c.data.polygons); c.name = c.data.name = f'{n}_{k}'
    for m in bpy.data.materials:   # roughness is set in the game
        t = m.node_tree; p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
        for k in ('Roughness', 'Metallic'):
            for l in list(p.inputs[k].links): t.links.remove(l)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_apply=True)
else:
    t = load('fir_sapling_medium'); print([(o.name, [round(v, 2) for v in o.dimensions]) for o in t]); S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 12; S.cycles.use_denoising = False; S.render.film_transparent = True; S.cycles.max_bounces = 0; S.cycles.transparent_max_bounces = 24
    v = S.view_layers[0]; v.use_pass_diffuse_color = v.use_pass_normal = True; c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; c.data.type = 'ORTHO'; W, H = 384, 768; S.render.resolution_x, S.render.resolution_y = W, H; tiles = []
    t = sorted(t, key=lambda o: -o.dimensions.z)[:2]
    S.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; S.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth = '16'
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = True
    for o in t:
        o.hide_render = False; bb = [o.matrix_world @ Vector(q) for q in o.bound_box]; lo = min(q.z for q in bb); hi = max(q.z for q in bb); cx = sum(q.x for q in bb)/8; cy = sum(q.y for q in bb)/8; h = hi-lo; c.data.ortho_scale = h*1.02
        for a in (0, math.pi/2):
            c.location = (cx+math.sin(a)*40, cy-math.cos(a)*40, (lo+hi)/2); c.rotation_euler = (math.pi/2, 0, a); S.render.filepath = f'{D}/fir_{len(tiles)}.exr'; os.path.exists(S.render.filepath) or bpy.ops.render.render(write_still=True); tiles.append((S.render.filepath, a))
        o.hide_render = True
    import OpenImageIO as oiio
    cols, nors = [], []
    for f, a in tiles:
        i = oiio.ImageInput.open(f); ch = {}; n = 0
        while i.seek_subimage(n, 0): px = i.read_image(n, 0, 0, i.spec().nchannels, 'float'); ch.update({q: px[..., k] for k, q in enumerate(i.spec().channelnames)}); n += 1
        g = lambda s: next(v for q, v in ch.items() if q.endswith(s)); al = g('Combined.A')
        col = np.stack([g('Diffuse Color.R'), g('Diffuse Color.G'), g('Diffuse Color.B')], -1); nx, ny, nz = g('Normal.X'), g('Normal.Y'), g('Normal.Z')
        r = nx*math.cos(a)+ny*math.sin(a); u = nz; k = np.maximum(al, .02)[..., None]; cols.append(np.concatenate([np.clip(col/k, 0, 1)**(1/2.2), al[..., None]], -1)); nors.append(np.concatenate([np.stack([r, u], -1)/k*.5+.5, al[..., None]], -1))
    np.save(f'{D}/fir.npy', np.concatenate(cols, 1).astype('f4')); np.save(f'{D}/firn.npy', np.concatenate(nors, 1).astype('f4'))
