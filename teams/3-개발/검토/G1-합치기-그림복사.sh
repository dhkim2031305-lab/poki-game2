#!/bin/bash
# 게임 1(9642bf3e)에서 게임 2에 없는 그림 553개를 복사해요 (G1-합치기-그림목록.txt). 게임 1 저장소는 읽기만 해요.
# 쓰기: bash teams/3-개발/검토/G1-합치기-그림복사.sh /path/to/poki-game
set -e
G1=${1:-../poki-game}; HERE=$(cd "$(dirname "$0")/../../.." && pwd)
while read -r f; do
  [ -e "$HERE/$f" ] && continue
  mkdir -p "$HERE/$(dirname "$f")"
  git -C "$G1" show "9642bf3e:$f" > "$HERE/$f"
done < "$HERE/teams/3-개발/검토/G1-합치기-그림목록.txt"
echo "복사 끝"
