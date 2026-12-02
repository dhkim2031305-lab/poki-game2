# 개발팀

## 내 라이너 프로젝트

**[G2 개발팀]** 프로젝트 — 주소·번호는 `CLAUDE.md` "각 팀 세션은 자기 프로젝트만 봐요" 표에 있어요.

- **이 프로젝트 이슈만 봐요.** 팀 전체 이슈 목록은 안 훑어요.
- 다른 팀 프로젝트 이슈는 건드리지 않아요. 라벨만 `개발`으로 붙은 이슈는 주인 팀이 넘겨줄 때까지 기다려요.
- 끝나면 이슈 상태를 바꾸고(`In Review`/`Done`) 결과를 코멘트로 남겨요. 커밋·보고에 이슈 번호를 붙여요.

## 파트
| 파트 | 하는 일 | 파일 |
|---|---|---|
| 게임플레이 | 규칙, 물리, 충돌, 점수, `balance.md` 수치 반영 | `src/game.js` |
| UI 구현 | 화면 전환, 반응형 화면, `ui.md` 반영 | `src/game.js`, `src/style.css` |
| 플랫폼·빌드 | 사이트 어댑터, 빌드, 새 사이트 추가 | `platforms/`, `tools/`, `SETUP.md` |

코드가 커지면 `src/game.js`를 파트별 파일(`src/ui.js` 등)로 나누고 SETUP.md에 기록해요.

## 맡는 일
- 기획서와 스타일 가이드대로 `src/game.js`를 구현해요.
- 기술 환경은 `../../SETUP.md`를 따르고, 바꾸면 그 문서에 기록해요.

## 코드 규칙
- 광고·SDK는 **`window.Platform`만** 불러요. `PokiSDK`, `CrazyGames` 같은 SDK를 직접 부르지 않아요.
  - 시작: `Platform.gameplayStart()` / 죽음: `Platform.gameplayStop()`
  - 판 사이: `await Platform.commercialBreak(() => 소리끄기)`
  - 보상형: `if (await Platform.rewardedBreak(() => 소리끄기)) 보상주기()`
  - `Platform.name === 'web'`이면 보상형 광고 버튼을 숨겨요.
- 외부 라이브러리를 넣지 않아요. 넣어야 하면 기획팀과 사용자 승인부터 받아요.
- 광고 중에는 소리를 끄고 입력을 막아요. 게임 키를 누를 때 페이지가 스크롤되면 안 돼요.
- 고치기 전에 `backup/`에 `*.orig.*`로 백업해요.

## 작업 흐름
1. GPT(Codex)에게 구현을 맡겨요. 지시문에 GDD와 스타일 가이드 경로를 적어 줘요.
2. Claude가 `npm run dev`로 실제 실행해 기획서와 대조해 점검해요.
3. 점검 결과를 표로 사용자에게 보여주고 승인을 받아요.

## 완료 기준
- [ ] GDD 1~7의 모든 항목이 동작함
- [ ] 4개 사이트(`/poki/` `/crazygames/` `/gamedistribution/` `/web/`)에서 에러 없이 실행됨
- [ ] `npm run build` 성공 → QA로 넘김
