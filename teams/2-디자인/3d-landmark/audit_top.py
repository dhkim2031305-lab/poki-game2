# 옥상(꼭대기 판 13.6×7.33 = 1대1 약 1180×630) 위를 막는 것 찾기 (맵-기준 6-5)
import trimesh,glob,os,numpy as np,sys
FOUR={'korea','usa','france','italy','canada','mexico','turkiye','israel','ireland','chile','portugal','finland','greece','slovakia','japan','hungary','czechia','lithuania'}
W,D=13.6,7.33; N=(68,37)   # 0.2 격자
res={}
for f in sorted(glob.glob('out-hi/*.glb')):
    k=os.path.basename(f)[:-4]; top=3.75 if k in FOUR else 2.5
    m=trimesh.load(f,force='mesh'); T=m.triangles; c=T.mean(1); hi=T[:,:,1].max(1)
    sel=(hi>top+0.25)&(np.abs(c[:,0])<W/2-0.35)&(np.abs(c[:,2])<D/2-0.35)
    g=np.zeros(N,bool); hmax=np.zeros(N)
    for t,h in zip(T[sel],hi[sel]):
        x0,x1=t[:,0].min(),t[:,0].max(); z0,z1=t[:,2].min(),t[:,2].max()
        i0,i1=int((x0+W/2)/0.2),int((x1+W/2)/0.2); j0,j1=int((z0+D/2)/0.2),int((z1+D/2)/0.2)
        g[max(i0,0):i1+1,max(j0,0):j1+1]=True; hmax[max(i0,0):i1+1,max(j0,0):j1+1]=np.maximum(hmax[max(i0,0):i1+1,max(j0,0):j1+1],h-top)
    # 판이 실제로 그 높이에 있는지: 가운데 근처에 top 높이 면이 있나
    flat=((np.abs(T[:,:,1]-top)<0.06).all(1)&(np.abs(c[:,0])<W/2)&(np.abs(c[:,2])<D/2)).sum()
    mid=g[24:44,10:27].mean(); back=g[:,:10].mean(); front=g[:,27:].mean(); allp=g.mean()
    res[k]=(allp,mid,back,front,flat)
    print(f"{k:12s} {'4층' if k in FOUR else '3층'} 막힘 전체 {allp*100:3.0f}% 가운데 {mid*100:3.0f}% 뒤 {back*100:3.0f}% 앞 {front*100:3.0f}% 판면 {flat}")
    if '--map' in sys.argv and allp>0.02:
        for j in range(N[1]): print('   '+''.join('#' if g[i,j] else '.' for i in range(N[0])))
