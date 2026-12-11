"""Build the Itinera wordmark from a typeface: dotless letters, softened corners, orange dot/ring/arc."""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from glyphs import word
from fontTools.pens.basePen import BasePen
from shapely.geometry import Polygon
from shapely.ops import unary_union

class Flat(BasePen):
    def __init__(s): super().__init__(None); s.rings = []; s.cur = []
    def _moveTo(s, p): s.cur = [p]
    def _lineTo(s, p): s.cur.append(p)
    def _curveToOne(s, a, b, c):
        p0 = s.cur[-1]
        for i in range(1, 17):
            t = i / 16; u = 1 - t
            s.cur.append((u**3*p0[0]+3*u*u*t*a[0]+3*u*t*t*b[0]+t**3*c[0], u**3*p0[1]+3*u*u*t*a[1]+3*u*t*t*b[1]+t**3*c[1]))
    def _qCurveToOne(s, a, b):
        p0 = s.cur[-1]
        for i in range(1, 13):
            t = i / 12; u = 1 - t
            s.cur.append((u*u*p0[0]+2*u*t*a[0]+t*t*b[0], u*u*p0[1]+2*u*t*a[1]+t*t*b[1]))
    def _closePath(s):
        if len(s.cur) > 2: s.rings.append(s.cur)
        s.cur = []
    _endPath = _closePath

def glyph_shape(cs, dx):
    pen = Flat()
    for c in cs:
        for op, a in c: getattr(pen, op)(*a)
    geom = None
    for r in pen.rings:
        p = Polygon([(x + dx, y) for x, y in r]).buffer(0)
        geom = p if geom is None else geom.symmetric_difference(p)
    return geom

def soften(g, r):
    g = g.buffer(-r, join_style=1).buffer(r, join_style=1)   # round outer corners
    return g.buffer(r, join_style=1).buffer(-r, join_style=1)  # round inner corners

def path_d(g, H):
    polys = getattr(g, 'geoms', [g]); out = []
    for p in polys:
        p = p.simplify(0.25)
        for ring in [p.exterior, *p.interiors]:
            pts = list(ring.coords)[:-1]
            out.append('M' + 'L'.join(f'{x:.1f} {H - y:.1f}' for x, y in pts) + 'Z')
    return ''.join(out)

def build(font, track=0.0, soft=0.045):
    w, adv, upm, xh = word(font)
    shapes = []; x = 0; stems = []
    for i, (ch, dx, cs) in enumerate(w):
        g = glyph_shape(cs, dx + i * track * upm)
        shapes.append(g)
        if ch == 'i': stems.append(g.bounds)
    stem_w = stems[0][2] - stems[0][0]
    letters = soften(unary_union(shapes), stem_w * soft * 2.2)
    # Orange route, proportions from the approved Nano Banana original
    dot_r = 0.67 * stem_w; ring_ro = 0.745 * stem_w; ring_sw = 0.30 * stem_w
    gap = 0.52 * stem_w
    c1 = ((stems[0][0] + stems[0][2]) / 2, stems[0][3] + gap + dot_r)
    c2 = ((stems[1][0] + stems[1][2]) / 2, stems[1][3] + gap + dot_r)
    minx, miny, maxx, maxy = letters.bounds
    H = c1[1] + 4.4 * stem_w  # canvas height in font units (room for arc)
    cx = (c1[0] + c2[0]) / 2; R = (c2[0] - c1[0]) / 2 * 0.957
    a0, a1 = math.radians(156.5), math.radians(23.5)
    arc_sw = 0.20 * stem_w
    p0 = (cx + R * math.cos(a0), H - (c1[1] + R * math.sin(a0)))
    p1 = (cx + R * math.cos(a1), H - (c1[1] + R * math.sin(a1)))
    L = R * (a0 - a1); n = 7; dash = L * 0.444 / n * 1.0
    gapd = (L - n * dash) / (n - 1)
    top = H - (c1[1] + R) - arc_sw / 2
    pad = 0.02 * stem_w
    left = min(minx, c1[0] - dot_r); right = max(maxx, c2[0] + ring_ro)
    vb = (left - pad, top - pad, right - left + 2 * pad, (H - miny) - top + 2 * pad)
    return dict(letters=path_d(letters, H), dot=(c1[0], H - c1[1], dot_r),
                ring=(c2[0], H - c2[1], ring_ro - ring_sw / 2, ring_sw),
                arc=f'M{p0[0]:.1f} {p0[1]:.1f}A{R:.1f} {R:.1f} 0 0 1 {p1[0]:.1f} {p1[1]:.1f}',
                arc_sw=arc_sw, dash=(dash, gapd), vb=vb)

def svg(m, n='#1E3A8A', o='#EA580C', title='Itinera'):
    vb = ' '.join(f'{v:.1f}' for v in m['vb'])
    dx, dy, dr = m['dot']; rx, ry, rr, rs = m['ring']
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-labelledby="t"><title id="t">{title}</title>\n'
            f'  <path fill="{n}" fill-rule="evenodd" d="{m["letters"]}"/>\n'
            f'  <circle cx="{dx:.1f}" cy="{dy:.1f}" r="{dr:.1f}" fill="{o}"/>\n'
            f'  <circle cx="{rx:.1f}" cy="{ry:.1f}" r="{rr:.1f}" fill="none" stroke="{o}" stroke-width="{rs:.1f}"/>\n'
            f'  <path d="{m["arc"]}" fill="none" stroke="{o}" stroke-width="{m["arc_sw"]:.1f}" stroke-linecap="round" stroke-dasharray="{m["dash"][0]:.1f} {m["dash"][1]:.2f}"/>\n</svg>\n')

if __name__ == '__main__':
    font, out = sys.argv[1], sys.argv[2]
    track = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
    soft = float(sys.argv[4]) if len(sys.argv) > 4 else 0.045
    open(out, 'w').write(svg(build(font, track, soft)))
    print(out, os.path.getsize(out))
