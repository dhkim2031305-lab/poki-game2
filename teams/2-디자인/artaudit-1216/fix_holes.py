#!/usr/bin/env python3
"""크로마키가 몸 안쪽까지 지운 비침·구멍 메우기 + 테두리 초록 빼기 (게임 1 점검 4·4b·4c).
칸마다: 그림 실루엣(알파>40)의 구멍을 메우고 3px 안쪽으로 줄인 자리 = 몸 안쪽 → 알파 255.
바깥 테두리 3px은 부드러운 가장자리 그대로 두고, 그 띠의 초록 기운만 뺌(G를 max(R,B)로)."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
def cells_of(w,h,folder,name):
    if folder in ('fallen','weapon'): return 1
    return max(1,round(w/h))
def fix(src,dst,folder,name):
    im=np.array(Image.open(src).convert('RGBA')); h,w=im.shape[:2]; n=cells_of(w,h,folder,name); cw=w//n
    out=im.copy()
    for i in range(n):
        c=out[:,i*cw:(i+1)*cw]; a=c[...,3].astype(np.int32); S=h/768
        sil=nd.binary_fill_holes(nd.binary_closing(a>40,iterations=max(1,int(2*S))))
        core=nd.binary_erosion(sil,iterations=max(2,int(3*S)))
        c[...,3]=np.where(core,255,c[...,3])
        band=sil&~core; rgb=c[...,:3].astype(np.int32); mx=np.maximum(rgb[...,0],rgb[...,2])
        g=np.where(band&(rgb[...,1]>mx+10),mx,rgb[...,1]); c[...,1]=g.astype(np.uint8)
        out[:,i*cw:(i+1)*cw]=c
    os.makedirs(os.path.dirname(dst),exist_ok=True)
    Image.fromarray(out).save(dst,quality=92,method=6,exact=True)
if __name__=='__main__':
    fix(*sys.argv[1:5])
