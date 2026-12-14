from kit import *
F='/home/user/poki-game2/teams/2-디자인/gpt-art/g2-faces/italy/'
k=Kit(); stone=k.mat('stone',F+'italy-base-wall.png'); deck=k.mat('deck',F+'italy-top3.png'); side=k.mat('side',F+'italy-side3.png'); inner=k.mat('inner',F+'italy-pillar-side.png',tint=(.55,.5,.45)); cor=k.mat('cor',F+'italy-eave-tile-key.png',alpha=True)
A,B=10.0,6.6; PAR=4.6
k.ring(A+0.9,B+0.9,0,L1,stone,u=3); k.disc(A+0.9,B+0.9,L1,deck,hole=(A,B))
N=36; th=0.7; tiers=[(L1,L1+1.15),(L1+1.15,L1+2.3),(L1+2.3,PAR)]
for (y0,y1) in tiers:
    h=y1-y0
    for i in range(N):
        t=2*np.pi*i/N; t2=2*np.pi*(i+1)/N; tp=t+(t2-t)*0.26
        def seg(ta,tb,ya,yb):
            pts=[]
            for r in (0,th):
                for tt in (ta,tb):
                    for yy in (ya,yb): pts.append([(A-r)*np.cos(tt),yy,(B-r*B/A)*np.sin(tt)])
            P=np.array(pts); Fc=[[0,2,3],[0,3,1],[4,5,7],[4,7,6],[0,1,5],[0,5,4],[2,6,7],[2,7,3],[1,3,7],[1,7,5],[0,4,6],[0,6,2]]
            k.add(P,Fc,np.c_[[0,0,1,1,0,0,1,1],(P[:,1]-y0)/h],stone)
        seg(t,tp,y0,y1); K=10; spring=y0+h*0.38; R=h*0.36
        for j in range(K):
            ta=tp+(t2-tp)*j/K; tb=tp+(t2-tp)*(j+1)/K; x=((j+.5)/K)*2-1; seg(ta,tb,spring+R*np.sqrt(max(0,1-x*x)),y1)
    k.ring(A+0.15,B+0.15,y1-0.24,y1,cor,u=4,v=0.24)
k.ring(A-th-0.1,B-(th+0.1)*B/A,L1,PAR-0.1,inner,u=4,v=PAR-L1)
for i,(d,y) in enumerate([(th,PAR-0.15),(1.8,PAR-0.45),(2.9,PAR-0.75)]):
    a,b=A-d,B-d*B/A; k.disc(a,b,y,deck,hole=(a-1.1,b-1.1*B/A)); k.ring(a-1.1,b-1.1*B/A,y-0.3,y,side,u=3,v=0.3)
DA,DB=A-4.0,B-4.0*B/A; k.disc(DA,DB,L3,deck); k.ring(DA,DB,L3-0.6,L3,side,u=3,v=0.6)
print(k.export('out/italy.glb'))
