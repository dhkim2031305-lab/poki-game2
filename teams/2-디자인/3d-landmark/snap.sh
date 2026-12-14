#!/bin/bash
# 사용: snap.sh 나라 → preview/입체3D-<나라>.jpg (위: 게임 각도, 아래: 비스듬히)
cd "$(dirname "$0")"; k=$1; node shot.js out/$k.glb /tmp/snap-$k && python3 -c "
from PIL import Image
a=Image.open('/tmp/snap-$k.a.png');b=Image.open('/tmp/snap-$k.b.png');T=Image.new('RGB',(1280,1440));T.paste(a,(0,0));T.paste(b,(0,720));T.save('/home/user/poki-game2/teams/2-디자인/preview/입체3D-$k.jpg',quality=84)"
