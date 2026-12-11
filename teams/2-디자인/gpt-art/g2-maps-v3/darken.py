# 밝은 바닥만 어둡게(가운데 싸움터, 가장자리로 부드럽게) — 장수가 잘 보이게. python3 darken.py key:목표밝기[:대비] ...
import sys, numpy as np
from PIL import Image, ImageFilter
for arg in sys.argv[1:]:
    k, tgt, *c = arg.split(':'); tgt = float(tgt); con = float(c[0]) if c else 1.0
    im = Image.open(f'{k}-2340.png').convert('RGB'); W, H = im.size
    a = np.array(im).astype(float)
    m = Image.new('L', (W, H), 0); m.paste(255, (int(W*.05), int(H*.27), int(W*.95), int(H*.93)))
    m = np.array(m.filter(ImageFilter.GaussianBlur(40))).astype(float)[..., None] / 255
    reg = a[int(H*.35):int(H*.85), int(W*.1):int(W*.9)]; mean = reg.mean()
    b = (a - mean) * con + mean; b = b * (tgt / mean)
    out = a * (1 - m) + b * m
    Image.fromarray(out.clip(0, 255).astype('uint8')).save(f'{k}-2340.png'); print(k, round(mean), '->', tgt)
