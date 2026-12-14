# v74c 지시문 — 프랑스1·포르투갈1(탑승 포대 스킬)이 상대를 클릭해도 피해 0 (GPT, 브라우저로 확인까지)

저장소 /home/user/poki-game2, 지금 작업 트리 위에서 고쳐요. git 명령 금지. `src/game.js`만 고쳐요.
개발 서버가 http://localhost:8080 에 떠 있어요 (안 뜨면 `node tools/server.js &`).

## 증상 (Claude 측정)
`node teams/3-개발/test/farskill.js france,portugal 150,900,2000` → 스킬 1 피해가 모두 0.
- v74b 전(출발점=클릭점): 프랑스1 16, 포르투갈1 4 (약하지만 맞음). v74 전(장수 자리): 33, 17.
- Claude가 `FAN_ORIGIN_BACK`을 { cone: mod.back(82), gust: 60 }으로 바꿔 봤지만 여전히 0이에요(그 값 자체는 유지해도 되고, 더 맞는 값이 있으면 바꿔도 돼요).
- 계측(`teams/3-개발/검토/v74-전범위/farskill-dbg.js`, HEADSRC=1 로 scratchpad/dbg/*.js 를 대신 읽음)으로 본 것:
  - 어떤 실행에선 `G.hero.heroSkill`이 생기고 effectX=497(클릭 579에서 82 뒤)인데, 포대 `sweep()`이 **한 번도 불리지 않았어요** (window.__sw 비어 있음).
  - 다른 실행에선 `startSkillBattery` 자체가 안 불리고 heroSkill도 없었어요(스킬이 안 나감 — `skillAimBlocked`?).
  - 포대 update의 while 조건(`this.mounted || korea`, `fireAt`) 또는 `mount()`·`duration`, 혹은 `skillAimBlocked`의 radius(lounge) 쪽을 의심해요.

## 해 줄 것
1. 실제 브라우저(위 시험 스크립트 사용 가능)로 원인을 찾아 고쳐요. 상대를 클릭하면 프랑스1 약 33, 포르투갈1 약 17 정도(v74 전 가까이서 쓸 때와 비슷) 피해가 나와야 해요. 150·900·2000 모두.
2. 같은 포대 묶음(`SKILL_BATTERIES`: 한국2·네덜란드1·체코1)도 피해가 0이 아닌지 같이 확인해요 (지금 측정: 한국2 16, 네덜란드1 31, 체코1 17).
3. 다른 스킬은 건드리지 않아요. 주석에 출처 "(사용자 2026-12-14 모두 제안대로)".
4. `node --check src/game.js` 통과.

## 결과 (result-c.md)
원인, 바꾼 줄, 측정 표(나라·거리·피해).
