from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen, DecomposingRecordingPen
def contours(gs, g):
    p = DecomposingRecordingPen(gs); gs[g].draw(p); cs = []; cur = []
    for op, a in p.value:
        cur.append((op, a))
        if op in ('closePath', 'endPath'): cs.append(cur); cur = []
    return cs
def ymin(c): return min(pt[1] for op, a in c for pt in a)
def word(path, text='itinera'):
    t = TTFont(path); gs = t.getGlyphSet(); cmap = t.getBestCmap(); xh = t['OS/2'].sxHeight or 500
    x = 0; out = []
    for ch in text:
        g = cmap[ord(ch)]; cs = contours(gs, g)
        if ch == 'i': cs = [c for c in cs if ymin(c) < xh * 0.5]
        out.append((ch, x, cs)); x += gs[g].width
    return out, x, t['head'].unitsPerEm, xh
def d_of(cs, dx=0):
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    pen = SVGPathPen(None); tp = TransformPen(pen, (1, 0, 0, 1, dx, 0))
    for c in cs:
        for op, a in c: getattr(tp, op)(*a)
    return pen.getCommands()
