# AI 확대(Real-ESRGAN, 이 컨테이너 안 CPU). python3 up.py 모델(x2|anime) 배율 입력 출력
# 투명 그림은 알파를 따로 확대해 붙여요. 가중치는 weights_only로만 읽어요.
import sys, torch, numpy as np
from PIL import Image
from spandrel import ModelLoader
M = {'x2': 'RealESRGAN_x2.pth', 'anime': 'RealESRGAN_x4plus_anime_6B.pth'}
name, scale, src, out = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4]
torch.set_num_threads(4)
sd = torch.load('/home/user/tools3d/esrgan/' + M[name], map_location='cpu', weights_only=True)
sd = sd.get('params_ema', sd.get('params', sd))
model = ModelLoader().load_from_state_dict(sd).eval()
im = Image.open(src); alpha = im.split()[-1] if im.mode in ('RGBA', 'LA') else None
x = torch.from_numpy(np.array(im.convert('RGB'))).permute(2, 0, 1).float()[None] / 255
T, P = 256, 16; _, _, H, W = x.shape; s = model.scale; y = torch.zeros(1, 3, H * s, W * s)
with torch.no_grad():
    for i in range(0, H, T):
        for j in range(0, W, T):
            i0, j0 = max(0, i - P), max(0, j - P); i1, j1 = min(H, i + T + P), min(W, j + T + P)
            o = model(x[:, :, i0:i1, j0:j1])
            y[:, :, i * s:min(H, i + T) * s, j * s:min(W, j + T) * s] = o[:, :, (i - i0) * s:(i - i0 + min(T, H - i)) * s, (j - j0) * s:(j - j0 + min(T, W - j)) * s]
r = Image.fromarray((y[0].clamp(0, 1).permute(1, 2, 0).numpy() * 255).round().astype(np.uint8))
tw, th = round(W * scale), round(H * scale)
r = r.resize((tw, th), Image.LANCZOS)
if alpha is not None: r.putalpha(alpha.resize((tw, th), Image.LANCZOS))
r.save(out); print('ok', out, r.size)
