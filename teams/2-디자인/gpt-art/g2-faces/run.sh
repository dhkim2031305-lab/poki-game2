#!/bin/bash
# 사용: run.sh "파트들" 나라...
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex3 /root/.codex); a=0; PARTS="$1"; shift
for k in "$@"; do K="$D/$k"; for p in $PARTS; do OUT="$k-$p.png"; [ -f "$K/$OUT" ] && continue
  REFS=(-i "$K/ref-$k-hall.png" -i "$K/ref-$k-body-side.png")
  case $p in rail-side) REFS+=(-i "$D/ref-korea-rail-side.png");; pillar-side) REFS+=(-i "$D/ref-korea-pillar-side.png");; ledge) REFS+=(-i "$D/ref-korea-ledge.png");; eave-tile) REFS+=(-i "$D/ref-korea-eave-tile.png");; base-wall) REFS+=(-i "$D/ref-usa-base-wall.png");; *) REFS+=(-i "$K/ref-$k-roof-top.png");; esac
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$K" "${REFS[@]}" -o "$K/result-$p.md" -- \
      "이 폴더의 지시서.md 규칙에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 저장해 주세요(공용 ref는 첨부). 이미지 생성이 실패하면 코드로 그리지 말고 result-$p.md에 실패라고만 적어 주세요." \
      < /dev/null > "$K/codex-$p.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$K/codex-$p.log"; then echo "$(date +%H:%M) 계정 ${ACC[$a]} 그림 한도 걸림" ; a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$k-$p LIMIT"; exit 3; }; continue; fi
    break; done
  echo "$(date +%H:%M) $k-$p: $(ls "$K/$OUT" 2>/dev/null || echo 없음)"
done; done
