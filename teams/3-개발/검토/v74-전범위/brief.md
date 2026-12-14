# v74 지시문 — 모든 스킬 사거리 맵 전체 + PC 조준 도움 (GPT 작업)

저장소: /home/user/poki-game2 (지금 작업 트리 그대로 위에서 고쳐요. git 명령은 쓰지 마세요: commit·stash·checkout·pull 금지)
고칠 파일: `src/game.js` (필요하면 `src/data.js`). 다른 파일은 건드리지 않아요.

## 배경 (기획 확정, 사용자 2026-12-14 "모두 제안대로")
지금은 범위·장판 스킬만 클릭한 곳(맵 어디든)에서 터지고, 아래 두 묶음은 예외라 멀리 클릭해도 안 닿아요.
- 돌진 스킬(`sk.type === 'dash'`, 16개): `DUEL.dashSkillReach`(300)까지만 감
- 내 몸 둘레 스킬(`HERO_SKILL_ORIGINS` + `half`): 장수 자리에서 터짐, 조준은 300 안으로 잘림
- 연사 탄 3개가 2000 거리에서 안 닿음: 미국1 `bounce`, 호주1 `boomer`, 이스라엘1 `lob`

관련 코드: `aimPoint`(약 1474줄), `skillAim`·`useSkill`(약 4211~4320줄), `skillReach`·`aiLeadTarget`(약 8314줄~), `SKILL_FN.dash`(약 3766줄), `clampAim(local)`, `skillAtHero`.

## 해 줄 것
### (가) 돌진·몸 둘레 스킬도 클릭한 곳까지
1. **돌진 16개**: 클릭한 곳(맵 끝까지 가능)까지 날아가요. 지금 300 제한(`dashSkillReach`, `clampAim(..., local)`, `aimPoint`의 `local` 분기, `skillAim`의 `reach`)을 없애고 돌진 거리 = 클릭한 곳까지 거리로 해 주세요.
   - 층을 넘어 착지하는 규칙, 지나가며 맞히는 규칙은 그대로예요.
   - 돌진 시간은 거리에 맞게 늘려도 되지만 너무 느려 보이지 않게(속도는 지금 돌진 속도 그대로, 최대 시간 약 1.2초 정도로 묶기 — 맵 끝까지면 속도를 올려서 맞춰요). 쓴 값을 결과에 적어 주세요.
   - 특수 돌진(`blink` 순간이동, `returnDash` 갔다 돌아오기, `zigzag`, `curve`, `clones`, `leap`, `long`, `mark`, `echo`, `prints`, `seeds`, `seal`, `turtle`, `iai`, `focus`, `accel`, `endSmash`, `wallSlam`, `spearEnd`, `invHit`, `dashInv`)마다 클릭한 곳에 실제로 닿는지 보고, 각각 어떻게 처리했는지 표로 적어 주세요.
2. **몸 둘레 스킬**(`HERO_SKILL_ORIGINS`: orbit, spinMove, fear, phalanx, crack, pole, arcs8, gust, cone, pull, lastHit + `half`): **클릭한 자리에서** 터져요(그림·판정 둘 다). 라운지 축소(`loungeScale`)와 "스킬이 터진 층" 규칙은 그대로예요.
   - 장수 몸에 붙어야 말이 되는 것(예: orbit 튀르키예1 공 도는 것, spinMove 스페인2 돌며 이동, cone 방향 부채꼴 등)은 "클릭한 자리 중심"으로 옮겼을 때 어색하지 않은 방법을 골라 주고, 무엇을 골랐는지 표로 적어 주세요. 어색해서 못 옮긴 게 있으면 억지로 하지 말고 이유를 적어 주세요.
### (나) 연사 탄 3개 맵 끝까지
미국1 `bounce`, 호주1 `boomer`, 이스라엘1 `lob`: 클릭한 곳(맵 끝까지)에 닿도록 탄 수명·사거리를 늘려요. 호주 부메랑은 클릭한 곳까지 갔다가 돌아와요. 이스라엘 포물선은 클릭한 곳에 떨어져요.
### (다) PC 조준 도움 (폰은 지금 그대로)
PC(마우스 커서, `target.pc`)로 스킬을 쓸 때 커서가 가리키는 바닥 자리가 상대 장수 중심에서 **약 120 안**이면, 목표를 상대의 **움직임을 미리 읽은 자리**(스킬이 닿는 데 걸리는 시간 × 상대 속도, `aiLeadTarget`과 같은 계산 재사용)로 붙여요. 120은 `DUEL`에 이름 있는 값으로 두세요(예: `DUEL.aimAssist = { r: 120 }`). 상대가 다른 층이면 붙지 않아요(지금 `aiLeadTarget`처럼).
### AI도 같은 규칙
`skillReach`는 모든 스킬에 맵 전체(Infinity)가 되게 하고, AI가 돌진·몸 둘레 스킬을 멀리서도 쓰게 해 주세요. AI 조준 오차·반응 속도 같은 실력 값은 바꾸지 마세요.

## 지킬 것
- 피해량 규칙(총 30), 스킬 횟수, 무적, 그림 파일은 바꾸지 않아요.
- 보라·분홍·네온 색 금지. 실존 인물 이름 금지.
- 고친 곳마다 짧은 한국어 주석에 "(사용자 2026-12-14 모두 제안대로)" 정도로 출처를 남겨요.
- 끝나면 `node --check src/game.js` 와 `node --check src/data.js` 통과를 확인해요.
- 브라우저 시험은 Claude가 따로 해요(필요하면 `http://localhost:8080/web/` 서버가 떠 있어요).

## 결과로 적어 줄 것 (result.md)
1. 바꾼 함수와 줄 범위
2. 돌진 16개·몸 둘레 12개 처리 표 (스킬 키 | 나라·번호 | 어떻게 바꿨나 | 걱정되는 점)
3. 연사 3개 바꾼 값
4. 조준 도움 동작 설명
5. 확인 못 한 것·위험한 것
