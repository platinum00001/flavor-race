"""Build the board (Classic base image + Detailed hi-res tiles + OSM detail layer) and street graph for the Woods Hole map art.
Projection = render_wh.py front side: true scale EPSG:26986, FX0=268400, FW=1850 m (same coordinate space as the live Classic map)."""
import json, sys, numpy as np, os
sys.path.insert(0,'/workspace/wellness-map/woods-hole')
from businesses import BIZ
from pyproj import Transformer
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
SRCIMG='/workspace/wellness-map/woods-hole/deliverables-print/Woods-Hole-Wellness-Map-11x17_300dpi.png'
T=Transformer.from_crs(4326,26986,always_xy=True)
DPI=300; IN=DPI; S=0.5
SW,SH=17*IN,11*IN; TB=1.2*IN; SC=1.8*IN; PX,PY,PW,PH=SC,TB,SW-2*SC,SH-2*TB
MX,MY,MW,MH=PX,PY,PW,PH
FX0=268400.0; FW=1850.0; K=MW/FW; FY1=809077.0
def warp(x,y): return x,y
def px(lon,lat):
    x,y=T.transform(lon,lat); X,Y=warp(x,y); return [round(float(MX+(X-FX0)*K)*S,1), round(float(MY+(FY1-Y)*K)*S,1)]
im=Image.open(SRCIMG).convert('RGB'); print('src',im.size)
W,H=int(im.width*S),int(im.height*S)
os.makedirs('assets/art/tiles',exist_ok=True)
# Classic base image kept byte-identical (assets/art/woods-hole-flavor-map.jpg from the live build)
im.resize((W//2,H//2),Image.LANCZOS).save('assets/art/woods-hole-flavor-map-lo.jpg',quality=80,optimize=True,progressive=True)
TS=1024; tiles=[]
for f in os.listdir('assets/art/tiles'): os.remove('assets/art/tiles/'+f)
for r in range((im.height+TS-1)//TS):
    for c in range((im.width+TS-1)//TS):
        box=(c*TS,r*TS,min(im.width,(c+1)*TS),min(im.height,(r+1)*TS))
        im.crop(box).save(f'assets/art/tiles/hi_{r}_{c}.jpg',quality=82,optimize=True,progressive=True)
        tiles.append([r,c,box[0]*S,box[1]*S,(box[2]-box[0])*S,(box[3]-box[1])*S])
# panels drawn over the map (no walking under them), in base px: title/legend column on the right + key boxes
BLOCK=[]
def blocked(p): return any(x<=p[0]<=x+w and y<=p[1]<=y+h for x,y,w,h in BLOCK)
d=json.load(open('tools/osm.json'))
nodes={}; edges=set(); x0,y0,x1,y1=MX*S,MY*S,(MX+MW)*S,(MY+MH)*S
for e in d['elements']:
    t=e.get('tags',{})
    if 'highway' not in t or t.get('access')=='private': continue
    prev=None
    for nid,pt in zip(e['nodes'],e['geometry']):
        p=px(pt['lon'],pt['lat'])
        if x0-40<p[0]<x1+40 and y0-40<p[1]<y1+40 and not blocked(p):
            nodes[nid]=p
            if prev is not None: edges.add((min(prev,nid),max(prev,nid)))
            prev=nid
        else: prev=None
adj={}
for a,b in edges: adj.setdefault(a,[]).append(b); adj.setdefault(b,[]).append(a)
seen=set(); best=[]
for n in adj:
    if n in seen: continue
    comp=[n]; seen.add(n); st=[n]
    while st:
        u=st.pop()
        for v in adj[u]:
            if v not in seen: seen.add(v); comp.append(v); st.append(v)
    if len(comp)>len(best): best=comp
keep=set(best); idx={n:i for i,n in enumerate(best)}
N=[nodes[n] for n in best]; E=[[idx[a],idx[b]] for a,b in edges if a in keep and b in keep]
B=IN*S; slots={}
for i in range(5):
    slots['T%d'%(i+1)]=[1.8*B+i*2.68*B,0,2.68*B,1.2*B]; slots['B%d'%(i+1)]=[1.8*B+i*2.68*B,9.8*B,2.68*B,1.2*B]
    slots['L%d'%(i+1)]=[0,1.2*B+i*1.72*B,1.8*B,1.72*B]; slots['R%d'%(i+1)]=[15.2*B,1.2*B+i*1.72*B,1.8*B,1.72*B]
biz={}
for b in BIZ:
    slot=b[1]; lat,lon=b[9],b[10]
    biz[slot]={'name':b[2],'tag':b[3],'addr':b[4],'cat':b[8],'slot':slots[slot],'pin':px(lon,lat) if lat else None}
# Woods Hole Road exit toward Falmouth: graph node closest to the "Off the map · Falmouth" panel
FAL=[2124.7,507.9]
water=[]
small=np.asarray(im.resize((W//4,H//4)))
rng=np.random.default_rng(3)
for _ in range(6000):
    x=rng.integers(int(x0/4)+5,int(x1/4)-5); y=rng.integers(int(y0/4)+5,int(y1/4)-5)
    r,g,bb=[int(v) for v in small[y,x]]
    bx,by=int(x)*4,int(y)*4
    if bb>150 and bb>r+50 and g>110 and not blocked([bx,by]): water.append([bx,by])
    if len(water)>=70: break
def ring(g): return [[round(v,1) for v in px(q['lon'],q['lat'])] for q in g]
db=json.load(open('tools/osm_bld.json')); bld=[]; pier=[]
for e in db['elements']:
    r=ring(e['geometry'])
    if not any(x0<p[0]<x1 and y0<p[1]<y1 for p in r): continue
    (bld if 'building' in e.get('tags',{}) else pier).append(r)
bridge=[ring(e['geometry']) for e in d['elements'] if e.get('tags',{}).get('bridge')=='movable']
out={'detail':{'bld':bld,'pier':pier,'bridge':bridge},'W':W,'H':H,'mapRect':[x0,y0,x1-x0,y1-y0],'nodes':N,'edges':E,'biz':biz,'tiles':tiles,'tileScale':S,'falmouth':FAL,'block':BLOCK,'water':water,
     'art':'Woods Hole Health & Wellness Map 11x17 (wellness-map/woods-hole), true scale'}
open('js/mapdata.js','w').write('window.FR_MAP='+json.dumps(out,separators=(',',':'))+';\n')
print(W,H,len(N),len(E),len(tiles),'water',len(water)); print({k:v['pin'] for k,v in biz.items() if v['pin']})
