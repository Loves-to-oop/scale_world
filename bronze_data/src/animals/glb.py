import json, struct, numpy as np
CT={5126:np.float32,5123:np.uint16,5121:np.uint8,5125:np.uint32,5122:np.int16,5120:np.int8}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class GLB:
    def __init__(s, fn):
        b=open(fn,'rb').read(); l=struct.unpack('<I',b[12:16])[0]
        s.j=json.loads(b[20:20+l]); s.bin=bytearray(b[20+l+8:])
        s.j['buffers']=[{'byteLength':len(s.bin)}]
    def acc(s,i):
        a=s.j['accessors'][i]; dt=CT[a['componentType']]; n=NC[a['type']]; cnt=a['count']
        bv=s.j['bufferViews'][a['bufferView']]; off=bv.get('byteOffset',0)+a.get('byteOffset',0)
        isz=np.dtype(dt).itemsize; stride=bv.get('byteStride',isz*n)
        if stride==isz*n: arr=np.frombuffer(bytes(s.bin[off:off+cnt*n*isz]),dt).reshape(cnt,n)
        else:
            raw=np.frombuffer(bytes(s.bin[off:off+stride*(cnt-1)+n*isz]),np.uint8)
            arr=np.stack([np.frombuffer(raw[k*stride:k*stride+n*isz].tobytes(),dt) for k in range(cnt)])
        arr=arr.astype(np.float64) if dt==np.float32 else arr
        if a.get('normalized'): arr=arr/np.iinfo(dt).max
        return arr
    def add_view(s,data,target=None):
        while len(s.bin)%4: s.bin.append(0)
        off=len(s.bin); s.bin+=data
        bv={'buffer':0,'byteOffset':off,'byteLength':len(data)}
        if target: bv['target']=target
        s.j['bufferViews'].append(bv); s.j['buffers'][0]['byteLength']=len(s.bin)
        return len(s.j['bufferViews'])-1
    def add_acc(s,arr,typ,ctype=5126,minmax=False,target=None):
        arr=np.ascontiguousarray(arr,dtype=CT[ctype])
        bv=s.add_view(arr.tobytes(),target)
        a={'bufferView':bv,'componentType':ctype,'count':int(arr.shape[0]),'type':typ}
        if minmax:
            r=arr.reshape(arr.shape[0],-1); a['min']=[float(x) for x in r.min(0)]; a['max']=[float(x) for x in r.max(0)]
        s.j['accessors'].append(a); return len(s.j['accessors'])-1
    def save(s,fn):
        while len(s.bin)%4: s.bin.append(0)
        s.j['buffers']=[{'byteLength':len(s.bin)}]
        js=json.dumps(s.j,separators=(',',':')).encode()
        while len(js)%4: js+=b' '
        out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(s.bin))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(s.bin),0x004E4942)+bytes(s.bin)
        open(fn,'wb').write(out)
    # ---- node transforms
    def names(s): return {n.get('name'):i for i,n in enumerate(s.j['nodes'])}
    def local(s,i):
        n=s.j['nodes'][i]
        if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
        return trs(n.get('translation',[0,0,0]),n.get('rotation',[0,0,0,1]),n.get('scale',[1,1,1]))
    def world(s,anim=None,t=0.0,override=None):
        L={i:s.local(i) for i in range(len(s.j['nodes']))}
        if anim is not None:
            parts={}
            for i,n in enumerate(s.j['nodes']):
                parts[i]=[np.array(n.get('translation',[0,0,0]),float),np.array(n.get('rotation',[0,0,0,1]),float),np.array(n.get('scale',[1,1,1]),float)]
            a=s.j['animations'][anim]
            for c in a['channels']:
                sm=a['samplers'][c['sampler']]; T=s.acc(sm['input'])[:,0]; V=s.acc(sm['output'])
                parts[c['target']['node']][{'translation':0,'rotation':1,'scale':2}[c['target']['path']]]=sample(T,V,t,c['target']['path']=='rotation')
            for i in {c['target']['node'] for c in a['channels']}: L[i]=trs(*parts[i])
        if override: L.update(override)
        W={}
        def rec(i,P):
            W[i]=P@L[i]
            for ch in s.j['nodes'][i].get('children',[]): rec(ch,W[i])
        for r in s.j['scenes'][s.j.get('scene',0)]['nodes']: rec(r,np.eye(4))
        return W
    def skinned_positions(s,W):
        out=[]
        for ni,n in enumerate(s.j['nodes']):
            if 'mesh' not in n: continue
            for p in s.j['meshes'][n['mesh']]['primitives']:
                P=s.acc(p['attributes']['POSITION'])
                if 'skin' in n and 'JOINTS_0' in p['attributes']:
                    sk=s.j['skins'][n['skin']]; J=s.acc(p['attributes']['JOINTS_0']).astype(int); Wt=s.acc(p['attributes']['WEIGHTS_0'])
                    IBM=s.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
                    M=np.stack([W[jn]@IBM[k] for k,jn in enumerate(sk['joints'])])
                    Ph=np.c_[P,np.ones(len(P))]
                    V=np.zeros((len(P),4))
                    for c in range(4): V+=Wt[:,c:c+1]*np.einsum('nij,nj->ni',M[J[:,c]],Ph)
                    out.append(V[:,:3])
                else:
                    out.append((W[ni]@np.c_[P,np.ones(len(P))].T).T[:,:3])
        return np.concatenate(out)
def q2m(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def m2q(m):
    t=np.trace(m)
    if t>0:
        S=np.sqrt(t+1)*2; return np.array([(m[2,1]-m[1,2])/S,(m[0,2]-m[2,0])/S,(m[1,0]-m[0,1])/S,0.25*S])
    i=np.argmax([m[0,0],m[1,1],m[2,2]]); j,k=(i+1)%3,(i+2)%3
    S=np.sqrt(1+m[i,i]-m[j,j]-m[k,k])*2; q=np.zeros(4); q[i]=0.25*S; q[3]=(m[k,j]-m[j,k])/S; q[j]=(m[j,i]+m[i,j])/S; q[k]=(m[k,i]+m[i,k])/S; return q
def qmul(a,b):
    x1,y1,z1,w1=a; x2,y2,z2,w2=b
    return np.array([w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2, w1*w2-x1*x2-y1*y2-z1*z2])
def qaxis(ax,ang):
    ax=np.array(ax,float); ax/=np.linalg.norm(ax); return np.r_[ax*np.sin(ang/2),np.cos(ang/2)]
def trs(t,r,s):
    M=np.eye(4); M[:3,:3]=q2m(np.array(r,float)/np.linalg.norm(r))*np.array(s,float); M[:3,3]=t; return M
def sample(T,V,t,rot):
    if t<=T[0]: return V[0].astype(float)
    if t>=T[-1]: return V[-1].astype(float)
    k=np.searchsorted(T,t); a=(t-T[k-1])/(T[k]-T[k-1]); v0=V[k-1].astype(float); v1=V[k].astype(float)
    if rot:
        if np.dot(v0,v1)<0: v1=-v1
        v=v0*(1-a)+v1*a; return v/np.linalg.norm(v)
    return v0*(1-a)+v1*a
