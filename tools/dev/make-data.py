# Turns the open catalogues into js/data.js: real stars, real galaxies, coastlines.
#   python3 -I tools/dev/make-data.py hyg.csv NGC.csv addendum.csv land-110m.json out.js
import csv, json, math, base64, sys
import numpy as np
hygf, ngcf, addf, landf, out = sys.argv[1:6]
LY = 3.26156
# J2000 equatorial -> galactic
A = np.array([[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]])
def eq(ra, dec): return np.array([math.cos(dec)*math.cos(ra), math.cos(dec)*math.sin(ra), math.sin(dec)])
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
# --- stars you can see from Earth: brighter than magnitude 6.3, plus everything within 16 light-years
S = []; names = {}
for r in csv.DictReader(open(hygf)):
    if r['proper'] == 'Sol': continue
    d = float(r['dist']); m = float(r['mag'])
    if d >= 99999: d = 700.0 if m < 6.3 else 0  # no parallax: far, placed at 2,300 ly
    if d <= 0: continue
    if m < 6.3 or d*LY < 16:
        v = A @ eq(math.radians(float(r['ra'])*15), math.radians(float(r['dec'])))*d*LY
        ci = float(r['ci']) if r['ci'] else 0.6
        S.append((m, v, m-5*math.log10(d/10), ci, r['proper']))
S.sort(key=lambda s: s[0])
pos = np.array([s[1] for s in S], dtype='<f4'); mc = np.array([[round(s[2]*100), round(s[3]*100)] for s in S], dtype='<i2')
want = ['Sirius','Canopus','Rigil Kentaurus','Toliman','Arcturus','Vega','Capella','Rigel','Procyon','Betelgeuse','Achernar','Hadar','Altair','Acrux','Aldebaran','Antares','Spica','Pollux','Fomalhaut','Deneb','Regulus','Polaris',"Barnard's Star",'Proxima Centauri','Bellatrix','Alnilam']
nm = [[i, s[4], round(float(np.linalg.norm(s[1])), 1)] for i, s in enumerate(S) if s[4] in want]
print('stars', len(S), nm)
# --- galaxies in the New General and Index catalogues with a measured redshift
def ang(s):
    a = s.replace('+','').split(':'); sg = -1 if s.strip().startswith('-') else 1
    return sg*(abs(float(a[0]))+float(a[1])/60+float(a[2])/3600)
G = []; seen = set()
for f in (ngcf, addf):
    for r in csv.DictReader(open(f), delimiter=';'):
        if r['M'] in ('051','104','087') or r['Type'] not in ('G','GPair','GTrpl') or not r['RadVel'] or not r['RA']: continue
        v = float(r['RadVel']); n = A @ eq(math.radians(ang(r['RA'])*15), math.radians(ang(r['Dec'])))
        l, b = math.atan2(n[1], n[0]), math.asin(max(-1,min(1,n[2])))
        vl = v + 300*math.sin(l)*math.cos(b)          # to the Local Group's own frame
        d = vl/70*LY                                    # Mly, H0 = 70 km/s/Mpc
        if d < 12 or d > 700: continue                  # nearer ones: redshift says little, a named list is used
        key = (round(l,4), round(b,4))
        if key in seen: continue
        seen.add(key)
        size = float(r['MajAx'] or 0.8)/60*math.pi/180*d*1e3 # thousand ly
        t = r['Hubble'] or 'S'; kind = 0 if t[0]=='E' or t.startswith('S0') else 1
        G.append((d, n*d, min(250,max(12,size)), kind))
G.sort(key=lambda g: g[0])
gp = np.array([[round(x*40) for x in g[1]] for g in G], dtype='<i2'); gk = np.array([[int(g[2]), g[3]] for g in G], dtype='u1')
print('galaxies', len(G), G[0][0], G[-1][0], np.percentile([g[0] for g in G],[10,50,90]))
# --- coastlines, Natural Earth 1:110m through world-atlas
T = json.load(open(landf)); sc, tr = T['transform']['scale'], T['transform']['translate']; arcs = []
for a in T['arcs']:
    x=y=0; p=[]
    for dx,dy in a: x+=dx; y+=dy; p.append((x*sc[0]+tr[0], y*sc[1]+tr[1]))
    arcs.append(p)
rings = []
for g in T['objects']['land']['geometries']:
    for poly in (g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]):
        for ring in poly:
            p=[]
            for i in ring:
                q = arcs[i] if i>=0 else arcs[~i][::-1]; p += q[1:] if p else q
            rings.append(p)
flat=[]; 
for p in rings: flat += [len(p)] + [round(c*100) for q in p for c in q]
print('coast', len(rings), sum(map(len,rings)))
js = '// Made by tools/dev/make-data.py. Real stars from the HYG database (CC BY-SA 4.0), real galaxies from\n// OpenNGC (CC BY-SA 4.0), coastlines from Natural Earth (public domain). Positions are galactic, Sun at 0,0,0.\n'
js += "const bin = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };\n"
js += f"/** Light-years, x to the galaxy's center. */\nexport const STAR_POS = bin('{b64(pos)}', Float32Array);\n/** Absolute magnitude and color index, in hundredths. */\nexport const STAR_MC = bin('{b64(mc)}', Int16Array);\nexport const STAR_NAMES = {json.dumps(nm)};\n"
js += f"/** Fortieths of a million light-years. */\nexport const GAL_POS = bin('{b64(gp)}', Int16Array);\n/** Width in thousands of light-years, then 0 for smooth and 1 for spiral. */\nexport const GAL_KIND = bin('{b64(gk)}', Uint8Array);\n"
js += f"/** Rings of coast: a count, then that many longitude and latitude pairs in hundredths of a degree. */\nexport const COAST = bin('{b64(np.array(flat,dtype='<i2'))}', Int16Array);\n"
open(out,'w').write(js); print(len(js))
