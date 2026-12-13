#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex /root/.codex3); a=0; J=block; OUT=block-v2.png
while :; do
  CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-hit3.png" -i "$D/hit-v2.png" -o "$D/result-$J.md" -- \
    "이 폴더의 지시서.md 공통 규칙(3072×512, 6칸, 초록 #00FF00 배경, 금·흰·주황, 보라·분홍·네온 금지)에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 저장해 주세요. 내용: 막기 불꽃 — 팔(맨손)로 막을 때 몸 앞에서 튀는 불꽃. 방패·무기·팔·사람은 그리지 않아요. 가운데에서 세로로 납작하게 번쩍이는 흰 섬광 한 줄(막는 면) + 그 면에서 양옆·위아래로 부채처럼 튕겨 나가는 짧은 금·흰 불티 줄기들. hit-v2.png(맞을 때 둥근 별 불꽃)와 헷갈리지 않게 둥근 별 모양은 피하고, 세로 면에 부딪혀 튕기는 느낌. 6칸: 섬광 시작 → 가장 밝음 → 불티 튕김 → 흩어짐 → 잔불 → 거의 사라짐. 결은 hit-v2.png와 같게. 이미지 생성이 실패하면 코드로 그리지 말고 result-$J.md에 실패라고만 적어 주세요." \
    < /dev/null > "$D/codex-$J.log" 2>&1
  if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$J.log"; then a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo LIMIT; exit 3; }; continue; fi
  break; done
echo "$(date +%H:%M) $J: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
