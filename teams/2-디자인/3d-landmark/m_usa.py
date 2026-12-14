from kit import *; from tex import *
K=Kit()
gran=K.mat('gran',tex('usa-granite.png',A3+'usa-base-wall.webp')); top=K.mat('top',A3+'usa-top.webp'); roof=K.mat('roof',A3+'usa-roof-top.webp')
star=K.mat('star',A3+'usa-star-side.webp'); body=K.mat('body',A3+'usa-body-side.webp')
# 1층: 별 모양 요새 (11개 꼭짓점)
n=11; pts=[]
for i in range(2*n):
    r=11.0 if i%2==0 else 7.8; t=np.pi*i/n-np.pi/2; pts.append((r*np.cos(t),r*np.sin(t)*0.69))
poly_prism(K,pts,0,L1,star,top,u=3)
K.box(0,0,13.0,9.0,L1,L2,body,roof,u=4,v=L2-L1)                         # 2층: 받침 아래 단
K.box(0,0,13.6,7.6,L2,L3,gran,roof,u=3,v=L3-L2)                          # 3층: 넓은 받침 윗면
K.box(0,0,14.0,8.0,L3-0.12,L3+0.08,gran,None,u=3,v=0.2)
# 여신상: 받침 기둥(3D) + 맨 위 장식 그림
K.box(0,-1.6,2.8,2.8,L3,L3+1.6,gran,roof,u=1.4)
billboard(K,'statue',A3+'usa-statue.webp',0,-1.6+1.45,L3+1.5,4.2,crop_top=0.74)
st=K.mat('stair',A3+'usa-stair.webp'); K.stairs(0,7.2,3.0,0,L1,1.8,st,steps=5)
print(K.export('out/usa.glb'))
