# 개발팀 실제 플레이 점검 스크립트 (헤드리스 크롬)

먼저 `npm run dev`(localhost:8080)를 켜고, **스크린샷이 저장소에 안 생기게 scratchpad 같은 다른 폴더에서** 실행해요.

| 파일 | 하는 일 | 예 |
|---|---|---|
| `duel.js` | 장수 골라 AI와 한 경기 끝까지(조준·치기·쏘기·스킬), 라운드별 체력·스킬·AI 대시 기록, 콘솔 에러 | `node duel.js korea out 200` |
| `skilldmg.js` | 멈춘 AI에게 고유 스킬 1·2를 한 번씩 써서 한 번 총 피해 재기(`G.dbgFreezeAi`, `G.dbgSkillLog`) | `node skilldmg.js usa italy` |
| `ladder.js` | 3타 기절 + AI전 "이길수록 센 상대" 순서 확인 | `node ladder.js korea` |
| `touchaim.js` | 844×390 터치로 스킬 버튼 끌기 → 사거리 150/300·방향 확인(`G.dbgBtns`) | `node touchaim.js` |
| `download.js` | 타이틀·첫 전투까지 실제로 받는 MB·파일 수 | `node download.js usa korea` |
| `skillcap.js` | 녹화 모드(`?rec=1`)로 프레임을 고정해 멈춘 상대에게 스킬을 쓰고 0.13초마다 화면을 잘라 저장 + 총 피해·오류 (왼쪽·아래 조준 `DIR`, 빗나감 `MISS`, 상대 여러 명 `FOES`, 전체 화면 `FULL`) | `G2=http://localhost:8082 OUT=<폴더> node skillcap.js france-2 greece-1` |
| `v90.js` | v90: 효과음·스킬음 파일(`?sndlog=1`의 `AUDIO.dbgLog`)·명대사 외침·나라 이름·언어 안내·한국→일본 연속 판·외침 겹침(B2-013) | `G2=http://localhost:8095 node v90.js <캡처폴더>` |
| `selshot.js` | 장수 고르기 화면 1280×720·568×320 캡처 (B2-015) | `G2=... node selshot.js <폴더> lithuania v90` |

화면 좌표 변환: 가상 좌표 × `U = min(innerWidth/844, innerHeight/390)` + 캔버스 위치 (`G.dbgField`는 가상 좌표).
