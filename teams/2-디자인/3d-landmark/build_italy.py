# 콜로세움 3D 시범 (디자인 2026-12-14, 사용자 "모양을 직접 짜서 3D"): 이 컴퓨터 안에서만 만들어요.
# 단위 = 장수 키 1. 위쪽 +y, 정면(카메라 쪽) +z. 가운데 = 원점(맵 정가운데).
import numpy as np, trimesh
from PIL import Image
F='/home/user/poki-game2/teams/2-디자인/gpt-art/g2-faces/italy/'
def mat(png, alpha=False):
    im=Image.open(F+png).convert('RGBA' if alpha else 'RGB'); im.thumbnail((1024,1024))
    return trimesh.visual.material.PBRMaterial(baseColorTexture=im, metallicFactor=0, roughnessFactor=1, alphaMode='MASK' if alpha else None, doubleSided=True)
M={k:mat(v,a) for k,(v,a) in {'stone':('italy-base-wall.png',0),'arch':('italy-pillar-side.png',0),'ledge':('italy-ledge.png',0),'deck':('italy-top3.png',0),'side':('italy-side3.png',0),'cornice':('italy-eave-tile-key.png',1)}.items()}
parts=[]
def quad_strip(pts_bottom, pts_top, mat, u_rep):
    """세로 띠: 아래·위 점 목록(같은 수) → 면, u는 둘레를 따라 u_rep번 반복"""
    n=len(pts_bottom); V=np.vstack([pts_bottom,pts_top]); F_=[]; UV=[]
    L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts_bottom,axis=0),axis=1))]; L=L/L[-1]*u_rep
    UV=np.vstack([np.c_[L,np.zeros(n)],np.c_[L,np.ones(n)]])
    for i in range(n-1): F_+= [[i,i+1,n+i+1],[i,n+i+1,n+i]]
    m=trimesh.Trimesh(V,np.array(F_),process=False); m.visual=trimesh.visual.TextureVisuals(uv=UV,material=mat); parts.append(m)
def ell(a,b,y,n=96,t0=0,t1=2*np.pi): t=np.linspace(t0,t1,n+1); return np.c_[a*np.cos(t),np.full(n+1,y),b*np.sin(t)]
def cap(a,b,y,mat,n=96,hole=None):
    """윗면: 타원(구멍 있으면 고리). 위에서 본 UV"""
    t=np.linspace(0,2*np.pi,n+1)
    if hole is None:
        V=np.vstack([[0,y,0],np.c_[a*np.cos(t),np.full(n+1,y),b*np.sin(t)]]); F_=[[0,i+2,i+1] for i in range(n)]
    else:
        ha,hb=hole; V=np.vstack([np.c_[a*np.cos(t),np.full(n+1,y),b*np.sin(t)],np.c_[ha*np.cos(t),np.full(n+1,y),hb*np.sin(t)]]); F_=[]
        for i in range(n): F_+=[[i,n+1+i,i+1],[i+1,n+1+i,n+2+i]]
    UV=np.c_[V[:,0]/4.0, V[:,2]/4.0]   # 위에서 본 고른 반복(늘어짐 없음)
    m=trimesh.Trimesh(V,np.array(F_),process=False); m.visual=trimesh.visual.TextureVisuals(uv=UV,material=mat); parts.append(m)
A,B=10.0,6.6            # 바깥 타원 반지름 (맵 몸체 .52×.62 안에 들어가는 비율)
H1,TOP,PAR=1.25,3.75,4.45   # 받침 위 · 싸우는 판(맨 위 층) · 바깥 벽 꼭대기
# 1) 받침 (1층)
quad_strip(ell(A+0.9,B+0.9,0),ell(A+0.9,B+0.9,H1),M['stone'],14); cap(A+0.9,B+0.9,H1,M['deck'],hole=(A,B))
# 2) 바깥 아치 벽 3단: 진짜 기둥(사각 기둥) + 아치 위 벽 + 단 사이 코니스 고리
N=40; th=0.55; tiers=[(H1,H1+1.05),(H1+1.05,H1+2.1),(H1+2.1,PAR)]
for (y0,y1) in tiers:
    h=y1-y0
    for i in range(N):
        t=2*np.pi*i/N; t2=2*np.pi*(i+1)/N
        p=lambda tt,r=0: np.array([(A-r)*np.cos(tt),0,(B-r*B/A)*np.sin(tt)])
        # 기둥: 조각 시작 쪽 30%
        tp=t+(t2-t)*0.3
        spans=[(t,tp,y0,y1)]
        K=8; spring=y0+h*0.42; R=h*0.30
        for k in range(K):   # 둥근 아치: 여는 곳을 세로 조각으로 나눠 아래 끝을 반원으로
            ta=tp+(t2-tp)*k/K; tb=tp+(t2-tp)*(k+1)/K; x=((k+.5)/K)*2-1
            spans.append((ta,tb,spring+R*np.sqrt(max(0,1-x*x)),y1))
        for (ta,tb,ya,yb) in spans:
            box=[]
            for r in (0,th):
                for tt in (ta,tb):
                    for yy in (ya,yb): q=p(tt,r); box.append([q[0],yy,q[2]])
            box=np.array(box)  # 8점: r,tt,yy
            faces=[[0,2,3],[0,3,1],[4,5,7],[4,7,6],[0,1,5],[0,5,4],[2,6,7],[2,7,3],[1,3,7],[1,7,5],[0,4,6],[0,6,2]]
            m=trimesh.Trimesh(box,np.array(faces),process=False)
            uv=np.c_[(np.array([0,0,1,1,0,0,1,1])*(1 if tb-ta>0.1 else .35)),(box[:,1]-y0)/h]
            m.visual=trimesh.visual.TextureVisuals(uv=uv,material=M['stone']); parts.append(m)
    # 단 사이 코니스 고리 (밖으로 조금 튀어나옴)
    quad_strip(ell(A+0.12,B+0.12,y1-0.22),ell(A+0.12,B+0.12,y1),M['cornice'],18)
# 3) 안쪽: 관람석 계단 3단(바깥 벽 → 판 쪽으로 내려옴) + 가운데 넓은 싸우는 판(맨 위 층)
steps=[(A-th, B-th*B/A, PAR-0.15),(A-1.6,B-1.6*B/A,PAR-0.4),(A-2.6,B-2.6*B/A,PAR-0.65)]
prev=None
for (a,b,y) in steps:
    cap(a,b,y,M['deck'],hole=(a-1.0,b-1.0*B/A))
    quad_strip(ell(a-1.0,b-1.0*B/A,y-0.25),ell(a-1.0,b-1.0*B/A,y),M['side'],12)
DA,DB=A-3.6,B-3.6*B/A
cap(DA,DB,TOP,M['deck']); quad_strip(ell(DA,DB,TOP-0.4),ell(DA,DB,TOP),M['side'],10)
# 아치 사이로 보이는 안쪽 어두운 벽 (구멍 뒤가 비지 않게)
quad_strip(ell(A-th-0.05,B-(th+0.05)*B/A,H1),ell(A-th-0.05,B-(th+0.05)*B/A,PAR-0.15),M['arch'],10)
# 같은 재질끼리 합쳐 가볍게
from collections import defaultdict
grp=defaultdict(list)
for p in parts: grp[id(p.visual.material)].append(p)
merged=[trimesh.util.concatenate(v) for v in grp.values()]
s=trimesh.Scene(merged); s.export('italy-landmark.glb')
print('ok', len(parts),'parts', sum(len(p.faces) for p in parts),'faces')
