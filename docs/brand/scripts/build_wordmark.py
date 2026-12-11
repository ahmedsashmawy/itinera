"""Write the four wordmark colour variants from Figtree 700. Usage: build_wordmark.py <font.woff2> <outdir>..."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from wordmark import build, svg
m = build(sys.argv[1], track=0.035)
V = {'': ('#1E3A8A', '#EA580C'), '-on-dark': ('#F8FAFC', '#FB923C'), '-mono': ('#1E3A8A', '#1E3A8A'), '-white': ('#FFFFFF', '#FFFFFF')}
for out in sys.argv[2:]:
    for suf, (n, o) in V.items():
        open(os.path.join(out, f'itinera-wordmark{suf}.svg'), 'w').write(svg(m, n, o))
print('wordmarks written')
