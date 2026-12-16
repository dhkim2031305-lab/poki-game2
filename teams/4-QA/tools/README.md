# QA 하네스 (EDD2-24)

QA는 게임 코드를 고치지 않아요. 점검 도구는 여기에만 둬요. 공용 훅 `.claude/hooks/session-start.sh`는 안 건드려요(바꿀 일이 생기면 사용자에게 먼저 물어요).

## smoke.js — 화면 캡처·콘솔 에러 (1단계)
```bash
NODE_PATH=$(npm root -g) node teams/4-QA/tools/smoke.js [사이트=web|all] [대기초=6]
```
- 개발 서버(`tools/server.js`)를 빈 포트로 잠깐 띄워 `/<사이트>/`를 열어요.
- 폰 세로 390×700 · 폰 가로 700×390 · **디자인 기준 844×390** · PC 1280×720 네 화면을 캡처해요. `all`이면 web·poki·crazygames·gamedistribution 4곳.
- 사이트 SDK가 localhost에서 내는 에러(COOP·browsingTopics·광고 요청 실패)는 따로 세요. 개발팀 `tools/smoke.js`와 같은 기준이에요.
- 캡처가 한 번에 10MB가 넘을 수 있어요. **커밋은 web 캡처 + report json만** 하고 다른 사이트 png는 지워요.
- 콘솔 에러, 실패한 요청(404 등), 가로 스크롤을 세요. 하나라도 있으면 종료 코드 1이에요.
- 결과: `teams/4-QA/shots/<날짜>/<사이트>-<화면>.png`, `report-<사이트>.json`
- Playwright는 컨테이너에 이미 있어요. 다시 설치하지 않아요.

## rules.js — 규칙 점검 (EDD2-25)
`npm run dev` 켠 채 `NODE_PATH=$(npm root -g) node teams/4-QA/tools/rules.js`. 원거리 막힘 · 첫 카드에 '원거리'(다시 뽑기도) · 카드 5초/다시 뽑기 5초(2026-12-12 기준) · 대시 쿨 0.3초 · 점프 0.35초·쿨 없음 · 무조작 10초 패배·5초 경고. 개발팀 디버그 훅(G.*)만 읽어요.

## download.js — 받는 양 (EDD2-19)
`npm run dev` 켠 채 `NODE_PATH=$(npm root -g) node teams/4-QA/tools/download.js usa korea`. 타이틀까지 / **싸움 시작 순간까지**(기준 20MB) / 시작 뒤 3초까지를 따로 재요.

## roof.js — 2층(건물 지붕) 오르기 (19.8c)
`NODE_PATH=$(npm root -g) node teams/4-QA/tools/roof.js [포트] [맵...]` — 1층에서 점프 한 번 → 2층, 이단 점프 바닥 → 2층, AI 2층. rules.js도 `PORT=` 로 다른 서버를 볼 수 있어요.
- 검토 패치 확인법: scratchpad에 src 사본(assets는 링크)을 만들고 `git apply`로 패치를 얹은 뒤 `PORT=8091 node tools/server.js`. 원본 src는 안 건드려요.

## 개발팀 smoke 같이 돌리기
`npm run smoke` (개발팀 도구, 타이틀 → 전투 시작까지). QA는 고치지 않고 결과만 봐요.

## 다음 단계 (개발 대전 빌드 나오면)
- `duel.js`: 브라우저 2~6개로 빠른 대전·친구 방 접속, 두 화면 상태 비교(checklist §4)
- 네트워크 지연 100/300ms·패킷 손실·끊김 5초 흉내(checklist §9) — CDP `Network.emulateNetworkConditions`

## 2026-12-16 더한 도구
| 파일 | 하는 일 | 사용 |
|---|---|---|
| `sweep.js` | 나라마다 내 장수도 AI로 N초 싸우며 에러·404·그림 깨짐·NaN·체력 이상·맵 밖·순간이동·화면 튐·화면 밖·멈칫을 잡음 | `node teams/4-QA/tools/sweep.js <캡처폴더> 25 [나라...]` |
| `startjank.js` | 판 시작 직후 끊김: 1·2라운드 대전 시작 5초 프레임 최대 ms·33ms/100ms 넘는 수 (게임 1 공통 B-014) | `node teams/4-QA/tools/startjank.js korea` |
| `lang2.js` | 두 번째 판 언어: 언어 안 고른 채 한국→한국→일본, 키 안내가 그 나라 말인지 (게임 1 공통 B-012) | `node teams/4-QA/tools/lang2.js` |
| `rules.js` (더함) | `dashCharges2` 충전식 대시 2칸 — 세 번째 막힘 | `node teams/4-QA/tools/rules.js` |

모두 `npm run dev` 켠 채 `NODE_PATH=$(npm root -g)`로 돌려요. 클라우드는 소프트웨어 그리기라 fps·ms 절대값은 실제와 달라요(비교용).
