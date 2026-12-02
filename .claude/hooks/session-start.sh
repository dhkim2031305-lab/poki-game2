#!/bin/bash
# 세션 시작 하네스 — 팀 세션이 열릴 때마다 자동으로 돌아요.
#  1) 다른 팀이 한 일 받기 (git pull)
#  2) 그림 작업에 필요한 파이썬 패키지 설치 (새 컨테이너엔 없어요)
#  3) 내 팀 라이너 프로젝트가 어디인지 알려주기
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}"

# ── 1. 다른 팀이 한 일 받기 ───────────────────────────────────
git pull -q --rebase --autostash 2>/dev/null || true

# ── 2. 그림 작업용 파이썬 패키지 (한 번만) ────────────────────
# round23-nano/run.py 가 scipy·Pillow 를 써요. 없으면 디자인 그림 작업이 멈춰요.
pylib="$(python3 -I -c 'import sysconfig; print(sysconfig.get_path("purelib"))' 2>/dev/null || echo /tmp)"
pyhashes="$pylib/.poki2-session-start.sha256"
artpy="ok"
if ! sha256sum --check --status "$pyhashes" 2>/dev/null; then
  rm -f "$pyhashes"
  if ! python3 -I -c 'import scipy, PIL' >/dev/null 2>&1; then
    python3 -m pip install --quiet --upgrade scipy Pillow >/dev/null 2>&1
  fi
  if python3 -I -c 'import scipy, PIL' >/dev/null 2>&1; then
    sha256sum .claude/hooks/session-start.sh > "$pyhashes" 2>/dev/null
  else
    artpy="fail"
  fi
fi

# ── 3. 내 팀 라이너 프로젝트 안내 ─────────────────────────────
cat <<'BRIEF'

━━ 게임 2 「장수 대전」 — 세션 시작 ━━
할 일은 Linear 게임 2 팀에 있어요. 팀 전체 목록은 훑지 말고 **내 팀 프로젝트 하나만** 보세요.
팀→프로젝트 표는 CLAUDE.md "각 팀 세션은 자기 프로젝트만 봐요"에 있어요.
게임 1 저장소(poki-game)는 고치지 않아요.

시작 순서: ① git pull(자동) ② 내 프로젝트 이슈 확인 ③ get_notifications
           ④ 사용자에게 한 줄 보고 ⑤ teams/<내팀>/README.md 따라 작업
끝낼 때: 이슈 상태(In Review/Done) + 코멘트 + 작업기록.md + commit·push
━━━━━━━━━━━━━━━━━━━━━━━━━━━
BRIEF

if [ "$artpy" = "fail" ]; then
  echo "⚠️  scipy·Pillow 설치 실패 — 디자인 그림 작업(run.py)이 안 돌아요."
  echo "    고치기: python3 -m pip install scipy Pillow"
  echo "    (디자인팀이 아니면 무시해도 돼요)"
  echo
fi
