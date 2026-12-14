#!/bin/bash
# 사용: run.sh 나라... — 나라마다 scene1·3·4
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex3 /root/.codex); a=0
for k in "$@"; do K="$D/$k"; for p in scene1 scene3 scene4; do OUT="$k-$p.png"; [ -f "$K/$OUT" ] && continue
  REFS=(-i "$K/ref-$k-cutin.png"); [ $p != scene1 ] && REFS+=(-i "$K/ref-$k-hall.png" -i "$K/ref-$k-ground.png"); [ $p = scene4 ] && REFS+=(-i "$K/ref-aliens.png")
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$K" "${REFS[@]}" -o "$K/result-$p.md" -- \
      "이 폴더의 지시서.md 규칙에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 저장해 주세요. 이미지 생성이 실패하면 코드로 그리지 말고 result-$p.md에 실패라고만 적어 주세요." \
      < /dev/null > "$K/codex-$p.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$K/codex-$p.log"; then echo "$(date +%H:%M) 계정 ${ACC[$a]} 그림 한도 걸림"; a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$k-$p LIMIT"; exit 3; }; continue; fi
    break; done
  echo "$(date +%H:%M) $k-$p: $(ls "$K/$OUT" 2>/dev/null || echo 없음)"
done; done
