# 웹 빌드 품질 다시 저장 (tools/web-resize.js가 불러요): webp를 크기 그대로 품질 Q로 — ImageMagick convert는 이 환경에서 webp 품질을 무시해서(늘 무손실) PIL로 (2026-12-13)
import sys
from PIL import Image
src, out, q = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src)
im.save(out, 'WEBP', quality=q, method=4)
