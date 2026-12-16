# 1대1 옥상(가운데 13.6×7.33 = 약 1180×630)에서 몸을 막는 것 → map-top/roof1v1.json (개발 충돌용)
import trimesh,glob,os,json,numpy as np
FOUR={'korea','usa','france','italy','canada','mexico','turkiye','israel','ireland','chile','portugal','finland','greece','slovakia','japan','hungary','czechia','lithuania'}
W,D=13.6,7.33; c=0.34; N=(40,22); out={"_설명":"1대1 옥상 판 = 맵 정가운데 13.6×7.33(장수 키 1 = 86px → 약 1170×630). blocks = 옥상 판 안 비율 네모 [x0,y0,x1,y1] (x 왼→오, y 뒤(0)→앞(1)), 장수 몸 높이(판 위 0.25~2.2)에서 막는 조각. shape: rect = 네모 옥상, ellipse = 그 네모에 꼭 맞는 타원(이탈리아만, 반지름 6.8×3.665). 가장자리 난간(0.3 안쪽)은 뺐어요 — 1대1은 가장자리 전체가 벽(rail1v1). GLB(out-hi)에서 자동으로 잰 값(roof_blocks.py)."}
for f in sorted(glob.glob('out-hi/*.glb')):
    k=os.path.basename(f)[:-4]; top=3.75 if k in FOUR else 2.5
    sc=trimesh.load(f); ms=[g for n,g in sc.geometry.items() if n!='rail1v1' and getattr(getattr(g.visual,'material',None),'name',None)!='sea']; m=trimesh.util.concatenate(ms)
    P,_=trimesh.sample.sample_surface(m,150000,seed=7)
    s=(P[:,1]>top+0.25)&(P[:,1]<top+2.2)&(np.abs(P[:,0])<W/2-0.3)&(np.abs(P[:,2])<D/2-0.3)
    if k=='italy': s&=((P[:,0]/(W/2-0.3))**2+(P[:,2]/(D/2-0.3))**2<1)
    g=np.zeros(N,int); i=np.clip(((P[s,0]+W/2)/c).astype(int),0,N[0]-1); j=np.clip(((P[s,2]+D/2)/c).astype(int),0,N[1]-1); np.add.at(g,(i,j),1); g=g>2
    rects=[]; open_={}
    for j in range(N[1]):
        runs=[]; i=0
        while i<N[0]:
            if g[i,j]:
                i0=i
                while i<N[0] and g[i,j]: i+=1
                runs.append((i0,i))
            else: i+=1
        new={}
        for r in runs:
            if r in open_: new[r]=open_[r]
            else: new[r]=j
        for r,j0 in open_.items():
            if r not in new: rects.append((r[0],j0,r[1],j))
        open_=new
    for r,j0 in open_.items(): rects.append((r[0],j0,r[1],N[1]))
    out[k]={"shape":"ellipse" if k=="italy" else "rect","floors":4 if k in FOUR else 3,"roofY":top,"blocked":round(float(g.mean()),3),"blocks":[[round(a/N[0],3),round(b/N[1],3),round(c_/N[0],3),round(d/N[1],3)] for a,b,c_,d in rects]}
    print(k,round(float(g.mean())*100),'%',len(rects))
json.dump(out,open('../map-top/roof1v1.json','w'),ensure_ascii=False,indent=1)
