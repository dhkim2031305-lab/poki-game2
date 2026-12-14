import os
from PIL import Image, ImageFilter
import numpy as np
G='/home/user/poki-game2/teams/2-디자인/gpt-art/g2-3dtex/'
A3='/home/user/poki-game2/src/assets/map3d/'
def keyed(name):
    """초록 배경 → 투명 (한 번만)"""
    src=G+name; dst=G+name.replace('.png','-key.png')
    if os.path.exists(dst) and os.path.getmtime(dst)>os.path.getmtime(src): return dst
    im=np.array(Image.open(src).convert('RGB')).astype(np.float32); r,g,b=im[...,0],im[...,1],im[...,2]
    d=np.sqrt(r**2+(255-g)**2+b**2); a=np.clip((d-70)/90,0,1); gx=g-np.maximum(r,b); a=np.where(gx>25,a*np.clip(1-(gx-25)/60,0,1),a)
    o=Image.fromarray(np.dstack([r,np.minimum(g,np.maximum(r,b)),b,a*255]).clip(0,255).astype(np.uint8),'RGBA'); o.putalpha(o.split()[3].filter(ImageFilter.MinFilter(3))); o.save(dst); return dst
def tex(name, fallback):
    p=G+name; return p if os.path.exists(p) else fallback
