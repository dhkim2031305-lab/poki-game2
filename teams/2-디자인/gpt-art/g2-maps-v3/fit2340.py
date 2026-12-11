# 1536×1024 → 2340×1320: 바닥 가운데 두 군데를 잘라 이어 16:9로 (위 상징물·아래 가장자리는 그대로)
import sys
import numpy as np
from PIL import Image
def cut(a,y,n,f=24):
    t=np.linspace(0,1,f)[:,None,None]
    return np.concatenate([a[:y][:-f], a[:y][-f:]*(1-t)+a[y+n:][:f]*t, a[y+n:][f:]])
for k in sys.argv[1:]:
    a=np.array(Image.open(f'{k}.png').convert('RGB')).astype(float)
    a=cut(a,660,90); a=cut(a,460,70)
    Image.fromarray(a.clip(0,255).astype('uint8')).resize((2340,1320),Image.LANCZOS).save(f'{k}-2340.png')
    print(k,'ok')
