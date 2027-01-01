# Photo-like mockups with Blender (pip install bpy). python mockups.py <scene> [scale] [samples] [out_dir]
import bpy, sys, math, os, random
from mathutils import Vector
name, SC, SPP = sys.argv[1], float((sys.argv + ['', '1'])[2] or 1) if len(sys.argv) > 2 else 1, int(sys.argv[3]) if len(sys.argv) > 3 else 110
KIT = os.path.abspath('../../kit-marca-pascalia'); PZ, TX = KIT + '/piezas', os.path.abspath('tex'); PNG = KIT + '/logos/png'
OUT = sys.argv[4] if len(sys.argv) > 4 else PZ + '/mockups'
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; random.seed(7)
def lin(h): return tuple(((c/12.92) if c <= .04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2], 16)/255 for i in (1, 3, 5))) + (1,)
def mat(c, r=.6, metal=0, em=0, bump=0, trans=0, scale=40):
    m = bpy.data.materials.new('m'); m.use_nodes = True; N = m.node_tree; b = N.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(c); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = metal; b.inputs['Transmission Weight'].default_value = trans
    if em: b.inputs['Emission Color'].default_value = lin(c); b.inputs['Emission Strength'].default_value = em
    if bump:
        t, q, co = N.nodes.new('ShaderNodeTexNoise'), N.nodes.new('ShaderNodeBump'), N.nodes.new('ShaderNodeTexCoord'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6; q.inputs['Strength'].default_value = bump; q.inputs['Distance'].default_value = .02
        N.links.new(co.outputs['Object'], t.inputs['Vector']); N.links.new(t.outputs['Fac'], q.inputs['Height']); N.links.new(q.outputs['Normal'], b.inputs['Normal'])
        mx = N.nodes.new('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .35; mx.inputs[1].default_value = lin(c); N.links.new(t.outputs['Fac'], mx.inputs[2]); N.links.new(mx.outputs[0], b.inputs['Base Color'])
    return m
def wood(c1, c2, r=.45, sc=(1, 9, 9)):
    m = mat(c1, r); N = m.node_tree; b = N.nodes['Principled BSDF']; co, mp, t, rp = (N.nodes.new(x) for x in ('ShaderNodeTexCoord', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB'))
    mp.inputs['Scale'].default_value = sc; t.inputs['Detail'].default_value = 8; t.inputs['Scale'].default_value = 2.2; t.inputs['Distortion'].default_value = .6; rp.color_ramp.elements[0].position = .35; rp.color_ramp.elements[1].position = .68; rp.color_ramp.elements[0].color = lin(c1); rp.color_ramp.elements[1].color = lin(c2)
    N.links.new(co.outputs['Object'], mp.inputs[0]); N.links.new(mp.outputs[0], t.inputs['Vector']); N.links.new(t.outputs['Fac'], rp.inputs[0]); N.links.new(rp.outputs[0], b.inputs['Base Color']); return m
def imat(p, r=.55, em=0, alpha=False):
    m = mat('#FFFFFF', r); N = m.node_tree; b = N.nodes['Principled BSDF']; t = N.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p, check_existing=True); t.extension = 'CLIP' if alpha else 'EXTEND'
    N.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if em: N.links.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = em; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Specular IOR Level'].default_value = .12; N.links.remove(b.inputs['Base Color'].links[0])
    if alpha: N.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    return m
def add(me, loc=(0, 0, 0), rot=(0, 0, 0), m=None, smooth=False):
    o = bpy.data.objects.new('o', me); S.collection.objects.link(o); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if m: me.materials.append(m)
    if smooth: me.shade_smooth()
    return o
def box(sx, sy, sz, loc, m, rot=(0, 0, 0), bev=0):  # loc = centre of the base
    v = [(x*sx/2, y*sy/2, z*sz) for x in (-1, 1) for y in (-1, 1) for z in (0, 1)]; me = bpy.data.meshes.new('b'); me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); o = add(me, loc, rot, m)
    if bev: q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = 4; me.shade_smooth(); 
    return o
def panel(w, h, loc, m, rot=(0, 0, 0), f=None, nx=1, nz=1, back=None, crop=(0, 0, 1, 1)):  # centred, faces -Y; f(u,v) -> (dx,dy,dz) bends it
    v, uv, fc = [], [], []
    for j in range(nz+1):
        for i in range(nx+1):
            a, c = i/nx, j/nz; d = f(a, c) if f else (0, 0, 0); v.append(((a-.5)*w+d[0], d[1], (c-.5)*h+d[2])); uv.append((crop[0]+a*(crop[2]-crop[0]), crop[1]+c*(crop[3]-crop[1])))
    for j in range(nz):
        for i in range(nx): q = j*(nx+1)+i; fc.append((q, q+1, q+nx+2, q+nx+1))
    me = bpy.data.meshes.new('p'); me.from_pydata(v, [], fc); l = me.uv_layers.new()
    for p in me.polygons:
        for k in p.loop_indices: l.data[k].uv = uv[me.loops[k].vertex_index]
    return add(me, loc, rot, m, nx > 1)
def lathe(prof, loc, m, n=96, rot=(0, 0, 0)):
    v = [(r*math.cos(2*math.pi*i/n), r*math.sin(2*math.pi*i/n), z) for r, z in prof for i in range(n)]; f = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(prof)-1) for i in range(n)]
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f); o = add(me, loc, rot, m, True); q = o.modifiers.new('e', 'EDGE_SPLIT'); q.split_angle = math.radians(40); return o
def cyl(r, h, loc, m, rot=(0, 0, 0)): return lathe([(0, 0), (r, 0), (r, h), (0, h)], loc, m, 48, rot)
def tube(pts, r, m, loc=(0, 0, 0), rot=(0, 0, 0)):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for b, p in zip(s.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', c); S.collection.objects.link(o); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; c.materials.append(m); return o
def light(loc, to, size, e, c='#FFFFFF', size_y=None):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = e; d.size = size; d.color = lin(c)[:3]
    if size_y: d.shape = 'RECTANGLE'; d.size_y = size_y
    o = bpy.data.objects.new('a', d); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
def cam(loc, to, lens, focus=None, fs=4):
    d = bpy.data.cameras.new('c'); d.lens = lens; o = bpy.data.objects.new('c', d); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.camera = o
    if focus: d.dof.use_dof = True; d.dof.focus_distance = (Vector(focus)-Vector(loc)).length; d.dof.aperture_fstop = fs
def world(c='#FFFFFF', e=1, top='#6FA8DC', sky=False):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; N = w.node_tree; b = N.nodes['Background']; b.inputs[1].default_value = e; b.inputs[0].default_value = lin(c)
    if sky:  # hazy horizon to blue, soft clouds
        co, sp, rp, mp, t, cr, mx = (N.nodes.new(x) for x in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeValToRGB', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB', 'ShaderNodeMixRGB'))
        rp.color_ramp.elements[0].color = lin(c); rp.color_ramp.elements[1].color = lin(top); rp.color_ramp.elements[1].position = .5; mp.inputs['Scale'].default_value = (1.3, 1.3, 4.5); t.inputs['Scale'].default_value = 1.7; t.inputs['Detail'].default_value = 9
        cr.color_ramp.elements[0].position = .5; cr.color_ramp.elements[1].position = .72; mx.inputs[2].default_value = (1, 1, 1, 1); L = N.links.new
        L(co.outputs['Generated'], sp.inputs[0]); L(sp.outputs['Z'], rp.inputs[0]); L(co.outputs['Generated'], mp.inputs[0]); L(mp.outputs[0], t.inputs['Vector']); L(t.outputs['Fac'], cr.inputs[0]); L(cr.outputs[0], mx.inputs[0]); L(rp.outputs[0], mx.inputs[1]); L(mx.outputs[0], b.inputs[0])
def sun(rx, rz, e=3.2, c='#FFF1D6'):
    d = bpy.data.lights.new('s', 'SUN'); d.energy = e; d.angle = .012; d.color = lin(c)[:3]; o = bpy.data.objects.new('s', d); S.collection.objects.link(o); o.rotation_euler = (math.radians(rx), 0, math.radians(rz))
def hills(y, h, c, n=90, w=260, seed=1, z=-2):
    random.seed(seed); ph = [random.uniform(0, 6) for _ in range(6)]; f = lambda a: h*(.55+.25*math.sin(a*5+ph[0])+.14*math.sin(a*11+ph[1])+.06*math.sin(a*23+ph[2])+.03*math.sin(a*51+ph[3]))
    v, fc = [], []
    for i in range(n+1): a = i/n; x = (a-.5)*w; v += [(x, y, z), (x, y+h*1.2, z+f(a))]
    for i in range(n): fc.append((2*i, 2*i+2, 2*i+3, 2*i+1))
    me = bpy.data.meshes.new('h'); me.from_pydata(v, [], fc); add(me, m=mat(c, 1, bump=.6, scale=.35), smooth=True)
def plant(loc, s=1, pot='#1F1F1F', seed=1):
    random.seed(seed); lathe([(0, 0), (.15*s, 0), (.2*s, .36*s), (.18*s, .36*s), (.17*s, .31*s), (0, .31*s)], loc, mat(pot, .5)); g = [mat(x, .45) for x in ('#3F6B35', '#54823F', '#2F5630')]
    for i in range(34):
        a, L, t = random.uniform(0, 6.28), random.uniform(.45, .95)*s, random.uniform(.15, .85); wd = .075*s; v, fc = [], []
        for k in range(9): q = k/8; rr = L*q*t; z = .3*s+L*q*(1.15-t*.5)-L*.55*t*q*q; ww = wd*math.sin(math.pi*min(1, q*.93+.05)); ca, sa = math.cos(a), math.sin(a); v += [(rr*ca-ww*sa, rr*sa+ww*ca, z), (rr*ca, rr*sa, z-.02*s), (rr*ca+ww*sa, rr*sa-ww*ca, z)]
        for k in range(8): b = 3*k; fc += [(b, b+1, b+4, b+3), (b+1, b+2, b+5, b+4)]
        me = bpy.data.meshes.new('f'); me.from_pydata(v, [], fc); add(me, loc, m=g[i % 3], smooth=True)
def tree(loc, s=1, seed=1):
    random.seed(seed); cyl(.14*s, 2.2*s, loc, mat('#5B4532', .9)); g = [mat(x, .9, bump=.9, scale=6) for x in ('#4B7338', '#5C8644', '#3D6230')]
    for i in range(13):
        r = random.uniform(.6, 1.05)*s; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=r, location=(loc[0]+random.uniform(-1, 1)*s, loc[1]+random.uniform(-.9, .9)*s, loc[2]+random.uniform(2.4, 4.1)*s)); o = bpy.context.object; o.data.materials.append(g[i % 3]); o.data.shade_smooth()
        tx = bpy.data.textures.new('n', 'CLOUDS'); tx.noise_scale = .32*s; q = o.modifiers.new('d', 'DISPLACE'); q.texture = tx; q.strength = .7*s
def mug(loc, logo, rz=0, c='#FFFFFF', w=.052, h=.052):
    m = mat(c, .16); R = .041; lathe([(0, .002), (.036, 0), (R, .006), (R, .094), (.0395, .0965), (.038, .094), (.038, .012), (0, .01)], loc, m); a = math.radians(rz)
    tube([(0, 0, 0), (.023, 0, .004), (.031, 0, -.022), (.022, 0, -.046), (0, 0, -.052)], .0048, m, (loc[0]+(R-.002)*math.cos(a), loc[1]+(R-.002)*math.sin(a), loc[2]+.076), (0, 0, rz)); cyl(.0378, .001, (loc[0], loc[1], loc[2]+.082), mat('#3A2215', .1))
    k = w/R; panel(w, h, (loc[0], loc[1], loc[2]+.049), imat(logo, .2, alpha=True), f=lambda u, v: ((R+.0003)*math.sin((u-.5)*k)-(u-.5)*w, -(R+.0003)*math.cos((u-.5)*k), 0), nx=24)
YEL, INK, CRE, WHT = '#FFC107', '#1F1F1F', '#FFF8E1', '#FFFFFF'; LV, LVW, LH, FL = (f'{PNG}/{x}.png' for x in ('logo-vertical', 'logo-vertical-blanco', 'logo-horizontal', 'flor-sobre-oscuro-512')); W, H = 1600, 1000

if name == 'pasacalle':
    world('#E6F0F6', 1.25, '#4E93D2', sky=True); sun(48, -30, 3.3)
    box(7.4, 80, .02, (0, 25, -.02), mat('#5A5A5C', .9, bump=.5, scale=14)); walk = mat('#B9B2A5', .9, bump=.3, scale=9)
    for s in (-1, 1): box(2, 80, .16, (s*4.7, 25, -.02), walk)
    for i in range(14): box(.13, 1.6, .003, (0, -4+i*4, .001), mat('#EDE6D2', .8))
    pal = ['#F4E8CF', '#E9C9A6', '#FFFFFF', '#CFE0D4', '#F1D9C4', '#F7EFD9']; doors = ['#6B3F22', '#2F5D50', '#8A3B2A', '#3B4F6B']; tile = mat('#A8542F', .85, bump=.8, scale=10); gl = mat('#2C3A44', .08)
    for s in (-1, 1):
        y = -3
        for i in range(9):
            L, ht = 4.6+(i*37 % 5)*.5, 3.5+((i*3+(s > 0)*2) % 4)*.75; wall = mat(pal[(i*2+(s > 0)) % 6], .92, bump=.15, scale=5); X = s*(5.7+2.5); box(5, L, ht, (X, y+L/2, 0), wall); box(5.06, L, .5, (X, y+L/2, 0), mat(doors[(i+(s > 0)) % 4], .8))
            rf = box(5.9, L+.1, .14, (X-s*.1, y+L/2, ht+.1), tile, (0, s*9, 0)); d = mat(doors[(i+(s > 0)) % 4], .6); fx = s*5.68
            box(.1, 1.05, 2.3, (fx, y+L*.28, .16), d); box(.05, 1.25, 2.45, (fx, y+L*.28, .12), mat('#F8F4EA', .8))
            for zz in ([1.15] if ht < 4.9 else [1.15, 3.35]):
                box(.08, 1.4, 1.35, (fx, y+L*.7, zz-.1), mat('#F8F4EA', .8)); box(.1, 1.15, 1.1, (fx, y+L*.7, zz+.02), gl); box(.12, .05, 1.1, (fx, y+L*.7, zz+.02), d)
            if ht > 4.9: box(.7, 2, .08, (fx-s*.3, y+L*.7, 3.0), d); [cyl(.014, .8, (fx-s*.62, y+L*.7-1+k*.2, 3.08), d) for k in range(11)]; box(.05, 2, .05, (fx-s*.62, y+L*.7, 3.88), d)
            y += L
    hills(52, 22, '#7F9A86', seed=3); hills(75, 36, '#9DB3BE', seed=5); pole = mat('#4A4F52', .5, .6)
    for s in (-1, 1): cyl(.075, 6.4, (s*4.0, 4, 0), pole); [tube([(s*4.0, 4, z), (s*3.02, 4, zz)], .012, mat('#DAD5C8', .8)) for z, zz in ((5.6, 5.42), (4.3, 4.44))]
    panel(6, 1, (0, 4, 4.93), imat(PZ+'/impresos/pasacalle-6x1m.png', .6), f=lambda u, v: (0, .05*math.sin(u*9+v*1.5)+.022*math.sin(u*23+v*4), -.05*math.sin(math.pi*u)), nx=120, nz=20)
    tree((-5.0, 15, 0), .85, 2); tree((5.0, 22, 0), .9, 4); cam((-.55, -5.6, 1.65), (.05, 4, 3.95), 34)
elif name == 'evento':
    world('#FFFFFF', .25); box(14, 10, .05, (0, 1, -.05), wood('#B98A5A', '#D3A873', .28, (.6, 5, 1))); box(14, .2, 5, (0, 4.0, 0), mat('#EFEAE0', .9)); box(.2, 10, 5, (-6.2, 1, 0), mat('#E6E0D3', .9)); blk = mat('#2A2A2A', .4, .5)
    panel(3, 2, (-.05, 3.3, 1.35), imat(PZ+'/impresos/fondo-de-prensa-3x2m.png', .7)); box(3.06, .05, 2.06, (-.05, 3.34, .32), blk); [box(.3, .6, .03, (-.05+s*1.35, 3.4, 0), blk) for s in (-1, 1)]; [box(.05, .05, .4, (-.05+s*1.35, 3.36, 0), blk) for s in (-1, 1)]
    al = mat('#C9CBCD', .25, .9)
    def roll(x, y, img, w, rz): box(w+.06, .2, .09, (x, y, 0), al, (0, 0, rz), .02); a = math.radians(rz); panel(w, 2, (x, y, 1.1), imat(img, .5), (0, 0, rz), f=lambda u, v: (0, .012*math.sin(u*math.pi), 0), nx=12); cyl(.012, 2.05, (x-.06*math.sin(a)*-1*-1, y+.06, .05), al); box(w+.03, .035, .03, (x, y+.0, 2.09), al, (0, 0, rz))
    roll(-2.55, 2.0, PZ+'/impresos/rollup-85x200cm.png', .85, -14); roll(2.3, 2.3, PZ+'/impresos/pendon-capacitacion-1x2m.png', 1, 10); roll(3.45, 1.75, PZ+'/impresos/pendon-desarrollo-1x2m.png', 1, 20)
    plant((-3.6, 2.9, 0), 1.5, '#F3EEE2', 3); plant((1.63, 3.0, 0), 1.1, INK, 8)
    light((-3.5, -3.5, 4.4), (0, 3, 1), 4, 210, '#FFF3E0'); light((3.5, -3.5, 4.4), (1, 3, 1), 4, 210, '#FFF6EA'); light((0, -1, 4.8), (0, 3.2, 0), 3, 90); cam((.25, -4.9, 1.45), (.3, 3, 1.3), 30); H = 820
elif name == 'valla':
    world('#EAF1F4', 1.0, '#5B9BD5', sky=True); sun(50, 32, 3.2); box(300, 200, .1, (0, 80, -.1), mat('#8AA653', 1, bump=1, scale=.9)); hills(62, 20, '#6F8F63', seed=2); hills(85, 34, '#8FA9A8', seed=9); hills(120, 52, '#AFC3D1', seed=4)
    box(300, 7, .03, (0, -3.2, -.02), mat('#58585A', .9, bump=.4, scale=12)); [box(2.2, .14, .005, (-40+i*5.5, -3.2, .012), mat('#F1C232', .8)) for i in range(16)]; box(300, .12, .005, (0, .05, .012), mat('#F4F1E8', .8))
    st = mat('#55595C', .5, .7); [box(.28, .28, 3.6, (x, 9.35, 0), st) for x in (-2.7, 2.7)]; box(8.24, .3, 4.24, (0, 9.17, 3.08), st); panel(8, 4, (0, 9, 5.2), imat(PZ+'/impresos/valla-8x4m.png', .6)); box(8.2, .7, .06, (0, 8.7, 2.95), st)
    for x in (-2.7, 0, 2.7): tube([(x, 8.9, 3.0), (x, 8.1, 2.98), (x, 7.75, 3.15)], .025, st); box(.5, .2, .12, (x, 7.75, 3.15), st)
    for i, (x, y, s) in enumerate(((-9.5, 15, 1.5), (-7.2, 20, 1.3), (9.3, 13, 1.25), (13, 19, 1.7), (-15, 22, 1.7))): tree((x, y, 0), s, i+3)
    cam((-4.6, -6.6, 1.7), (.1, 9, 4.25), 36)
elif name == 'fachada':
    world('#E3EDF3', 1.0, '#5B9BD5', sky=True); sun(48, -35, 2.8); box(20, 9, .05, (0, -3, -.05), mat('#BDB6AA', .9, bump=.35, scale=8)); wall = mat('#F3EBDB', .95, bump=.2, scale=7); ink = mat(INK, .45)
    box(9.2, .4, 1.91, (0, .2, 2.74), wall); box(1.5, .4, 2.76, (-3.85, .2, 0), wall); box(1.5, .4, 2.76, (3.85, .2, 0), wall); [box(5, .4, 4.65, (s*7.1, .25, 0), mat(c, .95, bump=.2, scale=7)) for s, c in ((-1, '#D9B48F'), (1, '#CBD8CC'))]; box(9.4, .7, .14, (0, .1, 4.65), mat('#E4DAC6', .9))
    sg = PZ+'/impresos/aviso-fachada-4x1m.png'; box(5.04, .12, 1.3, (0, -.09, 3.02), ink, bev=.01); panel(5, 1.25, (0, -.156, 3.67), imat(sg, .35))
    for x in (): tube([(x, 0, 4.5), (x, -.35, 4.62), (x, -.55, 4.5)], .016, ink); lathe([(.02, .1), (.1, 0)], (x, -.55, 4.4), ink)
    gm = mat('#FFFFFF', .02, trans=1); [box(.07, .09, 2.72, (x, .06, .04), ink) for x in (-3.07, -.62, .62, 3.07)]; [box(6.2, .09, .07, (0, .06, z), ink) for z in (.04, 2.72)]; box(1.2, .09, .07, (0, .06, 2.25), ink); [box(2.4, .012, 2.6, (s*1.85, .06, .1), gm) for s in (-1, 1)]; box(1.16, .012, 2.1, (0, .06, .1), gm); box(.03, .1, .7, (.45, -.02, .85), mat('#D8D8D8', .2, 1))
    panel(.52, .52, (1.85, .045, 1.5), imat(LV, .5, alpha=True)) ; panel(.7, .7, (-1.85, .045, 1.5), imat(PNG+'/flor-512.png', .5, alpha=True))
    box(9, .1, 3, (0, 4.2, 0), mat('#F7EFDC', .9)); box(9, 4.2, .04, (0, 2.2, 0), wood('#B98A5A', '#D0A570', .4)); box(2.2, .7, 1.05, (1.6, 2.6, .04), wood('#8A5E36', '#A97A4A')); light((0, 2.4, 2.7), (0, 2.5, 0), 3.5, 160, '#FFE2B0'); [cyl(.012, .8, (x, 2.6, 2.1), ink) or lathe([(.03, .2), (.17, 0)], (x, 2.6, 1.95), mat(YEL, .4)) for x in (1, 1.6, 2.2)]; plant((-2.3, 2.2, .04), 1.3, WHT, 5)
    for x, sd in ((-3.85, 2), (3.85, 6)): box(.75, .5, .45, (x, -.45, 0), ink, bev=.02); [plant((x+d, -.45, .12), .75, INK, sd+k) for k, d in enumerate((-.18, .18))]
    box(1.5, .4, .07, (-1.85, -.6, .42), wood('#8A5E36', '#A97A4A'), bev=.01); [box(.07, .36, .42, (-1.85+s*.6, -.6, 0), ink) for s in (-1, 1)]
    cam((1.9, -9.2, 1.6), (.05, 0, 2.3), 36)
elif name == 'pantallas':
    world('#FFFFFF', .35); box(3, 1.3, .04, (0, .1, -.04), wood('#C99B69', '#DDB98A', .4, (1, 12, 12))); box(6, .1, 3, (0, 1.05, -1), mat('#F2ECDF', .95)); al, blk = mat('#C7C9CC', .28, .95), mat('#101010', .25)
    Z = .47; box(.72, .025, .43, (-.18, .42, Z-.315), blk, bev=.008); panel(.70, .70*9/16, (-.18, .406, Z-.1), imat(PZ+'/pantallas/salvapantallas-1920x1080.png', .3, .85)); box(.05, .03, .25, (-.18, .46, .01), al); box(.24, .18, .012, (-.18, .44, 0), al, bev=.004)
    lx, ly = .44, .12; box(.33, .225, .014, (lx, ly, 0), al, (0, 0, -16), .005); a = math.radians(-16); R = lambda x, y: (lx+x*math.cos(a)-y*math.sin(a), ly+x*math.sin(a)+y*math.cos(a)); x, y = R(0, -.01); box(.29, .1, .0012, (*R(0, .03), .0138), mat('#26282A', .6), (0, 0, -16)); [box(.0165, .0155, .0012, (*R(-.133+i*.0205, .068-j*.019), .0149), mat('#3A3D40', .5), (0, 0, -16)) for i in range(14) for j in range(5)]; box(.1, .06, .0006, (*R(0, -.065), .0138), mat('#B4B6B9', .3, .9), (0, 0, -16))
    bx, by = R(0, .146); tl = 14; box(.33, .007, .215, (*R(0, .116), .012), al, (-tl, 0, -16), .003); sx, sy = R(0, .1105+.0268); panel(.316, .316*9/16*1.02, (*R(0, .1118+.026), .121), imat(PZ+'/pantallas/fondo-escritorio-claro-2560x1440.png', .3, .82), (-tl, 0, -16))
    px, py = .1, -.06; cyl(.04, .006, (px, py+.05, 0), al); box(.014, .012, .09, (px, py+.05, 0), al, (-12, 0, 8)); box(.074, .008, .156, (px, py, .018), blk, (-14, 0, 8), .006); panel(.069, .1495, (px+.0015-.0003, py-.0045+.0193, .018+.0757), imat(PZ+'/pantallas/fondo-celular-oscuro-1290x2796.png', .2, .88), (-14, 0, 8))
    mug((-.42, .03, 0), LV, 150); plant((-.72, .3, 0), .42, WHT, 4); box(.15, .21, .016, (-.19, -.02, 0), mat(INK, .6), (0, 0, 12), .003); panel(.07, .07, (-.19, -.02, .0166), imat(FL, .5, alpha=True), (-90, 0, 12)); cyl(.004, .14, (-.08, -.09, .005), mat(YEL, .3), (0, 90, 70))
    light((-1.6, -1, 1.7), (0, .1, .1), 1.3, 26, '#FFF4E3'); light((1.5, -1.0, 1.5), (.2, .2, 0), 1, 10); cam((.02, -1.28, .56), (.02, .2, .2), 40, (.1, .05, .1), 9)
elif name == 'papeleria':
    world('#FFFFFF', .45); box(3, 3, .02, (0, 0, -.02), mat('#F1E6C9', .85)); D = lambda img, w, h, x, y, z, rz, t=.0006: (box(w, h, t, (x, y, z), mat(WHT, .7), (0, 0, rz)), panel(w, h, (x, y, z+t+.0002), imat(img, .55), (-90, 0, rz)))
    D(TX+'/carta.png', .216, .279, -.14, .02, 0, 8); D(TX+'/carta.png', .216, .279, -.125, .03, .0009, 4)
    for i in range(9): D(TX+'/tarjeta-frente.png', .085, .055, .115+i*.0004, -.075, .0006*i, -12+i*.5, .0005)
    D(TX+'/tarjeta-reverso.png', .085, .055, .175, -.125, .0055, 9); D(TX+'/tarjeta-reverso.png', .085, .055, .225, -.055, 0, -30)
    box(.145, .205, .014, (.115, .095, 0), mat(INK, .55), (0, 0, -9), .003); panel(.06, .06, (.108, .096, .0146), imat(FL, .4, alpha=True), (-90, 0, -9)); a = math.radians(-9); box(.007, .2056, .0147, (.115+.055*math.cos(a), .095+.055*math.sin(a), 0), mat(YEL, .5), (0, 0, -9))
    cyl(.0045, .14, (.005, -.1, .0045), mat(YEL, .3), (0, 90, 60)); mug((.262, .075, 0), LV, 35); stk = lambda x, y, d, c, img, rz: (cyl(d/2, .0006, (x, y, .0), mat(WHT, .4)), cyl(d/2*.95, .0007, (x, y, .0001), mat(c, .4)), panel(d*.6, d*.6, (x, y, .0011), imat(img, .4, alpha=True), (-90, 0, rz))); stk(-.3, -.06, .07, INK, FL, 12); stk(-.315, .035, .06, CRE, PNG+'/flor-512.png', -8)
    light((-.9, .8, .95), (0, 0, 0), .5, 14, '#FFF4E4'); light((.8, -.8, 1.2), (0, 0, 0), 1.2, 5); cam((-.02, -.47, .7), (-.025, .005, 0), 41)
elif name == 'objetos':
    world('#FFFFFF', .4); cy = mat('#F7EBC8', .9); v = [(x, y, z) for y, z in [(-3, 0), (.9, 0)]+[(.9+.6*math.sin(t*.1571), .6-.6*math.cos(t*.1571)) for t in range(1, 11)]+[(1.5, 4)] for x in (-4, 4)]; me = bpy.data.meshes.new('y'); me.from_pydata(v, [], [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(v)//2-1)]); add(me, m=cy, smooth=True)
    can = mat('#F6F0E2', .95, bump=.06, scale=420); bl = lambda u, v: .035*(math.sin(math.pi*u)**.5 if 0 < u < 1 else 0)*(math.sin(math.pi*min(1, v*.9+.1))**.7)+.004*math.sin(u*19+v*5)*(1-v)
    for s in (-1, 1): panel(.38, .42, (-.26, .12, .212), can, (0, 0, 8), f=lambda u, v, s=s: (0, -s*bl(u, v), 0), nx=40, nz=40)
    panel(.24, .24, (-.26, .1175, .2), imat(LV, .9, alpha=True), (0, 0, 8), f=lambda u, v: (0, -bl(.5+(u-.5)*.24/.38, .5-.012/.42+(v-.5)*.24/.42)-.0015, 0), nx=30, nz=30)
    for s in (-1, 1): tube([(-.09, 0, -.005), (-.085, -s*.004, .07), (-.045, -s*.01, .13), (.045, -s*.01, .13), (.085, -s*.004, .07), (.09, 0, -.005)], .008, can, (-.26, .12-s*.012, .42), (0, 0, 8))
    ink = mat(INK, .35, bump=0); lathe([(0, 0), (.034, 0), (.037, .004), (.037, .19), (.03, .215), (.024, .222)], (.06, .02, 0), ink); lathe([(.026, 0), (.026, .035), (.023, .04), (0, .04)], (.06, .02, .222), mat(YEL, .4))
    k = .05/.037; panel(.05, .05, (.06, .02, .11), imat(LVW, .3, alpha=True), f=lambda u, v: (.0374*math.sin((u-.5)*k)-(u-.5)*.05, -.0374*math.cos((u-.5)*k), 0), nx=24); mug((.2, -.1, 0), LV, 20)
    # cap: dome + visor
    cap = mat(INK, .9, bump=.15, scale=300); cx, cyy = .41, .1; n, mm = 64, 24; dome = lambda a, t: (.088*math.cos(a)*math.cos(t)**.75, .103*math.sin(a)*math.cos(t)**.75, .115*math.sin(t)); v = [dome(2*math.pi*i/n, math.pi/2*j/mm*.999) for j in range(mm+1) for i in range(n)]; f = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(mm) for i in range(n)]
    me = bpy.data.meshes.new('cap'); me.from_pydata(v, [], f); add(me, (cx, cyy, .03), (0, 0, -24), cap, True); v, f = [], []
    for j in range(13):
        for i in range(41): a = -math.pi/2+(i/40-.5)*2.5; q = j/12; x, y = .088*math.cos(a), .103*math.sin(a); e = .078*q*math.cos((i/40-.5)*math.pi)**.6 if 0 < i < 40 else 0; v.append((x*(1+.05*q), y-e, .002-.012*q*q-.05*(x/.088)**2*q*.5))
    for j in range(12):
        for i in range(40): q = j*41+i; f.append((q, q+1, q+42, q+41))
    me = bpy.data.meshes.new('vis'); me.from_pydata(v, [], f); o = add(me, (cx, cyy, .03), (0, 0, -24), mat(YEL, .85), True); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .003; cyl(.007, .004, (cx, cyy, .1435), mat(YEL, .8))
    def proj(u, vv): x = (u-.5)*.058; z = .052+(vv-.5)*.058; t = math.asin(min(1, z/.115)); c = math.cos(t)**.75; y = -.103*c*math.sqrt(max(0, 1-(x/(.088*c))**2)); return (0, y-.0012, z-(vv-.5)*.058)
    panel(.058, .058, (cx, cyy, .03), imat(FL, .8, alpha=True), (0, 0, -24), f=proj, nx=24, nz=24)
    light((-1.2, -1, 1.5), (0, .1, .1), .8, 30, '#FFF5E6'); light((1.3, -.7, 1.1), (.1, .1, .1), 1, 9); cam((.1, -1.62, .74), (.045, .08, .205), 50, (0, 0, .15), 9)
S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.max_bounces = 7; S.view_settings.view_transform = 'Standard'
S.render.resolution_x, S.render.resolution_y = W, H; S.render.resolution_percentage = int(100*SC); S.render.image_settings.file_format = 'JPEG'; S.render.image_settings.quality = 92; S.render.threads_mode = 'FIXED'; S.render.threads = int(os.environ.get('TH', 4))
os.makedirs(OUT, exist_ok=True); S.render.filepath = f'{OUT}/mockup-{name}.jpg'; bpy.ops.render.render(write_still=True)
