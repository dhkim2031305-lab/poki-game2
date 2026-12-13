#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex /root/.codex3); a=0
for k in japan hungary czechia lithuania; do for p in top3 side3; do OUT="$k-$p.png"; [ -f "$D/$OUT" ] && continue
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-$k-roof-top.png" -i "$D/ref-$k-body-side.png" -i "$D/ref-$k-hall.png" -o "$D/result-$k-$p.md" -- \
      "이 폴더의 지시서.md 규칙과 표의 $k 줄에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 저장해 주세요. 이미지 생성이 실패하면 코드로 그리지 말고 result-$k-$p.md에 실패라고만 적어 주세요." \
      < /dev/null > "$D/codex-$k-$p.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$k-$p.log"; then a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$k-$p LIMIT"; exit 3; }; continue; fi
    break; done
  echo "$(date +%H:%M) $k-$p: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done; done
