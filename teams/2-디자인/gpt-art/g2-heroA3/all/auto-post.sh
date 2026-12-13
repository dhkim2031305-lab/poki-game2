#!/bin/bash
# 나라마다 GPT 4장이 다 나오면 post.py로 넣고 커밋·push. 생성 작업(run.sh)이 끝나면 멈춤.
D="$(cd "$(dirname "$0")" && pwd)"; R=/home/user/poki-game2; cd $R
for k in $(cat $D/countries.txt); do
  [ -f $D/$k/.posted ] && continue
  while [ ! -f $D/$k/$k-attack-ends.png ]; do pgrep -f "g2-heroA3/all/run.sh" >/dev/null || { echo "$k 대기중 생성 멈춤"; exit 0; }; sleep 30; done
  python3 $D/post.py $k || { echo "$k post 실패"; continue; }
  touch $D/$k/.posted
  git add src/assets/dir/$k.webp src/assets/walk/$k.webp src/assets/react/$k.webp src/assets/attack/$k-ends.webp backup/assets.orig.20261213-heroA3 $D/$k teams/2-디자인/preview 2>/dev/null
  git commit -qm "[G2 디자인팀] A-3 $k 넣음: dir 9칸·walk 18칸·react 5칸·attack ends 2칸

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013M9CK1rEwXuEyF6FZBNWSm"
  for i in 1 2 3 4; do git pull -q --rebase --autostash && git push -q && break; sleep 5; done
  echo "$(date +%H:%M) $k 넣음 $(git log --oneline -1 | cut -c1-7)"
done
