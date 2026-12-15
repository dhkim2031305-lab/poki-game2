#!/usr/bin/env python3
"""장수 그림 시트에서 노멀맵을 자동으로 뽑아요 (GDD 3-3 J, 손으로 안 그림).
사용: make_normal.py <시트.webp> <출력-n.webp> [scale=0.5]
- 칸은 정사각형(칸 한 변 = 시트 높이)으로 보고 칸마다 따로 계산해요(옆 칸으로 번지지 않게).
- 높이 = 외곽에서 안쪽으로 부풀린 모양(큰 덩어리 + 가는 팔다리) + 그림 밝기에서 뽑은 잔무늬(외곽선은 홈).
- 출력: RGB = 노멀(R=오른쪽 +x, G=위쪽 +y, B=화면 앞 +z; 값 = n*0.5+0.5), A = 원본 알파. 투명한 곳은 (128,128,255).
"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd

def inflate(mask, R):
    d = np.minimum(nd.distance_transform_edt(mask), R) / R
    return np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) * R

def cell_normal(rgba):
    a = rgba[..., 3].astype(np.float32) / 255
    mask = a > 0.5
    if mask.sum() < 50:
        n = np.zeros(rgba.shape[:2] + (3,), np.float32); n[..., 2] = 1; return n
    S = rgba.shape[0] / 768.0
    lum = (rgba[..., :3].astype(np.float32) @ np.array([.299, .587, .114], np.float32)) / 255
    lum = np.where(mask, lum, lum[mask].mean())
    shape = 0.45 * inflate(mask, 90 * S) + 0.35 * inflate(mask, 40 * S) + 0.20 * inflate(mask, 12 * S)
    shape = nd.gaussian_filter(shape, 2.0 * S)
    det = nd.gaussian_filter(lum, 1.2 * S) - nd.gaussian_filter(lum, 9 * S)
    H = shape + det * 5.0 * S
    H = nd.gaussian_filter(H, 0.8 * S)
    gx = nd.sobel(H, axis=1) / 8; gy = nd.sobel(H, axis=0) / 8
    k = 3.0
    n = np.dstack([-gx * k, gy * k, np.ones_like(H)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    n[~mask] = (0, 0, 1)
    return n

def run(src, dst, scale=0.5):
    im = np.array(Image.open(src).convert('RGBA'))
    h, w = im.shape[:2]; c = h
    out = np.zeros((h, w, 4), np.uint8)
    for x in range(0, w, c):
        cell = im[:, x:x + c]
        n = cell_normal(cell)
        out[:, x:x + c, :3] = np.clip((n * 0.5 + 0.5) * 255 + 0.5, 0, 255)
    out[..., 3] = im[..., 3]
    o = Image.fromarray(out)
    if scale != 1:
        o = o.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
        arr = np.array(o); arr[arr[..., 3] == 0, :3] = (128, 128, 255); o = Image.fromarray(arr)
    o.save(dst, quality=88, method=6, exact=True)

if __name__ == '__main__':
    run(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 0.5)
