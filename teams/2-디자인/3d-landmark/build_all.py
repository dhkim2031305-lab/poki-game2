# 29곳 상징물 3D (사용자 2026-12-14 "만들어"). 공통 받침(1층)·몸체(2층)·맨 위 판(3층, 4층 맵) + 나라별 장식. 원점 = 맵 가운데.
import sys, os
from kit import *
A3='/home/user/poki-game2/src/assets/map3d/'
FOUR={'usa','france','italy','canada','mexico','turkiye','israel','ireland','chile','portugal','finland','greece','slovakia','japan','hungary','czechia','lithuania'}
PW,PD=21.8,15.0          # 받침(1층) 넓이 — 콜로세움과 같은 비율
BW,BD=18.0,12.0          # 몸체(2층)
TW,TD=13.6,7.6           # 맨 위 판(3층) ≥ 지름 700
def T(k,p): return A3+f'{k}-{p}.webp'
def base(k,round_=False):
    K=Kit(); M=dict(side=K.mat('side',T(k,'side')),top=K.mat('top',T(k,'top')),roof=K.mat('roof',T(k,'roof-top')),wall=K.mat('wall',T(k,'body-side')))
    if os.path.exists(T(k,'top3')): M['top3']=K.mat('top3',T(k,'top3')); M['side3']=K.mat('side3',T(k,'side3'))
    else: M['top3']=M['roof']; M['side3']=M['wall']
    if round_:
        K.ring(PW/2,PD/2,0,L1,M['side'],u=3,v=L1); K.disc(PW/2,PD/2,L1,M['top'],u=5)
        K.ring(BW/2,BD/2,L1,L2,M['wall'],u=6,v=L2-L1); K.disc(BW/2,BD/2,L2,M['roof'],u=6)
    else:
        K.box(0,0,PW,PD,0,L1,M['side'],M['top'],u=3,v=L1); K.box(0,0,BW,BD,L1,L2,M['wall'],M['roof'],u=6,v=L2-L1)
        K.box(0,0,BW+0.5,BD+0.5,L2-0.15,L2+0.1,M['side'],None,u=3,v=0.25)          # 2층 처마 턱
    if k in FOUR:
        if round_: K.ring(TW/2,TD/2,L2,L3,M['side3'],u=5,v=L3-L2); K.disc(TW/2,TD/2,L3,M['top3'],u=5)
        else: K.box(0,0,TW,TD,L2,L3,M['side3'],M['top3'],u=5,v=L3-L2); K.box(0,0,TW+0.4,TD+0.4,L3-0.12,L3+0.08,M['side'],None,u=3,v=0.2)
    return K,M
TOPY=lambda k: L3 if k in FOUR else L2
C=lambda K,key,rgb: K._solid(key,rgb)
# ---- 나라별 장식 (판 둘레·모서리 위주, 가운데는 싸울 자리로 비움) ----
def corners(w,d,inset=0.6): return [(sx*(w/2-inset),sz*(d/2-inset)) for sx in (-1,1) for sz in (-1,1)]
def deco(k,K,M):
    y=TOPY(k); tw,td=(TW,TD) if k in FOUR else (BW,BD)
    stone=M['side']; wall=M['wall']; roof=M['roof']
    if k=='usa':
        cu=C(K,'copper',(92,160,140)); K.box(0,-td/2+1.0,2.2,2.2,y,y+1.6,stone,stone,u=1)      # 받침
        K.cylinder(0,-td/2+1.0,0.75,y+1.6,y+4.6,cu,n=16); K.cone(0,-td/2+1.0,1.1,y+1.6,y+3.2,cu,n=16,r1=0.7)
        K.dome(0,-td/2+1.0,0.55,y+4.6,cu,h=0.7); K.box(0.7,-td/2+1.0,0.25,0.25,y+4.4,y+6.0,cu,cu,u=.3)
        K.cone(0.7,-td/2+1.0,0.35,y+6.0,y+6.6,C(K,'flame',(240,180,60)),n=10)
        for i in range(7): t=np.pi*i/6; K.cone(0.55*np.cos(t),-td/2+1.0+0.0,0.08,y+5.2,y+5.9,cu,n=6)
    elif k=='france':
        iron=C(K,'iron',(120,80,50))
        for sx,sz in corners(PW,PD,2.0):   # 네 다리: 받침 모서리 → 맨 위 판 모서리
            for f in np.linspace(0,1,7):
                x=sx*(1-f)+sx*0.45*f; z=sz*(1-f)+sz*0.45*f; K.box(x,z,0.9,0.9,L1+f*(y-L1)-0.05,L1+(f+1/7)*(y-L1),iron,iron,u=.5,v=.5)
        for lvl,w in [(y,3.0),(y+2.0,1.8),(y+4.0,1.0)]:
            K.box(0,-td/2+1.6,w,w,lvl,lvl+2.0,iron,iron,u=.5,v=.5)
        K.cone(0,-td/2+1.6,0.5,y+6.0,y+7.5,iron,n=8)
    elif k=='italy': pass
    elif k=='germany':
        col=C(K,'sandstone',(214,196,160)); 
        for i in range(6): K.cylinder(-6+i*2.4,-td/2+0.8,0.32,y,y+3.0,col,n=12)
        K.box(0,-td/2+0.8,14.0,1.6,y+3.0,y+3.8,stone,stone,u=2)
        K.box(0,-td/2+0.8,3.2,1.2,y+3.8,y+4.8,C(K,'bronze',(80,130,110)),C(K,'bronze',(80,130,110)),u=1)
    elif k=='netherlands':
        for (x,z) in corners(tw,td,1.2):
            K.cylinder(x,z,0.9,y,y+3.0,wall,n=10); K.cone(x,z,1.1,y+3.0,y+4.2,roof,n=10)
            for a in range(4):
                ang=a*np.pi/2+0.4; K.box(x+np.cos(ang)*1.3,z-1.0,0.25,0.06,y+3.6+np.sin(ang)*1.3-1.3,y+3.6+np.sin(ang)*1.3+1.3,C(K,'sail',(235,225,200)),None,rot=ang,u=.3)
    elif k in ('denmark','sweden','colombia','mexico'):
        cols=[(200,70,50),(230,180,60),(70,120,170),(90,150,90),(220,120,60),(240,220,190)]
        n=7; w=(tw-1)/n
        for i in range(n):
            x=-tw/2+0.5+w*(i+.5); h=2.0+(i%3)*0.5; c=C(K,f'h{i}',cols[i%len(cols)])
            K.box(x,-td/2+1.0,w*0.95,1.8,y,y+h,c,None,u=1); K.gable(x,-td/2+1.0,w*0.95,1.9,y+h,0.9,roof,rot=np.pi/2,end=c)
            K.box(x,-td/2+1.0+0.91,w*0.5,0.02,y+0.6,y+1.4,wall,None,u=1)
        if k=='mexico':
            for sx in (-1,1): K.box(sx*2.2,-td/2+1.0,1.2,1.2,y,y+4.5,C(K,'pink',(220,150,110)),None,u=1); K.cone(sx*2.2,-td/2+1.0,0.8,y+4.5,y+5.8,C(K,'pink',(220,150,110)),n=8)
    elif k=='switzerland':
        snow=C(K,'snow',(240,244,250)); rock=C(K,'rock',(120,115,110))
        K.cone(0,-td/2-2.0,5.0,y,y+7.5,rock,n=7); K.cone(0,-td/2-2.0,2.6,y+3.6,y+7.6,snow,n=7)
        for sx in (-1,1): K.box(sx*4.5,-td/2+1.4,3.4,2.4,y,y+1.8,wall,None,u=2); K.gable(sx*4.5,-td/2+1.4,3.8,2.8,y+1.8,1.2,roof,end=wall)
    elif k=='austria':
        K.box(0,-td/2+0.9,tw-1,1.8,y,y+2.2,wall,roof,u=3); K.gable(0,-td/2+0.9+0.95,4.0,0.2,y+2.2,1.2,C(K,'cream',(240,220,150)),end=C(K,'cream',(240,220,150)))
        K.hip(0,-td/2+0.9,tw-1,1.8,y+2.2,0.8,C(K,'greenroof',(90,120,100)),top_ratio=0.6)
    elif k=='australia':
        sh=C(K,'shell',(245,240,228))
        for i,(x,h) in enumerate([(-4.5,3.5),(-1.5,4.8),(1.5,4.2),(4.5,3.2)]):
            K.cone(x,-td/2+1.6,1.7,y,y+h,sh,n=10,r1=0.15)
    elif k=='canada':
        water=C(K,'water',(120,190,215)); foam=C(K,'foam',(235,245,250))
        K.ring(tw/2+0.2,td/2+0.2,y-2.0,y+0.3,stone,u=3,ta=np.pi*1.1,tb=np.pi*1.9)
        K.ring(tw/2+0.05,td/2+0.05,L1,y,water,u=3,ta=np.pi*1.1,tb=np.pi*1.9)
        K.disc(tw/2-0.5,td/2-0.5,L1+0.05,foam) if False else None
    elif k=='finland':
        log=C(K,'log',(110,75,45)); snow=C(K,'snow',(240,244,250)); pine=C(K,'pine',(40,90,60))
        K.box(0,-td/2+1.4,5.0,2.6,y,y+2.0,log,None,u=1); K.gable(0,-td/2+1.4,5.6,3.2,y+2.0,1.4,snow,end=log)
        for (x,z) in corners(tw,td,0.9): K.cone(x,z,0.8,y,y+2.6,pine,n=8); K.cone(x,z,0.5,y+1.6,y+3.2,snow,n=8)
    elif k=='spain':
        brick=C(K,'brick',(180,90,60))
        K.ring(tw/2,td/2,y,y+2.2,brick,u=2,ta=np.pi,tb=2*np.pi)
        for sx in (-1,1): K.box(sx*(tw/2-0.6),0,1.4,1.4,y,y+6.0,brick,None,u=1); K.hip(sx*(tw/2-0.6),0,1.6,1.6,y+6.0,1.4,roof)
    elif k=='czechia':
        K.box(0,-td/2+1.2,3.2,2.4,y,y+4.2,wall,None,u=2); K.hip(0,-td/2+1.2,3.6,2.8,y+4.2,3.0,C(K,'slate',(60,62,70)))
        for (x,z) in [(-1.6,-td/2+0.1),(1.6,-td/2+0.1)]: K.cone(x,z,0.3,y+4.2,y+5.6,C(K,'slate',(60,62,70)),n=8)
        K.crenel(0,0,tw,td,y,stone)
    elif k=='israel':
        for i,r in enumerate([1.0,0.82,0.64]): K.ring(tw/2*r,td/2*r,y,y+1.2-i*0.4,stone,u=2,ta=np.pi,tb=2*np.pi)
        for i in range(5): K.cylinder(-4+i*2,-td/2+0.6,0.3,y,y+2.6-(i%2)*0.9,C(K,'marble',(225,215,195)),n=10)
    elif k=='lithuania':
        brick=C(K,'brick',(170,70,45)); K.crenel(0,0,tw,td,y,brick,size=0.4,gap=0.35)
        for (x,z) in corners(tw,td,0.6): K.cylinder(x,z,1.0,y,y+3.0,brick,n=12); K.cone(x,z,1.25,y+3.0,y+4.6,roof,n=12)
    elif k=='newzealand':
        rock=C(K,'rock',(70,80,70)); green=C(K,'moss',(70,120,60)); water=C(K,'water',(170,215,230))
        for i,(x,h) in enumerate([(-6,4.5),(-2.5,6.0),(1.5,5.2),(5.5,4.0)]):
            K.box(x,-td/2+0.6,3.6,2.4,y,y+h,rock,green,u=2); K.box(x+1.0,-td/2+1.82,0.5,0.05,y,y+h-0.3,water,None,u=.5)
    elif k=='portugal':
        lime=C(K,'lime',(232,224,205)); K.box(0,-td/2+1.6,3.4,3.0,y,y+5.0,lime,lime,u=1.5); K.crenel(0,-td/2+1.6,3.4,3.0,y+5.0,lime,size=0.3,gap=0.3)
        for (x,z) in corners(tw,td,0.6): K.cylinder(x,z,0.45,y,y+1.6,lime,n=10); K.dome(x,z,0.5,y+1.6,lime,h=0.6)
        K.crenel(0,0,tw,td,y,lime,size=0.35,gap=0.35)
    elif k=='poland':
        K.box(0,-td/2+1.0,tw-1,2.0,y,y+2.0,wall,None,u=2); K.crenel(0,-td/2+1.0,tw-1,2.0,y+2.0,stone,size=0.35,gap=0.25)
    elif k=='hungary':
        dome=C(K,'reddome',(170,70,50)); K.cylinder(0,-td/2+1.6,1.6,y,y+1.8,wall,n=16); K.dome(0,-td/2+1.6,1.7,y+1.8,dome,h=2.0); K.cone(0,-td/2+1.6,0.3,y+3.8,y+5.4,stone,n=8)
        for x in (-5,-3,3,5): K.cone(x,-td/2+0.5,0.35,y,y+3.2,stone,n=8)
    elif k=='slovakia':
        lime=C(K,'ruin',(220,212,190)); K.crenel(0,0,tw,td,y,lime,size=0.35,gap=0.3)
        K.cylinder(0,-td/2+1.6,1.4,y,y+3.6,lime,n=14); K.crenel(0,-td/2+1.6,2.0,2.0,y+3.6,lime,size=0.3,gap=0.3)
    elif k=='greece':
        white=C(K,'white',(245,245,240)); blue=C(K,'blue',(40,90,170))
        for i,(x,z,h) in enumerate([(-5,-2,1.6),(-2.5,-2.6,2.2),(0,-2,1.4),(2.6,-2.5,2.0),(5,-2,1.6)]):
            K.box(x,z,2.0,1.8,y,y+h,white,white,u=1); K.box(x,z+0.91,0.6,0.02,y,y+1.0,blue,None,u=1)
    elif k=='turkiye':
        tuff=C(K,'tuff',(205,160,110)); cap=C(K,'cap',(150,110,80))
        for (x,z,h) in [(-4,-1.5,4.0),(0,-2.2,5.2),(4,-1.5,3.6)]: K.cone(x,z,1.4,y,y+h,tuff,n=10,r1=0.5); K.dome(x,z,1.3,y+h,cap,h=0.7)
    elif k=='chile':
        gran=C(K,'granite',(150,135,120)); snow=C(K,'snow',(240,244,250))
        for (x,h) in [(-3.5,7.0),(0,8.5),(3.5,7.4)]: K.cone(x,-td/2-1.6,2.0,y,y+h,gran,n=7,r1=0.2); K.cone(x,-td/2-1.6,1.0,y+h*0.55,y+h+0.05,snow,n=7,r1=0.15)
    elif k=='luxembourg':
        rock=C(K,'rock',(140,130,110)); K.crenel(0,0,tw,td,y,stone,size=0.4,gap=0.3)
        for (x,z) in corners(tw,td,0.7): K.box(x,z,1.6,1.6,y,y+2.4,stone,None,u=1); K.hip(x,z,1.8,1.8,y+2.4,1.2,roof)
    elif k=='ireland':
        grass=C(K,'grass',(90,150,70)); rock=C(K,'rock',(90,90,85))
        K.box(0,-td/2+0.6,tw,1.2,y,y+0.6,rock,grass,u=2)
    elif k=='japan':
        white=C(K,'plaster',(238,236,228)); tile=C(K,'jtile',(70,72,80))
        K.box(0,-td/2+1.6,5.0,2.6,y,y+1.6,white,None,u=1); K.hip(0,-td/2+1.6,6.0,3.4,y+1.6,1.0,tile,top_ratio=0.45)
        K.box(0,-td/2+1.6,3.4,1.8,y+2.6,y+3.8,white,None,u=1); K.hip(0,-td/2+1.6,4.2,2.4,y+3.8,1.2,tile)
ART={'usa':('statue',0.75,0.0),'france':('hall',0.62,0.0)}
def art(k,K):
    y=TOPY(k); td=TD if k in FOUR else BD; p,top,bot=ART.get(k,('hall',1.0,0.0)); src=A3+f'{k}-{p}.webp'
    if not os.path.exists(src): return
    w={'usa':4.0,'france':7.0}.get(k,(TW if k in FOUR else BW)*0.8)
    billboard(K,'art',src,0,-td/2+0.3,y-0.02,w,crop_top=top,crop_bottom=bot)
def stairs_front(k,K,M):
    st=K.mat('stair',T(k,'stair'))
    K.stairs(0,PD/2+0.9,3.0,0,L1,1.8,st,steps=5); K.stairs(0,BD/2+0.9,2.6,L1,L2,1.8,st,steps=5)
    if k in FOUR: K.stairs(0,TD/2+0.9,2.2,L2,L3,1.8,st,steps=5)
for k in [a for a in sys.argv[1:] if not a.startswith('--')]:
    rnd=k in ('italy','spain','israel','canada')
    K,M=base(k,round_=rnd); stairs_front(k,K,M); (deco(k,K,M) if '--prim' in sys.argv else art(k,K)); print(k, K.export(f'out/{k}.glb'))
