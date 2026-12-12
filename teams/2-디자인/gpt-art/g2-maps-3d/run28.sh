#!/bin/bash
# 28곳 × (ground, top, hall). 한 계정이 한도면 다른 계정으로, 둘 다 한도면 멈춤.
D="$(cd "$(dirname "$0")" && pwd)"
ACC=(/root/.codex /root/.codex3); a=0
for k in "$@"; do for part in ground top hall; do
  job="$k-$part"; OUT="$job.png"; [ -f "$D/$OUT" ] && continue
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-hero.png" -i "$D/ref-$k.png" -o "$D/result-$job.md" -- \
      "이 폴더의 지시서.md를 읽고 '나머지 28곳' 규칙에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 $OUT 으로 저장해 주세요(hall은 배경 투명 PNG). 첨부 ref-$k.png는 같은 장소 이전 그림이에요. 이미지 생성이 한도 등으로 실패하면 다른 방법으로 대신 만들지 말고 result-$job.md에 실패라고만 적어 주세요." \
      < /dev/null > "$D/codex-$job.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$job.log"; then
      a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$job LIMIT 둘 다"; exit 3; }; echo "계정 바꿈 → ${ACC[$a]}"; continue; fi
    break
  done
  echo "$job: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done; done
