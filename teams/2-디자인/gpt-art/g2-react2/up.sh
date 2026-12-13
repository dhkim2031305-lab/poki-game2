#!/bin/bash
# react2 키 그림 → ESRGAN 2x(칸 768) → src/assets/react2/<나라>.webp
cd "$(dirname "$0")"; O=/home/user/poki-game2/src/assets/react2; mkdir -p $O
for k in korea $(cat ../g2-heroA3/all/countries.txt); do [ -f "$O/$k.webp" ] && continue
  python3 /home/user/tools3d/esrgan/up.py anime 2 "$k/$k-react2-key.png" "$k/$k-react2-x2.png" >/dev/null 2>&1 || { echo "$k 실패"; continue; }
  python3 -c "
from PIL import Image; im=Image.open('$k/$k-react2-x2.png').convert('RGBA'); im=im.resize((4608,768),Image.LANCZOS) if im.size!=(4608,768) else im; im.save('$O/$k.webp',quality=90)"
  echo "$(date +%H:%M) $k"; done
