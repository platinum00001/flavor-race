"""Water Street map: a from-scratch illustrated map of the Woods Hole village core for Flavor Race.
Geography from OpenStreetMap (tools/osm.json, tools/osm_bld.json) projected exactly like the Classic map
(EPSG:26986, same constants), then cropped + scaled: ws = ((classic_x - X0) * F, (classic_y - Y0) * F).
Water, land, streets, context buildings, docks, drawbridge, boats, labels: drawn in code (cairo).
Restaurant portraits + ferry + Nobska: generated ink & gouache sprites (assets/maps/water-street/buildings)."""
import json, math, os, random, sys
import numpy as np, cairocffi as cairo
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from pyproj import Transformer
Image.MAX_IMAGE_PIXELS = None
random.seed(7); rng = np.random.default_rng(7)
T = Transformer.from_crs(4326, 26986, always_xy=True)
IN = 300; MX = 1.8*IN; MY = 1.2*IN; MW = 13.4*IN; FX0 = 268400.0; FW = 1850.0; K = MW/FW; FY1 = 809077.0
X0, Y0, X1, Y1, F = 1040, 560, 1360, 1000, 4          # classic-space frame, base scale
W, H = (X1-X0)*F, (Y1-Y0)*F                            # 1280 x 1760 base
R = 2                                                  # full-res = 2x base (2560 x 3520)
OUT = 'assets/maps/water-street'; BD = OUT + '/buildings'
def cp(lon, lat):
    x, y = T.transform(lon, lat); return ((MX+(x-FX0)*K)*0.5, (MY+(FY1-y)*K)*0.5)
def b(p): return ((p[0]-X0)*F, (p[1]-Y0)*F)
def geo(e): return [b(cp(q['lon'], q['lat'])) for q in e.get('geometry', [])]
PXM = F*K*0.5                                          # base px per metre
o = json.load(open('tools/osm.json'))['elements']; ob = json.load(open('tools/osm_bld.json'))['elements']

# ---------- sprites (restaurant portraits) ----------
SPR = {  # key: file, centre x, centre y, width (base px), plate label
 'T1': ('T1_syren', 650, 468, 340, 'Syren Harbour'),
 'T4': ('T4_kidd', 368, 350, 240, 'The Captain Kidd'),
 'B3': ('B3_shuckers', 140, 196, 232, 'Shuckers'),
 'B1': ('B1_market', 604, 188, 176, 'Woods Hole Market'),
 'T3': ('T3_wsk', 652, 812, 190, 'Water Street Kitchen'),
 'B2': ('B2_landfall', 548, 1024, 252, 'Landfall'),
 'L3': ('L3_coffee', 880, 858, 158, 'Coffee Obsession'),
 'B4': ('B4_quicks', 872, 1032, 236, 'Quicks Hole Taqueria'),
 'L4': ('L4_villatte', 806, 1196, 148, 'Maison Villatte'),
 'B5': ('B5_leeside', 1000, 1262, 172, 'Quahog Republic Leeside'),
 'T2': ('T2_pie', 1118, 1072, 232, 'Pie in the Sky'),
}
spr = {}
for k, (f, cx, cy, w, lab) in SPR.items():
    im = Image.open(f'{BD}/{f}.png'); h = w*im.height/im.width
    spr[k] = dict(im=im, cx=cx, cy=cy, w=w, h=h, x=cx-w/2, y=cy-h/2, lab=lab)
def in_spr(x, y, pad=0):
    return any(s['x']-pad < x < s['x']+s['w']+pad and s['y']-pad < y < s['y']+s['h']+pad for s in spr.values())
FERRY = dict(f='s_ferry', cx=250, cy=1452, w=430); NOB = dict(cx=1112, cy=1520, r=118)

# ---------- water mask (full res) ----------
FW_, FH_ = W*R, H*R
m = Image.new('L', (FW_, FH_), 0); d = ImageDraw.Draw(m)
coast = []
for e in o:
    t = e.get('tags', {})
    if t.get('natural') == 'coastline':
        g = [(x*R, y*R) for x, y in geo(e)]; coast.append(g); d.line(g, fill=255, width=5)
ImageDraw.floodfill(m, (150*R, 1300*R), 128)
for e in o:
    t = e.get('tags', {})
    if t.get('natural') == 'water':
        g = [(x*R, y*R) for x, y in geo(e)]
        if len(g) > 2: d.polygon(g, fill=128)
wm = np.asarray(m) == 128
wm = ndimage.binary_closing(wm, iterations=3)
wm = np.asarray(Image.fromarray((wm*255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))) > 127
dist_land = ndimage.distance_transform_edt(wm)        # px from shore, inside water
dist_water = ndimage.distance_transform_edt(~wm)

# ---------- raster base: land + water gouache ----------
def noise(scale, sm):
    n = rng.random((FH_//scale+2, FW_//scale+2)); n = ndimage.gaussian_filter(n, sm)
    n = (n-n.min())/(n.max()-n.min()+1e-9)
    return np.asarray(Image.fromarray((n*255).astype('uint8')).resize((FW_, FH_), Image.BICUBIC)).astype(float)/255
n1, n2, n3 = noise(16, 2.2), noise(4, 1.0), noise(2, .6)
land_a = np.array([243, 233, 205.]); land_b = np.array([222, 228, 182.])     # cream -> pale meadow
lam = np.clip((n1-.42)*2.2, 0, 1)[..., None]
land = land_a*(1-lam) + land_b*lam
shallow = np.array([150, 212, 214.]); deep = np.array([58, 140, 178.])
dd = np.clip(dist_land/(160*R), 0, 1)[..., None]**.8
water = shallow*(1-dd) + deep*dd
water += ((n2-.5)*18)[..., None]
img = np.where(wm[..., None], water, land)
foam = (dist_land > 0) & (dist_land < 9*R)
img[foam] = img[foam]*.55 + np.array([236, 246, 240.])*.45
sand = (dist_water > 0) & (dist_water < 7*R)
img[sand] = img[sand]*.5 + np.array([233, 212, 160.])*.5
img *= (0.93 + 0.07*n3)[..., None]                  # paper / gouache grain
base = Image.fromarray(np.clip(img, 0, 255).astype('uint8'), 'RGB').convert('RGBA')

# ---------- cairo vector layer ----------
def to_surface(pil):
    a = np.asarray(pil.convert('RGBA')).astype(np.uint16)
    al = a[..., 3:4]; pre = (a[..., :3]*al//255).astype(np.uint8)
    bgra = np.dstack([pre[..., 2], pre[..., 1], pre[..., 0], a[..., 3].astype(np.uint8)])
    buf = bytearray(bgra.tobytes())
    return cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, pil.width, pil.height, pil.width*4), buf
surf, _keep = to_surface(base)
c = cairo.Context(surf); c.scale(R, R)
INK = (0.17, 0.2, 0.24)
def rgb(h, a=1):
    h = h.lstrip('#'); h = ''.join(ch*2 for ch in h) if len(h) == 3 else h; return tuple(int(h[i:i+2], 16)/255 for i in (0, 2, 4)) + (a,)
def poly(pts, close=False):
    c.new_path(); c.move_to(*pts[0])
    for p in pts[1:]: c.line_to(*p)
    if close: c.close_path()
# shoreline ink
ink = ndimage.binary_dilation(wm, iterations=2) & ~wm
inkimg = np.zeros((FH_, FW_, 4), np.uint8); inkimg[ink] = (44, 74, 92, 255)
s2, _k2 = to_surface(Image.fromarray(inkimg, 'RGBA').filter(ImageFilter.GaussianBlur(.7)))
c.save(); c.scale(1/R, 1/R); c.set_source_surface(s2, 0, 0); c.paint(); c.restore()
# wave ticks in open water
for _ in range(900):
    x, y = random.uniform(0, W), random.uniform(0, H)
    xi, yi = int(x*R), int(y*R)
    if not (0 <= xi < FW_ and 0 <= yi < FH_) or dist_land[yi, xi] < 26*R or in_spr(x, y, 10): continue
    if abs(x-FERRY['cx']) < 240 and abs(y-FERRY['cy']) < 140: continue
    c.new_path(); s = random.uniform(5, 9); c.move_to(x-s, y); c.curve_to(x-s/2, y-s*.6, x, y-s*.6, x+s/2, y)
    c.set_source_rgba(1, 1, 1, .55); c.set_line_width(1.6); c.stroke()

# ---------- roads ----------
RW = {'trunk': 30, 'secondary': 28, 'tertiary': 28, 'residential': 21, 'unclassified': 19, 'service': 11, 'track': 8}
ways = [e for e in o if 'highway' in e.get('tags', {})]
def road_pass(casing):
    for e in ways:
        t = e['tags']; hw = t['highway']; g = geo(e)
        if hw not in RW or len(g) < 2: continue
        w = RW[hw]
        if t.get('name') == 'SSA Parking Lot': w = 13
        poly(g); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
        if casing: c.set_source_rgba(*rgb('#6d5a45')); c.set_line_width(w+4)
        else: c.set_source_rgba(*rgb('#fbf5e6' if w > 15 else '#f4ead3')); c.set_line_width(w)
        c.stroke()
road_pass(True); road_pass(False)
for e in ways:                                         # centre dashes on the main roads
    t = e['tags']
    if t['highway'] in ('trunk', 'tertiary', 'secondary'):
        poly(geo(e)); c.set_source_rgba(*rgb('#e3b85a', .9)); c.set_line_width(1.6); c.set_dash([9, 9]); c.stroke(); c.set_dash([])
for e in ways:                                         # footpaths
    t = e['tags']
    if t['highway'] in ('footway', 'path', 'steps') and len(geo(e)) > 1 and t.get('bridge') != 'movable':
        poly(geo(e)); c.set_source_rgba(*rgb('#9a7b55', .85)); c.set_line_width(2.4); c.set_dash([5, 4]); c.stroke(); c.set_dash([])
# Shining Sea Bikeway (old NYNH&H rail bed + cycleway)
bike = [geo(e) for e in o if e.get('tags', {}).get('railway') == 'abandoned' or e.get('tags', {}).get('highway') == 'cycleway']
for g in bike:
    poly(g); c.set_source_rgba(*rgb('#2f8a57', .95)); c.set_line_width(4.5); c.set_dash([12, 7]); c.stroke(); c.set_dash([])

# ---------- docks / piers ----------
for e in ob:
    t = e.get('tags', {})
    if t.get('man_made') not in ('pier', 'breakwater'): continue
    g = geo(e)
    if len(g) < 2: continue
    closed = len(g) > 3 and g[0] == g[-1]
    col = '#a7a39a' if t['man_made'] == 'breakwater' else '#c49a63'
    if closed:
        poly(g, True); c.set_source_rgba(*rgb('#000000', .18)); c.save(); c.translate(3, 3); c.fill(); c.restore()
        poly(g, True); c.set_source_rgba(*rgb(col)); c.fill_preserve(); c.set_source_rgba(*INK, .9); c.set_line_width(1.6); c.stroke()
    else:
        poly(g); c.set_line_cap(cairo.LINE_CAP_BUTT); c.set_source_rgba(*INK, .9); c.set_line_width(9.5); c.stroke()
        poly(g); c.set_source_rgba(*rgb(col)); c.set_line_width(6.5); c.stroke()
        poly(g); c.set_source_rgba(*rgb('#7b5a35', .7)); c.set_line_width(6.5); c.set_dash([1.2, 4]); c.stroke(); c.set_dash([])

# ---------- context buildings (OSM footprints, 3/4 extruded) ----------
ROOF = ['#8e98a3', '#a3655a', '#7d8a8f', '#b9875c', '#6f7d86', '#9c7a63']
blds = []
for e in ob:
    t = e.get('tags', {})
    if 'building' not in t: continue
    g = geo(e)
    if len(g) < 4: continue
    cx = sum(p[0] for p in g)/len(g); cy = sum(p[1] for p in g)/len(g)
    if not (-60 < cx < W+60 and -60 < cy < H+60) or in_spr(cx, cy, 6): continue
    if abs(cx-FERRY['cx']) < 215 and abs(cy-FERRY['cy']) < 120: continue
    if math.hypot(cx-NOB['cx'], cy-NOB['cy']) < NOB['r']+40: continue
    blds.append((cy, g, t))
blds.sort(key=lambda z: z[0])
for i, (cy, g, t) in enumerate(blds):
    nm = t.get('name', ''); brick = ('MBL' in nm or 'WHOI' in nm or t.get('building') == 'university')
    roof = '#b0584a' if brick and i % 3 else ROOF[i % len(ROOF)]
    wall = '#c98f78' if brick else '#e9e1cf'
    hgt = 11 if brick else 8
    poly([(x+4, y+4) for x, y in g], True); c.set_source_rgba(0, 0, 0, .16); c.fill()
    for (ax, ay), (bx, by) in zip(g, g[1:]):
        if bx-ax > 0 or True:
            poly([(ax, ay), (bx, by), (bx, by-hgt), (ax, ay-hgt)], True); c.set_source_rgba(*rgb(wall)); c.fill_preserve()
            c.set_source_rgba(*INK, .55); c.set_line_width(.9); c.stroke()
    poly([(x, y-hgt) for x, y in g], True); c.set_source_rgba(*rgb(roof)); c.fill_preserve()
    c.set_source_rgba(*INK, .9); c.set_line_width(1.3); c.stroke()
    # ridge hatch for texture
    xs = [x for x, _ in g]; ys = [y-hgt for _, y in g]
    c.save(); poly([(x, y-hgt) for x, y in g], True); c.clip()
    for hx in np.arange(min(xs), max(xs), 5): c.move_to(hx, min(ys)); c.line_to(hx+8, max(ys))
    c.set_source_rgba(1, 1, 1, .12); c.set_line_width(1); c.stroke(); c.restore()

# ---------- trees ----------
occ = np.zeros((H//6+1, W//6+1), bool)
rd = Image.new('L', (W, H), 0); rdd = ImageDraw.Draw(rd)
for e in ways:
    g = geo(e)
    if len(g) > 1: rdd.line(g, fill=255, width=RW.get(e['tags']['highway'], 4)+10)
for _, g, t in blds: rdd.polygon([(x, y-6) for x, y in g], fill=255); rdd.line(g+[g[0]], fill=255, width=12)
rda = np.asarray(rd) > 0
trees = []
for _ in range(9000):
    x, y = random.uniform(8, W-8), random.uniform(8, H-8)
    xi, yi = int(x), int(y)
    if rda[yi, xi] or wm[yi*R, xi*R] or dist_water[yi*R, xi*R] < 14*R or in_spr(x, y, 18): continue
    if math.hypot(x-NOB['cx'], y-NOB['cy']) < NOB['r']+26: continue
    if (x < 470 and y > 1640): continue
    if n1[yi*R, xi*R] < .38: continue
    if any((x-a)**2+(y-bb)**2 < 15**2 for a, bb, _ in trees[-400:]): continue
    trees.append((x, y, random.uniform(7, 12)))
    if len(trees) > 520: break
trees.sort(key=lambda z: z[1])
for x, y, r in trees:
    c.arc(x+3, y+3, r, 0, 6.3); c.set_source_rgba(0, 0, 0, .15); c.fill()
    c.arc(x, y, r, 0, 6.3); c.set_source_rgba(*rgb(random.choice(['#5f9a55', '#4f8a4c', '#6aa55c', '#56914f']))); c.fill_preserve()
    c.set_source_rgba(*rgb('#2f4f2c', .85)); c.set_line_width(1.1); c.stroke()
    c.arc(x-r*.3, y-r*.35, r*.42, 0, 6.3); c.set_source_rgba(*rgb('#a9cf7a', .55)); c.fill()

# ---------- Eel Pond drawbridge ----------
brg = [geo(e) for e in o if e.get('tags', {}).get('bridge') == 'movable' and e['tags'].get('highway') == 'tertiary']
if brg:
    g = brg[0]; (ax, ay), (bx, by) = g[0], g[-1]
    ang = math.atan2(by-ay, bx-ax); L = math.hypot(bx-ax, by-ay) + 30
    mx_, my_ = (ax+bx)/2, (ay+by)/2
    c.save(); c.translate(mx_, my_); c.rotate(ang)
    c.rectangle(-L/2, -19, L, 38); c.set_source_rgba(*rgb('#8b3a2f')); c.fill_preserve(); c.set_source_rgba(*INK); c.set_line_width(2); c.stroke()
    c.rectangle(-L/2+3, -14, L-6, 28); c.set_source_rgba(*rgb('#d9cdb4')); c.fill()
    for s in (-1, 1):
        c.move_to(-L/2, s*17); c.line_to(L/2, s*17); c.set_source_rgba(1, 1, 1, 1); c.set_line_width(3); c.stroke()
        for q in np.arange(-L/2, L/2, 6): c.move_to(q, s*15); c.line_to(q, s*19)
        c.set_source_rgba(*INK, .8); c.set_line_width(.9); c.stroke()
    c.move_to(0, -19); c.line_to(0, 19); c.set_source_rgba(*INK); c.set_line_width(1.6); c.set_dash([3, 2]); c.stroke(); c.set_dash([])
    # counterweight towers
    for s in (-1, 1):
        c.rectangle(-L/2-8, s*19-(8 if s > 0 else 0)+ (0 if s > 0 else -8) , 14, 16)
    c.set_source_rgba(*rgb('#6a6f73')); c.fill_preserve(); c.set_source_rgba(*INK); c.set_line_width(1.4); c.stroke()
    c.restore()
    BRIDGE = (mx_, my_)
else:
    BRIDGE = (640, 640)

# ---------- moored boats ----------
def sailboat(x, y, s=1, ang=0, sail=True, hull='#ffffff'):
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s)
    c.move_to(-16, 0); c.curve_to(-10, 7, 10, 7, 18, 0); c.curve_to(10, -7, -10, -7, -16, 0)
    c.set_source_rgba(0, 0, 0, .18); c.save(); c.translate(2, 3); c.fill_preserve(); c.restore(); c.new_path()
    c.move_to(-16, 0); c.curve_to(-10, 7, 10, 7, 18, 0); c.curve_to(10, -7, -10, -7, -16, 0)
    c.set_source_rgba(*rgb(hull)); c.fill_preserve(); c.set_source_rgba(*INK); c.set_line_width(1.3); c.stroke()
    if sail:
        c.move_to(0, 0); c.line_to(0, -34); c.set_line_width(1.4); c.stroke()
        c.move_to(1.5, -32); c.line_to(1.5, -3); c.line_to(16, -4); c.close_path()
        c.set_source_rgba(*rgb('#fffaf0')); c.fill_preserve(); c.set_source_rgba(*INK); c.set_line_width(1.1); c.stroke()
    c.restore()
for (x, y, a, sl, hl) in [(860, 120, -.3, 1, '#ffffff'), (960, 210, -.2, 1, '#f3e6c8'), (1010, 80, -.4, 1, '#ffffff'), (790, 300, .1, 0, '#c8323a'),
                          (420, 80, .2, 1, '#ffffff'), (930, 360, -.2, 0, '#2f6f9a'), (1100, 140, -.5, 1, '#ffffff')]:
    if wm[int(y*R), int(x*R)]: sailboat(x, y, 1, a, bool(sl), hl)
for (x, y, a, sl) in [(60, 1330, .1, 1), (330, 1110, -.2, 1), (60, 1010, .3, 0), (400, 1250, .2, 1)]:
    if wm[int(y*R), int(x*R)]: sailboat(x, y, 1.1, a, bool(sl))

# ---------- type ----------
def font(face='Alegreya Sans SC', bold=True, italic=False, size=20):
    c.select_font_face(face, cairo.FONT_SLANT_ITALIC if italic else cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL); c.set_font_size(size)
def halo_text(txt, x, y, col='#1d3b4f', halo='#fbf5e6', hw=4, anchor='c', ang=0, spacing=0):
    c.save(); c.translate(x, y); c.rotate(ang)
    ext = c.text_extents(txt); tw = ext[4] + spacing*(len(txt)-1)
    ox = -tw/2 if anchor == 'c' else 0
    c.new_path(); xx = ox
    for ch in txt:
        c.move_to(xx, 0); c.text_path(ch); xx += c.text_extents(ch)[4] + spacing
    if halo:
        c.set_source_rgba(*rgb(halo, .92)); c.set_line_width(hw); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
    c.set_source_rgba(*rgb(col)); c.fill(); c.restore()
def text_on_path(txt, pts, size=17, col='#5a4632', halo='#fbf5e6', at=.5, spacing=1.5):
    font('Alegreya Sans SC', True, False, size)
    seg = [math.hypot(b_[0]-a[0], b_[1]-a[1]) for a, b_ in zip(pts, pts[1:])]; Ltot = sum(seg)
    widths = [c.text_extents(ch)[4] + spacing for ch in txt]; tw = sum(widths)
    if tw > Ltot*.95: return
    if pts[-1][0] < pts[0][0]: pts = pts[::-1]; seg = seg[::-1]
    s0 = Ltot*at - tw/2
    def pos(s):
        for (a, b_), L in zip(zip(pts, pts[1:]), seg):
            if s <= L: f = s/max(L, 1e-6); return a[0]+(b_[0]-a[0])*f, a[1]+(b_[1]-a[1])*f, math.atan2(b_[1]-a[1], b_[0]-a[0])
            s -= L
        a, b_ = pts[-2], pts[-1]; return b_[0], b_[1], math.atan2(b_[1]-a[1], b_[0]-a[0])
    s = s0
    for ch, w in zip(txt, widths):
        x, y, a = pos(s + w/2)
        c.save(); c.translate(x, y); c.rotate(a); c.move_to(-w/2+spacing/2, size*.34); c.text_path(ch)
        c.set_source_rgba(*rgb(halo, .9)); c.set_line_width(3.2); c.stroke_preserve(); c.set_source_rgba(*rgb(col)); c.fill(); c.restore()
        s += w
def way_pts(name, hw=None):
    best = None
    for e in ways:
        t = e['tags']
        if t.get('name') == name and (hw is None or t['highway'] == hw):
            g = [p for p in geo(e) if -20 < p[0] < W+20 and -20 < p[1] < H+20]
            if len(g) > 1:
                L = sum(math.hypot(q[0]-p[0], q[1]-p[1]) for p, q in zip(g, g[1:]))
                if not best or L > best[0]: best = (L, g)
    return best[1] if best else None
# water names
font('Cormorant Garamond', True, True, 46); halo_text('Eel Pond', 930, 300, '#1f5f7d', None, ang=-.18, spacing=4)
font('Cormorant Garamond', True, True, 48); halo_text('Great Harbor', 220, 1088, '#1f5f7d', None, ang=-.12, spacing=4)
font('Cormorant Garamond', True, True, 18); halo_text('to Vineyard Sound & Martha’s Vineyard', 230, 1128, '#2c6a86', None, ang=-.12, spacing=1)
# institutions (light context)
font('Alegreya Sans SC', True, False, 20)
halo_text('MARINE BIOLOGICAL LABORATORY', 190, 640, '#7a3b30', hw=5, ang=.43, spacing=1.5)
halo_text('WOODS HOLE OCEANOGRAPHIC INSTITUTION', 1040, 560, '#7a3b30', hw=5, ang=.39, spacing=1.2)
# ---------- sprites ----------
def put(pil, x, y, w, shadow=True):
    h = w*pil.height/pil.width
    if shadow:
        c.save(); c.translate(x+w/2+6, y+h*.86); c.scale(w*.46, h*.12); c.arc(0, 0, 1, 0, 6.3); c.restore()
        c.set_source_rgba(0, 0, 0, .18); c.fill()
    sc = w*R/pil.width
    im = pil.resize((max(1, int(pil.width*sc)), max(1, int(pil.height*sc))), Image.LANCZOS)
    s_, buf = to_surface(im)
    c.save(); c.scale(1/R, 1/R); c.set_source_surface(s_, x*R, y*R); c.paint(); c.restore()
fer = Image.open(f'{BD}/s_ferry.png'); put(fer, FERRY['cx']-FERRY['w']/2, FERRY['cy']-FERRY['w']*fer.height/fer.width/2, FERRY['w'])
for k in sorted(spr, key=lambda k: spr[k]['cy']):
    s = spr[k]; put(s['im'], s['x'], s['y'], s['w'])

# ---------- street labels (drawn after portraits so they aren't covered) ----------
def label_at(pts, tw):
    """Pick a path position where the label overlaps the fewest building portraits."""
    seg=[math.hypot(b_[0]-a[0], b_[1]-a[1]) for a,b_ in zip(pts, pts[1:])]; Ltot=sum(seg) or 1
    def pos(s):
        for (a,b_), L in zip(zip(pts, pts[1:]), seg):
            if s<=L:
                f=s/max(L,1e-6); return a[0]+(b_[0]-a[0])*f, a[1]+(b_[1]-a[1])*f
            s-=L
        return pts[-1]
    best, score=0.5, 10**9
    for at in [i/20 for i in range(3,18)]:
        hits=0
        for t in (-0.4,-0.2,0,0.2,0.4):
            s=Ltot*at + tw*t
            if 0<=s<=Ltot:
                x,y=pos(s)
                if in_spr(x,y, 8): hits+=1
        if hits<score: score,best=hits,at
        if hits==0: break
    return best
for nm, at, lab in [('Water Street', .35, 'WATER STREET'), ('Luscombe Avenue', .5, 'LUSCOMBE AVE'), ('Railroad Avenue', .5, 'RAILROAD AVE'),
                    ('School Street', .5, 'SCHOOL ST'), ('Millfield Street', .5, 'MILLFIELD ST'), ('Woods Hole Road', .5, 'WOODS HOLE RD'), ('Albatross Street', .5, 'ALBATROSS ST'),
                    ('Crane Street', .5, 'CRANE ST'), ('Church Street', .5, 'CHURCH ST'), ('Little Harbor Road', .5, 'LITTLE HARBOR RD')]:
    g = way_pts(nm)
    if g: text_on_path(lab, g, 15 if nm != 'Water Street' else 18, at=label_at(g, 160))
# all Water Street pieces get a second label east of the bridge
ws_all = sorted([g for g in ([p for p in geo(e) if 0 < p[0] < W and 0 < p[1] < H] for e in ways if e['tags'].get('name') == 'Water Street') if len(g) > 1],
                key=lambda g: -sum(math.hypot(q[0]-p[0], q[1]-p[1]) for p, q in zip(g, g[1:])))
for g in ws_all[1:2]: text_on_path('WATER STREET', g, 18, at=label_at(g, 180))
# plates under each restaurant
def plate(txt, x, y, size=17, fill='#fbf5e6', edge='#1d3b4f', col='#1d3b4f', bold=True):
    font('Alegreya Sans SC', bold, False, size); e = c.text_extents(txt); w = e[4]+22; h = size+12
    c.new_path(); r = h/2; c.arc(x-w/2+r, y, r, math.pi/2, 3*math.pi/2); c.arc(x+w/2-r, y, r, -math.pi/2, math.pi/2); c.close_path()
    c.set_source_rgba(0, 0, 0, .2); c.save(); c.translate(2, 3); c.fill_preserve(); c.restore()
    c.set_source_rgba(*rgb(fill)); c.fill_preserve(); c.set_source_rgba(*rgb(edge)); c.set_line_width(2); c.stroke()
    c.move_to(x-e[4]/2, y+size*.34); c.set_source_rgba(*rgb(col)); c.show_text(txt); return w, h
PLATE = {}
for k, s in spr.items():
    big = k == 'T1'
    px_, py_ = s['cx'], s['y']+s['h']*.92
    if big: w_, h_ = plate('SYREN HARBOUR · BAR & RESTAURANT', px_, py_, 21, '#c8323a', '#fff', '#fff')
    else: w_, h_ = plate(s['lab'].upper(), px_, py_, 16)
    PLATE[k] = (px_, py_, w_, h_)
w_, h_ = plate('EEL POND DRAWBRIDGE', BRIDGE[0]+150, BRIDGE[1]-6, 15, '#1d3b4f', '#fbf5e6', '#fbf5e6')
plate('STEAMSHIP AUTHORITY · WOODS HOLE TERMINAL', 330, 1610, 16, '#1d3b4f', '#fbf5e6', '#fbf5e6')
font('Alegreya Sans SC', True, False, 14); halo_text('Ferries to Martha\u2019s Vineyard', 330, 1650, '#1d3b4f', hw=4)

# ---------- Shining Sea Bikeway / To Falmouth ----------
bk = max(bike, key=lambda g: len(g)) if bike else None
FAL = (1196, 54)
def arrow_sign(x, y, txt1, txt2, ang=-math.pi/2):
    font('Alegreya Sans SC', True, False, 19); e1 = c.text_extents(txt1); font('Alegreya Sans SC', False, False, 15); e2 = c.text_extents(txt2)
    w = max(e1[4], e2[4])+44; h = 56
    c.new_path(); c.move_to(x-w/2, y-h/2); c.line_to(x+w/2-16, y-h/2); c.line_to(x+w/2, y); c.line_to(x+w/2-16, y+h/2); c.line_to(x-w/2, y+h/2); c.close_path()
    c.set_source_rgba(0, 0, 0, .22); c.save(); c.translate(3, 3); c.fill_preserve(); c.restore()
    c.set_source_rgba(*rgb('#2f8a57')); c.fill_preserve(); c.set_source_rgba(1, 1, 1, 1); c.set_line_width(2.5); c.stroke()
    font('Alegreya Sans SC', True, False, 19); c.move_to(x-w/2+14, y-5); c.set_source_rgba(1, 1, 1, 1); c.show_text(txt1)
    font('Alegreya Sans SC', False, False, 15); c.move_to(x-w/2+14, y+17); c.show_text(txt2)
c.save(); c.translate(1040, 150); arrow_sign(0, 0, 'TO FALMOUTH ↑', 'Cape Island Café · Shining Sea Bikeway'); c.restore()
# ---------- Nobska inset ----------
cx, cy, r = NOB['cx'], NOB['cy'], NOB['r']
c.arc(cx+4, cy+5, r+8, 0, 6.3); c.set_source_rgba(0, 0, 0, .2); c.fill()
c.arc(cx, cy, r+8, 0, 6.3); c.set_source_rgba(*rgb('#1d3b4f')); c.fill()
c.arc(cx, cy, r, 0, 6.3); c.set_source_rgba(*rgb('#bfe3ea')); c.fill()
c.save(); c.arc(cx, cy, r, 0, 6.3); c.clip()
c.rectangle(cx-r, cy+r*.35, 2*r, r); c.set_source_rgba(*rgb('#5ea7c4')); c.fill()
nb = Image.open(f'{BD}/s_nobska.png'); put(nb, cx-r*.78, cy-r*.98, r*1.56, False)
c.restore()
plate('NOBSKA LIGHT · 1.5 MI ↘', cx, cy+r+20, 15, '#fbf5e6', '#1d3b4f', '#1d3b4f')
# ---------- title cartouche + compass + scale ----------
tx, ty = 22, 1688
c.new_path(); c.rectangle(tx, ty, 520, 58); c.set_source_rgba(0, 0, 0, .2); c.save(); c.translate(3, 4); c.fill_preserve(); c.restore()
c.set_source_rgba(*rgb('#fbf5e6')); c.fill_preserve(); c.set_source_rgba(*rgb('#1d3b4f')); c.set_line_width(3); c.stroke()
c.rectangle(tx+5, ty+5, 510, 48); c.set_line_width(1); c.stroke()
font('Cormorant Garamond', True, False, 32); c.move_to(tx+18, ty+38); c.set_source_rgba(*rgb('#c8323a')); c.show_text('Water Street')
font('Alegreya Sans SC', True, False, 15); c.move_to(tx+212, ty+26); c.set_source_rgba(*rgb('#1d3b4f')); c.show_text('WOODS HOLE VILLAGE · FALMOUTH, MA')
font('Alegreya Sans SC', False, False, 13); c.move_to(tx+212, ty+44); c.show_text('Falmouth Flavor Raceway · Leg 1')
# compass
qx, qy = 102, 1248
for i in range(8):
    a = i*math.pi/4 - math.pi/2; L = 52 if i % 2 == 0 else 30
    c.move_to(qx, qy); c.line_to(qx+math.cos(a-.22)*L*.32, qy+math.sin(a-.22)*L*.32); c.line_to(qx+math.cos(a)*L, qy+math.sin(a)*L); c.close_path()
    c.set_source_rgba(*rgb('#c8323a' if i == 0 else '#1d3b4f')); c.fill_preserve(); c.set_source_rgba(*rgb('#fbf5e6')); c.set_line_width(1); c.stroke()
    c.move_to(qx, qy); c.line_to(qx+math.cos(a+.22)*L*.32, qy+math.sin(a+.22)*L*.32); c.line_to(qx+math.cos(a)*L, qy+math.sin(a)*L); c.close_path()
    c.set_source_rgba(*rgb('#fbf5e6')); c.fill_preserve(); c.set_source_rgba(*rgb('#1d3b4f')); c.stroke()
c.arc(qx, qy, 34, 0, 6.3); c.set_source_rgba(*rgb('#1d3b4f')); c.set_line_width(1.5); c.stroke()
font('Cormorant Garamond', True, False, 24); halo_text('N', qx, qy-60, '#c8323a', '#fbf5e6', 4)
# scale bar 50 m
L50 = 50*PXM; sx, sy = 575, 1722
for i in range(2):
    c.rectangle(sx+i*L50/2, sy, L50/2, 8); c.set_source_rgba(*rgb('#1d3b4f' if i == 0 else '#fbf5e6')); c.fill_preserve(); c.set_source_rgba(*rgb('#1d3b4f')); c.set_line_width(1.4); c.stroke()
font('Alegreya Sans SC', True, False, 13); halo_text('0', sx, sy-6, hw=3); halo_text('50 m', sx+L50, sy-6, hw=3); halo_text('25', sx+L50/2, sy-6, hw=3)
# frame
c.rectangle(4, 4, W-8, H-8); c.set_source_rgba(*rgb('#1d3b4f')); c.set_line_width(8); c.stroke()
c.rectangle(13, 13, W-26, H-26); c.set_source_rgba(*rgb('#fbf5e6')); c.set_line_width(2); c.stroke()
font('Alegreya Sans', False, False, 10); c.move_to(W-330, H-20); c.set_source_rgba(*rgb('#1d3b4f', .8)); c.show_text('Streets, shoreline, docks & footprints © OpenStreetMap contributors (ODbL)')
surf.flush()

# ---------- export ----------
a = np.frombuffer(surf.get_data(), np.uint8).reshape(FH_, FW_, 4)
full = Image.fromarray(np.dstack([a[..., 2], a[..., 1], a[..., 0]]), 'RGB')
full.save(f'{OUT}/water-street-map-full.png', optimize=True)
full.resize((W, H), Image.LANCZOS).save(f'{OUT}/water-street-map.jpg', quality=86, optimize=True, progressive=True)
os.makedirs(f'{OUT}/tiles', exist_ok=True)
for f in os.listdir(f'{OUT}/tiles'): os.remove(f'{OUT}/tiles/{f}')
TS = 1024; tiles = []
for r_ in range((FH_+TS-1)//TS):
    for c_ in range((FW_+TS-1)//TS):
        box = (c_*TS, r_*TS, min(FW_, (c_+1)*TS), min(FH_, (r_+1)*TS))
        full.crop(box).save(f'{OUT}/tiles/ws_{r_}_{c_}.jpg', quality=84, optimize=True, progressive=True)
        tiles.append([r_, c_, box[0]/R, box[1]/R, (box[2]-box[0])/R, (box[3]-box[1])/R])
# ---------- game data ----------
t = open('js/mapdata.js').read(); MC = json.loads(t[t.index('{'):t.rindex('}')+1])
nodes = [[round((x-X0)*F, 1), round((y-Y0)*F, 1)] for x, y in MC['nodes']]
pins = {k: [round(s['cx'], 1), round(s['y']+s['h']*.14, 1)] for k, s in spr.items()}
pins['L5'] = [FAL[0], FAL[1]+8]
water = []
for _ in range(20000):
    x, y = random.uniform(30, W-30), random.uniform(30, H-30)
    if wm[int(y*R), int(x*R)] and dist_land[int(y*R), int(x*R)] > 30*R and not in_spr(x, y, 20) and not (abs(x-FERRY['cx']) < 240 and abs(y-FERRY['cy']) < 140):
        water.append([round(x), round(y)])
    if len(water) >= 70: break
ferry_lane = [[60, 1340], [520, 1300]]
data = dict(W=W, H=H, mapRect=[0, 0, W, H], art=f'{OUT}/water-street-map.jpg', tilePath=f'{OUT}/tiles/ws_', tiles=tiles, tileScale=1/R,
            xf=[X0, Y0, F], nodes=nodes, edges=MC['edges'], pins=pins, falmouth=pins['L5'], water=water, ferryLane=ferry_lane, maxZoom=3, zk=0.4, walkK=2.5, ferryY=1000,
            sprites={k: [round(s['x'], 1), round(s['y'], 1), round(s['w'], 1), round(s['h'], 1)] for k, s in spr.items()})
open('js/mapdata_ws.js', 'w').write('/* Water Street map (generated by tools/build_ws.py) */\nwindow.FR_MAP_WS=' + json.dumps(data, separators=(',', ':')) + ';\n')
print('ok', full.size, len(tiles), 'trees', len(trees), 'blds', len(blds), 'water pts', len(water))
