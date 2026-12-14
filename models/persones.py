"""
L'Iri, la Vet i la Juana de Resclosa: models propis, fets per veure's petits i de perfil (silueta clara, cara amb poc detall).
Només el cos i l'esquelet; els moviments són a src/persona.ts.

    ~/.local/opt/blender-5.2.5-linux-x64/blender -b -P models/persones.py [-- --render carpeta] [--nomes juana]

Alçada 1, dreta, mirant cap a -Y; l'esquerra és +X. Cada peça de roba és un grapat d'el·lipsoides i tubs fosos en una
sola malla (remesh) i allisats.
"""
import math, os, sys
import bpy
from mathutils import Vector, noise

AQUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(AQUI, '..', 'public', 'models')

def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c) + (1,)

def esfera(c, r):
    r = (r, r, r) if isinstance(r, (int, float)) else r
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1, location=c)
    o = bpy.context.object; o.scale = r; bpy.ops.object.transform_apply(location=True, rotation=False, scale=True); return o

def tub(*pts):
    """Punts (x, y, z, radi): esferes seguides, prou juntes perquè es fonguin."""
    out = []
    for a, b in zip(pts, pts[1:]):
        n = max(2, int((Vector(a[:3])-Vector(b[:3])).length / (min(a[3], b[3])*.35)))
        for i in range(n+1):
            t = i/n; s = t*t*(3-2*t)*.4 + t*.6
            out.append(esfera([a[k]+(b[k]-a[k])*t for k in range(3)], a[3]+(b[3]-a[3])*s))
    return out

def peca(nom, objs, color, vox=.0075, suau=4, cares=1400, rug=.85, arruga=0):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = nom
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = suau
    for n in ('r', 's'): bpy.ops.object.modifier_apply(modifier=n)
    if arruga:   # plecs de roba: més a prop dels colzes, els genolls i la cintura
        for v in o.data.vertices:
            z = v.co.z; prop = max(math.exp(-((z-k)/.05)**2) for k in (.10, .27, .47, .56, .62))
            v.co += v.normal * noise.noise(Vector((v.co.x*16, v.co.y*16, z*42)))*arruga*(.35+prop)
    if len(o.data.polygons) > cares:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = cares/len(o.data.polygons)/1.6; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.shade_smooth()
    mat = bpy.data.materials.get(nom.split('.')[0]+color) or bpy.data.materials.new(nom.split('.')[0]+color)
    mat.use_nodes = True; p = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = lin(color); p.inputs['Roughness'].default_value = rug
    o.data.materials.clear(); o.data.materials.append(mat)
    return o

OSSOS = {  # nom: (pare, cap, cua)
    'maluc': (None, (0, 0, .50), (0, 0, .57)), 'tronc': ('maluc', (0, 0, .57), (0, 0, .67)), 'pit': ('tronc', (0, 0, .67), (0, .005, .80)),
    'coll': ('pit', (0, .008, .80), (0, 0, .85)), 'cap': ('coll', (0, 0, .85), (0, 0, .98)),
    'ulls': ('cap', (0, -.0635, .917), (0, -.0635, .94)), 'boca': ('cap', (0, -.064, .8855), (0, -.064, .90)),   # s'escalen: parpellejar, xiular
}
for s, n in ((1, 'E'), (-1, 'D')):
    OSSOS |= {
        'cuixa'+n: ('maluc', (s*.048, 0, .49), (s*.052, -.004, .27)), 'cama'+n: ('cuixa'+n, (s*.052, -.004, .27), (s*.052, .012, .065)),
        'peu'+n: ('cama'+n, (s*.052, .012, .065), (s*.052, -.085, .02)),
        'brac'+n: ('pit', (s*.098, .005, .775), (s*.122, .012, .63)), 'avant'+n: ('brac'+n, (s*.122, .012, .63), (s*.130, -.004, .495)),
        'ma'+n: ('avant'+n, (s*.130, -.004, .495), (s*.130, -.01, .43)),
    }
TRENA = [(0, .078, .905), (0, .100, .845), (0, .104, .78), (0, .100, .71), (0, .094, .64)]

def dist(p, a, b):
    a, b = Vector(a), Vector(b); ab = b-a; t = max(0, min(1, (p-a).dot(ab)/ab.length_squared)); return (p-a-ab*t).length

def fes(qui):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    iri, vet, juana = (qui == q for q in ('iri', 'vet', 'juana'))
    pell, cabell, bota = ('#c98f6b', '#2d1b12', '#2c211a') if iri else ('#9a6644', '#141114', '#23242a') if vet else ('#c69778', '#a3a29c', '#4d5c38')
    dalt, baix = ('#6b4226', '#4a4f2c') if iri else ('#37527a', '#37527a') if vet else ('#3f6468', '#4b4339')
    P = []   # (objecte, ossos que el mouen)
    cames = ['maluc', 'tronc', 'cuixaE', 'cuixaD', 'camaE', 'camaD']
    pant = [esfera((0, .004, .505), (.092, .070, .062))]
    for s in (1, -1):
        pant += tub((s*.046, .002, .49, .060), (s*.052, -.004, .28, .042), (s*.052, .010, .125, .034))
        if vet: pant += [esfera((s*.094, 0, .385), (.018, .030, .036))]     # butxaques
    P.append((peca('baix', pant, baix, arruga=.006, cares=2200), cames))
    for s, n in ((1, 'E'), (-1, 'D')):
        P.append((peca('bota.'+n, tub((s*.052, .010, .135, .041), (s*.052, .012, .05, .037)) + [esfera((s*.052, .012, .030), (.034, .040, .030)), esfera((s*.052, -.040, .026), (.034, .058, .026)), esfera((s*.052, -.015, .008), (.036, .075, .010))], bota, cares=700, rug=.6), ['cama'+n, 'peu'+n]))
        if juana: P.append((peca('canya.'+n, tub((s*.052, .010, .215, .047), (s*.052, .011, .10, .043)), bota, cares=500, rug=.45), ['cama'+n]))      # botes d'aigua, altes
    tors = [esfera((0, .006, .715), (.100, .068, .085)), esfera((0, .004, .60), (.086, .064, .075)), esfera((0, .006, .77), (.088, .055, .040))]
    tors += [esfera((s*.088, .006, .770), (.034, .040, .034)) for s in (1, -1)]
    if iri:   # la jaqueta, curta i amb la cintura elàstica
        tors += [esfera((0, .004, .555), (.097, .076, .034))]
        P.append((peca('jaqueta', tors, dalt, arruga=.005, cares=1600, rug=.62), ['maluc', 'tronc', 'pit']))
        coll = [esfera((math.cos(a)*.052, .008+math.sin(a)*.046, .818+.010*math.sin(a)), (.022, .022, .019)) for a in [k*math.pi/8 for k in range(16)] if math.sin(a) > -.75]
        P.append((peca('collaret', coll, '#cbb894', cares=500, rug=1), ['pit']))
        P.append((peca('samarreta', [esfera((0, -.030, .775), (.030, .036, .045))], '#d9d4c6', cares=200), ['pit']))
        for x, z, c in ((.052, .735, '#c9a23a'), (.050, .700, '#3f7f8c')): P.append((peca('pegat.%d' % int(z*1000), [esfera((x, -.054, z), (.017, .010, .014))], c, vox=.005, cares=90), ['pit']))
    elif juana:   # jersei de llana i, a sobre, l'armilla de pescador amb butxaques
        P.append((peca('jersei', tors + [esfera((0, .004, .545), (.092, .072, .036))], dalt, arruga=.005, cares=1500, rug=1), ['maluc', 'tronc', 'pit']))
        arm = [esfera((0, .004, .705), (.107, .077, .098)), esfera((0, .003, .60), (.100, .078, .062)), esfera((0, .003, .65), (.099, .076, .05))]
        P.append((peca('armilla', arm, '#a08c58', arruga=.003, cares=1200), ['tronc', 'pit', 'maluc']))
        for s in (1, -1):
            for z, g in ((.70, .020), (.605, .026)): P.append((peca('butxaca.%d%d' % (s, z*100), [esfera((s*(.044+dx), -.066, z+dz), (.013, .011, .013)) for dx in (-g*.6, 0, g*.6) for dz in (-g*.5, 0, g*.5)], '#8a7746', vox=.005, cares=120), ['tronc', 'pit']))
        P.append((peca('obert', tub((0, -.052, .775, .008), (0, -.072, .72, .008), (0, -.0725, .60, .008), (0, -.064, .555, .008)), dalt, vox=.004, cares=120, rug=1), ['tronc', 'pit']))
        P.append((peca('collaret', [esfera((math.cos(a)*.044, .006+math.sin(a)*.040, .818), (.019, .019, .020)) for a in [k*math.pi/8 for k in range(16)]], dalt, cares=400, rug=1), ['pit']))
    else:
        P.append((peca('granota', tors + [esfera((0, .004, .54), (.088, .068, .04))], dalt, arruga=.005, cares=1600), ['maluc', 'tronc', 'pit']))
        P.append((peca('cinturo', [esfera((math.cos(a)*.088, .004+math.sin(a)*.068, .548), (.016, .016, .014)) for a in [k*math.pi/14 for k in range(28)]], '#5a3d22', cares=500, rug=.6), ['maluc', 'tronc']))
        P.append((peca('eines', [esfera((.095, -.005, .52), (.020, .030, .034)), esfera((-.088, .030, .522), (.018, .024, .028))], '#5a3d22', cares=300), ['maluc']))
        P.append((peca('collaret', [esfera((math.cos(a)*.046, .006+math.sin(a)*.042, .812), (.016, .016, .015)) for a in [k*math.pi/8 for k in range(16)]], '#2c4468', cares=400), ['pit']))
    for s, n in ((1, 'E'), (-1, 'D')):
        os_ = ['pit', 'brac'+n, 'avant'+n]
        if iri or juana: P.append((peca('maniga.'+n, tub((s*.096, .005, .772, .040), (s*.122, .012, .635, .033), (s*.130, -.002, .515, .030), (s*.130, -.003, .505, .034)), dalt, arruga=.005, cares=800, rug=.62), os_))
        else:
            P.append((peca('maniga.'+n, tub((s*.096, .005, .772, .038), (s*.119, .010, .655, .034), (s*.121, .011, .64, .038)), dalt, arruga=.004, cares=600), os_))
            P.append((peca('avantbrac.'+n, tub((s*.121, .012, .645, .027), (s*.126, .004, .57, .027), (s*.130, -.004, .495, .020)), pell, cares=400, rug=.6), os_))
        P.append((peca('ma.'+n, tub((s*.130, -.004, .50, .019), (s*.130, -.008, .465, .022), (s*.129, -.013, .430, .015)) + tub((s*.126, -.022, .475, .011), (s*.122, -.034, .448, .009)), '#3b2a1f' if iri else pell, vox=.005, cares=350, rug=.7), ['avant'+n, 'ma'+n]))
    # El cap: volum net, ulls petits i foscos. De prop és sobri; de lluny es llegeix bé de perfil
    P.append((peca('coll', tub((0, .008, .79, .030), (0, .002, .87, .028)), pell, cares=250, rug=.6), ['pit', 'coll', 'cap']))
    P.append((peca('cara', [esfera((0, .006, .925), (.060, .070, .066)), esfera((0, -.020, .888), (.043, .046, .036)), esfera((0, -.050, .872), (.018, .014, .013)), esfera((0, -.036, .912), (.046, .034, .030))] + tub((0, -.062, .922, .008), (0, -.074, .902, .0095)) + [esfera((s*.060, .012, .908), (.010, .015, .020)) for s in (1, -1)], pell, vox=.005, suau=3, cares=1500, rug=.55), ['cap']))
    for s in (1, -1): P.append((peca('ull.%d' % s, [esfera((s*.024, -.0635, .917), (.0085, .006, .0095))], '#17110e', vox=.003, suau=1, cares=80, rug=.2), ['ulls']))
    P.append((peca('boca', [esfera((0, -.0655, .8855), (.0135, .006, .0038))], '#6e3a2c' if iri else '#5a2c22', vox=.002, suau=1, cares=90, rug=.6), ['boca']))
    for s in (1, -1): P.append((peca('cella.%d' % s, tub((s*.012, -.068, .936, .0038), (s*.036, -.060, .937, .0032)), cabell, vox=.0025, suau=1, cares=80), ['cap']))
    closca = [esfera((0, .016, .942), (.067, .072, .064)), esfera((0, .046, .915), (.060, .050, .062))] + [esfera((s*.052, .012, .930), (.017, .040, .038)) for s in (1, -1)]
    closca += tub((-.046, -.038, .958, .016), (0, -.050, .972, .018), (.046, -.038, .958, .016))
    P.append((peca('cabell', closca, cabell, vox=.005, suau=3, cares=1400, rug=.5), ['cap']))
    if iri:
        t = []
        for a, b in zip(TRENA, TRENA[1:]):
            for k in range(2):
                f = k/2; c = [a[i]+(b[i]-a[i])*f for i in range(3)]; g = .024-.010*((.905-c[2])/.27)
                t += [esfera((c[0]+(.010 if k else -.010), c[1], c[2]), (g, g*.9, g*1.25))]
        t += tub((0, .06, .91, .026), (0, .085, .90, .024)) + [esfera((0, .093, .628), (.015, .013, .026))]
        P.append((peca('trena', t, cabell, vox=.005, suau=2, cares=900, rug=.5), ['cap', 'trena1', 'trena2', 'trena3', 'trena4']))
        P.append((peca('goma', [esfera((0, .094, .652), (.0155, .0155, .007))], '#c9563a', vox=.004, cares=80), ['trena4']))
    elif juana:   # el monyo, aguantat amb un llapis, i les ulleres rodones
        P.append((peca('monyo', [esfera((0, .078, .968), (.040, .036, .038)), esfera((.012, .090, .975), (.026, .024, .026))], cabell, vox=.005, suau=3, cares=450, rug=.7), ['cap']))
        P.append((peca('llapis', tub((-.062, .070, .992, .0055), (.060, .092, .955, .0055)), '#d8a12c', vox=.0035, suau=1, cares=120), ['cap']))
        P.append((peca('mina', tub((.060, .092, .955, .0050), (.069, .0937, .9523, .0028)), '#2a2320', vox=.002, suau=1, cares=50), ['cap']))
        for s in (1, -1):
            P.append((peca('ulleres.%d' % s, [esfera((s*.026+math.cos(a)*.0185, -.071-.002*math.sin(a), .917+math.sin(a)*.0185), .0032) for a in [k*math.pi/16 for k in range(32)]], '#3a2c1c', vox=.0022, suau=1, cares=300, rug=.4), ['cap']))
            P.append((peca('barnilla.%d' % s, tub((s*.045, -.068, .919, .0028), (s*.062, -.020, .918, .0028), (s*.063, .012, .914, .0028)), '#3a2c1c', vox=.0022, suau=1, cares=90, rug=.4), ['cap']))
        P.append((peca('pont', tub((-.008, -.074, .919, .0028), (.008, -.074, .919, .0028)), '#3a2c1c', vox=.002, suau=1, cares=40, rug=.4), ['cap']))
    else:
        for s in (1, -1): P.append((peca('monyo.%d' % s, [esfera((s*.054, .040, .990), (.034, .034, .033)), esfera((s*.050, .032, .975), (.020, .020, .018))], cabell, vox=.005, suau=3, cares=350, rug=.5), ['cap']))
        P.append((peca('tira', [esfera((math.cos(a)*.068, .012+math.sin(a)*.074, .958+.006*math.sin(a)), (.006, .006, .009)) for a in [k*math.pi/24 for k in range(48)]], '#3a2c22', vox=.004, suau=1, cares=500), ['cap']))
        for s in (1, -1):
            P.append((peca('ullera.%d' % s, [esfera((s*.025, -.060, .960), (.021, .014, .017))], '#8a6a3c', vox=.004, cares=200, rug=.35), ['cap']))
            P.append((peca('vidre.%d' % s, [esfera((s*.025, -.070, .961), (.014, .008, .012))], '#2f6f5c', vox=.003, cares=120, rug=.08), ['cap']))
    # L'esquelet
    ossos = dict(OSSOS)
    if iri: ossos |= {f'trena{i+1}': ('cap' if i == 0 else f'trena{i}', TRENA[i], TRENA[i+1]) for i in range(4)}
    bpy.ops.object.armature_add(); arm = bpy.context.object; arm.name = qui
    bpy.ops.object.mode_set(mode='EDIT'); eb = arm.data.edit_bones; eb.remove(eb[0])
    for n, (p, a, b) in ossos.items():
        e = eb.new(n); e.head, e.tail = a, b; e.roll = 0
        if p: e.parent = eb[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for o, qs in P:
        gs = {q: o.vertex_groups.new(name=q) for q in qs}
        ao = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for v in o.data.vertices:
            w = {q: 1/(dist(v.co, ossos[q][1], ossos[q][2])+.004)**5 for q in qs}; t = sum(w.values())
            m = sorted(w, key=w.get, reverse=True)[:4]; t = sum(w[q] for q in m)
            for q in m: gs[q].add([v.index], w[q]/t, 'REPLACE')
            k = .72 + .28*max(0, min(1, .5+.5*v.normal.z+.25*(v.co.z)))          # ombra suau cuita: més fosc el que mira avall
            k *= .86+.14*min(1, abs(noise.noise(v.co*28))*2+.4)
            ao.data[v.index].color = (k, k, k, 1)
        mo = o.modifiers.new('a', 'ARMATURE'); mo.object = arm; o.parent = arm
    # ajunta-ho tot (un material per color)
    bpy.ops.object.select_all(action='DESELECT')
    for o, _ in P: o.select_set(True)
    bpy.context.view_layer.objects.active = P[0][0]; bpy.ops.object.join(); cos = bpy.context.object; cos.name = qui+'_cos'
    print(qui, 'cares', len(cos.data.polygons), 'materials', len(cos.data.materials))
    if '--render' in sys.argv: return render(qui, sys.argv[sys.argv.index('--render')+1])
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, qui+'.glb'), export_format='GLB', export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_skins=True, export_yup=True)

def render(qui, on):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.use_denoising = True
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = True
    s.cycles.device = 'GPU'; s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True
    for n in s.world.node_tree.nodes:
        if n.type == 'BACKGROUND': n.inputs[0].default_value = (.05, .06, .07, 1)
    for loc, e, c in (((-2, -2.5, 2.5), 90, (1, .88, .7)), ((2.5, 1.5, 2), 70, (.5, .75, 1)), ((0, -3, .6), 12, (1, 1, 1))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = 1; l.color = c; o = bpy.data.objects.new('l', l); o.location = loc; s.collection.objects.link(o)
        o.rotation_euler = (Vector((0, 0, .5))-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); cam.lens = 85; co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); s.camera = co
    s.render.resolution_x = 420; s.render.resolution_y = 760
    for i, a in enumerate((0, 50, 90, 180)):
        r = math.radians(a); co.location = (-math.sin(r)*3.1, -math.cos(r)*3.1, .55); co.rotation_euler = (math.radians(90), 0, -r)
        s.render.filepath = f'{on}/{qui}-{i}.png'; bpy.ops.render.render(write_still=True)

for q in ('iri', 'vet', 'juana'):
    if '--nomes' not in sys.argv or q in sys.argv[sys.argv.index('--nomes')+1:]: fes(q)
