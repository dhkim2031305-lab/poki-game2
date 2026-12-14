from kit import *; from tex import *
K=Kit()
stone=K.mat('stone',tex('japan-stonebase.png',A3+'japan-side.webp')); ptop=K.mat('ptop',A3+'japan-top.webp')
wall=K.mat('wall',tex('japan-castlewall.png',A3+'japan-body-side.webp')); tile=K.mat('tile',tex('japan-rooftile.png',A3+'japan-roof-top.webp'))
deck=K.mat('deck',A3+'japan-top3.webp'); side3=K.mat('side3',A3+'japan-side3.webp')
PW,PD=21.8,15.0
frustum(K,0,0,PW,PD,PW-1.6,PD-1.6,0,L1,stone,ptop,u=2.5)                 # 1층: 비스듬한 돌담
BW,BD=17.0,11.2
K.box(0,0,BW,BD,L1,L2-0.45,wall,None,u=4,v=L2-L1-0.45)                   # 2층: 흰 회벽
K.hip(0,0,BW+1.6,BD+1.6,L2-0.45,0.45,tile,top_ratio=0.88,u=2)            # 처마 경사(짧게) → 윗면은 평평
K.box(0,0,BW+1.6*0.88,BD+1.6*0.88,L2-0.02,L2,tile,deck,u=3,v=0.1)
TW,TD=13.6,7.6
K.box(0,0,TW,TD,L2,L3-0.4,side3,None,u=4,v=L3-L2-0.4); K.hip(0,0,TW+1.4,TD+1.4,L3-0.4,0.4,tile,top_ratio=0.88)
K.box(0,0,(TW+1.4)*0.88,(TD+1.4)*0.88,L3-0.02,L3,tile,deck,u=3,v=0.1)
# 맨 위: 천수각(판 뒤쪽 가운데, 2단 지붕 + 박공)
ZK=-TD/2+1.5
K.box(0,ZK,5.4,2.4,L3,L3+1.4,wall,None,u=2,v=1.4); K.hip(0,ZK,6.6,3.4,L3+1.4,0.9,tile,top_ratio=0.5)
K.box(0,ZK,3.6,1.8,L3+2.3,L3+3.4,wall,None,u=2,v=1.1); K.hip(0,ZK,4.6,2.6,L3+3.4,1.2,tile)
K.gable(0,ZK+1.3,1.6,0.6,L3+1.6,0.7,tile,rot=np.pi/2)
st=K.mat('stair',A3+'japan-stair.webp'); K.stairs(0,PD/2+0.9,3.0,0,L1,1.8,st,steps=5)
print(K.export('out/japan.glb'))
