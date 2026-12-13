#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex /root/.codex3); a=0
for J in hit sword axe spear; do OUT="$J-v2.png"; [ -f "$D/$OUT" ] && continue
  REFS=(-i "$D/ref-hit3.png"); case $J in sword) REFS+=(-i "$D/ref-sword-now.png");; axe) REFS+=(-i "$D/ref-axe-now.png");; spear) REFS+=(-i "$D/ref-spear-now.png");; esac
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" "${REFS[@]}" -o "$D/result-$J.md" -- \
      "이 폴더의 지시서.md 규칙에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 $OUT 으로 저장해 주세요. 이미지 생성이 한도 등으로 실패하면 다른 방법(코드로 그리기 등)으로 대신 만들지 말고 result-$J.md에 실패라고만 적어 주세요." \
      < /dev/null > "$D/codex-$J.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$J.log"; then
      a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$J LIMIT 둘 다"; exit 3; }; continue; fi
    break; done
  echo "$(date +%H:%M) $J: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done
