# 상징물 3D 2차 — 29곳 (사용자 2026-12-15 "퀄리티 올려"). 사용: python3 models3.py [--web] 나라...
# 높음(out-hi/, 재질 768·난간 기둥) · 웹(out/, 재질 320·낮은 난간, 300KB 안쪽)
import sys
from kit2 import *
HI='--web' not in sys.argv
YAW=float(os.environ.get('YAW','0'))
FOUR={'korea','usa','france','italy','canada','mexico','turkiye','israel','ireland','chile','portugal','finland','greece','slovakia','japan','hungary','czechia','lithuania'}
# 2026-12-15 맵 0.8배 더(맵-기준 6-4 🔄): 맵 27.4×15.4(1대1 2360×1330, 86px = 1). 꼭대기 판은 그대로, 아래층 띠·바깥 바닥만 좁아져요.
# MAPV=old 이면 예전(34.2×19.3) 값으로 만들어요.
# 2026-12-15 고침(6-5): 0.8배는 2대2·3대3만 → 가장 작은 2대2 맵(약 2750×1550 = 31.98×18.02)에 맞춰요. 1대1(2948×1663)·3대3(3145×1775)은 바깥 바닥만 더 넓어요.
MAPW,MAPD=(34.2,19.3) if os.environ.get('MAPV')=='old' else (31.98,18.02)
D0,D1,D2=1.8,1.25,1.5
FRONT=7.7   # 2대2 맵(2750×1550)에서 걸을 수 있는 바닥 앞 끝(가운데에서 666px = 7.74). 계단 아래 끝까지 이 안에.
# 2026-12-15 맵-기준 6-5: 1대1은 옥상(가운데 13.6×7.33 = 1180×630)에서만 싸워요 → 옥상 판은 비우고,
# 꼭대기 층을 뒤로만 E만큼 늘려 상징물을 그 뒤 자리에 세워요. (만들 땐 앞뒤 대칭으로 깊이 +E, 저장할 때 전체를 뒤로 E/2 밀고 맵 밖으로 나가는 뒤쪽 아래층은 눌러요)
BACK={'korea':3.3,'usa':3.3,'japan':4.0,'greece':3.3,'hungary':3.3,'mexico':3.3,'finland':3.7,'slovakia':3.9,'czechia':2.8,'lithuania':3.3,'portugal':3.3,'ireland':2.2,'australia':2.7,'germany':2.7,'austria':1.8,'poland':1.2,'switzerland':1.3,'luxembourg':0.7,'colombia':0.6,'turkiye':4.2}
BACK_ON=os.environ.get('ROOF','1')!='0'
TD0=7.6
ROUNDBIG={'canada','israel'}
def setdims(four,E=0.0,k=''):
    global PW,PD,BW,BD,TW,TD,D0,D1,D2
    TD=TD0; TW=13.6
    if os.environ.get('MAPV')=='old': PW,PD,BW,BD=21.8,15.0,18.0,12.0; D0,D1,D2=1.8,1.25,1.5; return
    if four: BW,BD,PW,PD=17.6,10.5,21.2,12.6          # 꼭대기 13.6×7.6 그대로, 띠 앞뒤 1.45·1.05 / 좌우 2.0·1.8
    else:    BW,BD,PW,PD=18.0,12.0,21.8,13.8          # 3층 맵 꼭대기 18×12 그대로, 앞뒤 띠 0.9 / 좌우 1.9 — 계단은 좌우 옆면
    if k in ROUNDBIG: TW,TD,BW,BD,PW,PD=19.6,10.4,22.0,11.6,24.0,12.8   # 둥근 층: 타원이 네모 옥상 귀퉁이까지 덮음, 계단은 좌우 옆면
    D0=min(1.8,FRONT-PD/2-0.12); D1=min(1.25,(PD-BD)/2-0.1); D2=min(1.5,(BD-TD)/2-0.1)
    PD+=E; BD+=E; TD+=E
# 2026-12-16 게임 캡처(v85·v86) 보고: 게임은 해 빛 0.95 + 환경광 0.42라 윗면이 1을 넘어 밝게 뜨고 주황이 형광처럼 보여요 → 재질을 미리 낮춰요.
# (윗면 밝기, 옆면 밝기, 채도). ROOF=… TONE=0 이면 끔.
TONE_DEF=(0.80,0.92,0.82)
TONE={k:(0.72,0.88,0.58) for k in ('colombia','denmark','lithuania','mexico','netherlands','spain','turkiye','hungary','sweden','france')}
TONE.update({'australia':(0.74,0.9,0.8),'greece':(0.74,0.9,0.85),'finland':(0.8,0.92,0.85),'israel':(0.76,0.9,0.7),'portugal':(0.8,0.92,0.75),'slovakia':(0.8,0.92,0.75)})
TONE_ON=os.environ.get('TONE','1')!='0'
# 2026-12-16 사용자 "다른 물가 맵에도 깔아": 맵 밖 사방에 물 면(바다·강·호수). 재질 그림은 gpt-art/g2-3dtex/<나라>-water.png(호주 바다 그림을 그 맵 물빛으로 물들인 것)
# 사용자 "원래 물가인 곳에만": 맵 바닥 그림 가장자리가 원래 물인 11곳만
WATER={'australia','usa','denmark','finland','hungary','israel','lithuania','netherlands','newzealand','portugal','spain'}
def T(k,p):
    p_=A3+f'{k}-{p}.webp'
    if not os.path.exists(p_) and k=='korea': p_=A3+{'body-side':'korea-hall-side','roof-top':'korea-roof4-top'}.get(p,'korea-'+p)+'.webp'
    return p_
class Site:
    def __init__(s,k):
        s.k=k; s.K=K=Kit(size=768 if HI else (256 if k in ('lithuania','portugal','canada','israel') else 320),q=84 if HI else (50 if k in ('italy','canada','israel') else 62 if k in ('lithuania','portugal','ireland','luxembourg') else 70)); s.four=k in FOUR
        tt,ts,sa=TONE.get(k,TONE_DEF) if TONE_ON else (1,1,1); s.tone=(tt,ts,sa); tp=dict(tint=(tt,tt,tt),sat=sa); sd=dict(tint=(ts,ts,ts),sat=sa)
        s.side=K.mat('side',T(k,'side'),**sd); s.top=K.mat('top',T(k,'top'),**tp); s.roof=K.mat('roof',T(k,'roof-top'),**tp); s.wall=K.mat('wall',T(k,'body-side'),**sd); s.st=K.mat('stair',T(k,'stair'),**tp)
        s.info={'tiers':[],'stairs':[]}; s.sidest=(not s.four) or k in ROUNDBIG
        s.E=BACK.get(k,0.0) if BACK_ON else 0.0; setdims(s.four,s.E,k); s.y=L3 if s.four else L2; s.w,s.d=(TW,TD) if s.four else (BW,BD)
    def m(s,key,name,alpha=False,fb=None):
        fb=fb or T(s.k,'body-side'); src=(keyed(name) if alpha and os.path.exists(G+name) else tex(name,fb)); tm=(s.tone[0]+s.tone[1])/2; return s.K.mat(key,src,alpha=alpha and src.endswith('-key.png'),tint=(tm,tm,tm),sat=s.tone[2])
    def c(s,key,rgb):
        # 단색 조각(지붕 끝·흰 벽 등)도 게임 조명에서 뜨지 않게 같이 낮춰요
        r=np.array(rgb,float); l=float(r@np.array([.299,.587,.114])); r=(l+(r-l)*s.tone[2])*min(1.0,s.tone[0]+0.06)
        return s.K._solid(key,tuple(int(v) for v in r.clip(0,255)))
    def levels(s,wall=None,roof=None,deck=None,dside=None,rnd=False,trim=None,batter=0.0,rails=True,stairs=True,wall1=None,top1=None,pil=2.6):
        K=s.K; wall=wall or s.wall; roof=roof or s.roof; deck=deck or roof; dside=dside or wall; trim=trim or s.side; s.trim=trim; w1=wall1 or s.side; t1=top1 or s.top
        if rnd:
            tier_round(K,PW/2,PD/2,0,L1,w1,t1,trim,u=3,hi=HI); tier_round(K,BW/2,BD/2,L1,L2,wall,roof,trim,hi=HI)
            if s.four: tier_round(K,TW/2,TD/2,L2,L3,dside,deck,trim,hi=HI)
            g=(lambda a,w_: None)
            if rails:
                def rr(a,b,y,w_,n):
                    if s.sidest: gp=np.arcsin(min(0.9,(w_/2+0.3)/b)); rail_ring(K,a,b,y,trim,hi=HI,n=n//2,ta=gp,tb=np.pi-gp); rail_ring(K,a,b,y,trim,hi=HI,n=n//2,ta=np.pi+gp,tb=2*np.pi-gp)
                    else: rail_ring(K,a,b,y,trim,gap=(w_/2+0.4)/a,hi=HI,n=n)
                rr(PW/2-0.15,PD/2-0.15,L1,3.0,56); rr(BW/2-0.15,BD/2-0.15,L2,2.6,48)
                if s.four: rr(TW/2-0.15,TD/2-0.15,L3,2.2,36)
        else:
            tier(K,PW,PD,0,L1,w1,t1,trim,u=3,hi=HI,batter=batter,pil=pil); tier(K,BW,BD,L1,L2,wall,roof,trim,hi=HI,batter=batter*0.6,pil=pil)
            if s.four: tier(K,TW,TD,L2,L3,dside,deck,trim,hi=HI,batter=batter*0.4,pil=pil)
            if rails:
                gk=(lambda w_: {'W':[(0,w_)],'E':[(0,w_)]}) if s.sidest else (lambda w_: {'S':[(0,w_)]})
                rail_rect(K,PW,PD,L1,trim,gk(3.8),hi=HI); rail_rect(K,BW,BD,L2,trim,gk(3.4),hi=HI)
                if s.four: rail_rect(K,TW,TD,L3,trim,gk(3.0),hi=HI)
        sh='ellipse' if rnd else 'rect'
        s.info['tiers']=[dict(level=1,h=L1,shape=sh,size=[PW,PD]),dict(level=2,h=L2,shape=sh,size=[BW,BD])]+([dict(level=3,h=L3,shape=sh,size=[TW,TD])] if s.four else [])
        if stairs:
            lv=[(0,1,0,L1,PW,PD,3.0,D0),(1,2,L1,L2,BW,BD,2.6,D1)]+([(2,3,L2,L3,TW,TD,2.2,D2)] if s.four else [])
            for a,b,y0,y1,w_,d_,sw,dep in lv:
                if s.sidest:
                    dep=min([1.8,1.25,1.35][a],([13.2,PW/2,BW/2][a]-w_/2)-0.25)   # 2대2 걸을 바닥 좌우 끝 |x| 13.74 안에(입구 기둥까지)
                    for sx in (-1,1): s.stair_side(sx,w_/2+0.1,sw,y0,y1,dep,trim,a,b)
                else:
                    stairs2(K,0,d_/2+0.1,sw,y0,y1,s.st,trim,depth=dep,hi=HI,posts=(a>0)); s.info['stairs'].append(dict(frm=a,to=b,dir='S',c=0.0,w=sw,top=d_/2+0.1,bottom=d_/2+0.1+dep))
        return s.y,s.w,s.d
    def stair_side(s,sx,xf,sw,y0,y1,dep,trim,a,b):
        K=s.K; n=len(K.parts); stairs2(K,0,xf,sw,y0,y1,s.st,trim,depth=dep,hi=HI,posts=(HI or a==0 or s.k not in ROUNDBIG))
        for p in K.parts[n:]:
            x=p.vertices[:,0].copy(); z=p.vertices[:,2].copy()
            if sx>0: p.vertices[:,0]=z; p.vertices[:,2]=-x
            else: p.vertices[:,0]=-z; p.vertices[:,2]=x
        s.info['stairs'].append(dict(frm=a,to=b,dir='E' if sx>0 else 'W',c=0.0,w=sw,top=xf,bottom=xf+dep))
    def zmap(s,z):
        z=z-s.E/2
        zm=getattr(s,'_zm',None)
        if zm and z<zm[0]: z=zm[0]-(zm[0]-z)*zm[1]
        return z
    def writeinfo(s):
        import json
        out=dict(floors=4 if s.four else 3,tiers=[],stairs=[])
        for t in s.info['tiers']:
            t=dict(t)
            if 'pts' in t: t['pts']=[[round(x,2),round(s.zmap(z),2)] for x,z in t['pts']]
            else:
                w_,d_=t.pop('size'); cz=t.pop('cz',0.0); f=s.zmap(cz+d_/2); bk=s.zmap(cz-d_/2); t['c']=[round(t.pop('cx',0.0),2),round((f+bk)/2,2)]; t['size']=[round(w_,2),round(f-bk,2)]
            t['h']=round(t['h'],2); out['tiers'].append(t)
        for st in s.info['stairs']:
            st=dict(st)
            if st['dir']=='S': st['top']=round(s.zmap(st['top']),2); st['bottom']=round(s.zmap(st['bottom']),2)
            else: st['c']=round(s.zmap(st['c']),2); st['top']=round(st['top'],2); st['bottom']=round(st['bottom'],2)
            out['stairs'].append(st)
        os.makedirs('info',exist_ok=True); json.dump(out,open(f'info/{s.k}.json','w'),ensure_ascii=False)
    def roofshift(s):
        E=s.E
        if not E: return
        zt=-(TD0 if s.four else 12.0)/2-E; lim=-MAPD/2+0.12                      # 꼭대기 층 뒤 끝 / 맵 뒤 가장자리
        ms=list(s.K.parts)+list(s.K.extra)
        for p in ms: p.vertices[:,2]-=E/2
        zmin=min(p.vertices[:,2].min() for p in ms)
        if zmin<lim:
            f=(zt-lim)/(zt-zmin); s._zm=(zt,f)
            for p in ms:
                z=p.vertices[:,2]; b=z<zt; z[b]=zt-(zt-z[b])*f; p.vertices[:,2]=z
    def rail1v1(s):
        # 1대1 옥상 난간(허리 높이, 네 변 다 막음 — 앞 계단 틈은 문). 별도 노드 'rail1v1': 개발이 1대1일 때만 켜요.
        K=s.K; n=len(K.parts); tt,ts,sa=s.tone; m=K.mat('rail1v1',T(s.k,'side'),tint=(ts,ts,ts),sat=sa); iron=m   # 재질 이름 'rail1v1' 하나 — 개발이 장수를 가리면 반투명으로
        if s.k=='italy': rail_ring(K,6.8,3.665,s.y,m,gap=1.1/6.8,hi=HI,h=0.56,n=44)          # 이탈리아만 타원 옥상(네모 넓이의 약 79%)
        else: rail_rect(K,13.6,7.33,s.y,m,{'S':[(0,2.2)]},hi=HI,h=0.56,inset=0.0)
        for x in np.linspace(-1.0,1.0,7): K.box(x,7.33/2,0.07,0.07,s.y,s.y+0.56,iron,None,u=.3,v=.3)      # 문 창살
        K.box(0,7.33/2,2.2,0.09,s.y+0.5,s.y+0.58,iron,iron,u=1,v=.2); K.box(0,7.33/2,2.2,0.09,s.y+0.08,s.y+0.15,iron,iron,u=1,v=.2)
        K.named={'rail1v1':K.parts[n:]}; del K.parts[n:]
    def water(s):
        if s.k not in WATER: return
        K=s.K; src=G+('australia-sea.png' if s.k=='australia' else f'{s.k}-water.png'); m=K.mat('sea',src,size=512 if HI else 160)
        K.add([[-70,-0.25,-70],[70,-0.25,-70],[70,-0.25,30],[-70,-0.25,30]],[[0,2,1],[0,3,2]],[[0,0],[17.5,0],[17.5,12.5],[0,12.5]],m)   # 맵 바닥보다 0.25 아래, 맵 밖 사방
    def save(s):
        s.roofshift(); s.water(); s.rail1v1(); s.writeinfo()
        p=('out-hi/' if HI else 'out/')+s.k+'.glb'; os.makedirs(os.path.dirname(p),exist_ok=True); n=s.K.export(p); print(s.k,'hi' if HI else 'web',n, sum(len(p_.faces) for p_ in s.K.parts)); return n
def corners(w,d,i=0.8): return [(sx*(w/2-i),sz*(d/2-i)) for sx in (-1,1) for sz in (-1,1)]
def arc_flat(K,a0,b0,a1,b1,y,m,ta,tb,n=36,u=3.0):
    t=np.linspace(ta,tb,n+1); V=np.vstack([np.c_[a0*np.cos(t),np.full(n+1,y),b0*np.sin(t)],np.c_[a1*np.cos(t),np.full(n+1,y),b1*np.sin(t)]]); F=[]
    for i in range(n): F+=[[i,n+1+i,i+1],[i+1,n+1+i,n+2+i]]
    K.add(V,F,np.c_[V[:,0]/u,V[:,2]/u],m)
def lattice_solid():
    p=G+'france-lattice-solid.png'
    if not os.path.exists(p):
        im=Image.open(keyed('france-lattice.png')).convert('RGBA'); bg=Image.new('RGBA',im.size,(58,40,30,255)); bg.alpha_composite(im); bg.convert('RGB').save(p)
    return p
B={}
def reg(f): B[f.__name__]=f; return f
# ---------------- 나라별 ----------------
@reg
def canada(S):
    K=S.K; cliff=S.m('cliff','canada-cliff.png'); falls=S.m('falls','canada-falls.png'); foam=S.c('foam',(240,248,250)); pool=S.c('pool',(90,170,190))
    y,w,d=S.levels(wall=cliff,dside=cliff,rnd=True)
    ta,tb=np.pi*1.04,np.pi*1.96; a,b=w/2-0.2,d/2-0.2; H=3.4
    K.ring(a+1.3,b+1.3,0,y+H,cliff,u=3,v=3,ta=ta,tb=tb); K.ring(a+0.25,b+0.25,y,y+H,cliff,u=3,v=3,ta=ta,tb=tb)   # 말발굽 절벽(뒤)
    arc_flat(K,a+0.25,b+0.25,a+1.3,b+1.3,y+H,pool,ta,tb)                                                          # 절벽 위 강물
    K.ring(a+0.1,b+0.1,y+0.05,y+H-0.25,falls,u=2.2,v=H,ta=ta+0.1,tb=tb-0.1)
    for q,(r0,r1,ya,yb) in enumerate([(0.1,0.16,H-0.25,H-0.08),(0.16,0.3,H-0.08,H+0.02)]):
        tt=np.linspace(ta+0.1,tb-0.1,37); V=np.vstack([np.c_[(a+r0)*np.cos(tt),np.full(37,y+ya),(b+r0)*np.sin(tt)],np.c_[(a+r1)*np.cos(tt),np.full(37,y+yb),(b+r1)*np.sin(tt)]]); F=[]
        for i in range(36): F+=[[i,i+1,38+i],[i,38+i,37+i]]
        K.add(V,F,np.c_[np.r_[tt,tt]*3,np.r_[np.zeros(37),np.full(37,.1)]],falls)                                      # 쏟아지는 물
    for i,t in enumerate(np.linspace(ta+0.15,tb-0.15,12 if HI else 6)): rock(K,(a-0.35)*np.cos(t),(b-0.35)*np.sin(t),0.55,0.5,0.5+0.25*(i%3),foam,seed=i,n=6,rows=2,taper=0.5)   # 물보라 더미
    arc_flat(K,a-1.6,b-1.6,a+0.1,b+0.1,y+0.03,pool,ta,tb)
    for i,(t,hh) in enumerate([(ta-0.12,2.2),(tb+0.12,2.0),(ta-0.3,1.2),(tb+0.3,1.3)]): rock(K,(a+0.7)*np.cos(t),(b+0.7)*np.sin(t),1.0,0.9,y+hh,cliff,seed=20+i,n=7,rows=3)
@reg
def mexico(S):
    K=S.K; fac=S.m('fac','mexico-facade.png'); stone=S.m('tow','mexico-tower.png'); tile=S.c('terracotta',(190,95,60))
    y,w,d=S.levels(wall=fac,dside=fac)
    for row,(zz,yy,n) in enumerate([(-d/2+2.0,y,6),(-d/2+0.85,y+0.9,7)]):                        # 언덕 집 두 줄(뒤가 높음)
        if row: K.box(0,zz,w-0.6,1.7,y,yy,stone,S.roof,u=2,v=.9)
        ww=(w-1.2)/n
        for i in range(n):
            x=-w/2+0.6+ww*(i+.5); h=1.25+0.35*((i*3+row)%3); box2(K,x,zz,ww*0.97,1.45,yy,yy+h,fac,None,u=ww*0.97*4,v=h,u0=0.25*((i+row*2)%4)+0.01)
            K.box(x,zz,ww*0.97+0.12,1.57,yy+h,yy+h+0.1,tile,tile,u=1,v=.2); K.box(x,zz,ww*0.97-0.1,1.35,yy+h+0.1,yy+h+0.22,stone,S.roof,u=1,v=.2)
    for sx in (-1,1):                                                                             # 광장 정자(가운데 양옆)
        cx=sx*(TW/2+1.0); pz=S.E/2; y_=y; y=L2; K.cylinder(cx,pz,0.9,y,y+0.22,stone,top=S.top,n=8)
        for t in np.linspace(0,2*np.pi,8,endpoint=False): K.box(cx+0.72*np.cos(t),pz+0.72*np.sin(t),0.09,0.09,y+0.22,y+1.25,S.c('iron',(60,70,60)),None,u=.3,v=.3)
        K.cone(cx,pz,1.0,y+1.25,y+1.75,tile,n=8)
    y=S.y
@reg
def turkiye(S):
    K=S.K; tuff=S.m('tuff','turkiye-tuff.png'); cap=S.m('cap','turkiye-cap.png')
    y,w,d=S.levels(wall=tuff,dside=tuff,batter=0.5,pil=0)
    def chimney(x,z,y0,h,r,seed):
        rock(K,x,z,r,r,h,tuff,seed=seed,n=9,rows=5,taper=0.38,y0=y0,p=0.8,jit=0.1); rock(K,x,z,r*0.95,r*0.95,r*0.9,cap,seed=seed+50,n=9,rows=3,taper=0.25,y0=y0+h*0.97,p=2.2,jit=0.1)
    for i,(x,z,h,r) in enumerate([(-5.4,-2.0,3.8,1.25),(5.4,-2.0,3.3,1.15),(-2.2,-d/2+0.3,4.8,1.4),(2.4,-d/2+0.2,4.2,1.3)]): chimney(x,z,y,h,r,i)
    for i,(x,z) in enumerate(corners(BW,BD,0.9)+[(-PW/2+1,0),(PW/2-1,0)]): chimney(x,z,L2 if i<4 else L1,2.0+0.4*(i%3),0.75,10+i)
    for i,(x,z,col) in enumerate([(-7.5,-PD/2-0.5,(225,110,50)),(7.8,-PD/2+0.5,(235,190,60))]):   # 열기구
        by=y+6.5+i*0.8; cm=S.c(f'bal{i}',col); K.dome(x,z,1.1,by,cm,h=1.2,n=12,rows=5); K.cone(x,z,0.18,by-1.3,by,cm,n=12,r1=1.1); K.box(x,z,0.3,0.3,by-1.75,by-1.45,S.c('basket',(110,75,45)),None,u=.3,v=.3)
@reg
def israel(S):
    K=S.K; seats=S.m('seats','israel-seats.png'); col=S.m('col','israel-column.png'); lime=S.side
    y,w,d=S.levels(roof=seats,deck=seats,rnd=True)
    for i in range(5):                                                                             # 반원 관람석(뒤로 갈수록 높음)
        a0,b0=w/2-0.3+i*0.62,d/2-0.3+i*0.62; yy=y+0.34*(i+1); ta,tb=np.pi*1.02,np.pi*1.98
        K.ring(a0,b0,0 if i==4 else y,yy,S.wall,u=3,v=2,ta=ta,tb=tb) if i==4 else K.ring(a0,b0,yy-0.34,yy,lime,u=2,v=.34,ta=ta,tb=tb)
        arc_flat(K,a0,b0,a0+0.62,b0+0.62,yy,seats,ta,tb,u=2)
    a4,b4=w/2-0.3+5*0.62,d/2-0.3+5*0.62; K.ring(a4,b4,0,y+1.7,S.wall,u=3,v=2.4,ta=np.pi*1.02,tb=np.pi*1.98)
    for i,t in enumerate(np.linspace(np.pi*1.12,np.pi*1.88,9)):                                     # 꼭대기 기둥 줄(일부는 부러짐)
        h=2.4 if i%3!=1 else 1.1+0.3*(i%2); x,z=(a4-0.35)*np.cos(t),(b4-0.35)*np.sin(t)
        K.cylinder(x,z,0.3,y+1.7,y+1.7+h,col,n=12,u=1); K.box(x,z,0.75,0.75,y+1.7,y+1.86,lime,lime,u=1,v=.3)
        if h>2: K.box(x,z,0.8,0.8,y+1.7+h,y+1.9+h,lime,lime,u=1,v=.3)
@reg
def ireland(S):
    K=S.K; strata=S.m('strata','ireland-strata.png'); grass=S.m('grass','ireland-grass.png')
    y,w,d=S.levels(wall=strata,roof=grass,deck=grass,dside=strata,wall1=strata,top1=grass,batter=0.45,pil=0)
    r=random.Random(3)
    for i in range(16):                                                                             # 바다 바위 기둥·절벽 돌출
        t=np.pi*(0.15+1.7*i/15)+np.pi/2; x,z=(PW/2+0.3)*np.cos(t)*1.02,(PD/2+0.3)*np.sin(t)*1.02
        rock(K,x,z,r.uniform(0.6,1.1),r.uniform(0.6,1.0),r.uniform(0.9,2.3),strata,seed=i,n=7,rows=3,cap=grass if i%3==0 else None)
    rocky_edges(K,strata,[(PW,PD,0,L1),(BW,BD,L1,L2-L1),(TW,TD,L2,L3-L2)],seed=8,cap=grass,size=(0.8,1.5))
    lime=S.c('tower',(150,145,135)); K.cylinder(-4.2,-d/2+1.3,0.85,y,y+2.4,lime,top=lime,n=14); K.crenel(-4.2,-d/2+1.3,1.9,1.9,y+2.4,lime,size=0.26,gap=0.24)   # 절벽 위 둥근 전망 탑
    K.cylinder(-3.2,-d/2+1.5,0.5,y,y+1.5,lime,top=lime,n=10)
@reg
def chile(S):
    K=S.K; gran=S.m('gran','chile-granite.png'); lake=S.m('lake','chile-lake.png',fb=T('chile','top')); snow=S.c('snow',(242,246,250))
    y,w,d=S.levels(wall=gran,dside=gran,batter=0.4,pil=0)
    for i,(x,h,ln) in enumerate([(-3.4,7.2,(-0.03,0.02)),(0.2,8.6,(0.02,0.03)),(3.7,7.6,(0.05,0.0))]): rock(K,x,-d/2-0.7,1.7,1.5,h,gran,seed=i+1,n=7,rows=6,taper=0.3,y0=y-1.5,p=0.7,jit=0.14,lean=ln,cap=snow,capf=0.84)
    for i,(x,z,h) in enumerate([(-6.2,-d/2+0.2,3.2),(6.0,-d/2+0.3,2.8),(-1.6,-d/2-0.2,3.6),(1.9,-d/2-0.3,3.0)]): rock(K,x,z,1.3,1.1,h,gran,seed=10+i,n=7,rows=4,y0=y-0.6)
    K.disc(PW/2-1.2,PD/2-1.2,L1+0.03,lake,hole=(BW/2+0.4,BD/2+0.4)); rocky_edges(K,gran,[(BW,BD,L1,L2-L1),(TW,TD,L2,L3-L2),(PW,PD,0,L1)],seed=5)
@reg
def portugal(S):
    K=S.K; lime=S.m('lime','portugal-limestone.png')
    y,w,d=S.levels(wall=lime,dside=lime,trim=S.m('trim2','portugal-limestone.png'),rails=False)
    for (ww,dd,yy) in [(PW,PD,L1),(BW,BD,L2),(w,d,y)]: K.crenel(0,0,ww-0.2,dd-0.2,yy,lime,size=0.36 if HI else 0.5,gap=0.3 if HI else 0.5)
    zc=-d/2+1.7; tw,td=3.6,3.0
    box2(K,0,zc,tw,td,y,y+3.0,lime,S.roof,u=2,v=3.0); K.box(0,zc,tw+0.5,td+0.5,y+2.75,y+3.0,lime,lime,u=2,v=.5); K.crenel(0,zc,tw+0.5,td+0.5,y+3.0,lime,size=0.28,gap=0.24)
    box2(K,0,zc,2.5,2.1,y+3.0,y+4.5,lime,S.roof,u=2,v=1.5); K.crenel(0,zc,2.5,2.1,y+4.5,lime,size=0.24,gap=0.22)
    K.box(0,zc+td/2+0.28,2.4,0.56,y+1.5,y+1.62,lime,lime,u=1,v=.3)                                 # 앞 발코니
    for x in np.linspace(-1.05,1.05,5): K.box(x,zc+td/2+0.5,0.1,0.1,y+1.62,y+2.3,lime,None,u=.3,v=.3)
    K.box(0,zc+td/2+0.28,2.5,0.62,y+2.3,y+2.42,lime,lime,u=1,v=.3)
    def turret(x,z,y0,r=0.42,h=1.2): K.cone(x,z,r*0.5,y0-0.5,y0,lime,n=10,r1=r); K.cylinder(x,z,r,y0,y0+h,lime,n=10); K.dome(x,z,r*1.08,y0+h,lime,h=r*1.2,n=10,rows=4); K.cone(x,z,0.05,y0+h+r*1.2,y0+h+r*1.2+0.3,lime,n=5)
    for sx in (-1,1):
        for sz in (-1,1): turret(sx*(tw/2+0.2),zc+sz*(td/2+0.2),y+2.6,r=0.36,h=0.9)
    for (x,z) in corners(w,d,0.15): turret(x,z,y+0.2)
    for (x,z) in corners(BW,BD,0.15)[1::2]: turret(x,z,L2+0.2)
@reg
def finland(S):
    K=S.K; logs=S.m('logs','finland-logs.png'); snow=S.m('snow','finland-snowroof.png'); pineg=S.c('pine',(38,84,58)); sn=S.c('snowc',(240,245,250))
    y,w,d=S.levels(wall=logs,roof=snow,deck=snow,dside=logs,top1=snow,trim=logs,pil=0)
    zc=-d/2+1.8; box2(K,0,zc,5.6,2.6,y,y+1.7,logs,None,u=2.4,v=1.7); K.gable(0,zc,6.6,3.6,y+1.7,1.5,snow,end=logs,u=2)
    K.box(1.7,zc-0.2,0.5,0.5,y+2.2,y+3.5,S.c('chimney',(95,90,88)),sn,u=.5,v=.5)
    K.box(0,zc+1.75,3.0,0.9,y,y+0.14,logs,logs,u=1,v=.3)                                            # 현관 마루와 지붕
    for x in (-1.35,1.35): K.box(x,zc+2.1,0.14,0.14,y+0.14,y+1.5,logs,None,u=.4,v=.4)
    K.gable(0,zc+1.75,3.3,1.2,y+1.5,0.45,snow,end=logs,rot=0)
    for i,(x,z,yy,h) in enumerate([(-5.6,-d/2+1.0,y,3.4),(5.5,-d/2+1.2,y,3.0),(-4.6,-d/2+2.3,y,2.3),(4.7,-d/2+2.6,y,2.5)]+[(x,z,L2,2.6) for x,z in corners(BW,BD,1.0)]+[(x,z,L1,3.0) for x,z in corners(PW,PD,0.9)]): pine(K,x,z,yy,h,pineg,snow=sn)
    for i in range(4): K.cylinder(3.3+0.0,zc+1.2+i*0.0,0.001,y,y+0.001,logs,n=3) if False else None
    for j in range(3):
        for i in range(4-j): K.box(3.4+0.0,zc+1.55+i*0.22+j*0.11,0.9,0.2,y+j*0.19,y+j*0.19+0.2,logs,logs,u=.6,v=.4)      # 장작더미
@reg
def greece(S):
    K=S.K; ww=S.m('ww','greece-whitewash.png'); white=S.c('white',(246,246,242)); blue=S.c('blue',(45,95,170))
    y,w,d=S.levels(wall=ww,dside=ww,trim=white,pil=0)
    r=random.Random(5)
    for row,(zz,yy,n) in enumerate([(-d/2+2.2,y,5),(-d/2+0.95,y+1.0,6)]):                           # 계단식 흰 집
        if row: K.box(0,zz,w-0.5,1.9,y,yy,white,white,u=2,v=1)
        wd=(w-1.0)/n
        for i in range(n):
            x=-w/2+0.5+wd*(i+.5); h=1.1+0.4*r.random(); bw=wd*r.uniform(0.82,0.96)
            box2(K,x,zz,bw,1.6,yy,yy+h,ww,white,u=bw*2.4,v=h*1.6,u0=r.random(),v0=r.random()*0.4); K.box(x,zz,bw+0.1,1.7,yy+h,yy+h+0.1,white,white,u=1,v=.3)
            if i%2==0: K.box(x+bw*0.2,zz,bw*0.5,1.2,yy+h+0.1,yy+h+0.75,ww,white,u=2,v=1)
    K.box(-w/2+1.0,-d/2+2.3,0.5,2.2,y,y+0.5,white,white,u=1,v=.5)
    cx,cz=w/2-1.3,-d/2+1.2; K.cone(cx,cz,0.85,y+1.0,y+2.8,white,n=12,r1=0.7); K.cone(cx,cz,0.9,y+2.8,y+3.5,S.c('thatch',(150,120,80)),n=12)   # 흰 풍차
    for a in range(8): t=a*np.pi/4; K.box(cx+np.cos(t)*0.75,cz+0.85,0.05,0.05,y+2.6+np.sin(t)*0.75-0.75,y+2.6+np.sin(t)*0.75+0.75,S.c('spoke',(90,70,50)),None,u=.2,v=.2) if a<4 else None
@reg
def slovakia(S):
    K=S.K; ruin=S.m('ruin','slovakia-ruin.png'); grass=S.c('grass',(120,150,80))
    y,w,d=S.levels(wall=ruin,dside=ruin,batter=0.35,pil=0,rails=False)
    r=random.Random(9)
    for (ww,dd,yy) in [(PW,PD,L1),(BW,BD,L2),(w,d,y)]:                                               # 무너진 성벽(높이가 들쭉날쭉)
        for sd in range(4):
            L=ww if sd<2 else dd; n=int(L/1.3)
            for i in range(n):
                f=-L/2+L*(i+.5)/n; h=r.choice([0.25,0.5,0.9,1.3,0.0,0.7])
                if h==0 or (sd==0 and abs(f)<2.0): continue
                x,z=((f,dd/2-0.25) if sd==0 else (f,-dd/2+0.25) if sd==1 else (-ww/2+0.25,f) if sd==2 else (ww/2-0.25,f))
                K.box(x,z,(L/n) if sd<2 else 0.4,0.4 if sd<2 else (L/n),yy,yy+h,ruin,ruin,u=1.2,v=1.2)
    zc=-d/2+1.5; K.cylinder(-1.5,zc,1.45,y,y+3.8,ruin,top=ruin,n=18,u=2); K.crenel(-1.5,zc,2.5,2.5,y+3.8,ruin,size=0.3,gap=0.28)   # 둥근 주탑
    box2(K,2.4,zc,3.0,2.2,y,y+2.3,ruin,ruin,u=2,v=2.3); box2(K,3.2,zc,1.2,2.2,y+2.3,y+3.1,ruin,ruin,u=2,v=1)                       # 무너진 궁전 벽
    box2(K,5.3,zc+0.4,1.6,1.6,y,y+1.6,ruin,ruin,u=2,v=1.6)
@reg
def hungary(S):
    K=S.K; goth=S.m('goth','hungary-gothic.png'); dome=S.m('dome','hungary-dome.png'); cream=S.c('cream',(232,220,196))
    y,w,d=S.levels(wall=goth,dside=goth,trim=cream)
    zc=-d/2+1.5
    def spire(x,z,y0,h,r=0.2): K.box(x,z,r*1.7,r*1.7,y0,y0+h*0.35,cream,None,u=.5,v=.5); K.cone(x,z,r*1.1,y0+h*0.35,y0+h,dome,n=6)
    box2(K,0,zc,w-0.8,2.2,y,y+1.7,goth,None,u=3.2,v=1.7); K.hip(0,zc,w-0.6,2.4,y+1.7,0.8,dome,top_ratio=0.0,u=2)                     # 긴 날개
    for x in np.linspace(-w/2+0.5,w/2-0.5,13): spire(x,zc+1.15,y+1.7,0.9,0.12)
    box2(K,0,zc,4.2,2.8,y,y+2.3,goth,None,u=2.1,v=2.3)                                                                                 # 가운데 본채
    K.cylinder(0,zc,1.55,y+2.3,y+3.5,goth,n=16,u=1.6)                                                                                   # 돔 받침(16면)
    for t in np.linspace(0,2*np.pi,16,endpoint=False): spire(1.6*np.cos(t),zc+1.6*np.sin(t),y+2.3,1.7,0.1)
    K.dome(0,zc,1.5,y+3.5,dome,h=1.9,n=16,rows=7); spire(0,zc,y+5.3,1.9,0.16)
    for sx in (-1,1): box2(K,sx*2.6,zc+0.9,0.9,0.9,y,y+3.2,goth,None,u=.9,v=3.2); spire(sx*2.6,zc+0.9,y+3.2,2.2,0.34); box2(K,sx*(w/2-1.0),zc,1.6,2.6,y,y+2.1,goth,None,u=1.6,v=2.1); K.hip(sx*(w/2-1.0),zc,1.8,2.8,y+2.1,1.1,dome)
@reg
def czechia(S):
    K=S.K; goth=S.m('goth','czechia-gothic.png'); slate=S.m('slate','czechia-slate.png'); gold=S.c('gold',(210,170,70))
    y,w,d=S.levels(wall=goth,dside=goth)
    zc=-d/2+1.5; tw,td=3.4,2.6
    box2(K,0,zc,tw,td,y,y+4.4,goth,None,u=1.7,v=2.2); K.box(0,zc,tw+0.4,td+0.4,y+4.0,y+4.4,goth,goth,u=1.7,v=.5); K.crenel(0,zc,tw+0.4,td+0.4,y+4.4,goth,size=0.22,gap=0.2)
    K.hip(0,zc,tw-0.1,td-0.1,y+4.4,3.2,slate,top_ratio=0.0,u=1.5)
    for sx in (-1,1):
        for sz in (-1,1): x,z=sx*(tw/2+0.05),zc+sz*(td/2+0.05); K.cylinder(x,z,0.26,y+3.9,y+5.0,goth,n=8); K.cone(x,z,0.32,y+5.0,y+6.2,slate,n=8); K.cone(x,z,0.05,y+6.2,y+6.5,gold,n=4)
    for x in (-0.9,0.9): K.cone(x,zc,0.05,y+7.55,y+7.95,gold,n=4)
    K.box(0,zc+td/2+0.02,1.3,0.06,y,y+1.9,S.c('gate',(40,32,28)),None,u=1,v=1)                                                        # 문 아치(어두운 통로)
    for i,x in enumerate(np.linspace(-w/2+1.0,w/2-1.0,6)):                                                                            # 다리 난간 등불 기둥
        for z in (d/2-0.35,): K.box(x,z,0.3,0.3,y,y+0.9,goth,goth,u=.6,v=.6); K.box(x,z,0.07,0.07,y+0.9,y+1.7,S.c('iron',(40,40,45)),None,u=.2,v=.2); K.box(x,z,0.22,0.22,y+1.7,y+1.95,S.c('lamp',(250,215,130)),None,u=.2,v=.2)
@reg
def lithuania(S):
    K=S.K; brick=S.m('brick','lithuania-brick.png'); tile=S.m('tile','lithuania-tile.png')
    y,w,d=S.levels(wall=brick,dside=brick,wall1=S.side,rails=False)
    for (ww,dd,yy) in [(PW,PD,L1),(BW,BD,L2),(w,d,y)]: K.crenel(0,0,ww-0.2,dd-0.2,yy,brick,size=0.4,gap=0.32)
    def tower(x,z,y0,r,h): K.cylinder(x,z,r,y0,y0+h,brick,n=14,u=1.6); K.cylinder(x,z,r+0.12,y0+h-0.3,y0+h,brick,n=14,u=1.6); K.cone(x,z,r+0.3,y0+h,y0+h+r*1.9,tile,n=14); K.cone(x,z,0.05,y0+h+r*1.9,y0+h+r*1.9+0.35,S.c('gold',(210,170,70)),n=4)
    for (x,z) in corners(w,d,0.2): tower(x,z,y-1.0,0.95,3.6)
    for (x,z) in corners(PW,PD,0.3): tower(x,z,0,1.05,3.4)
    zc=-d/2+1.6; box2(K,0,zc,4.2,2.6,y,y+3.8,brick,None,u=2.1,v=1.9); K.hip(0,zc,4.6,3.0,y+3.8,1.9,tile,u=1.5)                        # 주탑(본채)
    box2(K,0,zc+1.7,1.6,0.9,y,y+1.6,brick,None,u=1.6,v=1.6); K.gable(0,zc+1.7,1.9,1.2,y+1.6,0.6,tile,rot=np.pi/2,end=brick)
@reg
def netherlands(S):
    K=S.K; wood=S.m('wood','netherlands-wood.png'); sail=S.m('sail','netherlands-sail.png',alpha=True); thatch=S.c('thatch',(120,95,60)); white=S.c('white',(238,236,228)); green=S.c('green',(60,105,70))
    y,w,d=S.levels()
    for i,(x,z,h,a) in enumerate([(-6.2,-d/2+1.6,3.3,0.3),(0,-d/2+1.3,3.8,0.75),(6.2,-d/2+1.6,3.3,0.1)]): windmill(K,x,z,y,wood,thatch,sail,white,h=h,ang=a,hi=HI)
    for i,x in enumerate((-3.2,3.2)):                                                                                                  # 초록 나무집(흰 테두리)
        z=-d/2+1.3; box2(K,x,z,2.0,1.6,y,y+1.3,wood,None,u=2,v=1.3,u0=i*0.4); K.gable(x,z,1.9,2.3,y+1.3,1.0,S.roof,rot=np.pi/2,end=wood); K.box(x,z+0.82,0.5,0.04,y,y+0.9,white,None,u=.5,v=.5)
    water=S.c('canal',(70,120,150)); K.box(0,PD/2-0.9,PW-1.0,0.9,L1,L1+0.03,water,water,u=1,v=1) if False else None
@reg
def denmark(S): rowhouses(S,'denmark-facade.png',n=8,span=0.205,start=0.08,hmin=2.3,hmax=3.3,gable_front=False)
@reg
def sweden(S): rowhouses(S,'sweden-facade.png',n=7,span=0.132,start=0.03,hmin=2.8,hmax=3.8,gable_front=True)
@reg
def colombia(S):
    K=S.K; cw=S.m('cw','colombia-wall.png'); wood=S.c('balcony',(110,70,40))
    rowhouses(S,'colombia-facade.png',n=6,span=0.2,start=0.02,hmin=2.0,hmax=2.6,gable_front=False,balcony=wood,wall1=cw)
    K.crenel(0,0,PW-0.2,PD-0.2,L1,cw,size=0.5,gap=0.38)
    for (x,z) in corners(PW,PD,0.2): K.cone(x,z,0.3,L1-0.5,L1,cw,n=8,r1=0.55); K.cylinder(x,z,0.55,L1,L1+1.3,cw,n=8); K.dome(x,z,0.6,L1+1.3,cw,h=0.55,n=8,rows=3)   # 성벽 모서리 초소
def rowhouses(S,texname,n,span,start,hmin,hmax,gable_front,balcony=None,wall1=None):
    K=S.K; fac=S.m('fac',texname); r=random.Random(len(texname))
    y,w,d=S.levels(wall=fac,dside=fac,wall1=wall1,rails=(balcony is None))
    ww=(w-0.8)/n; zc=-d/2+1.25; nh=int(round(1/span))
    for i in range(n):
        x=-w/2+0.4+ww*(i+.5); h=r.uniform(hmin,hmax); bw=ww*0.985
        box2(K,x,zc,bw,2.0,y,y+h,fac,None,u=bw/span,v=h,u0=start+span*(i%max(1,nh-1)))
        rh=r.uniform(0.75,1.05)
        if gable_front:
            K.gable(x,zc,2.2,bw+0.1,y+h,rh,S.roof,rot=np.pi/2,end=fac,u=1.6)
            cap_=S.c('gablecap',(236,226,200)); yy=y+h
            for j,s_ in enumerate((1.0,0.74,0.48,0.24)):                                                                                   # 계단 박공(단마다 흰 덮개돌)
                hh=rh*0.3; ww_=bw*s_; box2(K,x,zc+1.0,ww_,0.16,yy,yy+hh,fac,None,u=bw/span,v=h,u0=start+span*(i%max(1,nh-1))+span*(1-s_)/2,v0=0.82); K.box(x,zc+1.0,ww_+0.08,0.22,yy+hh,yy+hh+0.06,cap_,cap_,u=1,v=.2); yy+=hh+0.06
        else:
            K.gable(x,zc,bw+0.06,2.3,y+h,rh,S.roof,end=fac,u=1.6)
            for dx in ((-bw*0.22,bw*0.22) if bw>1.6 else (0,)): K.box(x+dx,zc+0.75,0.42,0.5,y+h+rh*0.18,y+h+rh*0.18+0.4,fac,None,u=3,v=3); K.gable(x+dx,zc+0.75,0.5,0.6,y+h+rh*0.18+0.4,0.2,S.roof,rot=np.pi/2)   # 지붕창
        K.box(x+r.uniform(-bw*0.3,bw*0.3),zc-0.4,0.26,0.26,y+h+rh*0.4,y+h+rh+0.35,S.side,S.side,u=.6,v=.6)                           # 굴뚝
        if balcony is not None:
            K.box(x,zc+1.2,bw*0.8,0.42,y+h*0.5,y+h*0.5+0.07,balcony,balcony,u=1,v=.2)
            for bx in np.linspace(-bw*0.38,bw*0.38,5): K.box(x+bx,zc+1.38,0.05,0.05,y+h*0.5+0.07,y+h*0.5+0.5,balcony,None,u=.2,v=.2)
            K.box(x,zc+1.38,bw*0.8,0.05,y+h*0.5+0.5,y+h*0.5+0.56,balcony,balcony,u=1,v=.2)
@reg
def switzerland(S):
    K=S.K; ch=S.m('ch','switzerland-chalet.png'); sr=S.m('sr','switzerland-snowrock.png'); rockc=S.m('rockm','chile-granite.png'); pineg=S.c('pine',(40,90,60)); sn=S.c('snowc',(242,246,250))
    y,w,d=S.levels(wall=ch,trim=S.side)
    rock(K,0.3,-d/2-1.6,4.6,3.4,9.6,rockc,seed=4,n=7,rows=9,taper=0.03,y0=0,p=0.75,jit=0.1,lean=(0.045,0.01),cap=sn,u=3,capf=0.6)              # 뾰족하게 휜 봉우리
    rock(K,-4.6,-d/2-1.2,2.6,2.0,4.6,rockc,seed=7,n=6,rows=4,taper=0.2,y0=0,cap=sn,capf=0.75); rock(K,5.0,-d/2-1.3,2.8,2.0,4.0,rockc,seed=8,n=6,rows=4,taper=0.2,y0=0,cap=sn,capf=0.75)
    for i,(x,z,s_) in enumerate([(-5.6,-d/2+1.9,1.0),(5.4,-d/2+1.9,1.0),(-1.9,-d/2+1.5,0.85)]):                                       # 산장(넓은 처마·발코니)
        bw,bd,h=3.2*s_,2.3*s_,1.6*s_; K.box(x,z,bw+0.1,bd+0.1,y,y+0.3,S.side,None,u=1,v=.3); box2(K,x,z,bw,bd,y+0.3,y+0.3+h,ch,None,u=bw*1.0,v=h,u0=0.02+0.25*i)
        K.gable(x,z,bd+1.0,bw+0.9,y+0.3+h,1.1*s_,S.roof,rot=np.pi/2,end=ch,u=1.6); K.box(x,z+bd/2+0.25,bw*0.9,0.5,y+0.3+h*0.55,y+0.3+h*0.55+0.07,S.c('wood',(120,75,40)),S.c('wood',(120,75,40)),u=1,v=.2)
        K.box(x,z+bd/2+0.48,bw*0.9,0.05,y+0.3+h*0.55+0.07,y+0.3+h*0.55+0.4,S.c('wood',(120,75,40)),None,u=1,v=.2)
    for i,(x,z,yy,h) in enumerate([(2.2,-d/2+1.0,y,2.6),(3.3,-d/2+0.8,y,2.0),(-8.0,-BD/2+0.8,L1,2.8) ,(8.1,-BD/2+1.0,L1,2.6),(-9.8,PD/2-1.0,L1,2.2),(9.8,PD/2-1.0,L1,2.4)]): pine(K,x,z,yy,h,pineg,snow=sn if i%2==0 else None)
@reg
def austria(S):
    K=S.K; fac=S.m('fac','austria-facade.png'); cream=S.c('cream',(240,232,205)); green=S.c('copper',(105,135,115)); statue=S.c('statue',(225,222,210))
    y,w,d=S.levels(wall=fac,trim=cream)
    zc=-d/2+1.4
    def block(x,z,bw,bd,h): box2(K,x,z,bw,bd,y,y+h,fac,S.roof,u=bw/ max(1,round(bw/3.0)) ,v=h); K.box(x,z,bw+0.24,bd+0.24,y+h-0.16,y+h,cream,cream,u=1,v=.3); rail_rect(K,bw+0.1,bd+0.1,y+h,cream,hi=HI,h=0.3,inset=0.06,cx=x,cz=z)
    block(0,zc,w-1.0,2.0,2.2); block(0,zc+0.5,5.0,2.6,2.9)                                                                             # 긴 정면 + 가운데 튀어나온 본채
    for sx in (-1,1): block(sx*(w/2-1.6),zc+1.3,2.6,3.8,2.2)                                                                           # 앞으로 나온 양 날개
    for x in np.linspace(-2.2,2.2,6): K.box(x,zc+1.85,0.16,0.16,y+2.9+0.3,y+2.9+0.75,statue,None,u=.3,v=.3)                           # 난간 위 조각
def sail(K,cx,cz,y0,h,r,ln,dirx,m,glass,nt=9,ns=8,lean=0.22):
    """오페라 하우스 돛 지붕 하나(옆모습이 보이게 x축으로 누움): 땅에 닿은 뾰족한 끝에서 솟아 dirx 쪽으로 열림"""
    ts=np.linspace(0,1,nt+1); ss=np.linspace(-1,1,ns+1); V=[];UV=[];F=[]
    for t in ts:
        H=h*np.sqrt(max(0,1-(1-t)**2)); w=r*t**0.6
        for q in ss:
            yy=H*(1-abs(q)**1.7); V.append([cx+dirx*(-ln/2+ln*t+lean*yy),y0+yy,cz+w*q]); UV.append([t*ln/2.2,(q+1)*r/2.2])
    for a in range(nt):
        for b in range(ns): p=a*(ns+1)+b; F+=[[p,p+ns+1,p+ns+2],[p,p+ns+2,p+1]]
    K.add(V,F,UV,m)
    M=V[-(ns+1):]; c0=[cx+dirx*(ln/2),y0,cz]; K.add([c0]+M,[[0,k+1,k+2] for k in range(ns)],[[.5,0]]+[[k/ns,1] for k in range(ns+1)],glass)   # 열린 입(유리)
@reg
def australia(S):
    K=S.K; sh=K.mat('sh',G+'australia-shell.png',tint=(1.0,0.99,0.97),sat=0.45); glass=S.c('glass',(60,84,104)); gran=S.c('podium',(205,170,150))
    y,w,d=S.levels(trim=gran)
    K.box(0,-d/2+2.55,w-1.2,4.5,y,y+0.4,gran,S.roof,u=2,v=.4)                                                                          # 조개 지붕이 서는 넓은 단
    nt,ns=(9,8) if HI else (6,6); yb=y+0.4
    for (cx,cz,h,r,ln,dr) in [(1.4,-d/2+1.9,5.6,1.75,4.8,-1),(4.4,-d/2+1.9,4.2,1.5,3.9,-1),(6.7,-d/2+1.9,3.0,1.2,3.0,-1),(8.0,-d/2+1.9,1.9,0.9,1.9,1),      # 큰 홀
                              (-6.6,-d/2+3.2,4.5,1.45,4.0,-1),(-4.1,-d/2+3.2,3.4,1.25,3.2,-1),(-2.2,-d/2+3.2,2.4,1.0,2.4,-1),(-1.0,-d/2+3.2,1.6,0.8,1.6,1),  # 작은 홀
                              (-7.9,-d/2+0.95,2.0,0.8,2.1,-1),(-6.4,-d/2+0.95,1.4,0.65,1.5,-1)]:                                                              # 뒤쪽 식당
        sail(K,cx,cz,yb,h,r,ln,dr,sh,glass,nt=nt,ns=ns)
@reg
def spain(S):
    K=S.K; br=S.m('br','spain-brick.png'); az=S.m('az','spain-azulejo.png'); water=S.c('canal',(80,140,160)); tile=S.c('tile',(170,80,55))
    y,w,d=S.levels(wall=br,rnd=True)
    ta,tb=np.pi*1.0,np.pi*2.0; a,b=w/2-0.3,d/2-0.3; H=2.3
    K.ring(a,b,y,y+H,br,u=a*np.pi/7/1.0,v=H,ta=ta,tb=tb); K.ring(a-1.3,b-1.3,y,y+H,br,u=(a-1.3)*np.pi/7,v=H,ta=ta,tb=tb); arc_flat(K,a-1.3,b-1.3,a,b,y+H,tile,ta,tb)   # 반원 회랑
    K.ring(a+0.08,b+0.08,y+H-0.2,y+H+0.25,az,u=2,v=.45,ta=ta,tb=tb); K.ring(a-1.38,b-1.38,y+H-0.2,y+H+0.25,az,u=2,v=.45,ta=ta,tb=tb)
    def tower(x,z,h):
        box2(K,x,z,1.7,1.7,y,y+h,br,None,u=1.7,v=h/2); K.box(x,z,2.0,2.0,y+h,y+h+0.2,az,az,u=1,v=.2); box2(K,x,z,1.25,1.25,y+h+0.2,y+h+1.6,br,None,u=1.25,v=1.4)
        K.box(x,z,1.5,1.5,y+h+1.6,y+h+1.75,az,az,u=1,v=.2); K.cylinder(x,z,0.5,y+h+1.75,y+h+2.5,br,n=8); K.cone(x,z,0.62,y+h+2.5,y+h+3.5,tile,n=8)
    tower(-(a-0.65),0.3,4.2); tower(a-0.65,0.3,4.2)
    zc=-(b-0.65); box2(K,0,zc,3.6,2.2,y,y+3.2,br,None,u=1.8,v=3.2); K.hip(0,zc,3.9,2.5,y+3.2,0.9,tile); 
    for sx in (-1,1): box2(K,sx*1.6,zc+0.2,0.9,0.9,y+3.2,y+4.3,br,None,u=.9,v=1.1); K.cone(sx*1.6,zc+0.2,0.65,y+4.3,y+5.1,tile,n=8)
    K.ring(PW/2-0.9,PD/2-0.9,L1+0.02,L1+0.04,water,ta=0,tb=2*np.pi) if False else arc_flat(K,BW/2+0.35,BD/2+0.35,PW/2-0.9,PD/2-0.9,L1+0.03,water,0,2*np.pi,n=60)     # 운하
    for t in (np.pi*0.22,np.pi*0.78):                                                                                                   # 타일 다리
        x,z=(PW/2+BW/2)/2*np.cos(t),(PD/2+BD/2)/2*np.sin(t)*1.0; K.box(x,z,1.1,2.0,L1+0.03,L1+0.28,az,S.top,u=1,v=.3,rot=t-np.pi/2)
@reg
def newzealand(S):
    K=S.K; fj=S.m('fj','newzealand-fjord.png'); falls=S.m('falls','canada-falls.png'); water=S.c('fjord',(60,110,120)); foam=S.c('foam',(238,246,248)); snow=S.c('snowc',(240,244,248))
    y,w,d=S.levels(wall=fj,batter=0.4,pil=0)
    peaks=[(-7.0,-d/2-0.2,2.8,5.4,(0.03,0),0.14),(-3.2,-d/2-0.7,3.2,7.6,(0.02,0.02),0.08),(1.4,-d/2-1.0,3.4,9.4,(-0.01,0.02),0.05),(5.6,-d/2-0.5,3.0,6.6,(-0.03,0),0.1),(8.6,-d/2+0.2,2.2,4.2,(-0.04,0),0.16)]
    for i,(x,z,rx,h,ln,tp) in enumerate(peaks): rock(K,x,z,rx,2.3,h,fj,seed=30+i,n=8,rows=7,taper=tp,y0=0,p=0.9,jit=0.12,lean=ln,cap=snow if h>7 else None,capf=0.72,u=3)
    for i,(x,z,rx,h,ln,tp) in enumerate(peaks[:4]):                                                                                     # 절벽 면을 타고 내려오는 폭포
        fx=x+rx*0.25; hh=h*0.62; zs=[]; N=5
        for q in range(N+1): f=(y+ (hh-y)*q/N)/h; zs.append(z+2.3*(1-(1-tp)*f**0.9)*0.92+0.12)
        for q in range(N):
            ya=y+(hh-y)*q/N; yb=y+(hh-y)*(q+1)/N; wq=0.42-0.2*q/N; wr=0.42-0.2*(q+1)/N
            K.add([[fx-wq,ya,zs[q]],[fx+wq,ya,zs[q]],[fx+wr,yb,zs[q+1]],[fx-wr,yb,zs[q+1]]],[[0,1,2],[0,2,3]],[[0,ya/3],[.25,ya/3],[.25,yb/3],[0,yb/3]],falls)
        rock(K,fx,zs[0]+0.25,0.7,0.45,0.45,foam,seed=i,n=6,rows=2,taper=0.5,y0=y)
    K.disc(PW/2-1.2,PD/2-1.2,L1+0.03,water,hole=(BW/2+0.5,BD/2+0.5)); rocky_edges(K,fj,[(PW,PD,0,L1),(BW,BD,L1,L2-L1)],seed=12)
@reg
def poland(S):
    K=S.K; arc=S.m('arc','poland-arcade.png'); brick=S.m('brick','lithuania-brick.png'); cream=S.c('cream',(228,214,186)); copper=S.c('copper',(95,140,120))
    y,w,d=S.levels(wall=arc,trim=cream)
    zc=-d/2+1.6; bw=w-3.0
    box2(K,-1.2,zc,bw,2.6,y,y+2.0,arc,S.roof,u=bw/4,v=2.0); box2(K,-1.2,zc,bw-0.5,2.1,y+2.0,y+2.9,cream,S.roof,u=2,v=1)                # 직물 회관(아치 회랑 + 다락 벽)
    for x in np.linspace(-1.2-bw/2+0.3,-1.2+bw/2-0.3,14):
        for z in (zc+1.05,zc-1.05): K.box(x,z,0.28,0.12,y+2.9,y+3.25,cream,None,u=.4,v=.4); K.cone(x,z,0.1,y+3.25,y+3.5,cream,n=4)
    for sx in (-1,1): K.box(-1.2+sx*(bw/2-0.9),zc+1.5,1.4,0.6,y,y+2.2,arc,S.roof,u=1.4,v=2.2)
    tx=w/2-1.5; box2(K,tx,zc,1.9,1.9,y,y+5.4,brick,None,u=1.9,v=2.7); K.box(tx,zc,2.2,2.2,y+5.4,y+5.6,cream,cream,u=1,v=.2)             # 광장 탑
    for (dx,dz) in [(-1,-1),(1,-1),(-1,1),(1,1)]: K.cone(tx+dx*0.95,zc+dz*0.95,0.16,y+5.6,y+6.3,copper,n=6)
    K.cylinder(tx,zc,0.7,y+5.6,y+6.3,brick,n=8); K.dome(tx,zc,0.8,y+6.3,copper,h=0.9,n=8,rows=4); K.cone(tx,zc,0.14,y+7.2,y+8.2,copper,n=6)
@reg
def luxembourg(S):
    K=S.K; rk=S.m('rock','luxembourg-rock.png'); fort=S.m('fort','luxembourg-fort.png'); slate=S.c('slate',(70,74,86))
    y,w,d=S.levels(wall=fort,wall1=rk,batter=0.5,pil=0,rails=False)
    for (ww,dd,yy) in [(BW,BD,L2),(PW,PD,L1)]: K.crenel(0,0,ww-0.2,dd-0.2,yy,fort,size=0.42,gap=0.34)
    r=random.Random(2)
    for i in range(14):
        t=2*np.pi*i/14+0.2
        if (PD/2+0.5)*np.sin(t)>6.2: continue      # 앞쪽 바위는 걸을 바닥(7.7) 밖으로 나가서 뺌
        rock(K,(PW/2+0.5)*np.cos(t),(PD/2+0.5)*np.sin(t),r.uniform(0.9,1.5),r.uniform(0.8,1.2),r.uniform(0.7,1.2),rk,seed=40+i,n=7,rows=3)
    def turret(x,z,y0,h=2.3): K.cone(x,z,0.35,y0-0.6,y0,fort,n=10,r1=0.62); K.cylinder(x,z,0.62,y0,y0+h,fort,n=10,u=1.4); K.cone(x,z,0.78,y0+h,y0+h+1.3,slate,n=10)
    for (x,z) in corners(BW,BD,0.1): turret(x,z,L2+0.1)
    zc=-BD/2+1.7; box2(K,-3.0,zc,3.6,2.2,y,y+2.4,fort,None,u=1.8,v=2.4); K.hip(-3.0,zc,3.9,2.5,y+2.4,1.5,slate); box2(K,2.6,zc,4.6,2.0,y,y+1.7,fort,None,u=2.3,v=1.7); K.gable(2.6,zc,4.9,2.3,y+1.7,1.1,slate,end=fort)
    box2(K,0.2,zc,1.3,1.3,y,y+3.6,fort,None,u=1.3,v=1.8); K.hip(0.2,zc,1.5,1.5,y+3.6,1.9,slate)
@reg
def japan(S):
    K=S.K; stone=S.m('stone','japan-stonebase.png'); wall=S.m('cw','japan-castlewall.png'); tile=S.m('tile','japan-rooftile.png'); deck=K.mat('deck',T('japan','top3')); gold=S.c('gold',(205,170,70)); white=S.c('plaster',(240,238,230))
    frustum(K,0,0,PW,PD,PW-1.8,PD-1.8,0,L1,stone,S.top,u=2.5)                                                                           # 비스듬한 돌담
    def storey(w_,d_,y0,y1,top,eave=0.9,eh=0.5,cz=0.0):                                                                                 # 흰 벽 + 처마(아래로 처진 경사 지붕 띠)
        box2(K,0,cz,w_,d_,y0,y1-eh,wall,None,u=w_/round(w_/2.6),v=(y1-eh-y0)*1.0); K.hip(0,cz,w_+eave*2,d_+eave*2,y1-eh,eh,tile,top_ratio=(w_-0.3)/(w_+eave*2),u=1.6)
        if top is not None: K.box(0,cz,w_-0.3,d_-0.3*(d_/w_),y1-0.02,y1,tile,top,u=3,v=.1)
    storey(BW-1.0,BD-1.0,L1,L2,S.roof); storey(TW,TD,L2,L3,deck)
    S.info['tiers']=[dict(level=1,h=L1,shape='rect',size=[PW-1.8,PD-1.8]),dict(level=2,h=L2,shape='rect',size=[BW-1.3,(BD-1.0)-0.3*((BD-1.0)/(BW-1.0))]),dict(level=3,h=L3,shape='rect',size=[TW-0.3,TD-0.3*(TD/TW)])]
    for a_,b_,zf_,w_,dp_ in [(0,1,PD/2-0.8,3.0,D0),(1,2,BD/2-0.4,2.6,D1),(2,3,TD/2+0.1,2.2,D2)]: S.info['stairs'].append(dict(frm=a_,to=b_,dir='S',c=0.0,w=w_,top=zf_,bottom=zf_+dp_))
    rail_rect(K,TW-0.4,TD-0.5,L3,white,{'S':[(0,3.0)]},hi=HI); rail_rect(K,BW-1.4,BD-1.4,L2,white,{'S':[(0,3.4)]},hi=HI)
    stairs2(K,0,PD/2-0.8,3.0,0,L1,S.st,stone,depth=D0,hi=HI); stairs2(K,0,BD/2-0.4,2.6,L1,L2,S.st,white,depth=D1,hi=HI); stairs2(K,0,TD/2+0.1,2.2,L2,L3,S.st,white,depth=D2,hi=HI)
    zc=-TD/2+1.7; y=L3                                                                                                                  # 천수각 3단
    for i,(w_,d_,h) in enumerate([(5.6,2.8,1.5),(4.2,2.2,1.3),(3.0,1.7,1.2)]):
        box2(K,0,zc,w_,d_,y,y+h-0.4,wall,None,u=w_/2,v=(h-0.4)); last=(i==2)
        if last: K.gable(0,zc,w_+1.0,d_+1.1,y+h-0.4,1.1,tile,end=white,u=1.4); K.box(0,zc,w_+1.1,0.14,y+h+0.62,y+h+0.76,tile,None,u=1,v=.2); [K.cone(sx*(w_/2+0.45),zc,0.1,y+h+0.7,y+h+1.15,gold,n=4) for sx in (-1,1)]
        else: K.hip(0,zc,w_+1.3,d_+1.3,y+h-0.4,0.45,tile,top_ratio=0.72,u=1.4); K.gable(0,zc+d_/2+0.3,1.5,0.7,y+h-0.4,0.6,tile,rot=np.pi/2,end=white)
        y+=h
    S.y=L3
@reg
def germany(S):
    K=S.K; col=S.m('col','germany-column.png'); fr=S.m('fr','germany-frieze.png'); sand=S.c('sand',(214,196,160)); bronze=S.c('bronze',(70,120,100))
    y,w,d=S.levels(trim=sand)
    GW,GD=13.0,4.6; H=3.6; zc=-d/2+3.0
    for x in np.linspace(-GW/2+0.7,GW/2-0.7,6):
        for z in (zc-GD/2+0.6,zc+GD/2-0.6): K.box(x,z,0.95,0.95,y,y+0.22,sand,sand,u=1,v=.3); K.cylinder(x,z,0.36,y+0.22,y+H-0.25,col,n=16,u=1.1); K.box(x,z,0.95,0.95,y+H-0.25,y+H,sand,sand,u=1,v=.3)
    for x0,x1 in zip(np.linspace(-GW/2+0.7,GW/2-0.7,6)[:-1],np.linspace(-GW/2+0.7,GW/2-0.7,6)[1:]): K.box((x0+x1)/2,zc,0.3,GD-1.6,y,y+H-0.25,sand,None,u=1,v=1) if abs((x0+x1)/2)>4 else None
    box2(K,0,zc,GW,GD,y+H,y+H+0.75,fr,S.roof,u=GW/4,v=0.75); K.box(0,zc,GW+0.4,GD+0.4,y+H+0.75,y+H+0.95,sand,S.top,u=3,v=.3); box2(K,0,zc,GW*0.55,GD*0.7,y+H+0.95,y+H+1.5,fr,S.top,u=GW*0.55/2,v=0.55)
    if HI: mesh_part(K,'mesh/quad-lo.glb',0,zc+0.2,y+H+1.5,1.5,gain=2.8)
    else: billboard(K,'quad',T('germany','hall'),0,zc+0.3,y+H+1.45,3.4,crop_top=0.22)                                                         # 마차 조각(그림)
    for sx in (-1,1):                                                                                                                   # 양옆 기둥 집
        cx=sx*(GW/2+1.4); box2(K,cx,zc,2.2,3.4,y,y+2.0,S.wall,None,u=2.2,v=2.0); K.gable(cx,zc,2.5,3.7,y+2.0,0.7,S.roof,rot=np.pi/2,end=sand)
        for z in np.linspace(zc-1.3,zc+1.3,4): K.cylinder(cx-sx*1.25,z,0.16,y,y+2.0,col,n=10,u=.6)
@reg
def usa(S):
    K=S.K; gran=S.m('gran','usa-granite.png',fb=T('usa','base-wall')); star=K.mat('star',T('usa','star-side')); cu=S.c('copper',(95,165,145))
    n=11; pts=[]; SZ=0.69 if os.environ.get('MAPV')=='old' else 0.545   # 별 앞뒤 길이(맵 0.8배에 맞춤)
    for i in range(2*n): r=11.0 if i%2==0 else 7.8; t=np.pi*i/n-np.pi/2; pts.append((r*np.cos(t),r*np.sin(t)*SZ))
    poly_prism(K,pts,0,L1,star,S.top,u=3); S.info['tiers']=[dict(level=1,h=L1,shape='poly',pts=pts),dict(level=2,h=L2,shape='rect',size=[13.4,9.2+S.E]),dict(level=3,h=L3,shape='rect',size=[TW,TD])]
    for a_,b_,zf_,w_,dp_ in [(0,1,7.3*SZ/0.69+S.E/2,3.0,D0),(1,2,4.7+S.E/2,2.6,D1),(2,3,TD/2+0.1,2.2,D2)]: S.info['stairs'].append(dict(frm=a_,to=b_,dir='S',c=0.0,w=w_,top=zf_,bottom=zf_+dp_))                                                                                               # 별 모양 요새
    tier(K,13.4,9.2+S.E,L1,L2,S.wall,S.roof,gran,hi=HI); tier(K,TW,TD,L2,L3,gran,S.roof,gran,u=3,hi=HI)
    rail_rect(K,13.4,9.2+S.E,L2,gran,{'S':[(0,3.4)]},hi=HI); rail_rect(K,TW,TD,L3,gran,{'S':[(0,3.0)]},hi=HI)
    stairs2(K,0,7.3*SZ/0.69+S.E/2,3.0,0,L1,S.st,gran,depth=D0,hi=HI); stairs2(K,0,4.7+S.E/2,2.6,L1,L2,S.st,gran,depth=D1,hi=HI); stairs2(K,0,TD/2+0.1,2.2,L2,L3,S.st,gran,depth=D2,hi=HI)
    zc=-TD/2+2.0; frustum(K,0,zc,3.4,3.4,2.6,2.6,L3,L3+2.4,gran,S.roof,u=1.3); K.box(0,zc,3.0,3.0,L3+1.9,L3+2.1,gran,gran,u=1,v=.2)   # 받침대(위로 좁아짐)
    for sx in (-1,1):
        for sz in (-1,1): K.box(sx*1.05,zc+sz*1.05,0.3,0.3,L3+2.4,L3+2.9,gran,gran,u=.4,v=.4)
    if HI: mesh_part(K,'mesh/statue-lo.glb',0,zc,L3+2.4,5.2,yaw=YAW,gain=float(os.environ.get('GAIN','2.8')))
    else: billboard(K,'statue',T('usa','statue'),0,zc+0.1,L3+2.35,3.9,crop_top=0.74)
@reg
def france(S):
    K=S.K; lat=S.m('lat','france-lattice.png',alpha=True); legm=K.mat('legm',lattice_solid()); floor=S.m('floor','france-ironfloor.png',fb=T('france','roof-top')); iron=S.c('iron',(112,78,52))
    tier(K,PW,PD,0,L1,S.side,S.top,S.side,u=3,hi=HI); rail_rect(K,PW,PD,L1,S.side,{'S':[(0,3.8)]},hi=HI); stairs2(K,0,PD/2+0.1,3.0,0,L1,S.st,S.side,depth=D0,hi=HI,posts=False)
    D2W,D2D,D3W,D3D=15.0,10.4,TW,TD
    S.info['tiers']=[dict(level=1,h=L1,shape='rect',size=[PW,PD]),dict(level=2,h=L2,shape='rect',size=[D2W,D2D]),dict(level=3,h=L3,shape='rect',size=[D3W,D3D])]
    for a_,b_,zf_,w_,dp_ in [(0,1,PD/2+0.1,3.0,D0),(1,2,D2D/2+0.1,2.6,D1),(2,3,D3D/2+0.1,2.2,D2)]: S.info['stairs'].append(dict(frm=a_,to=b_,dir='S',c=0.0,w=w_,top=zf_,bottom=zf_+dp_))
    def frame(w_,d_,yy,th=0.4): box2(K,0,0,w_,d_,yy-th,yy,iron,floor,u=1.5,v=th,tu=3); K.box(0,0,w_+0.3,d_+0.3,yy-th-0.12,yy-th,iron,iron,u=1,v=.2); rail_rect(K,w_,d_,yy,iron,{'S':[(0,3.0)]},hi=HI,h=0.55)
    AX,AZ,AY=7.5,4.45,L3+3.0                                                                                                           # 다리가 옥상(13.6×7.33) 밖 귀퉁이를 지나 올라가는 자리, 아치 높이(옥상 위 장수 키 3배)
    for sx in (-1,1):
        for sz in (-1,1):
            leg(K,(sx*(PW/2-1.7),L1,sz*(PD/2-1.5)),(sx*8.3,L2+0.3,sz*5.0),2.5,1.8,legm,segs=4,bend=0.35,u=1.25)
            leg(K,(sx*8.3,L2+0.3,sz*5.0),(sx*AX,AY,sz*AZ),1.8,1.25,legm,segs=5,bend=0.12,u=1.25)
            leg(K,(sx*AX,AY,sz*AZ),(sx*0.42,L3+9.2,sz*0.32),1.25,0.34,legm,segs=7,bend=-0.5,u=1.25)
            K.box(sx*(PW/2-1.7),sz*(PD/2-1.5),3.0,3.0,L1,L1+0.35,S.side,S.side,u=1.5,v=.35)                                             # 다리 받침돌
            K.box(sx*(D3W/2+0.35),sz*(D3D/2+0.3),1.5,0.22,L3-0.42,L3-0.2,iron,iron,u=1,v=.2); K.box(sx*(D3W/2+0.3),sz*(D3D/2+0.45),0.22,1.3,L3-0.42,L3-0.2,iron,iron,u=1,v=.2)   # 옥상 판을 다리에 거는 들보
    for sz in (-1,1):                                                                                                                   # 옥상 위 높은 아치(앞·뒤)
        ts=np.linspace(0,np.pi,17); xs=np.cos(ts)*(AX-0.5); ys=AY-0.1+np.sin(ts)*1.5
        for q in range(16): K.add([[xs[q],ys[q],sz*AZ],[xs[q+1],ys[q+1],sz*AZ],[xs[q+1],ys[q+1]+0.5,sz*AZ],[xs[q],ys[q]+0.5,sz*AZ]],[[0,1,2],[0,2,3]],[[q/3,0],[(q+1)/3,0],[(q+1)/3,.34],[q/3,.34]],lat)
    for sx in (-1,1):                                                                                                                   # 옆 아치
        ts=np.linspace(0,np.pi,13); zs=np.cos(ts)*(AZ-0.4); ys=AY-0.1+np.sin(ts)*1.1
        for q in range(12): K.add([[sx*AX,ys[q],zs[q]],[sx*AX,ys[q+1],zs[q+1]],[sx*AX,ys[q+1]+0.5,zs[q+1]],[sx*AX,ys[q]+0.5,zs[q]]],[[0,1,2],[0,2,3]],[[q/3,0],[(q+1)/3,0],[(q+1)/3,.34],[q/3,.34]],lat)
    frame(D2W,D2D,L2); frame(D3W,D3D,L3)
    for (a,b,fx) in [(PW/2-1.7,PD/2-1.5,1),]:                                                                                           # 다리 사이 아치(앞·뒤·좌·우)
        for sz in (-1,1):
            ts=np.linspace(0,np.pi,13); xs=np.cos(ts)*(a-1.2); ys=L1+0.3+np.sin(ts)*(L2-L1-0.75)
            for i in range(12): K.add([[xs[i],ys[i],sz*b],[xs[i+1],ys[i+1],sz*b],[xs[i+1],ys[i+1]+0.42,sz*b],[xs[i],ys[i]+0.42,sz*b]],[[0,1,2],[0,2,3]],[[i/3,0],[(i+1)/3,0],[(i+1)/3,.34],[i/3,.34]],lat)
        for sx in (-1,1):
            ts=np.linspace(0,np.pi,13); zs=np.cos(ts)*(b-1.1); ys=L1+0.3+np.sin(ts)*(L2-L1-0.75)
            for i in range(12): K.add([[sx*a,ys[i],zs[i]],[sx*a,ys[i+1],zs[i+1]],[sx*a,ys[i+1]+0.42,zs[i+1]],[sx*a,ys[i]+0.42,zs[i]]],[[0,1,2],[0,2,3]],[[i/3,0],[(i+1)/3,0],[(i+1)/3,.34],[i/3,.34]],lat)
    K.box(0,0,1.5,1.2,L3+9.1,L3+9.4,iron,iron,u=1,v=.3); K.box(0,0,0.5,0.4,L3+9.4,L3+10.3,legm,None,u=1.25,v=1.25); K.cone(0,0,0.1,L3+10.3,L3+11.4,iron,n=6)
    stairs2(K,0,D2D/2+0.1,2.6,L1,L2,S.st,iron,depth=D1,hi=HI); stairs2(K,0,D3D/2+0.1,2.2,L2,L3,S.st,iron,depth=D2,hi=HI)
@reg
def italy(S):
    K=S.K; F_=G.replace('g2-3dtex','g2-faces/italy'); stone=K.mat('stone',F_+'italy-base-wall.png',tint=(.70,.70,.74),sat=.55); deck=K.mat('deck',F_+'italy-top3.png',tint=(.80,.78,.78),sat=.45); side=K.mat('sd',F_+'italy-side3.png',tint=(.62,.62,.66),sat=.55); inner=K.mat('inner',F_+'italy-pillar-side.png',tint=(.5,.45,.4)); cor=K.mat('cor',F_+'italy-eave-tile-key.png',alpha=True)
    A,B_=10.0,5.4; PAR=4.6; N=32 if HI else 24; th=0.75; KA=8 if HI else 4; gate=(N//4-1,N//4)                                           # 앞 가운데 두 칸 = 들어가는 문
    tier_round(K,A+0.9,B_+0.9,0,L1,stone,deck,stone,u=3,hi=HI); rail_ring(K,A+0.75,B_+0.75,L1,stone,gap=1.9/(A+0.9),hi=HI,n=56)
    for ti,(y0,y1) in enumerate([(L1,L1+1.15),(L1+1.15,L1+2.3),(L1+2.3,PAR)]):
        h=y1-y0
        def seg(ta,tb,ya,yb,r0=0.0,r1=th):
            P=[]
            for r in (r0,r1):
                for tt in (ta,tb):
                    for yy in (ya,yb): P.append([(A-r)*np.cos(tt),yy,(B_-r*B_/A)*np.sin(tt)])
            P=np.array(P); K.add(P,[[0,2,3],[0,3,1],[4,5,7],[4,7,6],[0,1,5],[0,5,4],[2,6,7],[2,7,3],[1,3,7],[1,7,5],[0,4,6],[0,6,2]],np.c_[[0,0,1,1,0,0,1,1],(P[:,1]-y0)/h],stone)
        for i in range(N):
            t=2*np.pi*i/N; t2=2*np.pi*(i+1)/N; tp=t+(t2-t)*0.24
            if i in gate and ti<2:
                if i==gate[0]: seg(t,tp,y0,y1)
                continue
            seg(t,tp,y0,y1); seg(t+(tp-t)*0.3,t+(tp-t)*0.7,y0,y1-0.24,r0=-0.14,r1=0.0)                                                  # 기둥 + 앞에 붙은 반기둥
            spring=y0+h*0.36; R=h*0.38
            for j in range(KA): ta=tp+(t2-tp)*j/KA; tb_=tp+(t2-tp)*(j+1)/KA; x=((j+.5)/KA)*2-1; seg(ta,tb_,spring+R*np.sqrt(max(0,1-x*x)),y1)
        K.ring(A+0.16,B_+0.16,y1-0.24,y1,cor,u=4,v=0.24)
    K.ring(A-th-0.1,B_-(th+0.1)*B_/A,L1,PAR-0.1,inner,u=4,v=PAR-L1,ta=np.pi*0.62,tb=np.pi*2.38)
    for i,(dd,yy) in enumerate([(th,PAR-0.12),(1.55,PAR-0.4),(2.35,PAR-0.68)]):                                                         # 관람석 3단
        a,b=A-dd,B_-dd*B_/A; K.disc(a,b,yy,deck,hole=(a-0.85,b-0.85*B_/A)); K.ring(a-0.85,b-0.85*B_/A,yy-0.28,yy,side,u=3,v=0.28)
    DA,DB=A-3.2,B_-3.2*B_/A; K.disc(DA,DB,L3,deck); K.ring(DA,DB,L3-0.6,L3,side,u=3,v=0.6)
    S.info['tiers']=[dict(level=1,h=L1,shape='ellipse',size=[2*(A+0.9),2*(B_+0.9)]),dict(level=3,h=L3,shape='ellipse',size=[2*DA,2*DB])]
    S.info['stairs']=[dict(frm=0,to=1,dir='S',c=0.0,w=3.0,top=B_+1.0,bottom=B_+1.0+min(D0,FRONT-B_-1.02)),dict(frm=1,to=3,dir='S',c=0.0,w=2.8,top=DB+0.05,bottom=B_+0.55)]
    stairs2(K,0,B_+1.0,3.0,0,L1,stone,stone,depth=min(D0,FRONT-B_-1.02),hi=HI,posts=False); stairs2(K,0,DB+0.05,2.8,L1,L3,stone,stone,depth=B_-DB+0.5,steps=12,hi=HI,posts=True)   # 문을 지나 가운데 판으로
@reg
def korea(S):
    # 경복궁 근정전처럼: 돌 월대 두 단 + 겹지붕 전각. 옥상(싸우는 판) = 아래 지붕 위 평평한 단, 위층 전각은 옥상 바로 뒤.
    K=S.K; wd=S.m('wd',None) if False else K.mat('wd',T('korea','wd-wall'),tint=(S.tone[1],)*3,sat=S.tone[2]); wdt=K.mat('wdt',T('korea','wd-top'),tint=(S.tone[0],)*3,sat=S.tone[2]); wd2=K.mat('wd2',T('korea','wd2-top'),tint=(S.tone[0],)*3,sat=S.tone[2])
    hall=K.mat('hall',T('korea','hall-side'),tint=(S.tone[1],)*3,sat=S.tone[2]); slope=K.mat('slope',T('korea','roof-slope'),tint=(S.tone[0],)*3,sat=S.tone[2]); deck=K.mat('deck',T('korea','roof4-top'),tint=(S.tone[0],)*3,sat=S.tone[2])
    ledge=K.mat('ledge',T('korea','ledge'),tint=(S.tone[1],)*3,sat=S.tone[2]); red=S.c('pillar',(150,45,35)); wood=S.c('bracket',(60,90,70))
    y,w,d=S.levels(wall=hall,roof=wd2,deck=deck,dside=hall,wall1=wd,top1=wdt,trim=ledge,pil=0)
    frustum(K,0,0,w+1.6,d+1.6,w+0.2,d+0.2,y-0.75,y-0.02,slope,None,u=2.5)                                             # 아래 지붕 처마(옥상 둘레로 내려가는 기와)
    for (x,z) in corners(w,d,0.25): K.cylinder(x,z,0.22,L2,y-0.75,red,n=10,u=.6)                                       # 귀퉁이 붉은 기둥
    zc=-d/2-S.E/2+0.3; W2,D2=w*0.62,S.E*0.85                                                                            # 옥상 바로 뒤 위층 전각
    box2(K,0,zc,W2,D2,y,y+1.6,hall,None,u=W2/3.2,v=1.6)
    K.box(0,zc,W2+0.3,D2+0.3,y+1.6,y+1.85,wood,wood,u=2,v=.3)
    K.hip(0,zc,W2+2.4,D2+2.0,y+1.85,2.1,slope,top_ratio=0.55,u=2.0)
    for x in np.linspace(-W2/2,W2/2,6): K.cylinder(x,zc+D2/2,0.16,y,y+1.6,red,n=10,u=.5)
if __name__=='__main__':
    ks=[a for a in sys.argv[1:] if not a.startswith('--')] or sorted(B)
    for k in ks: S=Site(k); B[k](S); S.save()
