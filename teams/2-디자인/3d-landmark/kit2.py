# 상징물 3D 2차 (사용자 2026-12-15 "퀄리티 올려"): 난간·턱·벽기둥·처마·계단 옆벽·입구 기둥·바위·집·나무·풍차·조개 지붕
from kit import *; from tex import *
import random,sys
LITE='--web' in sys.argv
PW,PD,BW,BD,TW,TD=21.8,15.0,18.0,12.0,13.6,7.6
def box2(K,cx,cz,w,d,y0,y1,side,top=None,u=1.0,v=1.0,u0=0.0,v0=0.0,rot=0.0,tu=None):
    """box + 텍스처 시작 위치(u0,v0): 집마다 다른 창이 보이게"""
    hw,hd=w/2,d/2; c,sn=np.cos(rot),np.sin(rot); P=[(-hw,hd),(hw,hd),(hw,-hd),(-hw,-hd)]; P=[(cx+x*c-z*sn,cz+x*sn+z*c) for x,z in P]
    V=[];F=[];UV=[]; L0=u0
    for i in range(4):
        (x0,z0),(x1,z1)=P[i],P[(i+1)%4]; L=np.hypot(x1-x0,z1-z0); n=len(V)
        V+=[[x0,y0,z0],[x1,y0,z1],[x1,y1,z1],[x0,y1,z0]]; UV+=[[L0,v0],[L0+L/u,v0],[L0+L/u,v0+(y1-y0)/v],[L0,v0+(y1-y0)/v]]; F+=[[n,n+1,n+2],[n,n+2,n+3]]; L0+=L/u
    K.add(V,F,UV,side)
    if top is not None: tu=tu or u; K.add([[x,y1,z] for x,z in P],[[0,1,2],[0,2,3]],[[x/tu,z/tu] for x,z in P],top)
def prism_x(K,prof,x0,x1,m,u=1.0):
    """(z,y) 옆모습 다각형을 x0~x1로 밀어낸 조각 (계단 옆벽 등)"""
    n=len(prof)
    for xx,flip in ((x0,False),(x1,True)):
        V=[[xx,y,z] for z,y in prof]; F=[[0,i,i+1] for i in range(1,n-1)]; F=[f[::-1] for f in F] if flip else F
        K.add(V,F,[[z/u,y/u] for z,y in prof],m)
    for i in range(n):
        (za,ya),(zb,yb)=prof[i],prof[(i+1)%n]; L=np.hypot(zb-za,yb-ya)
        K.add([[x0,ya,za],[x1,ya,za],[x1,yb,zb],[x0,yb,zb]],[[0,1,2],[0,2,3]],[[0,0],[(x1-x0)/u,0],[(x1-x0)/u,L/u],[0,L/u]],m)
def rail_line(K,p0,p1,y,m,h=0.5,hi=True,step=1.1):
    (x0,z0),(x1,z1)=p0,p1; L=np.hypot(x1-x0,z1-z0)
    if L<0.3: return
    ang=np.arctan2(z1-z0,x1-x0); cx,cz=(x0+x1)/2,(z0+z1)/2
    if hi:
        n=max(1,int(round(L/step)))
        for i in range(n+1): f=i/n; K.box(x0+(x1-x0)*f,z0+(z1-z0)*f,0.17,0.17,y,y+h+0.06,m,m,u=.6,v=.6)
        K.box(cx,cz,L,0.13,y+h-0.11,y+h,m,m,u=1.2,v=.5,rot=ang); K.box(cx,cz,L,0.08,y+h*0.38,y+h*0.52,m,m,u=1.2,v=.5,rot=ang)
    else: K.box(cx,cz,L,0.15,y,y+h,m,m,u=1.2,v=.6,rot=ang)
def rail_rect(K,w,d,y,m,gaps=None,hi=True,h=0.5,inset=0.12,cx=0,cz=0):
    """네모 둘레 난간. gaps = {'S':[(가운데,폭)],...}  S=앞(+z) N=뒤 W=왼 E=오른"""
    gaps=gaps or {}; hw,hd=w/2-inset,d/2-inset
    sides={'S':((-hw,hd),(hw,hd)),'N':((-hw,-hd),(hw,-hd)),'W':((-hw,-hd),(-hw,hd)),'E':((hw,-hd),(hw,hd))}
    for sd,(a,b) in sides.items():
        L=np.hypot(b[0]-a[0],b[1]-a[1]); cuts=sorted([(c+L/2-g/2,c+L/2+g/2) for c,g in gaps.get(sd,[])]); t=0.0; segs=[]
        for c0,c1 in cuts: segs.append((t,max(t,c0))); t=c1
        segs.append((t,L))
        for s0,s1 in segs:
            if s1-s0>0.3: P=lambda f:(cx+a[0]+(b[0]-a[0])*f/L,cz+a[1]+(b[1]-a[1])*f/L); rail_line(K,P(s0),P(s1),y,m,h=h,hi=hi)
def rail_ring(K,a,b,y,m,gap=0.0,hi=True,h=0.5,n=44,ta=None,tb=None):
    """타원 둘레 난간, 앞(+z)에 gap(라디안 반폭)만큼 틈"""
    ta=np.pi/2+gap if ta is None else ta; tb=np.pi/2+2*np.pi-gap if tb is None else tb
    if hi:
        for t in np.linspace(ta,tb,n+1): K.box(a*np.cos(t),b*np.sin(t),0.17,0.17,y,y+h+0.06,m,m,u=.6,v=.6)
        for r,(ya,yb) in ((0.065,(y+h-0.11,y+h)),(0.04,(y+h*0.38,y+h*0.52))):
            K.ring(a+r,b+r,ya,yb,m,u=1.2,v=.5,ta=ta,tb=tb); K.ring(a-r,b-r,ya,yb,m,u=1.2,v=.5,ta=ta,tb=tb); K.disc(a+r,b+r,yb,m,hole=(a-r,b-r)) if gap==0 and ta==np.pi/2 else None
    else:
        K.ring(a+0.07,b+0.07,y,y+h,m,u=1.2,v=.6,ta=ta,tb=tb); K.ring(a-0.07,b-0.07,y,y+h,m,u=1.2,v=.6,ta=ta,tb=tb)
def tier(K,w,d,y0,y1,wall,top,trim,u=5.0,pil=2.6,hi=True,tu=5.0,cx=0,cz=0,batter=0.0):
    """층 상자 + 밑턱·처마 턱·벽기둥(그림자가 지는 진짜 두께)"""
    if batter: frustum(K,cx,cz,w+batter*2,d+batter*2,w,d,y0,y1,wall,top,u=u*0.5)
    else: box2(K,cx,cz,w,d,y0,y1,wall,top,u=u,v=y1-y0,tu=tu)
    K.box(cx,cz,w+0.3+batter*2,d+0.3+batter*2,y0,y0+0.18,trim,trim,u=2,v=.36)
    K.box(cx,cz,w+0.36,d+0.36,y1-0.2,y1-0.012,trim,trim,u=2,v=.36)
    if pil and not batter:
        for sd,(L,fx,fz) in {'S':(w,1,0),'N':(w,1,0),'W':(d,0,1),'E':(d,0,1)}.items():
            n=max(2,int(round(L/pil)))
            for i in range(n+1):
                f=-L/2+L*i/n
                if sd=='S': x,z=f,d/2+0.07
                elif sd=='N': x,z=f,-d/2-0.07
                elif sd=='W': x,z=-w/2-0.07,f
                else: x,z=w/2+0.07,f
                if hi or i%2==0: K.box(cx+x,cz+z,0.42 if fx else 0.2,0.2 if fx else 0.42,y0+0.18,y1-0.2,trim,None,u=.8,v=.8)
def tier_round(K,a,b,y0,y1,wall,top,trim,u=5.0,hi=True,tu=5.0,n=72):
    K.ring(a,b,y0,y1,wall,u=u,v=y1-y0,n=n); K.disc(a,b,y1,top,u=tu,n=n)
    K.ring(a+0.15,b+0.15,y0,y0+0.18,trim,u=2,v=.36,n=n); K.disc(a+0.15,b+0.15,y0+0.18,trim,hole=(a,b),n=n)
    K.ring(a+0.18,b+0.18,y1-0.2,y1-0.012,trim,u=2,v=.36,n=n); K.disc(a+0.18,b+0.18,y1-0.012,trim,hole=(a-0.05,b-0.05),n=n)
    if hi:
        for t in np.linspace(0,2*np.pi,28,endpoint=False): K.box((a+0.06)*np.cos(t),(b+0.06)*np.sin(t),0.3,0.3,y0+0.18,y1-0.2,trim,None,u=.8,v=.8,rot=t)
FLAME=(250,170,50)
def entry_post(K,x,z,y,m,hi=True,h=1.15):
    """계단·사다리 입구 기둥: 걸어서 오르는 곳 표시 (꼭대기 화로 불)"""
    K.box(x,z,0.5,0.5,y,y+0.2,m,m,u=.8,v=.8); K.box(x,z,0.36,0.36,y+0.2,y+h,m,m,u=.8,v=.8); K.box(x,z,0.52,0.52,y+h,y+h+0.12,m,m,u=.8,v=.8)
    # B2-017: 꽉 찬 노란 원뿔 불꽃(코드 도형) 뺌 → 화로 그릇 + 낮은 숯불만. 불꽃은 개발이 불꽃 그림(extra/torch-flame.webp)을 숯불(ember) 자리에 띄워요
    br=K._solid('brazier',(46,40,36)); co=K._solid('ember',(40,18,10)); co.emissiveFactor=[0.12,0.035,0.01]
    K.cone(x,z,0.12,y+h+0.12,y+h+0.3,br,n=16,r1=0.3); K.cone(x,z,0.2,y+h+0.28,y+h+0.33,co,n=16,r1=0.0)
def stairs2(K,cx,zf,w,y0,y1,m,trim,depth=None,steps=None,hi=True,posts=True,face=1):
    """앞(+z)으로 내려가는 계단 + 양옆 비탈 벽 + 아래 입구 기둥 한 쌍. zf = 위층 가장자리"""
    H=y1-y0; steps=steps or max(4,int(round(H/0.21))); depth=depth or H*1.45
    for i in range(steps):
        top=y1-H*(i+1)/(steps+1); zc=zf+face*depth*(i+.5)/steps
        box2(K,cx,zc,w,depth/steps,y0,top,m,m,u=1.5,v=1.5,tu=1.5)
    for sx in (-1,1):
        xa=cx+sx*(w/2); xb=cx+sx*(w/2+0.26); prof=[(zf,y0),(zf+face*depth,y0),(zf+face*depth,y0+0.3),(zf,y1+0.3)]
        prism_x(K,prof,min(xa,xb),max(xa,xb),trim)
        if posts: entry_post(K,cx+sx*(w/2+0.13),zf+face*(depth+0.3),y0,trim,hi=hi)
def rock(K,cx,cz,rx,rz,h,m,seed=0,n=9,rows=4,taper=0.35,y0=0.0,p=1.4,jit=0.18,lean=(0.0,0.0),cap=None,u=2.0,capf=0.55):
    """울퉁불퉁한 바위·봉우리 (면이 각진 덩어리)"""
    rnd=random.Random(seed); V=[];UV=[];F=[]
    for j in range(rows+1):
        f=j/rows; rr=1-(1-taper)*f**p
        for i in range(n):
            t=2*np.pi*(i+(0.5 if j%2 else 0))/n; q=1+rnd.uniform(-jit,jit)
            V.append([cx+rx*rr*q*np.cos(t)+lean[0]*f*h,y0+h*f*(1+(rnd.uniform(-0.06,0.06) if 0<j<rows else 0)),cz+rz*rr*q*np.sin(t)+lean[1]*f*h]); UV.append([t*rx/u,h*f/u])
    for j in range(rows):
        for i in range(n):
            a=j*n+i; b=j*n+(i+1)%n; c=a+n; d=b+n
            F+= ([[a,b,c],[b,d,c]] if j%2==0 else [[a,b,d],[a,d,c]])
    top=len(V); V.append([cx+lean[0]*h,y0+h*1.02,cz+lean[1]*h]); UV.append([0.5,h/u+0.3])
    for i in range(n): F.append([rows*n+i,rows*n+(i+1)%n,top])
    # 각진 면: 면마다 꼭짓점을 따로
    V=np.array(V); UV=np.array(UV); F=np.array(F); K.add(V[F].reshape(-1,3),np.arange(len(F)*3).reshape(-1,3),UV[F].reshape(-1,2),m)
    if cap is not None:
        k0=int(round(rows*capf)); idx=[]
        for j in range(k0,rows):
            for i in range(n):
                a=j*n+i; b=j*n+(i+1)%n; c=a+n; d=b+n; idx+=([[a,b,c],[b,d,c]] if j%2==0 else [[a,b,d],[a,d,c]])
        for i in range(n): idx.append([rows*n+i,rows*n+(i+1)%n,top])
        idx=np.array(idx); Vc=V.copy(); ctr=np.array([cx+lean[0]*h*0.8,0,cz+lean[1]*h*0.8]); Vc[:,[0,2]]=ctr[[0,2]]+(Vc[:,[0,2]]-ctr[[0,2]])*1.06; Vc[:,1]+=0.04
        K.add(Vc[idx].reshape(-1,3),np.arange(len(idx)*3).reshape(-1,3),UV[idx].reshape(-1,2),cap)
def house(K,cx,cz,w,d,y,h,wall,roof,roofh=0.9,gable_front=False,eave=0.16,u=None,u0=0.0,chimney=True,trim=None,seed=0):
    """집 한 채: 벽(창 그림은 집마다 다른 자리) + 처마가 튀어나온 지붕 + 굴뚝 + 문턱"""
    u=u or w*2.2; box2(K,cx,cz,w,d,y,y+h,wall,None,u=u,v=h,u0=u0)
    if gable_front: K.gable(cx,cz,d+eave*2,w+eave*2,y+h,roofh,roof,rot=np.pi/2,end=wall,u=1.6)
    else: K.gable(cx,cz,w+eave*2,d+eave*2,y+h,roofh,roof,end=wall,u=1.6)
    t=trim or wall
    if chimney: r=random.Random(seed); K.box(cx+r.uniform(-w*0.25,w*0.25),cz-d*0.15,0.26,0.26,y+h+roofh*0.3,y+h+roofh+0.3,t,t,u=.6,v=.6)
def pine(K,x,z,y,h,green,trunk=None,snow=None):
    tr=trunk or K._solid('trunk',(90,60,40)); K.cylinder(x,z,h*0.045,y,y+h*0.3,tr,n=6)
    for i,(f0,f1,r) in enumerate([(0.18,0.55,0.34),(0.4,0.78,0.26),(0.62,1.0,0.17)]):
        K.cone(x,z,h*r,y+h*f0,y+h*f1,green,n=8)
        if snow is not None: K.cone(x,z,h*r*0.62,y+h*(f0+(f1-f0)*0.42),y+h*f1+0.01,snow,n=8)
def windmill(K,x,z,y,body,capm,sail,trim,h=3.2,r=1.05,ang=0.45,hi=True):
    K.cone(x,z,r,y,y+h,body,n=8,r1=r*0.62); K.cylinder(x,z,r*1.18,y+h*0.42,y+h*0.42+0.1,trim,top=trim,n=8)   # 몸통 + 발코니 판
    if hi: rail_ring(K,r*1.12,r*1.12,y+h*0.42+0.1,trim,hi=False,h=0.28,ta=0,tb=2*np.pi) if False else None
    K.dome(x,z,r*0.72,y+h,capm,h=r*0.7,n=10,rows=4)
    hy=y+h+r*0.2; hz=z+r*0.78; hub=K._solid('hub',(60,45,35)); K.box(x,hz-0.15,0.22,0.5,hy-0.11,hy+0.11,hub,hub,u=.5,v=.5)
    for a in range(4):
        t=ang+a*np.pi/2; dx,dy=np.cos(t),np.sin(t); px,py=-dy,dx; L0,L1_,wd=0.25,r*2.3,0.5
        P=[(x+dx*L0,hy+dy*L0),(x+dx*L1_,hy+dy*L1_),(x+dx*L1_+px*wd,hy+dy*L1_+py*wd),(x+dx*L0+px*wd,hy+dy*L0+py*wd)]
        K.add([[p[0],p[1],hz+0.12] for p in P],[[0,1,2],[0,2,3]],[[0,0],[0,1],[1,1],[1,0]],sail)
        K.add([[x+dx*0.0-px*0.04,hy-py*0.04,hz+0.1],[x+dx*L1_-px*0.04,hy+dy*L1_-py*0.04,hz+0.1],[x+dx*L1_+px*0.04,hy+dy*L1_+py*0.04,hz+0.1],[x+px*0.04,hy+py*0.04,hz+0.1]],[[0,1,2],[0,2,3]],[[0,0],[0,1],[.1,1],[.1,0]],hub)
def shell(K,cx,zb,y,h,r,length,m,glass,rows=7,rot=0.0):
    """조개껍데기 지붕 하나: 뒤(zb)에서 솟아 앞으로 열림. 좌우 두 면이 등줄기에서 만남"""
    c,s=np.cos(rot),np.sin(rot); R=lambda x,yy,z:[cx+x*c-(z)*s,yy,zb+x*s+z*c]
    ts=np.linspace(0,1,rows+1); ridge=[(0,h*np.sin(t*np.pi/2)**0.8,length*t) for t in ts]
    for sx in (-1,1):
        V=[];UV=[];F=[]
        for j,t in enumerate(ts):
            g=(sx*r*t,0,length*t); rd=ridge[j]
            for q in range(4):
                f=q/3; bul=np.sin(f*np.pi)*0.22*r*t
                V.append(R(g[0]+(rd[0]-g[0])*f+sx*bul,g[1]+(rd[1]-g[1])*f**0.75,g[2])); UV.append([t*length/2,f*h/2])
        for j in range(rows):
            for q in range(3): a=j*4+q; F+=[[a,a+4,a+5],[a,a+5,a+1]]
        K.add(V,F,UV,m)
    K.add([R(-r,0,length),R(r,0,length),R(0,h,length)],[[0,1,2]],[[0,0],[1,0],[.5,1]],glass)

def rocky_edges(K,m,rects,seed=0,cap=None,gap=2.4,size=(0.7,1.3),hmul=(0.55,1.05)):
    """층 벽 밑에 바위를 둘러 계단식 상자를 자연 절벽처럼. rects = [(w,d,y0,층높이)]"""
    r=random.Random(seed)
    for (w,d,y0,hh) in rects:
        per=[]
        for x in np.arange(-w/2,w/2+0.01,1.5): per+= [(x,d/2,0),(x,-d/2,1)]
        for z in np.arange(-d/2+0.8,d/2-0.7,1.5): per+= [(-w/2,z,2),(w/2,z,3)]
        for (x,z,sd) in per:
            if sd==0 and abs(x)<gap: continue
            if r.random()<(0.82 if LITE else 0.28): continue
            sx=r.uniform(*size); K_=r.uniform(*hmul)
            rock(K,x+r.uniform(-0.3,0.3),z+r.uniform(-0.2,0.2),sx,sx*r.uniform(0.7,1.0),hh*K_,m,seed=r.randrange(9999),n=7,rows=3,taper=0.45,y0=y0,cap=cap if r.random()<0.5 else None,capf=0.67)

def mesh_part(K,path,cx,cz,y0,height,yaw=0.0,gain=1.0,flip=True):
    """그림에서 만든 3D 조각(TripoSR, 꼭짓점 색, 위쪽 +z)을 세워 넣어요. 재질 그림 없이 꼭짓점 색."""
    m=trimesh.load(path,force='mesh'); V=np.array(m.vertices); col=np.array(m.visual.vertex_colors).astype(np.float32)
    P=np.c_[V[:,1],V[:,2],V[:,0]]; P[:,1]-=P[:,1].min(); sc=height/P[:,1].max(); P*=sc; P[:,0]-=(P[:,0].min()+P[:,0].max())/2; P[:,2]-=(P[:,2].min()+P[:,2].max())/2
    c,s=np.cos(yaw),np.sin(yaw); X=P[:,0]*c-P[:,2]*s; Z=P[:,0]*s+P[:,2]*c; P=np.c_[X+cx,P[:,1]+y0,Z+cz]
    col[:,:3]=np.clip(col[:,:3]*gain,0,255); F_=np.array(m.faces)[:,::-1] if flip else np.array(m.faces); t=trimesh.Trimesh(P,F_,process=False); t.visual=trimesh.visual.ColorVisuals(t,vertex_colors=col.astype(np.uint8)); K.extra.append(t)
