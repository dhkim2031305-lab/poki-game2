#!/bin/bash
# 탄·finish2·spin 2배: ESRGAN 2x 후 칸 512(탄 bullet은 256)로 맞춤. 결과는 x2/에만, src는 안 건드림
cd /home/user/poki-game2/src/assets/fx; O=/home/user/poki-game2/teams/2-디자인/gpt-art/fx-v2/x2
for f in melee-*-finish2*.webp melee-spin.webp shot-*.webp bullet-*.webp; do n=${f%.webp}; [ -f "$O/$n.webp" ] && continue
  python3 /home/user/tools3d/esrgan/up.py anime 2 "$f" "$O/$n.up.png" >/dev/null 2>&1 || { echo "$n 실패"; continue; }
  python3 -c "
from PIL import Image; im=Image.open('$O/$n.up.png'); w,h=Image.open('$f').size; s=(512 if h>=384 else 256)/h
im.resize((round(w*s),round(h*s)),Image.LANCZOS).save('$O/$n.webp',quality=90)"; rm -f "$O/$n.up.png"; echo "$(date +%H:%M) $n"
done
