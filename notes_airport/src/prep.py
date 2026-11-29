import json,math,collections
d=json.load(open('/tmp/stl2.json'));E=d['elements']
C=math.cos(math.radians(38.75))
core=[e for e in E if e['tags'].get('aeroway') in('runway','terminal','apron')]
la=[p['lat'] for e in core for p in e['geometry']];lo=[p['lon'] for e in core for p in e['geometry']]
LAT0=(min(la)+max(la))/2;LON0=(min(lo)+max(lo))/2
def xy(p): return (round((p['lon']-LON0)*111320*C,1), round(-(p['lat']-LAT0)*111320,1))
xs=[xy(p) for e in core for p in e['geometry']]
M=180
X0=min(a for a,b in xs)-M;X1=max(a for a,b in xs)+M;Z0=min(b for a,b in xs)-M;Z1=max(b for a,b in xs)+M
print('board',X0,X1,Z0,Z1,'center',LAT0,LON0)
inb=lambda q:X0<=q[0]<=X1 and Z0<=q[1]<=Z1
def dp(pts,eps):
    if len(pts)<3: return pts
    a,b=pts[0],pts[-1];dx,dz=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dz) or 1e-9
    i,dm=0,0
    for k in range(1,len(pts)-1):
        p=pts[k];dd=abs((p[0]-a[0])*dz-(p[1]-a[1])*dx)/L if L>1e-6 else math.hypot(p[0]-a[0],p[1]-a[1])
        if dd>dm: i,dm=k,dd
    if dm>eps: return dp(pts[:i+1],eps)[:-1]+dp(pts[i:],eps)
    return [a,b]
flat=lambda pts:[v for p in pts for v in (round(p[0]),round(p[1]))]
out={'board':[X0,X1,Z0,Z1],'lat0':LAT0,'lon0':LON0,'runways':[],'stopways':[],'aprons':[],'bld':[],'bridges':[],'roads':[]}
# taxi graph
nid={};NODES=[];EDGES=set();rwNodes={}
def node(i,p):
    if i not in nid: nid[i]=len(NODES);NODES.append(xy(p))
    return nid[i]
taxi=[]
for e in E:
    t=e['tags'];a=t.get('aeroway')
    if a in('taxiway','taxilane','runway'):
        ids=[node(i,p) for i,p in zip(e['nodes'],e['geometry'])]
        for u,v in zip(ids,ids[1:]): EDGES.add((min(u,v),max(u,v)))
        if a=='runway': rwNodes[t['ref']]=ids; out['runways'].append({'ref':t['ref'],'w':float(t.get('width',46)),'pts':flat([NODES[i] for i in ids])})
        else: taxi.append({'w':float(t.get('width',23 if a=='taxiway' else 15)),'ref':t.get('ref',''),'pts':flat(dp([NODES[i] for i in ids],0.5))})
out['taxi']=taxi
# gates
gates=[]
for e in E:
    t=e['tags']
    if t.get('aeroway')=='parking_position':
        pts=[xy(p) for p in e['geometry']]
        ids=[nid.get(i) for i in e['nodes']]
        gates.append({'ref':t.get('ref') or '','pts':flat(pts),'link':ids[-1] if ids[-1] is not None else (ids[0] if ids[0] is not None else -1)})
rwset=set(i for v in rwNodes.values() for i in v)
termv=[]
for e in E:
    t=e['tags']
    if (t.get('aeroway')=='terminal' or 'Concourse' in t.get('name','') or t.get('name','').startswith('Terminal')) and e.get('geometry'): termv+= [xy(p) for p in e['geometry']]
deg=collections.Counter(v for e in EDGES for v in e)
def near(q,skip):
    best,bd=-1,1e18
    for i,p in enumerate(NODES):
        if i in skip: continue
        d=(p[0]-q[0])**2+(p[1]-q[1])**2
        if d<bd: best,bd=i,d
    return best,bd**.5
for g in gates:
    pts=[(g['pts'][i],g['pts'][i+1]) for i in range(0,len(g['pts']),2)]
    a,b=pts[0],pts[-1]
    da=min(math.hypot(a[0]-v[0],a[1]-v[1]) for v in termv) if termv else 0
    db=min(math.hypot(b[0]-v[0],b[1]-v[1]) for v in termv) if termv else 0
    if db<da: a,b=b,a
    g['nose']=list(a);g['tail']=list(b)
    gnodes=set(nid[i] for i in [] )
    n,dist=near(b,rwset|set(i for i in range(len(NODES)) if deg[i]==0))
    g['link']=n;g['ld']=round(dist);del g['pts']
out['gates']=gates
for e in E:
    t=e['tags'];a=t.get('aeroway');g=e.get('geometry')
    if not g: continue
    pts=[xy(p) for p in g]
    if a=='stopway': out['stopways'].append({'w':60,'pts':flat(pts)})
    elif a=='apron': out['aprons'].append(flat(dp(pts,0.8)))
    elif a=='jet_bridge': out['bridges'].append(flat(pts))
    elif t.get('highway') in('motorway','trunk','primary','motorway_link','trunk_link','primary_link'):
        if any(inb(q) for q in pts): out['roads'].append({'k':t['highway'][0]+('l' if 'link' in t['highway'] else ''),'pts':flat(dp(pts,2))})
    elif ('building' in t or a in('terminal','hangar')) and e['type']=='way':
        cx=sum(q[0] for q in pts)/len(pts);cz=sum(q[1] for q in pts)/len(pts)
        if not inb((cx,cz)): continue
        if a=='terminal' and 'building' not in t and any(abs(b['c'][0]-cx)<30 and abs(b['c'][1]-cz)<30 for b in out['bld']): continue
        h=t.get('height');lv=t.get('building:levels')
        name=t.get('name','')
        if h: h=float(h.split()[0])
        elif t.get('tower:type')=='aircraft_control': h=48
        elif name=='Terminal 1': h=22
        elif a=='terminal' or 'Concourse' in name: h=12
        elif name=='Terminal 2': h=16
        elif a=='hangar' or t.get('building')=='hangar': h=22
        elif lv: h=float(lv)*3.6+1
        elif t.get('building') in('industrial','warehouse'): h=13
        elif t.get('building')=='parking': h=14
        else: h=7
        kind='tower' if t.get('tower:type')=='aircraft_control' else 'term' if (a=='terminal' or 'Concourse' in name or name.startswith('Terminal')) else 'hangar' if (a=='hangar' or t.get('building')=='hangar') else 'ind' if t.get('building') in('industrial','warehouse') else 'park' if t.get('building')=='parking' else 'b'
        out['bld'].append({'n':name,'h':h,'k':kind,'c':[round(cx),round(cz)],'pts':flat(dp(pts[:-1] if pts[0]==pts[-1] else pts,0.8))})
for b in out['bld']: del b['c']
out['nodes']=[v for p in NODES for v in (round(p[0]),round(p[1]))]
out['edges']=[v for e in sorted(EDGES) for v in e]
out['rwNodes']=rwNodes
s=json.dumps(out,separators=(',',':'))
open('/tmp/ap/data.js','w').write('const AP = '+s+';\n')
print(len(s),len(NODES),len(EDGES),len(out['bld']),len(out['roads']),len(gates),sum(1 for g in gates if g['link']<0))
print(collections.Counter(b['k'] for b in out['bld']))
