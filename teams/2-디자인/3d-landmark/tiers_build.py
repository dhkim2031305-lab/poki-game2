# 맵별 층·계단·막는 덩어리 → map-top/tiers.json (개발 충돌용, 2대2·3대3). info/<나라>.json(모델 만들 때 기록) + GLB에서 잰 막는 덩어리.
import trimesh,glob,os,json,numpy as np
def inpoly(pts,x,z):
    pts=np.array(pts); r=np.zeros(len(x),bool); n=len(pts)
    for i in range(n):
        x0,z0=pts[i]; x1,z1=pts[(i+1)%n]
        c_=((z0>z)!=(z1>z))&(x<(x1-x0)*(z-z0)/(z1-z0+1e-12)+x0); r^=c_
    return r
WX,WZ=13.74,7.74; c=0.4
def inside(t,x,z,grow=0.0):
    if t['shape']=='poly': return inpoly(t['pts'],x,z)
    cx,cz=t['c']; w,d=t['size']; w+=2*grow; d+=2*grow
    if t['shape']=='ellipse': return ((x-cx)/(w/2))**2+((z-cz)/(d/2))**2<1
    return (np.abs(x-cx)<w/2)&(np.abs(z-cz)<d/2)
out={"_설명":"3D 상징물(GLB) 맵별 층 자리 — 장수 키 단위(1 = 86px), 맵 정가운데 기준, +x 오른쪽, +z 카메라 쪽(앞). 한국은 GLB가 없어 뺐어요. "
 "tiers = 걸을 수 있는 판(level 번호, h 높이, shape rect/ellipse/poly; rect·ellipse는 c [x,z] 가운데 + size [가로,세로], ellipse는 그 네모에 꼭 맞는 타원, poly는 pts 꼭짓점). 위층 판이 아래층 판 위에 얹혀 있어요(위층 자리는 아래층에서 벽). "
 "stairs = frm→to 층(0 = 바닥), dir S = 앞면 계단(c = 가운데 x, top·bottom = 위·아래 끝 z), dir W/E = 왼쪽/오른쪽 옆면 계단(c = 가운데 z, top·bottom = 위·아래 끝의 |x|), w 폭. "
 "blocks = 그 층 위에서 몸을 막는 덩어리 [x0,z0,x1,z1] (판 위 0.75~2.2 높이에 있는 것 — 낮은 난간·계단은 뺐어요). level 0 = 바닥. "
 "뒤쪽(-z)은 옥상을 비우려고 층을 뒤로 늘린 곳이 있어 앞뒤가 대칭이 아니에요. 1대1 옥상은 roof1v1.json. 자동으로 만든 값(tiers_build.py)이라 모델을 고치면 같이 바뀌어요."}
for f in sorted(glob.glob('out-hi/*.glb')):
    k=os.path.basename(f)[:-4]; J=json.load(open(f'info/{k}.json'))
    sc=trimesh.load(f); m=trimesh.util.concatenate([g for n,g in sc.geometry.items() if n!='rail1v1' and getattr(getattr(g.visual,'material',None),'name',None)!='sea'])
    P,_=trimesh.sample.sample_surface(m,250000,seed=7); x,y,z=P[:,0],P[:,1],P[:,2]
    st=np.zeros(len(P),bool)
    for s in J['stairs']:
        a,b=sorted((s['top'],s['bottom']))
        if s['dir']=='S': st|=(np.abs(x-s['c'])<s['w']/2+0.6)&(z>a-0.3)&(z<b+0.75)
        else: sg=1 if s['dir']=='E' else -1; st|=(np.abs(z-s['c'])<s['w']/2+0.6)&(sg*x>a-0.3)&(sg*x<b+0.75)
    blocks=[]; levels=[dict(level=0,h=0.0)]+J['tiers']
    for L in levels:
        h=L['h']; sel=(y>h+0.75)&(y<h+2.2)&~st&(np.abs(x)<WX)&(np.abs(z)<WZ if L['level']==0 else True)
        if L['level']>0: sel&=inside(L,x,z,-0.05)
        for U in J['tiers']:
            if U['level']>L['level']: sel&=~inside(U,x,z,0.25)
        nx,nz=int(2*WX/c)+1,int(2*10/c)+1; g=np.zeros((nx,nz),int)
        i=np.clip(((x[sel]+WX)/c).astype(int),0,nx-1); j=np.clip(((z[sel]+10)/c).astype(int),0,nz-1); np.add.at(g,(i,j),1); g=g>3
        open_={}; rects=[]
        for j in range(nz):
            runs=[]; i=0
            while i<nx:
                if g[i,j]:
                    i0=i
                    while i<nx and g[i,j]: i+=1
                    runs.append((i0,i))
                else: i+=1
            new={r:open_.get(r,j) for r in runs}
            rects+=[(r[0],j0,r[1],j) for r,j0 in open_.items() if r not in new]; open_=new
        rects+=[(r[0],j0,r[1],nz) for r,j0 in open_.items()]
        for a,b,cc,d in rects: blocks.append(dict(level=L['level'],rect=[round(a*c-WX,2),round(b*c-10,2),round(cc*c-WX,2),round(d*c-10,2)]))
    J['blocks']=blocks; out[k]=J; print(k,len(J['tiers']),len(J['stairs']),len(blocks))
json.dump(out,open('../map-top/tiers.json','w'),ensure_ascii=False,indent=1)
