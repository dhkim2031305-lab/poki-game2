# 바닥(싸움터) 경계 재기: 가운데 바닥 색과 비슷한 줄이 끝나는 곳 → 위·아래·왼·오 띠 비율
import sys, json, numpy as np
from PIL import Image, ImageFilter
K = sys.argv[1:]; res = {}
for k in K:
    im = Image.open(f'{k}-2340.png').convert('RGB').filter(ImageFilter.GaussianBlur(6))
    a = np.array(im).astype(float); H, W, _ = a.shape
    c = a[int(H*.45):int(H*.75), int(W*.3):int(W*.7)].reshape(-1, 3)
    med = np.median(c, 0); tol = np.percentile(np.linalg.norm(c - med, axis=1), 95) * 1.25 + 8
    ok = np.linalg.norm(a - med, axis=2) < tol
    def scan(prof, start, step):
        i = start
        while 0 <= i + step < len(prof) and prof[i + step] > .6: i += step
        return i
    rows = ok[:, int(W*.3):int(W*.7)].mean(1); cols = ok[int(H*.45):int(H*.75), :].mean(0)
    y0 = scan(rows, int(H*.6), -1); y1 = scan(rows, int(H*.6), 1)
    x0 = scan(cols, W//2, -1); x1 = scan(cols, W//2, 1)
    res[k] = dict(top=round(y0/H, 2), bottom=round(1-y1/H, 2), left=round(x0/W, 2), right=round(1-x1/W, 2))
    print(k, res[k])
json.dump(res, open('bands.json', 'w'), indent=1)
