# 상징물 3D 조립 도구 (디자인 2026-12-14). 이 컴퓨터 안에서만. 단위 = 장수 키 1, 위 +y, 정면 +z, 원점 = 맵 가운데 바닥.
import numpy as np, trimesh, json, struct, io
from PIL import Image
from collections import defaultdict
A3='/home/user/poki-game2/src/assets/map3d/'
L1,L2,L3=1.25,2.5,3.75
class Kit:
    def __init__(s,size=384,q=72): s.parts=[]; s.mats={}; s.size=size; s.q=q; s.extra=[]
    def mat(s,key,src,alpha=False,tint=None,size=None,sat=None):
        if key in s.mats: return s.mats[key]
        size=size or s.size
        im=Image.open(src).convert('RGBA' if alpha else 'RGB'); im.thumbnail((size,size))
        if sat is not None:
            a=np.array(im).astype(np.float32); l=(a[...,:3]@np.array([.299,.587,.114]))[...,None]; a[...,:3]=l+(a[...,:3]-l)*sat; im=Image.fromarray(a.clip(0,255).astype(np.uint8))
        if tint is not None:
            a=np.array(im).astype(np.float32); a[...,:3]*=np.array(tint)[None,None,:]; im=Image.fromarray(a.clip(0,255).astype(np.uint8))
        m=trimesh.visual.material.PBRMaterial(name=key,baseColorTexture=im,metallicFactor=0,roughnessFactor=1,alphaMode='MASK' if alpha else None,doubleSided=True)
        s.mats[key]=m; return m
    def color(s,key,rgb):
        im=Image.new('RGB',(4,4),tuple(rgb)); return s.mat(key,im,False) if False else s._solid(key,rgb)
    def _solid(s,key,rgb):
        if key in s.mats: return s.mats[key]
        m=trimesh.visual.material.PBRMaterial(name=key,baseColorTexture=Image.new('RGB',(4,4),tuple(rgb)),metallicFactor=0,roughnessFactor=1,doubleSided=True); s.mats[key]=m; return m
    def add(s,V,F,UV,m):
        t=trimesh.Trimesh(np.asarray(V,float),np.asarray(F),process=False); t.visual=trimesh.visual.TextureVisuals(uv=np.asarray(UV,float),material=m); s.parts.append(t)
    # ---- 기본 조각 ----
    def box(s,cx,cz,w,d,y0,y1,side,top=None,u=1.0,v=1.0,rot=0.0,bottom=False):
        """상자: 가로 w(x)·깊이 d(z), y0~y1. side 텍스처는 둘레 길이/u 만큼 반복, 위는 top"""
        hw,hd=w/2,d/2; c,sn=np.cos(rot),np.sin(rot)
        P=[(-hw,-hd),(hw,-hd),(hw,hd),(-hw,hd)]; P=[(cx+x*c-z*sn,cz+x*sn+z*c) for x,z in P]
        V=[];F=[];UV=[]
        for i in range(4):
            (x0,z0),(x1,z1)=P[i],P[(i+1)%4]; L=np.hypot(x1-x0,z1-z0); n=len(V)
            V+= [[x0,y0,z0],[x1,y0,z1],[x1,y1,z1],[x0,y1,z0]]; UV+=[[0,0],[L/u,0],[L/u,(y1-y0)/v],[0,(y1-y0)/v]]; F+=[[n,n+1,n+2],[n,n+2,n+3]]
        s.add(V,F,UV,side)
        if top is not None:
            V=[[x,y1,z] for x,z in P]; s.add(V,[[0,2,1],[0,3,2]],[[x/u,z/u] for x,z in P],top)
    def ring(s,a,b,y0,y1,m,u=1.0,v=1.0,n=72,ta=0,tb=2*np.pi):
        t=np.linspace(ta,tb,n+1); x=a*np.cos(t); z=b*np.sin(t); L=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(z)))]
        V=np.vstack([np.c_[x,np.full(n+1,y0),z],np.c_[x,np.full(n+1,y1),z]]); UV=np.vstack([np.c_[L/u,np.zeros(n+1)],np.c_[L/u,np.full(n+1,(y1-y0)/v)]])
        F=[];  [F.extend([[i,i+1,n+2+i],[i,n+2+i,n+1+i]]) for i in range(n)]; s.add(V,F,UV,m)
    def disc(s,a,b,y,m,u=4.0,n=72,hole=None):
        t=np.linspace(0,2*np.pi,n+1)
        if hole is None:
            V=np.vstack([[0,y,0],np.c_[a*np.cos(t),np.full(n+1,y),b*np.sin(t)]]); F=[[0,i+2,i+1] for i in range(n)]
        else:
            ha,hb=hole; V=np.vstack([np.c_[a*np.cos(t),np.full(n+1,y),b*np.sin(t)],np.c_[ha*np.cos(t),np.full(n+1,y),hb*np.sin(t)]]); F=[]
            for i in range(n): F+=[[i,n+1+i,i+1],[i+1,n+1+i,n+2+i]]
        s.add(V,F,np.c_[V[:,0]/u,V[:,2]/u],m)
    def cylinder(s,cx,cz,r,y0,y1,m,top=None,n=24,u=1.0):
        s._shift(lambda: (s.ring(r,r,y0,y1,m,u=u,n=n), top is not None and s.disc(r,r,y1,top,n=n,u=u)),cx,cz)
    def cone(s,cx,cz,r,y0,y1,m,n=24,r1=0.0):
        t=np.linspace(0,2*np.pi,n+1); V=np.vstack([np.c_[r*np.cos(t),np.full(n+1,y0),r*np.sin(t)],np.c_[r1*np.cos(t)+1e-4,np.full(n+1,y1),r1*np.sin(t)]])
        UV=np.vstack([np.c_[t/np.pi*r,np.zeros(n+1)],np.c_[t/np.pi*r,np.full(n+1,y1-y0)]]); F=[]
        for i in range(n): F+=[[i,i+1,n+2+i],[i,n+2+i,n+1+i]]
        V[:,0]+=cx; V[:,2]+=cz; s.add(V,F,UV,m)
    def dome(s,cx,cz,r,y0,m,h=None,n=24,rows=8):
        h=h or r; V=[];UV=[];F=[]
        for j in range(rows+1):
            ph=j/rows*np.pi/2
            for i in range(n+1):
                t=i/n*2*np.pi; V.append([cx+r*np.cos(ph)*np.cos(t),y0+h*np.sin(ph),cz+r*np.cos(ph)*np.sin(t)]); UV.append([i/n*4,j/rows*2])
        for j in range(rows):
            for i in range(n): a=j*(n+1)+i; b=a+n+1; F+=[[a,a+1,b+1],[a,b+1,b]]
        s.add(V,F,UV,m)
    def gable(s,cx,cz,w,d,y0,h,m,rot=0.0,end=None,u=2.0):
        """맞배지붕: 용마루가 x 방향(길이 w). 앞뒤 경사면 + 양 끝 세모"""
        hw,hd=w/2,d/2; c,sn=np.cos(rot),np.sin(rot); R=lambda x,y,z:[cx+x*c-z*sn,y,cz+x*sn+z*c]
        sl=np.hypot(hd,h)
        s.add([R(-hw,y0,hd),R(hw,y0,hd),R(hw,y0+h,0),R(-hw,y0+h,0)],[[0,1,2],[0,2,3]],[[0,0],[w/u,0],[w/u,sl/u],[0,sl/u]],m)
        s.add([R(hw,y0,-hd),R(-hw,y0,-hd),R(-hw,y0+h,0),R(hw,y0+h,0)],[[0,1,2],[0,2,3]],[[0,0],[w/u,0],[w/u,sl/u],[0,sl/u]],m)
        e=end or m
        for x in (-hw,hw): s.add([R(x,y0,-hd),R(x,y0,hd),R(x,y0+h,0)],[[0,1,2]],[[0,0],[d/u,0],[d/u/2,h/u]],e)
    def hip(s,cx,cz,w,d,y0,h,m,top_ratio=0.0,u=2.0,rot=0.0):
        """모임지붕(사방 경사). top_ratio>0 이면 윗면이 남는 잘린 모양"""
        hw,hd=w/2,d/2; tw,td=hw*top_ratio,hd*top_ratio; c,sn=np.cos(rot),np.sin(rot); R=lambda x,y,z:[cx+x*c-z*sn,y,cz+x*sn+z*c]
        if top_ratio==0: tw=max(hw-hd,0.01); td=0.0
        B=[(-hw,-hd),(hw,-hd),(hw,hd),(-hw,hd)]; T=[(-tw,-td),(tw,-td),(tw,td),(-tw,td)]
        for i in range(4):
            (a0,b0),(a1,b1)=B[i],B[(i+1)%4]; (c0,d0),(c1,d1)=T[i],T[(i+1)%4]; L=np.hypot(a1-a0,b1-b0)
            s.add([R(a0,y0,b0),R(a1,y0,b1),R(c1,y0+h,d1),R(c0,y0+h,d0)],[[0,1,2],[0,2,3]],[[0,0],[L/u,0],[L/u,h*1.4/u],[0,h*1.4/u]],m)
    def crenel(s,cx,cz,w,d,y,m,size=0.25,gap=0.25,rot=0.0):
        """성가퀴: 둘레 위 작은 돌출 상자"""
        hw,hd=w/2,d/2
        for (x0,z0,x1,z1) in [(-hw,-hd,hw,-hd),(hw,-hd,hw,hd),(hw,hd,-hw,hd),(-hw,hd,-hw,-hd)]:
            L=np.hypot(x1-x0,z1-z0); k=int(L/(size+gap))
            for i in range(k):
                f=(i+.5)/k; x=x0+(x1-x0)*f; z=z0+(z1-z0)*f; s.box(cx+x,cz+z,size,size,y,y+size,m,m,u=size,v=size)
    def _shift(s,fn,cx,cz):
        n=len(s.parts); fn()
        for p in s.parts[n:]: p.vertices[:,0]+=cx; p.vertices[:,2]+=cz
    def stairs(s,cx,cz,w,y0,y1,depth,m,steps=6,face=1):
        """앞(+z, face=1) 또는 뒤로 내려가는 계단"""
        for i in range(steps):
            yy=y0+(y1-y0)*(i+1)/steps; zz=cz+face*(depth*(1-(i+.5)/steps)-depth/2)
            s.box(cx,zz,w,depth/steps,y0,yy,m,m,u=1,v=0.5)
    # ---- 내보내기 (재질끼리 합치고, 텍스처는 JPEG로 다시 담아 가볍게) ----
    def export(s,path,jpeg_q=None):
        jpeg_q=jpeg_q or s.q
        g=defaultdict(list)
        for p in s.parts: g[id(p.visual.material)].append(p)
        merged=[trimesh.util.concatenate(v) for v in g.values()]
        sc=trimesh.Scene(merged+s.extra)
        for name,parts in getattr(s,'named',{}).items(): sc.add_geometry(trimesh.util.concatenate(parts),node_name=name,geom_name=name)
        sc.export(path); _rejpeg(path,jpeg_q)
        import os; return os.path.getsize(path)
def _rejpeg(path,q):
    b=open(path,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+jl]); bin_=b[20+jl+8:]
    alpha_imgs=set()
    for m in J.get('materials',[]):
        if m.get('alphaMode')=='MASK':
            t=m.get('pbrMetallicRoughness',{}).get('baseColorTexture')
            if t: alpha_imgs.add(J['textures'][t['index']]['source'])
    newbin=b''; views=[]
    for i,bv in enumerate(J['bufferViews']):
        data=bin_[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]; views.append(data)
    for ii,img in enumerate(J.get('images',[])):
        if ii in alpha_imgs:
            v=img['bufferView']; im=Image.open(io.BytesIO(views[v])).convert('RGBA').quantize(colors=128,method=Image.Quantize.FASTOCTREE); o=io.BytesIO(); im.save(o,'PNG',optimize=True); views[v]=o.getvalue(); continue
        v=img['bufferView']; im=Image.open(io.BytesIO(views[v])).convert('RGB'); o=io.BytesIO(); im.save(o,'JPEG',quality=q); views[v]=o.getvalue(); img['mimeType']='image/jpeg'
    off=0; out=b''
    for i,bv in enumerate(J['bufferViews']):
        d=views[i]; pad=(4-len(d)%4)%4; bv['byteOffset']=off; bv['byteLength']=len(d); out+=d+b'\0'*pad; off+=len(d)+pad
    J['buffers'][0]['byteLength']=len(out)
    js=json.dumps(J,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
    total=12+8+len(js)+8+len(out)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,total)+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(out),0x004E4942)+out)
def billboard(K,key,src,cx,cz,y0,width,crop_top=1.0,crop_bottom=0.0):
    """세운 그림(투명 PNG/webp)을 정면(+z)을 보는 판으로. crop: 그림 아래쪽을 잘라 맨 위 장식만"""
    im=Image.open(src).convert('RGBA'); W,H=im.size; im=im.crop((0,int(H*(1-crop_top)),W,int(H*(1-crop_bottom))))
    bb=im.getbbox(); im=im.crop(bb); im.thumbnail((K.size,K.size)); w,h=im.size; ht=width*h/w
    m=trimesh.visual.material.PBRMaterial(name=key,baseColorTexture=im,metallicFactor=0,roughnessFactor=1,alphaMode='MASK',alphaCutoff=0.4,doubleSided=True)
    K.add([[cx-width/2,y0,cz],[cx+width/2,y0,cz],[cx+width/2,y0+ht,cz],[cx-width/2,y0+ht,cz]],[[0,1,2],[0,2,3]],[[0,0],[1,0],[1,1],[0,1]],m)
    return ht
def frustum(K,cx,cz,w0,d0,w1,d1,y0,y1,side,top=None,u=2.0,v=None):
    """아래 w0×d0 → 위 w1×d1 (비스듬한 돌담·탑)"""
    v=v or (y1-y0)
    B=[(-w0/2,-d0/2),(w0/2,-d0/2),(w0/2,d0/2),(-w0/2,d0/2)]; Tt=[(-w1/2,-d1/2),(w1/2,-d1/2),(w1/2,d1/2),(-w1/2,d1/2)]
    for i in range(4):
        (a0,b0),(a1,b1)=B[i],B[(i+1)%4]; (c0,e0),(c1,e1)=Tt[i],Tt[(i+1)%4]; L=np.hypot(a1-a0,b1-b0)
        K.add([[cx+a0,y0,cz+b0],[cx+a1,y0,cz+b1],[cx+c1,y1,cz+e1],[cx+c0,y1,cz+e0]],[[0,1,2],[0,2,3]],[[0,0],[L/u,0],[L/u,(y1-y0)/v],[0,(y1-y0)/v]],side)
    if top is not None: K.add([[cx+x,y1,cz+z] for x,z in Tt],[[0,2,1],[0,3,2]],[[x/u,z/u] for x,z in Tt],top)
def leg(K,p0,p1,s0,s1,m,segs=6,bend=0.0,u=1.0):
    """기울어진 네모 다리: p0(아래 가운데)→p1(위 가운데), 굵기 s0→s1, bend = 바깥으로 휘는 정도"""
    p0=np.array(p0,float); p1=np.array(p1,float); out=np.array([p0[0],0,p0[2]]); n=np.linalg.norm(out); out=out/n if n else out
    pts=[p0+(p1-p0)*f+out*bend*np.sin(np.pi*f) for f in np.linspace(0,1,segs+1)]; sz=[s0+(s1-s0)*f for f in np.linspace(0,1,segs+1)]
    for j in range(segs):
        a,b=pts[j],pts[j+1]; sa,sb=sz[j]/2,sz[j+1]/2
        for (dx,dz) in [(1,0),(0,1),(-1,0),(0,-1)]:
            ex,ez=-dz,dx
            q=[[a[0]+dx*sa+ex*sa,a[1],a[2]+dz*sa+ez*sa],[a[0]+dx*sa-ex*sa,a[1],a[2]+dz*sa-ez*sa],[b[0]+dx*sb-ex*sb,b[1],b[2]+dz*sb-ez*sb],[b[0]+dx*sb+ex*sb,b[1],b[2]+dz*sb+ez*sb]]
            hgt=np.linalg.norm(b-a); K.add(q,[[0,1,2],[0,2,3]],[[0,j*hgt/u],[sa*2/u,j*hgt/u],[sb*2/u,(j+1)*hgt/u],[0,(j+1)*hgt/u]],m)
def poly_prism(K,pts,y0,y1,side,top,u=2.0):
    pts=list(pts); n=len(pts); L=0
    for i in range(n):
        (x0,z0),(x1,z1)=pts[i],pts[(i+1)%n]; l=np.hypot(x1-x0,z1-z0)
        K.add([[x0,y0,z0],[x1,y0,z1],[x1,y1,z1],[x0,y1,z0]],[[0,1,2],[0,2,3]],[[L/u,0],[(L+l)/u,0],[(L+l)/u,(y1-y0)/u*2],[L/u,(y1-y0)/u*2]],side); L+=l
    cx=np.mean([p[0] for p in pts]); cz=np.mean([p[1] for p in pts]); V=[[cx,y1,cz]]+[[x,y1,z] for x,z in pts]; F=[[0,(i+1)%n+1,i+1] for i in range(n)]
    K.add(V,F,[[v[0]/u,v[2]/u] for v in V],top)
