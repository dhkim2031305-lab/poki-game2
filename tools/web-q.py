# 웹 빌드 품질 다시 저장 (tools/web-resize.js가 불러요): webp를 크기 그대로 품질 Q로 — ImageMagick convert는 이 환경에서 webp 품질을 무시해서(늘 무손실) PIL로 (2026-12-13)
#   Q는 "66" 또는 "66:70:6" (= 품질 66 · 투명도 품질 70 · 압축 방법 6). 투명도 품질을 낮추면 스킬 그림이 약 25% 작아져요(눈으로는 같음, 2026-12-13)
import sys
from PIL import Image
src, out, spec = sys.argv[1], sys.argv[2], sys.argv[3].split(':')
q, aq, m = int(spec[0]), int(spec[1]) if len(spec) > 1 else 100, int(spec[2]) if len(spec) > 2 else 4
im = Image.open(src)
im.save(out, 'WEBP', quality=q, alpha_quality=aq, method=m)
