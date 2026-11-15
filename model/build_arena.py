# Bishkek Arena: процедурная 3D-модель для Blender (проверено в 5.3, должно работать с 4.2+).
# Автор концепта сайта: Мирлан Бакиров. Модель собрана по фото и видео, чертежей нет.
#
# ТОЧНО ИЗВЕСТНО: диаметр 280 м, высота 70 м (Economist.kg, WE Project), раскладка 199 секторов (схема ticket.kg).
# ОЦЕНКИ ПО КАДРАМ (менять в блоке P): число рёбер 96 (счёт по двум кадрам дал 92–100), высоты колонн,
# решётки и карниза, радиус конька и проёма, уклон кровли, уровень поля, профиль чаши.
#
# Запуск: blender --python build_arena.py   или в Blender: Scripting → Open → Run Script.
# Оси: X восток, Y север, Z вверх; ноль по высоте — терраса, на которой стоят колонны. Единицы: метры.
import bpy, bmesh, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
TEX = os.path.join(HERE, 'tex')
SECDATA = open(os.path.join(HERE, 'secdata.txt')).read() if os.path.exists(os.path.join(HERE, 'secdata.txt')) else globals().get('SECDATA_INLINE', '')

P = dict(
    N=96,            # рёбер по кругу (оценка 92–100)
    R=140.0,         # внешний радиус решётки: диаметр 280 м (факт)
    H_TOTAL=70.0,    # высота от нижней отметки земли до конька (факт)
    PODIUM=11.0,     # высота стилобата под террасой (оценка по фото сбоку)
    ZC=7.0,          # верх колонн, где сходятся раскосы
    ZS=34.0,         # где ребро расходится на два раскоса
    ZE=38.0,         # перегиб ребра со стены на кровлю
    LSTEP=5,         # полушагов решётки по высоте: 4 ряда ромбов
    RR=88.0,         # радиус конька кровли (0,63 от внешнего, по кадрам сверху)
    RO=56.0,         # радиус проёма (0,40 от внешнего)
    ZO_DROP=6.5,     # насколько край проёма ниже конька
    ZP=-10.0,        # уровень поля относительно террасы: примерно на нижней отметке земли (оценка)
    ROW=0.85,        # шаг рядов
)
P['ZR'] = P['H_TOTAL'] - P['PODIUM'] - 0.8   # ось ребра на коньке; верх ребра = 70 м над землёй
N = P['N']; PITCH = 2 * math.pi / N
RL = P['R'] - 0.8          # ось элементов решётки
RB = RL - 1.6              # радиус оси у основания: стена чуть сужается книзу
ZC, ZS, ZE, ZR, RR, RO, ZP = P['ZC'], P['ZS'], P['ZE'], P['ZR'], P['RR'], P['RO'], P['ZP']
ZO = ZR - P['ZO_DROP']

# ---------------------------------------------------------------- сцена
def reset_scene():
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
    for blk in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for b in list(blk):
            if b.users == 0: blk.remove(b)
    for c in list(bpy.data.collections): bpy.data.collections.remove(c)

def coll(name):
    c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c); return c

def image(name):
    p = os.path.join(TEX, name)
    if not os.path.exists(p): return None
    im = bpy.data.images.load(p, check_existing=True)
    try: im.pack()
    except Exception: pass
    return im

def mat(name, col, rough=0.6, metal=0.0, emit=None, emit_str=0.0, tex=None, alpha=1.0, emit_tex=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit is not None:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_str
    if tex:
        im = image(tex)
        if im:
            t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im
            m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
            if emit_tex: m.node_tree.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    m.use_backface_culling = False
    m.diffuse_color = (*col, alpha)
    return m

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

class Mesh:
    def __init__(self, name, collection, mats, uv=False):
        self.me = bpy.data.meshes.new(name); self.ob = bpy.data.objects.new(name, self.me)
        collection.objects.link(self.ob)
        for m in mats: self.me.materials.append(m)
        self.bm = bmesh.new(); self.uv = self.bm.loops.layers.uv.new('UVMap') if uv else None
    def quad(self, pts, mi=0, uvs=None):
        vs = [self.bm.verts.new(p) for p in pts]
        f = self.bm.faces.new(vs); f.material_index = mi
        if self.uv is not None and uvs:
            for l, t in zip(f.loops, uvs): l[self.uv].uv = t
        return f
    def box(self, x0, x1, y0, y1, z0, z1, mi=0):
        v = [self.bm.verts.new((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        for a, b, c, d in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            self.bm.faces.new((v[a], v[b], v[c], v[d])).material_index = mi
    def sweep(self, pts, daxes, w, d, mi=0, closed=False, caps=True):
        """Балка прямоугольного сечения вдоль ломаной. daxes: направление «глубины» в каждой точке."""
        n = len(pts); rings = []
        for i in range(n):
            a = pts[(i - 1) % n] if (closed or i > 0) else pts[i]
            b = pts[(i + 1) % n] if (closed or i < n - 1) else pts[i]
            t = (b - a).normalized()
            dx = daxes[i] - t * daxes[i].dot(t); dx.normalize()
            wx = t.cross(dx).normalized()
            rings.append([self.bm.verts.new(pts[i] + wx * (sw * w / 2) + dx * (sd * d / 2))
                          for sw, sd in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
        m = n if closed else n - 1
        for i in range(m):
            a, b = rings[i], rings[(i + 1) % n]
            for j in range(4):
                f = self.bm.faces.new((a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j])); f.material_index = mi
        if caps and not closed:
            self.bm.faces.new(rings[0][::-1]).material_index = mi
            self.bm.faces.new(rings[-1]).material_index = mi
    def done(self, smooth=False, recalc=True):
        if recalc: bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        self.bm.to_mesh(self.me); self.bm.free()
        if smooth:
            for p in self.me.polygons: p.use_smooth = True
        return self.ob

def cyl(r, th, z): return Vector((r * math.sin(th), -r * math.cos(th), z))   # th=0 смотрит на юг
def radial(th): return Vector((math.sin(th), -math.cos(th), 0))

# ---------------------------------------------------------------- профиль ребра (r, z)
def rib_profile():
    rb = 3.0; cz = ZS + (ZE - ZS) * 0.55; cr = RL - rb
    alpha = math.radians(21)
    for _ in range(12):
        phi = math.pi / 2 - alpha
        er, ez = cr + rb * math.cos(phi), cz + rb * math.sin(phi)
        alpha = math.atan2(ZR - ez, er - RR)
    pts = [(RL, ZS), (RL, cz)]
    for k in range(1, 7):
        ph = phi * k / 6; pts.append((cr + rb * math.cos(ph), cz + rb * math.sin(ph)))
    i_eave = len(pts) - 1
    for k in range(1, 5):
        f = k / 4; pts.append((er + (RR - er) * f, ez + (ZR - ez) * f))
    i_ridge = len(pts) - 1
    for k in range(1, 3):
        f = k / 2; pts.append((RR + (RO + 0.9 - RR) * f, ZR + (ZO - ZR) * f))
    i_oc = len(pts) - 1
    pts.append((RO + 0.2, ZO - 2.4))
    return pts, i_eave, i_ridge, i_oc, alpha

PROF, I_EAVE, I_RIDGE, I_OC, ALPHA = rib_profile()

def prof_normal(i):
    a = PROF[max(0, i - 1)]; b = PROF[min(len(PROF) - 1, i + 1)]
    tr, tz = b[0] - a[0], b[1] - a[1]; l = math.hypot(tr, tz)
    return (tz / l, -tr / l)          # наружу и вверх

def prof_offset(i, off):
    n = prof_normal(i); return (PROF[i][0] + n[0] * off, PROF[i][1] + n[1] * off)

def roof_z(r):
    """Высота оси ребра над радиусом r (для проверки зазора над трибунами)."""
    er, ez = PROF[I_EAVE]
    if r >= RR: return ez + (er - r) / (er - RR) * (ZR - ez)
    return ZR + (RR - r) / (RR - RO) * (ZO - ZR)

# ---------------------------------------------------------------- чаша: та же геометрия, что на сайте (js/app.js, Model)
A_, B_, RC_ = 56.0, 43.0, 20.0
AX, BZ = A_ - RC_, B_ - RC_; QA = RC_ * math.pi / 2; LEN = 4 * BZ + 4 * AX + 4 * QA; HPI = math.pi / 2
MAPCX, MAPCY, MPU = 428.5, 407.0, 3.4

def toUD(x, z):
    if abs(z) <= BZ and x > 0: return (z + BZ, x - A_)
    if x > AX and z > BZ:
        t = math.atan2(z - BZ, x - AX); return (2 * BZ + RC_ * t, math.hypot(x - AX, z - BZ) - RC_)
    if abs(x) <= AX and z > 0: return (2 * BZ + QA + (AX - x), z - B_)
    if x < -AX and z > BZ:
        t = math.atan2(z - BZ, x + AX); return (2 * BZ + QA + 2 * AX + RC_ * (t - HPI), math.hypot(x + AX, z - BZ) - RC_)
    if abs(z) <= BZ and x < 0: return (2 * BZ + 2 * QA + 2 * AX + (BZ - z), -x - A_)
    if x < -AX and z < -BZ:
        t = math.atan2(z + BZ, x + AX); return (4 * BZ + 2 * QA + 2 * AX + RC_ * (t + math.pi), math.hypot(x + AX, z + BZ) - RC_)
    if abs(x) <= AX and z < 0: return (4 * BZ + 3 * QA + 2 * AX + (x + AX), -z - B_)
    t = math.atan2(z + BZ, x - AX); return (4 * BZ + 3 * QA + 4 * AX + RC_ * (t + HPI), math.hypot(x - AX, z + BZ) - RC_)

def fromUD(u, d):
    u = u % LEN
    if u < 2 * BZ: return (A_ + d, -BZ + u)
    u -= 2 * BZ
    if u < QA: t = u / RC_; return (AX + (RC_ + d) * math.cos(t), BZ + (RC_ + d) * math.sin(t))
    u -= QA
    if u < 2 * AX: return (AX - u, B_ + d)
    u -= 2 * AX
    if u < QA: t = HPI + u / RC_; return (-AX + (RC_ + d) * math.cos(t), BZ + (RC_ + d) * math.sin(t))
    u -= QA
    if u < 2 * BZ: return (-A_ - d, BZ - u)
    u -= 2 * BZ
    if u < QA: t = math.pi + u / RC_; return (-AX + (RC_ + d) * math.cos(t), -BZ + (RC_ + d) * math.sin(t))
    u -= QA
    if u < 2 * AX: return (-AX + u, -B_ - d)
    u -= 2 * AX; t = 3 * HPI + u / RC_; return (AX + (RC_ + d) * math.cos(t), -BZ + (RC_ + d) * math.sin(t))

def G(d): return 0.0 if d <= 0 else 0.42 * d + 0.0052 * d * d
def wrap(u, uc): return ((u - uc + LEN * 1.5) % LEN) - LEN / 2
def BP(u, d, z): q = fromUD(u, d); return Vector((q[0], -q[1], ZP + z))    # юг сайта (z+) → −Y в Blender

def sectors():
    out = []; NB = 144; raw = [0.0] * NB
    for rec in SECDATA.split('|'):
        p = rec.split(','); sid = p[0]; cx, cy, bw, bh, ar = map(float, p[1:6])
        tier = int(sid[0]); inX = 180 < cx < 680
        side = 'A' if (cy > 540 and inX) else ('C' if (cy < 270 and inX) else ('B' if cx > MAPCX else 'D'))
        corner = (cx < 200 or cx > 660) and (cy < 300 or cy > 515)
        dep = min(bw, bh) * 0.92 if corner else (bh if side in 'AC' else bw); dep = max(9, dep)
        ln = max(9, min(120, ar / dep))
        th = math.atan2(cy - MAPCY, cx - MAPCX); rx, ry = math.cos(th), math.sin(th); tx, ty = -ry, rx
        w = lambda px, py: toUD((px - MAPCX) / MPU, (py - MAPCY) / MPU)
        uc = w(cx, cy)[0]
        d0 = max(0, w(cx - rx * dep / 2, cy - ry * dep / 2)[1]); d1 = w(cx + rx * dep / 2, cy + ry * dep / 2)[1]
        ua = uc + wrap(w(cx - tx * ln / 2, cy - ty * ln / 2)[0], uc); ub = uc + wrap(w(cx + tx * ln / 2, cy + ty * ln / 2)[0], uc)
        if ua > ub: ua, ub = ub, ua
        if d1 < d0 + 1.5: d1 = d0 + 1.5
        ua += 0.35; ub -= 0.35; d0 += 0.25; d1 -= 0.25
        if tier == 1 and d0 < 8: d0 = 0.6
        if ub < ua + 0.6: m = (ua + ub) / 2; ua, ub = m - 0.3, m + 0.3
        b0 = int((ua % LEN) / LEN * NB); bn = math.ceil((ub - ua) / LEN * NB) + 1
        bins = [(b0 + k) % NB for k in range(bn + 1)]
        for bi in bins: raw[bi] = max(raw[bi], d1)
        out.append(dict(id=sid, tier=tier, side=side, ua=ua, ub=ub, d0=d0, d1=d1, bins=bins))
    dm = [max(raw[(i - 1) % NB], raw[i], raw[(i + 1) % NB]) for i in range(NB)]
    sm = [max(dm[i], sum(dm[(i + k) % NB] for k in range(-5, 6)) / 11) + 0.9 for i in range(NB)]
    def smAt(u):
        f = (u % LEN) / LEN * NB; i0 = int(f) % NB; fr = f - int(f)
        return sm[i0] * (1 - fr) + sm[(i0 + 1) % NB] * fr
    for o in out:
        o['top'] = all(raw[bi] <= o['d1'] + 4 for bi in o['bins'])
        if o['top']: o['d1'] = smAt((o['ua'] + o['ub']) / 2) - 0.9
    return out, smAt

# ---------------------------------------------------------------- сборка
def build():
    reset_scene()
    sc = bpy.context.scene; sc.unit_settings.system = 'METRIC'
    M = dict(
        red=mat('Red steel', srgb('#C4122A'), 0.42, 0.25),
        white=mat('Roof membrane', srgb('#EDEBE6'), 0.75),
        glass=mat('Roof glazing', srgb('#3A4048'), 0.15, 0.0, alpha=0.45),
        orn=mat('Facade panel', srgb('#E2D6C4'), 0.8, tex='ornament.png'),
        dark=mat('Dark wall', srgb('#23242B'), 0.8),
        store=mat('Storefront glass', srgb('#1B222B'), 0.12, 0.3),
        conc=mat('Concrete', srgb('#9B9A96'), 0.9),
        concd=mat('Concrete dark', srgb('#6F6E6B'), 0.9),
        seat=mat('Seats', srgb('#C41628'), 0.6, tex='seat.png'),
        grass=mat('Pitch', srgb('#2E7C42'), 0.95, tex='pitch.png'),
        apron=mat('Pitch apron', srgb('#2B5A3A'), 0.95),
        pave=mat('Paving', srgb('#A8A8A6'), 0.9, tex='paving.png'),
        ground=mat('Ground', srgb('#8E8676'), 1.0),
        steel=mat('Truss steel', srgb('#D9D9D6'), 0.5, 0.4),
        led=mat('LED lines', srgb('#30100C'), 0.5, emit=srgb('#FF3A1E'), emit_str=0.0),
        flood=mat('Floodlights', srgb('#F5F2E8'), 0.4, emit=srgb('#FFF4DC'), emit_str=1.5),
        screen=mat('Screens', srgb('#0E1430'), 0.3, emit=srgb('#3D5DFF'), emit_str=0.6),
        board=mat('Boards', srgb('#F2F2F0'), 0.6),
        sign=mat('Sign', srgb('#FFFFFF'), 0.4, emit=srgb('#FFFFFF'), emit_str=1.2),
        stage=mat('Stage black', srgb('#15151A'), 0.7, 0.2),
        floor=mat('Floor cover', srgb('#2A2C33'), 0.9),
        crowd=mat('Crowd', srgb('#3A3438'), 1.0, tex='crowd.png'),
        sscreen=mat('Stage screen', srgb('#101018'), 0.4, emit=srgb('#FF5364'), emit_str=2.5, tex='stage_screen.png', emit_tex=True),
        beam=mat('Beams', srgb('#9FB4FF'), 1.0, emit=srgb('#9FB4FF'), emit_str=0.6, alpha=0.05),
        barrier=mat('Barriers', srgb('#8A8C92'), 0.5, 0.6),
        amber=mat('Stage edge light', srgb('#40280A'), 0.5, emit=srgb('#FFB629'), emit_str=3.0),
        under=mat('Membrane underside', srgb('#E8E4DA'), 0.9, emit=srgb('#F3EEE2'), emit_str=0.55),   # мембрана просвечивает: снизу она светлая
    )
    cE, cR, cB, cS = coll('Exterior'), coll('Roof'), coll('Bowl'), coll('Site')
    cF, cC = coll('Football'), coll('Concert')      # два варианта арены: включён концерт, футбол скрыт
    UP = Vector((0, 0, 1))

    # --- рёбра: стена → перегиб → кровля → конёк → проём
    ribs = Mesh('Ribs', cR, [M['red']])
    for i in range(N):
        th = i * PITCH; rd = radial(th)
        pts = [cyl(r, th, z) for r, z in PROF]
        dax = [rd * prof_normal(k)[0] + UP * prof_normal(k)[1] for k in range(len(PROF))]
        ribs.sweep(pts, dax, 1.2, 1.6)
    ribs.done()

    # --- решётка: от каждого ребра два раскоса, каждый уходит на 2,5 шага в сторону
    lat = Mesh('Lattice', cE, [M['red']]); L = P['LSTEP']; SEG = 10
    def rl(z): return RB + (RL - RB) * (z - ZC) / (ZS - ZC)
    for i in range(N):
        for sg in (-1, 1):
            pts, dax = [], []
            for k in range(SEG + 1):
                f = k / SEG; th = i * PITCH + sg * (L / 2) * PITCH * f; z = ZS + (ZC - ZS) * f
                pts.append(cyl(rl(z), th, z)); dax.append(radial(th))
            lat.sweep(pts, dax, 1.2, 1.6)
    lat.done()
    cols = Mesh('Columns', cE, [M['red']])
    for i in range(N):
        th = (i + (L % 2) * 0.5) * PITCH
        cols.sweep([cyl(RB, th, 0), cyl(RB, th, ZC + 0.9)], [radial(th)] * 2, 1.9, 2.1)
        cols.sweep([cyl(RB, th, 0), cyl(RB, th, 0.5)], [radial(th)] * 2, 2.6, 2.8)      # база
    cols.done()

    # --- кровля: фасция под карнизом, белая мембрана, остекление у проёма. Грани плоские между рёбрами.
    roof = Mesh('Roof skin', cR, [M['white'], M['glass'], M['orn'], M['under']], uv=True)
    sku = [prof_offset(k, -0.62) for k in range(0, I_OC + 1)]
    sk = [(RL - 0.9, ZS - 1.0)] + [prof_offset(k, -0.45) for k in range(1, I_OC + 1)]
    for i in range(N):
        t0, t1 = i * PITCH, (i + 1) * PITCH
        for k in range(len(sk) - 1):
            (r0, z0), (r1, z1) = sk[k], sk[k + 1]
            mi = 2 if k < 3 else (0 if k < I_RIDGE else 1)
            uvs = [(t0 * RL / 5, z0 / 5), (t1 * RL / 5, z0 / 5), (t1 * RL / 5, z1 / 5), (t0 * RL / 5, z1 / 5)]
            roof.quad([cyl(r0, t0, z0), cyl(r0, t1, z0), cyl(r1, t1, z1), cyl(r1, t0, z1)], mi, uvs)
            if 3 <= k < I_RIDGE:
                (a0, c0), (a1, c1) = sku[k], sku[k + 1]
                roof.quad([cyl(a0, t0, c0), cyl(a0, t1, c0), cyl(a1, t1, c1), cyl(a1, t0, c1)], 3)
    roof.done(recalc=False)

    # --- LED-линии вдоль рёбер (ночная подсветка: сила свечения задаётся в материале)
    led = Mesh('LED', cR, [M['led']])
    for i in range(N):
        th = i * PITCH
        for sg in (-1, 1):
            for k in range(I_EAVE, I_RIDGE):
                (r0, z0), (r1, z1) = prof_offset(k, -0.38), prof_offset(k + 1, -0.38)
                a0, a1 = sg * 0.62 / r0, sg * 1.05 / r0; b0, b1 = sg * 0.62 / r1, sg * 1.05 / r1
                led.quad([cyl(r0, th + a0, z0), cyl(r0, th + a1, z0), cyl(r1, th + b1, z1), cyl(r1, th + b0, z1)])
    led.done(recalc=False)

    # --- стена за решёткой, витражи первого этажа, тёмная внутренняя стена
    wall = Mesh('Facade wall', cE, [M['orn'], M['store'], M['dark'], M['conc']], uv=True)
    for i in range(N):
        t0, t1 = i * PITCH, (i + 1) * PITCH
        ra, rb_ = rl(ZC) - 1.3, RL - 0.9
        uvs = lambda za, zb: [(t0 * RL / 5, za / 5), (t1 * RL / 5, za / 5), (t1 * RL / 5, zb / 5), (t0 * RL / 5, zb / 5)]
        wall.quad([cyl(ra, t0, ZC - 0.6), cyl(ra, t1, ZC - 0.6), cyl(rb_, t1, ZS - 1.0), cyl(rb_, t0, ZS - 1.0)], 0, uvs(ZC, ZS))
        rs = ra - 3.2
        wall.quad([cyl(rs, t0, 0), cyl(rs, t1, 0), cyl(rs, t1, ZC - 0.6), cyl(rs, t0, ZC - 0.6)], 1)
        wall.quad([cyl(rs, t0, ZC - 0.6), cyl(rs, t1, ZC - 0.6), cyl(ra, t1, ZC - 0.6), cyl(ra, t0, ZC - 0.6)], 3)
        ri = rs - 0.6
        wall.quad([cyl(ri, t0, ZP - 1), cyl(ri, t1, ZP - 1), cyl(ri, t1, ZE), cyl(ri, t0, ZE)], 2)
    wall.done(recalc=False)
    R_IN = rl(ZC) - 1.3 - 3.2 - 0.6

    # --- фермы под кровлей, прогоны, кольцо проёма, прожекторы, экраны
    tr = Mesh('Roof trusses', cR, [M['steel']])
    tk = [I_EAVE, I_EAVE + 2, I_RIDGE, I_RIDGE + 1, I_OC]
    for i in range(N):
        th = i * PITCH; rd = radial(th)
        pts = [cyl(prof_offset(k, -2.0)[0], th, prof_offset(k, -2.0)[1]) for k in tk]
        dax = [rd * prof_normal(k)[0] + UP * prof_normal(k)[1] for k in tk]
        tr.sweep(pts, dax, 0.35, 2.6)
    for k in (I_EAVE + 1, I_EAVE + 3, I_RIDGE, I_RIDGE + 1):
        r, z = prof_offset(k, -3.0)
        tr.sweep([cyl(r, j * PITCH, z) for j in range(N)], [UP] * N, 0.3, 0.3, closed=True)
    tr.done()
    ring = Mesh('Oculus ring', cR, [M['red'], M['flood']])
    ring.sweep([cyl(RO + 0.3, j * PITCH, ZO - 2.6) for j in range(N)], [UP] * N, 1.4, 3.4, 0, closed=True)
    for j in range(N):
        t0, t1 = (j + 0.25) * PITCH, (j + 0.75) * PITCH
        ring.quad([cyl(RO + 1.6, t0, ZO - 4.5), cyl(RO + 1.6, t1, ZO - 4.5), cyl(RO + 2.6, t1, ZO - 4.2), cyl(RO + 2.6, t0, ZO - 4.2)], 1)
    ring.done()
    scr = Mesh('Screens', cR, [M['screen'], M['dark']])
    for sx in (-1, 1):
        x = sx * (RO + 6); z0, z1, hw = ZO - 15, ZO - 6.5, 13
        scr.quad([Vector((x, -hw, z0)), Vector((x, hw, z0)), Vector((x, hw, z1)), Vector((x, -hw, z1))], 0)
        xb = x + sx * 0.6
        scr.quad([Vector((xb, -hw - .5, z0 - .5)), Vector((xb, hw + .5, z0 - .5)), Vector((xb, hw + .5, z1 + .5)), Vector((xb, -hw - .5, z1 + .5))], 1)
    scr.done(recalc=False)

    # --- чаша: бетонное основание, ряды, кресла
    secs, smAt = sectors()
    NBV = 192
    base = Mesh('Bowl concrete', cB, [M['conc'], M['concd'], M['board']])
    rim_max = 0
    for i in range(NBV):
        ua, ub = i / NBV * LEN, (i + 1) / NBV * LEN; da, db = smAt(ua), smAt(ub); ND = 8
        for j in range(ND):
            base.quad([BP(ua, da * j / ND, G(da * j / ND) - 1.2), BP(ub, db * j / ND, G(db * j / ND) - 1.2),
                       BP(ub, db * (j + 1) / ND, G(db * (j + 1) / ND) - 1.2), BP(ua, da * (j + 1) / ND, G(da * (j + 1) / ND) - 1.2)], 0)
        ha, hb = G(da), G(db)
        base.quad([BP(ua, da, ha - 1.2), BP(ub, db, hb - 1.2), BP(ub, db, hb + 3.3), BP(ua, da, ha + 3.3)], 1)     # задняя стена
        pa, pb = BP(ua, da, ha + 3.3), BP(ub, db, hb + 3.3)
        ca = Vector((pa.x, pa.y, 0)).normalized() * R_IN; cb_ = Vector((pb.x, pb.y, 0)).normalized() * R_IN
        base.quad([pa, pb, Vector((cb_.x, cb_.y, pb.z)), Vector((ca.x, ca.y, pa.z))], 1)                            # перекрытие до стены
        base.quad([BP(ua, 0.35, -1.2), BP(ub, 0.35, -1.2), BP(ub, 0.35, 1.0), BP(ua, 0.35, 1.0)], 2)               # борт у поля
        rim_max = max(rim_max, math.hypot(pa.x, pa.y));
    base.done(smooth=False, recalc=False)

    rows = Mesh('Bowl rows', cB, [M['conc']]); seats = Mesh('Seats', cB, [M['seat']], uv=True)
    ROW = P['ROW']; nrows = 0; top_h = 0
    for o in secs:
        ua, ub, d0 = o['ua'], o['ub'], o['d0']; rn = max(1, int((o['d1'] - d0) / ROW))
        nu = max(1, math.ceil((ub - ua) / 5.0))
        rows.quad([BP(ua, d0, G(d0) - 1.2), BP(ub, d0, G(d0) - 1.2), BP(ub, d0, G(d0)), BP(ua, d0, G(d0))])
        for k in range(rn):
            da = d0 + k * ROW; db = da + ROW; za, zb = G(da), G(db); nrows += 1; top_h = max(top_h, zb)
            for i in range(nu):
                u0, u1 = ua + (ub - ua) * i / nu, ua + (ub - ua) * (i + 1) / nu
                rows.quad([BP(u0, da, za), BP(u1, da, za), BP(u1, db, za), BP(u0, db, za)])
                rows.quad([BP(u0, db, za), BP(u1, db, za), BP(u1, db, zb), BP(u0, db, zb)])
                s0, s1, sh = da + 0.40, da + 0.70, 0.80
                c0, c1 = (u0 - ua) / 0.52, (u1 - ua) / 0.52
                seats.quad([BP(u0, s0, za + 0.05), BP(u1, s0, za + 0.05), BP(u1, s0, za + sh), BP(u0, s0, za + sh)], 0, [(c0, 0), (c1, 0), (c1, 1), (c0, 1)])
                seats.quad([BP(u0, s0, za + sh), BP(u1, s0, za + sh), BP(u1, s1, za + sh), BP(u0, s1, za + sh)], 0, [(c0, .55), (c1, .55), (c1, .9), (c0, .9)])
                seats.quad([BP(u0, s1, za + 0.05), BP(u1, s1, za + 0.05), BP(u1, s1, za + sh), BP(u0, s1, za + sh)], 0, [(c0, 0), (c1, 0), (c1, 1), (c0, 1)])
        # боковые щёки сектора
        dT = d0 + rn * ROW
        for u in (ua, ub):
            rows.quad([BP(u, d0, G(d0) - 1.2), BP(u, dT, G(dT) - 1.2), BP(u, dT, G(dT)), BP(u, d0, G(d0))])
    rows.done(recalc=False); seats.done(recalc=False)

    # --- поле
    pitch = Mesh('Pitch', cF, [M['grass'], M['apron']], uv=True)
    ap = [BP(i / 96 * LEN, 0.36, 0) for i in range(96)]
    vs = [pitch.bm.verts.new(p) for p in ap]; f = pitch.bm.faces.new(vs); f.material_index = 1
    hw, hh = 55.5, 37.0; z = ZP + 0.03
    pitch.quad([Vector((-hw, -hh, z)), Vector((hw, -hh, z)), Vector((hw, hh, z)), Vector((-hw, hh, z))], 0, [(0, 0), (1, 0), (1, 1), (0, 1)])
    pitch.done(recalc=False)

    # --- концерт: сцена у восточной трибуны (как пресет EAST на сайте), танцпол, пульт, экраны
    # три объекта, чтобы на сайте их можно было включать по отдельности: покрытие поля, сцена у восточной трибуны, зрители на поле
    cf = Mesh('Concert floor', cC, [M['floor']])
    f = cf.bm.faces.new([cf.bm.verts.new(BP(i / 96 * LEN, 0.36, 0.05)) for i in range(96)]); f.material_index = 0
    cf.done(recalc=False)
    cc = Mesh('Concert stage east', cC, [M['stage'], M['floor'], M['crowd'], M['sscreen'], M['beam'], M['barrier'], M['amber'], M['flood']], uv=True)
    fcr = Mesh('Floor crowd', cC, [M['stage'], M['crowd']], uv=True)
    z0 = ZP
    SX0, SX1, SY = 33.0, 51.5, 31.5; DK = z0 + 2.4; TOP = z0 + 24.5
    cc.box(SX0, SX1, -SY, SY, z0, DK, 0)                                   # помост
    cc.box(19.0, SX0, -2.5, 2.5, z0, DK - 0.2, 0)                          # подиум в зал
    cc.box(SX0 - 0.08, SX0, -SY, SY, DK - 0.35, DK, 6)                     # светящаяся кромка сцены
    cc.box(18.92, 19.0, -2.5, 2.5, DK - 0.5, DK - 0.2, 6)
    for tx, ty in ((34.0, -30.6), (34.0, 30.6), (50.6, -30.6), (50.6, 30.6), (50.6, -10.5), (50.6, 10.5)):
        cc.box(tx - 0.7, tx + 0.7, ty - 0.7, ty + 0.7, DK, TOP - 2, 0)     # опоры
    cc.box(SX0 - 1.5, SX1, -SY - 1, SY + 1, TOP - 2, TOP, 0)               # крыша сцены
    cc.quad([Vector((50.0, 20, z0 + 4.2)), Vector((50.0, -20, z0 + 4.2)), Vector((50.0, -20, TOP - 2.6)), Vector((50.0, 20, TOP - 2.6))], 3, [(0, 0), (1, 0), (1, 1), (0, 1)])
    for sg in (-1, 1):                                                     # боковые экраны и звук
        ya, yb = sg * 21.5, sg * 30.0
        cc.quad([Vector((36.0, max(ya, yb), z0 + 6)), Vector((36.0, min(ya, yb), z0 + 6)), Vector((36.0, min(ya, yb), TOP - 3)), Vector((36.0, max(ya, yb), TOP - 3))], 3,
                [(.1, 0), (.45, 0), (.45, 1), (.1, 1)] if sg < 0 else [(.55, 0), (.9, 0), (.9, 1), (.55, 1)])
        cc.box(33.2, 35.2, sg * 32.6 - 1.1, sg * 32.6 + 1.1, z0 + 12, TOP - 2.2, 0)
    cc.box(29.4, 29.7, -33, -2.6, z0, z0 + 1.25, 5); cc.box(29.4, 29.7, 2.6, 33, z0, z0 + 1.25, 5)     # барьер у сцены
    cc.box(-0.2, 0.2, -33, 33, z0, z0 + 1.15, 5)                                                        # граница зон
    cc.box(-12.0, -4.0, -4.0, 4.0, z0, z0 + 1.0, 0); cc.box(-12.2, -3.8, -4.2, 4.2, z0 + 4.6, z0 + 5.0, 0)  # пульт звукорежиссёра
    for px_, py_ in ((-11.8, -3.8), (-11.8, 3.8), (-4.2, -3.8), (-4.2, 3.8)): cc.box(px_ - .15, px_ + .15, py_ - .15, py_ + .15, z0 + 1, z0 + 4.6, 5)
    HZ = z0 + 1.66                                                         # зрители на поле: плоскость на высоте голов
    def carpet(x0, x1, y0, y1):
        fcr.quad([Vector((x0, y0, HZ)), Vector((x1, y0, HZ)), Vector((x1, y1, HZ)), Vector((x0, y1, HZ))], 1, [(x0 / 14, y0 / 14), (x1 / 14, y0 / 14), (x1 / 14, y1 / 14), (x0 / 14, y1 / 14)])
        for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
            fcr.quad([Vector((a[0], a[1], z0 + 0.1)), Vector((b[0], b[1], z0 + 0.1)), Vector((b[0], b[1], HZ)), Vector((a[0], a[1], HZ))], 0)
    carpet(-50.5, -13.0, -32, 32); carpet(-13.0, -3.0, -32, -5); carpet(-13.0, -3.0, 5, 32); carpet(-3.0, -1.0, -32, 32)   # общий танцпол
    carpet(1.0, 28.6, -32, -3.4); carpet(1.0, 28.6, 3.4, 32); carpet(1.0, 18.2, -3.4, 3.4)                               # фан-зоны у сцены
    for k in range(10):                                                    # лучи и приборы на крыше сцены
        y = -27 + k * 6.0; src = Vector((SX0 - 1.2, y, TOP - 2.2)); tgt = Vector((-18 - 22 * ((k * 7) % 5) / 4, y * 1.5 + ((k * 3) % 4 - 1.5) * 6, z0 + 2))
        side = Vector((0, 3.2, 0)); upv = Vector((0, 0, 3.2))
        for off in (side, upv):
            cc.bm.faces.new([cc.bm.verts.new(src), cc.bm.verts.new(tgt + off), cc.bm.verts.new(tgt - off)]).material_index = 4
        cc.box(src.x - .3, src.x + .3, y - .3, y + .3, TOP - 2.7, TOP - 2.1, 7)
    cc.done(recalc=False); fcr.done(recalc=False)
    wl = bpy.data.lights.new('Concert wash', 'AREA'); wl.size = 70; wl.energy = 0.0; wl.color = (0.55, 0.62, 1.0)
    wo = bpy.data.objects.new('Concert wash', wl); cC.objects.link(wo); wo.location = (-10, 0, z0 + 44)

    # --- терраса, стилобат, земля, площадь перед входом (с юга)
    site = Mesh('Site', cS, [M['pave'], M['conc'], M['ground'], M['concd']], uv=True)
    RT, ZG, NS = 160.0, -P['PODIUM'], 144
    for i in range(NS):
        t0, t1 = i / NS * 2 * math.pi, (i + 1) / NS * 2 * math.pi
        a, b, c, d_ = cyl(R_IN, t0, 0), cyl(R_IN, t1, 0), cyl(RT, t1, 0), cyl(RT, t0, 0)
        site.quad([a, b, c, d_], 0, [(p.x / 8, p.y / 8) for p in (a, b, c, d_)])
        front = min(t0, 2 * math.pi - t1) < math.radians(38)         # сектор главного входа: площадь на уровне террасы
        if front:
            e, g = cyl(330, t1, 0), cyl(330, t0, 0)
            site.quad([d_, c, e, g], 0, [(p.x / 8, p.y / 8) for p in (d_, c, e, g)])
        else:
            site.quad([cyl(RT, t0, ZG), cyl(RT, t1, ZG), cyl(RT, t1, 0), cyl(RT, t0, 0)], 1)
            site.quad([cyl(RT + 0.05, t0, ZG + 4.0), cyl(RT + 0.05, t1, ZG + 4.0), cyl(RT + 0.05, t1, ZG + 5.6), cyl(RT + 0.05, t0, ZG + 5.6)], 3)
            site.quad([cyl(RT, t0, 0), cyl(RT, t1, 0), cyl(RT, t1, 1.1), cyl(RT, t0, 1.1)], 1)
    for sg in (-1, 1):                                                 # боковые стенки площади
        t = sg * math.radians(37.5)
        site.quad([cyl(RT, t, ZG), cyl(330, t, ZG), cyl(330, t, 0), cyl(RT, t, 0)], 1)
    G_ = 520.0
    site.quad([Vector((-G_, -G_, ZG)), Vector((G_, -G_, ZG)), Vector((G_, G_, ZG)), Vector((-G_, G_, ZG))], 2)
    site.done(recalc=False)

    # --- вывеска над главным входом: простая надпись стандартным шрифтом (логотип Арены не воспроизводится)
    try:
        cu = bpy.data.curves.new('SignText', 'FONT'); cu.body = 'BISHKEK ARENA'; cu.size = 9.5; cu.extrude = 0.5; cu.align_x = 'CENTER'
        tmp = bpy.data.objects.new('SignTmp', cu); cE.objects.link(tmp)
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(tmp, do_unlink=True)
        Rs = RL + 1.6
        for v in me.vertices:
            ph = v.co.x / Rs; rr = Rs + v.co.z; v.co = Vector((rr * math.sin(ph), -rr * math.cos(ph), 12.0 + v.co.y))
        me.name = 'Sign'; me.materials.append(M['sign']); so = bpy.data.objects.new('Sign', me); cE.objects.link(so)
    except Exception as ex:
        print('sign skipped:', ex)

    # --- свет, небо, камеры
    sun = bpy.data.lights.new('Sun', 'SUN'); sun.energy = 4.0; sun.angle = math.radians(2)
    so_ = bpy.data.objects.new('Sun', sun); cS.objects.link(so_); so_.rotation_euler = (math.radians(58), 0, math.radians(35))
    w = bpy.data.worlds.new('Sky') if not bpy.data.worlds.get('Sky') else bpy.data.worlds['Sky']; w.use_nodes = True; sc.world = w
    bg = w.node_tree.nodes.get('Background'); bg.inputs[0].default_value = (0.55, 0.70, 0.95, 1); bg.inputs[1].default_value = 1.0

    def cam(name, loc, target, lens=35):
        c = bpy.data.cameras.new(name); c.lens = lens; c.clip_start = 0.5; c.clip_end = 5000
        o = bpy.data.objects.new(name, c); cS.objects.link(o); o.location = loc
        d = Vector(target) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return o
    cam('Cam aerial', (-70, -335, 78), (0, -15, 20), 30)
    cam('Cam top', (15, -175, 300), (0, 0, 34), 27)
    cam('Cam side', (212, -62, -4), (128, -70, 20), 26)
    cam('Cam front', (0, -300, 30), (0, 0, 24), 26)
    cam('Cam close', (60, -215, 62), (20, -128, 30), 40)
    cam('Cam inside', (0, -88, ZP + G(45) + 3.2), (0, 25, ZP + 3), 17)
    cam('Cam pitch', (30, -20, ZP + 1.7), (-60, 40, ZP + 24), 16)
    cam('Cam concert', (-92, -8, ZP + G(36) + 2.6), (40, 0, ZP + 3), 21)
    cam('Cam concert high', (-62, -92, ZP + 40), (34, 6, ZP + 6), 20)
    cF.hide_render = True; cF.hide_viewport = True
    sc.camera = bpy.data.objects['Cam aerial']

    tris = sum(len(p.vertices) - 2 for ob in bpy.data.objects if ob.type == 'MESH' for p in ob.data.polygons)
    info = dict(ribs=N, pitch_m=round(2 * math.pi * P['R'] / N, 2), slope_deg=round(math.degrees(ALPHA), 1),
                ridge_top_above_ground=round(ZR + 0.8 + P['PODIUM'], 1), eave_z=round(PROF[I_EAVE][1], 1), oculus_z=round(ZO, 1),
                sectors=len(secs), rows=nrows, bowl_top_z=round(ZP + top_h, 1), bowl_rim_r=round(rim_max, 1),
                roof_clear_m=round(roof_z(rim_max) - 3.3 - (ZP + top_h), 1), tris=tris)
    print('ARENA', info)
    return info

INFO = build()
