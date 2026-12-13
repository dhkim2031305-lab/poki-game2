#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex /root/.codex3); a=0
for J in skid-dust skid-splash vortex-wind wall-hit elem-fire elem-ice elem-lightning elem-water elem-earth elem-gold bind-vine bind-stone bind-ice drag-mark; do OUT="$J.png"; [ -f "$D/$OUT" ] && continue
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-hit-v2.png" -i "$D/ref-dust.png" -o "$D/result-$J.md" -- \
      "이 폴더의 지시서.md 공통 규칙과 표의 $OUT 줄에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 저장해 주세요. 이미지 생성이 실패하면 코드로 그리지 말고 result-$J.md에 실패라고만 적어 주세요." \
      < /dev/null > "$D/codex-$J.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$J.log"; then a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$J LIMIT"; exit 3; }; continue; fi
    break; done
  echo "$(date +%H:%M) $J: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done
