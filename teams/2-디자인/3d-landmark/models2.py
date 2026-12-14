# 나머지 24곳 (사용자 "만들어"). 사용: python3 models2.py 나라...
import sys
from kit import *; from tex import *
FOUR={'canada','mexico','turkiye','israel','ireland','chile','portugal','finland','greece','slovakia','hungary','czechia','lithuania'}
PW,PD,BW,BD,TW,TD=21.8,15.0,18.0,12.0,13.6,7.6
def M(K,key,name,fb,alpha=False):
    src=(keyed(name) if alpha and os.path.exists(G+name) else tex(name,fb)); return K.mat(key,src,alpha=alpha and src.endswith('-key.png'))
def levels(K,k,wall,roof,rnd=False,deck=None,dside=None):
    side=K.mat('side',A3+f'{k}-side.webp'); top=K.mat('top',A3+f'{k}-top.webp')
    deck=deck or roof; dside=dside or wall
    if rnd:
        K.ring(PW/2,PD/2,0,L1,side,u=3,v=L1); K.disc(PW/2,PD/2,L1,top,u=5)
        K.ring(BW/2,BD/2,L1,L2,wall,u=5,v=L2-L1); K.disc(BW/2,BD/2,L2,roof,u=5)
        if k in FOUR: K.ring(TW/2,TD/2,L2,L3,dside,u=5,v=L3-L2); K.disc(TW/2,TD/2,L3,deck,u=5)
    else:
        K.box(0,0,PW,PD,0,L1,side,top,u=3,v=L1); K.box(0,0,BW,BD,L1,L2,wall,roof,u=5,v=L2-L1); K.box(0,0,BW+0.4,BD+0.4,L2-0.12,L2+0.06,side,None,u=3,v=0.18)
        if k in FOUR: K.box(0,0,TW,TD,L2,L3,dside,deck,u=5,v=L3-L2); K.box(0,0,TW+0.4,TD+0.4,L3-0.12,L3+0.06,side,None,u=3,v=0.18)
    st=K.mat('stair',A3+f'{k}-stair.webp'); K.stairs(0,PD/2+0.9,3.0,0,L1,1.8,st,steps=5); K.stairs(0,BD/2+0.9,2.6,L1,L2,1.8,st,steps=5)
    if k in FOUR: K.stairs(0,TD/2+0.9,2.2,L2,L3,1.8,st,steps=5)
    return (L3 if k in FOUR else L2),(TW,TD) if k in FOUR else (BW,BD)
def corners(w,d,i=0.8): return [(sx*(w/2-i),sz*(d/2-i)) for sx in (-1,1) for sz in (-1,1)]
def build(k):
    K=Kit(); R=lambda key,n,fb=None,alpha=False: M(K,key,n,fb or A3+f'{k}-body-side.webp',alpha)
    roof=K.mat('roof',A3+f'{k}-roof-top.webp'); wall0=K.mat('wall0',A3+f'{k}-body-side.webp')
    if k=='canada':
        cliff=R('cliff','canada-cliff.png'); falls=R('falls','canada-falls.png')
        y,(w,d)=levels(K,k,cliff,roof,rnd=True)
        K.ring(w/2+0.4,d/2+0.4,L1,y+0.4,cliff,u=3,ta=np.pi*1.05,tb=np.pi*1.95)          # 뒤쪽 말발굽 절벽
        K.ring(w/2+0.1,d/2+0.1,L1,y,falls,u=3,ta=np.pi*1.12,tb=np.pi*1.88)              # 절벽 앞 폭포 물
        K.ring(BW/2+0.05,BD/2+0.05,L1,L2,falls,u=4,ta=np.pi*1.15,tb=np.pi*1.85)
    elif k=='mexico':
        fac=R('fac','mexico-facade.png'); tow=R('tow','mexico-tower.png')
        y,(w,d)=levels(K,k,fac,roof,dside=fac)
        for i,x in enumerate(np.linspace(-w/2+1.2,w/2-1.2,6)):
            h=1.2+0.5*((i*7)%3); K.box(x,-d/2+0.9,2.0,1.6,y,y+h,fac,roof,u=2,v=h)
        for sx in (-1,1): K.box(sx*1.5,-d/2+0.9,1.2,1.2,y,y+4.4,tow,roof,u=1.2,v=4.4); K.hip(sx*1.5,-d/2+0.9,1.4,1.4,y+4.4,1.0,tow)
    elif k=='turkiye':
        tuff=R('tuff','turkiye-tuff.png'); cap=R('cap','turkiye-cap.png')
        y,(w,d)=levels(K,k,tuff,roof)
        for (x,z,h,r) in [(-5.2,-1.8,4.2,1.4),(5.2,-1.8,3.6,1.3),(0,-d/2-0.6,5.4,1.6)]:
            K.cone(x,z,r,y,y+h,tuff,n=12,r1=r*0.45); K.dome(x,z,r*1.05,y+h,cap,h=r*0.5)
        for (x,z) in corners(PW,PD,1.4): K.cone(x,z,1.0,L1,L1+2.6,tuff,n=10,r1=0.35); K.dome(x,z,0.8,L1+2.6,cap,h=0.4)
    elif k=='israel':
        seats=R('seats','israel-seats.png'); col=R('col','israel-column.png')
        y,(w,d)=levels(K,k,wall0,seats,rnd=True,deck=seats)
        for i,f in enumerate([1.0,0.9,0.8,0.7]):
            K.ring(w/2*f+0.6,d/2*f+0.6,y,y+0.9-i*0.2,wall0,u=3,ta=np.pi*1.0,tb=np.pi*2.0); K.disc(w/2*f+0.6,d/2*f+0.6,y+0.9-i*0.2,seats,hole=(w/2*f+0.1,d/2*f+0.1)) if False else None
        for i,x in enumerate(np.linspace(-5,5,6)): K.cylinder(x,-d/2+0.4,0.32,y,y+(2.8 if i%2 else 1.6),col,n=12,u=1)
    elif k=='ireland':
        strata=R('strata','ireland-strata.png'); grass=R('grass','ireland-grass.png')
        y,(w,d)=levels(K,k,strata,grass,deck=grass,dside=strata)
        for i,x in enumerate(np.linspace(-w/2+1,w/2-1,5)): K.box(x,-d/2+0.5,2.6,1.0,y,y+0.6+0.3*(i%2),strata,grass,u=2)
    elif k=='chile':
        gran=R('gran','chile-granite.png'); lake=R('lake','chile-lake.png',A3+'chile-top.webp')
        y,(w,d)=levels(K,k,gran,roof,dside=gran)
        for (x,h) in [(-3.6,6.4),(0,7.6),(3.6,6.8)]: K.cone(x,-d/2-0.4,1.9,y,y+h,gran,n=9,r1=0.25)
        K.disc(PW/2-1.0,PD/2-1.0,L1+0.02,lake,hole=(BW/2+0.3,BD/2+0.3))
    elif k=='portugal':
        lime=R('lime','portugal-limestone.png')
        y,(w,d)=levels(K,k,lime,roof,dside=lime)
        K.crenel(0,0,w,d,y,lime,size=0.4,gap=0.35); K.crenel(0,0,BW,BD,L2,lime,size=0.4,gap=0.35)
        K.box(0,-d/2+1.5,3.6,2.6,y,y+4.4,lime,roof,u=1.5,v=4.4); K.crenel(0,-d/2+1.5,3.6,2.6,y+4.4,lime,size=0.3,gap=0.3)
        for (x,z) in corners(w,d,0.6): K.cylinder(x,z,0.45,y,y+1.6,lime,n=10); K.dome(x,z,0.5,y+1.6,lime,h=0.55)
    elif k=='finland':
        logs=R('logs','finland-logs.png'); snow=R('snow','finland-snowroof.png')
        y,(w,d)=levels(K,k,logs,snow,deck=snow,dside=logs)
        K.box(0,-d/2+1.4,5.4,2.4,y,y+1.8,logs,None,u=2,v=1.8); K.gable(0,-d/2+1.4,6.0,3.2,y+1.8,1.3,snow,end=logs)
    elif k=='greece':
        ww=R('ww','greece-whitewash.png')
        y,(w,d)=levels(K,k,ww,roof,dside=ww)
        for (x,z,h) in [(-5,-2.2,1.6),(-2.5,-2.6,2.2),(0,-2.0,1.4),(2.6,-2.5,2.0),(5,-2.1,1.6)]: K.box(x,z,2.2,1.8,y,y+h,ww,roof,u=2,v=h)
    elif k=='slovakia':
        ruin=R('ruin','slovakia-ruin.png')
        y,(w,d)=levels(K,k,ruin,roof,dside=ruin)
        K.crenel(0,0,w,d,y,ruin,size=0.45,gap=0.4); K.cylinder(0,-d/2+1.4,1.5,y,y+3.6,ruin,n=16,u=2); K.crenel(0,-d/2+1.4,2.2,2.2,y+3.6,ruin,size=0.3,gap=0.3)
    elif k=='hungary':
        goth=R('goth','hungary-gothic.png'); dome=R('dome','hungary-dome.png')
        y,(w,d)=levels(K,k,goth,roof,dside=goth)
        K.cylinder(0,-d/2+1.6,1.8,y,y+1.8,goth,n=18,u=2); K.dome(0,-d/2+1.6,1.9,y+1.8,dome,h=2.2); K.cone(0,-d/2+1.6,0.3,y+4.0,y+5.6,goth,n=8)
        for x in (-5.5,-3.5,3.5,5.5): K.cone(x,-d/2+0.5,0.4,y,y+3.0,goth,n=8)
    elif k=='czechia':
        goth=R('goth','czechia-gothic.png'); slate=R('slate','czechia-slate.png')
        y,(w,d)=levels(K,k,goth,roof,dside=goth)
        K.box(0,-d/2+1.2,3.4,2.4,y,y+4.2,goth,None,u=2,v=4.2); K.hip(0,-d/2+1.2,3.8,2.8,y+4.2,3.0,slate)
        for sx in (-1,1): K.cone(sx*1.7,-d/2+0.1,0.3,y+4.2,y+5.6,slate,n=8)
        K.crenel(0,0,w,d,y,goth,size=0.35,gap=0.35)
    elif k=='lithuania':
        brick=R('brick','lithuania-brick.png'); tile=R('tile','lithuania-tile.png')
        y,(w,d)=levels(K,k,brick,roof,dside=brick)
        K.crenel(0,0,w,d,y,brick,size=0.4,gap=0.35)
        for (x,z) in corners(w,d,0.6): K.cylinder(x,z,1.0,y,y+2.8,brick,n=14); K.cone(x,z,1.25,y+2.8,y+4.4,tile,n=14)
    elif k=='netherlands':
        wood=R('wood','netherlands-wood.png'); sail=R('sail','netherlands-sail.png',alpha=True)
        y,(w,d)=levels(K,k,wall0,roof)
        for (x,z) in corners(w,d,1.4):
            K.cone(x,z,1.1,y,y+3.0,wood,n=8,r1=0.8); K.cone(x,z,0.95,y+3.0,y+3.9,roof,n=8)
            for a in range(4):
                ang=a*np.pi/2+0.5; cx=x+np.cos(ang)*1.15; cy=y+3.3+np.sin(ang)*1.15
                K.add([[cx-0.3,cy-1.1,z+1.05],[cx+0.3,cy-1.1,z+1.05],[cx+0.3,cy+1.1,z+1.05],[cx-0.3,cy+1.1,z+1.05]],[[0,1,2],[0,2,3]],[[0,0],[1,0],[1,1],[0,1]],sail) if False else K.box(x+np.cos(ang)*1.2,z+1.0,0.5,0.06,cy-1.0,cy+1.0,sail,None,u=0.5,v=2.0,rot=0)
    elif k in ('denmark','sweden','colombia'):
        fac=R('fac',f'{k}-facade.png'); y,(w,d)=levels(K,k,fac,roof)
        n=6; ww_=(w-1)/n
        for i in range(n):
            x=-w/2+0.5+ww_*(i+.5); h=1.8+0.5*((i*5)%3); K.box(x,-d/2+1.0,ww_*0.96,1.8,y,y+h,fac,None,u=ww_,v=h); K.gable(x,-d/2+1.0,ww_*0.96,1.9,y+h,0.9,roof,rot=np.pi/2,end=fac)
        if k=='colombia': cw=R('cw','colombia-wall.png'); K.crenel(0,0,PW,PD,L1,cw,size=0.5,gap=0.4)
    elif k=='switzerland':
        ch=R('ch','switzerland-chalet.png'); sr=R('sr','switzerland-snowrock.png')
        y,(w,d)=levels(K,k,ch,roof)
        K.cone(0,-d/2-2.4,5.4,y,y+8.0,sr,n=7,r1=0.2)
        for sx in (-1,1): K.box(sx*4.6,-d/2+1.4,3.4,2.4,y,y+1.8,ch,None,u=2,v=1.8); K.gable(sx*4.6,-d/2+1.4,3.9,2.9,y+1.8,1.2,roof,end=ch)
    elif k=='austria':
        fac=R('fac','austria-facade.png'); y,(w,d)=levels(K,k,fac,roof)
        K.box(0,-d/2+0.9,w-1,1.8,y,y+2.2,fac,roof,u=3,v=2.2); K.box(0,-d/2+0.9,4.0,2.2,y,y+2.8,fac,roof,u=2,v=2.8)
        K.hip(0,-d/2+0.9,w-0.6,2.2,y+2.2,0.7,roof,top_ratio=0.6)
    elif k=='australia':
        sh=R('sh','australia-shell.png'); y,(w,d)=levels(K,k,wall0,roof)
        for (x,h,r) in [(-5.0,3.4,1.9),(-2.0,4.8,2.2),(1.6,4.2,2.0),(4.8,3.2,1.8)]: K.cone(x,-d/2+1.8,r,y,y+h,sh,n=12,r1=0.12)
    elif k=='spain':
        br=R('br','spain-brick.png'); az=R('az','spain-azulejo.png'); y,(w,d)=levels(K,k,br,roof,rnd=True)
        K.ring(w/2,d/2,y,y+2.0,br,u=2.5,ta=np.pi,tb=2*np.pi); K.ring(w/2+0.05,d/2+0.05,L1,L1+0.5,az,u=2,ta=0,tb=2*np.pi)
        for sx in (-1,1): K.box(sx*(w/2-0.6),0,1.5,1.5,y,y+6.0,br,None,u=1.5,v=6); K.hip(sx*(w/2-0.6),0,1.7,1.7,y+6.0,1.4,roof)
    elif k=='newzealand':
        fj=R('fj','newzealand-fjord.png'); falls=R('falls','canada-falls.png'); y,(w,d)=levels(K,k,fj,roof)
        for (x,h) in [(-6,4.4),(-2.5,5.8),(1.5,5.0),(5.5,4.0)]: K.box(x,-d/2+0.6,3.6,2.4,y,y+h,fj,fj,u=2,v=h); K.box(x+1.0,-d/2+1.82,0.6,0.05,y,y+h-0.2,falls,None,u=0.6,v=h)
    elif k=='poland':
        arc=R('arc','poland-arcade.png'); y,(w,d)=levels(K,k,arc,roof)
        K.box(0,-d/2+1.0,w-1,2.0,y,y+2.0,arc,None,u=3,v=2.0); K.crenel(0,-d/2+1.0,w-1,2.0,y+2.0,arc,size=0.35,gap=0.25)
    elif k=='luxembourg':
        rock=R('rock','luxembourg-rock.png'); fort=R('fort','luxembourg-fort.png'); y,(w,d)=levels(K,k,fort,roof)
        frustum(K,0,0,PW+0.01,PD+0.01,PW-0.8,PD-0.8,0,L1,rock,None,u=3)
        K.crenel(0,0,w,d,y,fort,size=0.45,gap=0.35)
        for (x,z) in corners(w,d,0.8): K.box(x,z,1.6,1.6,y,y+2.4,fort,None,u=1.6,v=2.4); K.hip(x,z,1.8,1.8,y+2.4,1.2,roof)
    print(k, K.export(f'out/{k}.glb'))
for k in sys.argv[1:]: build(k)
