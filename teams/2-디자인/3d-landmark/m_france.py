from kit import *; from tex import *
K=Kit(); k='france'
side=K.mat('side',A3+'france-side.webp'); top=K.mat('top',A3+'france-top.webp')
lat_src=keyed('france-lattice.png') if os.path.exists(G+'france-lattice.png') else A3+'france-body-side.webp'
lat=K.mat('lat',lat_src,alpha=lat_src.endswith('-key.png'))
floor=K.mat('floor',tex('france-ironfloor.png',A3+'france-roof-top.webp'))
rail=K.mat('rail',A3+'france-body-side.webp')
PW,PD=21.8,15.0
K.box(0,0,PW,PD,0,L1,side,top,u=3,v=L1)
# 2층 = 첫 전망대 (네 다리 위), 3층 = 둘째 전망대
D2W,D2D=15.0,10.4; D3W,D3D=13.6,7.6
for sx in (-1,1):
    for sz in (-1,1):
        leg(K,(sx*(PW/2-1.6),L1,sz*(PD/2-1.4)),(sx*(D2W/2-1.0),L2,sz*(D2D/2-0.9)),2.4,1.6,lat,segs=4,bend=0.5,u=1.5)
        leg(K,(sx*(D2W/2-1.0),L2,sz*(D2D/2-0.9)),(sx*(D3W/2-0.9),L3,sz*(D3D/2-0.8)),1.6,1.2,lat,segs=3,u=1.5)
        leg(K,(sx*(D3W/2-0.9),L3,sz*(D3D/2-0.8)),(sx*0.45,L3+4.6,sz*0.35),1.1,0.35,lat,segs=5,bend=-0.4,u=1.5)
# 아치: 다리 사이 앞뒤·옆 (반원 띠)
for (a,b,rot) in [(D2W/2-1.0,PD/2-1.4,0)]:
    K.ring(D2W/2-1.2,(L2-L1)*0.9,0,0.5,lat,u=1.5,ta=0,tb=np.pi) if False else None
K.box(0,0,D2W,D2D,L2-0.35,L2,lat,floor,u=1.5,v=0.35); K.box(0,0,D2W+0.2,D2D+0.2,L2,L2+0.5,rail,None,u=3,v=0.5)
K.box(0,0,D3W,D3D,L3-0.3,L3,lat,floor,u=1.5,v=0.3); K.box(0,0,D3W+0.2,D3D+0.2,L3,L3+0.45,rail,None,u=3,v=0.45)
K.cone(0,0,0.45,L3+4.4,L3+5.8,lat,n=8)
st=K.mat('stair',A3+'france-stair.webp'); K.stairs(0,PD/2+0.9,3.0,0,L1,1.8,st,steps=5)
print(K.export('out/france.glb'))
