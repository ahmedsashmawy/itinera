"""Itinera symbol: an i whose dot is a ring; a dashed route emerges from behind the stem,
sweeps up the left and joins the ring's left side, ending inside the ring band.

The route lies on a circle internally tangent to the ring's centre-line circle, so it joins
the ring with no kink. Usage: build_symbol.py <outdir>..."""
import sys, math, argparse

ap = argparse.ArgumentParser(); ap.add_argument('outs', nargs='+')
# route circle fitted to the dashes of the approved Nano Banana symbol (residual 4.5 units)
ap.add_argument('--cx', type=float, default=985.8); ap.add_argument('--cy', type=float, default=1073.2)
ap.add_argument('--radius', type=float, default=474.3)
ap.add_argument('--stub', type=float, default=0.33, help='share of a dash showing where the route leaves the stem')
ap.add_argument('--ring-stub', type=float, default=0.75, help='share of a dash showing before it enters the ring')
a = ap.parse_args()

STEM = dict(x=886.0, y=900.0, w=275.0, h=738.0, rx=40.0)
CR = (1024.0, 600.0)  # ring centre (on the stem axis)

def route(ring_r, ring_sw, dw, C, R, full, vis_gap, v, v_ring):
    """Route on circle (C, R): starts hidden under the stem, leaves its left edge, sweeps up the
    left and ends inside the ring band where it crosses the ring's centre line."""
    dx, dy = CR[0] - C[0], CR[1] - C[1]; D = math.hypot(dx, dy)
    ux, uy = dx / D, dy / D
    aa = (R * R - ring_r * ring_r + D * D) / (2 * D); hh = math.sqrt(R * R - aa * aa)
    mx, my = C[0] + aa * ux, C[1] + aa * uy
    cands = [(mx + hh * uy, my - hh * ux), (mx - hh * uy, my + hh * ux)]
    hx = STEM['x'] + dw + 30                                          # hidden start, under the stem
    H = (hx, C[1] + math.sqrt(R * R - (hx - C[0]) ** 2))
    angH = math.degrees(math.atan2(H[1] - C[1], H[0] - C[0]))
    angs = [math.degrees(math.atan2(p[1] - C[1], p[0] - C[0])) % 360 for p in cands]
    angs = [x if x > angH else x + 360 for x in angs]
    i = min(range(2), key=lambda j: angs[j]); angT = angs[i]; T = cands[i]
    span = angT - angH
    L = R * math.radians(span)
    def at(sl):
        t = math.radians(angH) + sl / R
        return (C[0] + R * math.cos(t), C[1] + R * math.sin(t))
    def arclen_where(test):
        lo, hi = 0.0, L                                               # first s where test(point) flips
        for _ in range(60):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if not test(at(mid)) else (lo, mid)
        return hi
    ex = STEM['x']
    sE = arclen_where(lambda p: p[0] < ex)                            # leaves the stem's left edge
    ro = ring_r + ring_sw / 2
    sO = arclen_where(lambda p: p[0] > STEM['x'] - 400 and p[1] < CR[1] and math.hypot(p[0] - CR[0], p[1] - CR[1]) <= ro)  # reaches the ring's outer edge
    g = vis_gap + dw                                                  # round caps eat dw from the gap
    d = 70.0
    for _ in range(20):                                               # both ends anchored: solve d
        s_f = sO - v_ring * d                                              # final dash: from here into the ring band
        L1 = s_f - g                                                  # dashed part ends here with a dash end
        k = full                                                      # full dashes between the two stubs
        d = (L1 - sE - k * g) / (k + v)
    P = d + g
    first = L1 - k * P - d
    offset = (-first) % P
    n = k + 2
    large = 1 if span > 180 else 0
    q1, qf = at(L1), at(s_f)
    path = f'M{H[0]:.1f} {H[1]:.1f}A{R:.1f} {R:.1f} 0 0 1 {q1[0]:.1f} {q1[1]:.1f}'
    tail = f'M{qf[0]:.1f} {qf[1]:.1f}A{R:.1f} {R:.1f} 0 0 1 {T[0]:.1f} {T[1]:.1f}'
    ey = at(sE)[1]
    left = C[0] - R if angH <= 180 <= angT else min(H[0], T[0])
    top = min(T[1], C[1] - R if angH <= 270 <= angT else 1e9)
    return dict(path=path, tail=tail, dw=dw, dash=(d, g), offset=offset, n=n, left=left, top=top, exit=(ex, ey), T=T)

R1 = route(156.5, 68.0, 44.0, (a.cx, a.cy), a.radius, 7, 46.0, a.stub, a.ring_stub)       # full-size mark
R2 = route(150.0, 86.0, 72.0, (a.cx, a.cy), a.radius, 4, 56.0, a.stub, a.ring_stub)      # favicon (<=48 px): fewer, heavier dashes
RING1 = (156.5, 68.0); RING2 = (150.0, 86.0)

def frame(r, ring):
    ro = ring[0] + ring[1] / 2
    x0 = min(r['left'] - r['dw'] / 2, STEM['x']); x1 = max(CR[0] + ro, STEM['x'] + STEM['w'])
    y0 = min(CR[1] - ro, r['top'] - r['dw'] / 2); y1 = STEM['y'] + STEM['h']
    side = max(x1 - x0, y1 - y0) * 1.08
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return f'{cx - side / 2:.1f} {cy - side / 2:.1f} {side:.1f} {side:.1f}', (cx, cy, side)

def body(r, ring, n_attr, o_attr):
    d, g = r['dash']
    return (f'<path d="{r["path"]}" fill="none" {o_attr} stroke-width="{r["dw"]:g}" stroke-linecap="round" stroke-dasharray="{d:.2f} {g:.2f}" stroke-dashoffset="{r['offset']:.2f}"/>\n  '
            f'<path d="{r["tail"]}" fill="none" {o_attr} stroke-width="{r["dw"]:g}" stroke-linecap="round"/>\n  '
            f'<circle cx="{CR[0]:g}" cy="{CR[1]:g}" r="{ring[0]:g}" fill="none" {o_attr} stroke-width="{ring[1]:g}"/>\n  '
            f'<rect x="{STEM["x"]:g}" y="{STEM["y"]:g}" width="{STEM["w"]:g}" height="{STEM["h"]:g}" rx="{STEM["rx"]:g}" {n_attr}/>')

VB1, F1 = frame(R1, RING1); VB2, F2 = frame(R2, RING2)
THEMES = {'': ('#1E3A8A', '#EA580C'), '-on-dark': ('#F8FAFC', '#FB923C'), '-mono': ('#1E3A8A', '#1E3A8A'), '-white': ('#FFFFFF', '#FFFFFF')}
STYLE = '<style>.n{fill:#1E3A8A}.o{stroke:#EA580C}@media (prefers-color-scheme:dark){.n{fill:#F8FAFC}.o{stroke:#FB923C}}</style>'
for out in a.outs:
    for suf, (n, o) in THEMES.items():
        open(f'{out}/itinera-mark{suf}.svg', 'w').write(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB1}" role="img" aria-labelledby="t"><title id="t">Itinera</title>\n  '
            + body(R1, RING1, f'fill="{n}"', f'stroke="{o}"') + '\n</svg>\n')
    open(f'{out}/itinera-icon.svg', 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB2}">{STYLE}\n  ' + body(R2, RING2, 'class="n"', 'class="o"') + '\n</svg>\n')
    cx, cy, side = F2; T = side / 0.72
    open(f'{out}/itinera-app-icon.svg', 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{cx - T / 2:.1f} {cy - T / 2:.1f} {T:.1f} {T:.1f}">'
        f'<style>.n{{fill:#1E3A8A}}.o{{stroke:#EA580C}}</style><rect x="{cx - T / 2:.1f}" y="{cy - T / 2:.1f}" width="{T:.1f}" height="{T:.1f}" fill="#FFFFFF"/>\n  '
        + body(R2, RING2, 'class="n"', 'class="o"') + '\n</svg>\n')
print(f'mark: {R1["n"]} dashes d={R1["dash"][0]:.1f}, exits stem at y={R1["exit"][1]:.0f}, merges at {R1["T"][0]:.0f},{R1["T"][1]:.0f}; icon: {R2["n"]} dashes', file=sys.stderr)
