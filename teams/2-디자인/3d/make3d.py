# 그림 1장 → 3D(GLB), 이 컨테이너 안에서만 (TripoSR, MIT). 그림은 밖으로 안 나가요.
# python3 make3d.py 입력.png 출력.glb [해상도]
import sys, time, numpy as np, torch
from PIL import Image
sys.path.insert(0, '/home/user/tools3d/triposr-space')
from tsr.system import TSR
from tsr.utils import resize_foreground

src, out = sys.argv[1], sys.argv[2]
res = int(sys.argv[3]) if len(sys.argv) > 3 else 256
torch.set_num_threads(4)
t = time.time()
m = TSR.from_pretrained('/home/user/tools3d/triposr-weights', config_name='config.yaml', weight_name='model.ckpt')
m.renderer.set_chunk_size(8192)
im = resize_foreground(Image.open(src).convert('RGBA'), 0.85)
a = np.array(im).astype(np.float32) / 255
rgb = a[:, :, :3] * a[:, :, 3:4] + (1 - a[:, :, 3:4]) * 0.5
img = Image.fromarray((rgb * 255).astype(np.uint8))
with torch.no_grad():
    codes = m([img], device='cpu')
    mesh = m.extract_mesh(codes, resolution=res)[0]
mesh.export(out)
print('ok', out, len(mesh.vertices), 'verts', round(time.time() - t), 's')
