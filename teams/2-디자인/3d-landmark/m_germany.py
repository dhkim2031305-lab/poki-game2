from kit import *; from tex import *
K=Kit()
side=K.mat('side',A3+'germany-side.webp'); top=K.mat('top',A3+'germany-top.webp'); roof=K.mat('roof',A3+'germany-roof-top.webp')
wall=K.mat('wall',A3+'germany-body-side.webp'); col=K.mat('col',tex('germany-column.png',A3+'germany-side.webp')); fr=K.mat('fr',tex('germany-frieze.png',A3+'germany-body-side.webp'))
PW,PD=21.8,15.0; BW,BD=18.0,12.0
K.box(0,0,PW,PD,0,L1,side,top,u=3,v=L1); K.box(0,0,BW,BD,L1,L2,wall,roof,u=5,v=L2-L1)
# 문: 2층 위 기둥 6×2줄 → 3층 높이 들보(엔타블러처)·지붕 판(걸어 다님)
GW,GD=15.0,6.0; H3=L3+1.2
for x in np.linspace(-GW/2+0.8,GW/2-0.8,6):
    for z in (-GD/2+0.7,GD/2-0.7): K.cylinder(x,z,0.42,L2,H3-0.6,col,n=14,u=1.3)
K.box(0,0,GW,GD,H3-0.6,H3,fr,roof,u=3,v=0.6); K.box(0,0,GW+0.3,GD+0.3,H3,H3+0.15,side,None,u=3,v=0.15)
# 양옆 작은 집(기둥 건물)
for sx in (-1,1): K.box(sx*(GW/2+1.2),0,2.2,4.0,L2,L2+1.6,wall,roof,u=2,v=1.6)
billboard(K,'quad',A3+'germany-hall.webp',0,-GD/2+0.6,H3+0.1,4.6,crop_top=0.22)
st=K.mat('stair',A3+'germany-stair.webp'); K.stairs(0,PD/2+0.9,3.0,0,L1,1.8,st,steps=5); K.stairs(0,BD/2+0.9,2.6,L1,L2,1.8,st,steps=5)
print(K.export('out/germany.glb'))
