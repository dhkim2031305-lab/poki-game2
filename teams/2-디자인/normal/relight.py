#!/usr/bin/env python3
"""노멀맵 미리보기: 그림 + 노멀맵에 빛을 비춰 봐요(게임 셰이더와 같은 식의 본보기)."""
import numpy as np
from PIL import Image
A='/home/user/poki-game2/src/assets/'
def cell(sheet, nsheet, i, size=384):
    im=Image.open(sheet).convert('RGBA'); c=im.height
    col=np.array(im.crop((i*c,0,i*c+c,c)).resize((size,size),Image.LANCZOS)).astype(np.float32)/255
    nm=Image.open(nsheet).convert('RGBA'); cn=nm.height
    n=np.array(nm.crop((i*cn,0,i*cn+cn,cn)).resize((size,size),Image.BILINEAR)).astype(np.float32)/255
    n=n[...,:3]*2-1; n/=np.linalg.norm(n,axis=2,keepdims=True)+1e-6
    return col,n
def light(col,n,L,amb=0.45,k=1.05,rim=0.45,tint=(1.0,0.93,0.78)):
    L=np.array(L,np.float32); L/=np.linalg.norm(L)
    d=np.clip((n*L).sum(2),0,1)
    lit=col[...,:3]*(amb+k*d[...,None]*np.array(tint))
    # 테두리 빛: 빛 쪽을 보는 가장자리(노멀이 옆으로 누운 곳)
    edge=np.clip(1-n[...,2],0,1)**1.5*np.clip((n[...,:2]*L[:2]).sum(2)*2,0,1)
    lit+=rim*edge[...,None]*np.array(tint)
    return np.dstack([np.clip(lit,0,1),col[...,3]])
def comp(rgba,bg=(52,58,50)):
    a=rgba[...,3:]; o=rgba[...,:3]*a+np.array(bg)/255*(1-a)
    return Image.fromarray((o*255).astype(np.uint8))
if __name__=='__main__':
    S=384
    rows=[('dir/korea','out/dir-korea-n.webp',[0,2,4]),('walk/korea','out/walk-korea-n.webp',[0,3,6]),('attack/korea','out/attack-korea-n.webp',[1,2,3])]
    Ls=[None,(-1,0.5,0.6),(1,0.5,0.6),(0,1,0.5)]
    sh=Image.new('RGB',(S*3*len(Ls)//1,S*len(rows)),(52,58,50))
    # 가로: 빛 없음(지금) | 왼쪽 위 빛 | 오른쪽 위 빛 | 위 빛, 각 3칸은 너무 넓어 칸 하나씩만
    sh=Image.new('RGB',(S*len(Ls),S*len(rows)*1),(52,58,50))
    for r,(s,nn,idx) in enumerate(rows):
        col,n=cell(A+s+'.webp',nn,idx[0],S)
        for c,L in enumerate(Ls):
            im=comp(np.dstack([col[...,:3],col[...,3]])) if L is None else comp(light(col,n,L))
            sh.paste(im,(c*S,r*S))
    sh.save('../preview/노멀맵-한국-빛비교.jpg',quality=90)
    # 움직이는 미리보기: 빛이 한 바퀴
    frames=[]
    cells=[cell(A+'dir/korea.webp','out/dir-korea-n.webp',0,S),cell(A+'walk/korea.webp','out/walk-korea-n.webp',3,S),cell(A+'attack/korea.webp','out/attack-korea-n.webp',2,S)]
    for t in range(36):
        ang=t/36*2*np.pi; L=(np.cos(ang),0.35+0.65*np.sin(ang)*0.6,0.55)
        fr=Image.new('RGB',(S*3,S),(52,58,50))
        for i,(col,n) in enumerate(cells): fr.paste(comp(light(col,n,L)),(i*S,0))
        frames.append(fr)
    frames[0].save('../preview/노멀맵-한국-빛돌리기.gif',save_all=True,append_images=frames[1:],duration=80,loop=0)
