#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex /root/.codex3); a=0
while IFS='|' read -r J DESC; do OUT="$J-v2.png"; [ -f "$D/$OUT" ] && continue
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-hit3.png" -i "$D/sword-v2.png" -i "$D/now-$J.png" -o "$D/result-$J.md" -- \
      "이 폴더의 지시서.md 공통 규칙(3072×512, 6칸, 초록 #00FF00 배경, 금·흰·주황, 보라·분홍·네온 금지)에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 저장해 주세요. 내용: $DESC 결은 sword-v2.png(통과된 시범)와 같게, 모양·방향 배치는 now-$J.png(지금 그림)를 따르되 더 크고 선명하게. 이미지 생성이 한도 등으로 실패하면 코드로 그리지 말고 result-$J.md에 실패라고만 적어 주세요." \
      < /dev/null > "$D/codex-$J.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$J.log"; then
      a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$J LIMIT 둘 다"; exit 3; }; continue; fi
    break; done
  echo "$(date +%H:%M) $J: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done < "$D/jobs.txt"
