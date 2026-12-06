# EDD2-12 3단계 검토 보고

`startRound`에서 장수에 선택 국가와 라운드 능력치를 넣었다. `h.st === G.run.st`이며, 전투 피해량·이동 속도·상태 이상 위력은 장수 또는 시전자의 능력치를 읽는다. 지연 효과는 스킬 소스의 `hero`, 일반 탄과 효과는 생성 시 기록한 `owner`를 사용한다. 잔상은 생성 시의 국가 키를 보관한다.

`drawField`는 아이템 다음, 외계인 앞의 기존 위치에서 모든 장수를 `drawFighter`로 제출한다. 슬롯별로 몸과 바닥 캔버스 및 텍스처를 재사용한다. 몸은 그대로 R3D에 제출해 외계인과 기존 깊이 정렬을 공유한다. 스킬 준비와 장수에 붙는 효과도 해당 장수를 사용하고, 공용 효과는 프레임당 한 번 순회한다. 자산 로딩은 수정하지 않았다.

## 변경 함수

줄 번호는 수정 후 `src/game.js`의 함수 시작 기준이다.

| 영역 | 함수와 줄 번호 |
| --- | --- |
| 라운드·이동 | `startRound` 575, `updatePlay` 5473 |
| 일반 공격·투사체 | `melee` 1105, `wp` 1133, `meleeStrike` 1134, `addBasicShot` 1177, `ranged` 1193, `basicFx` 1473, `hidesBasicEffect` 1681, `startSkillBattery` 2039 (내부 `basicShot` 2078), `updateBow` 6477, `updateThrow` 6518, `fromTip` 6539 |
| 스킬·상태 이상 | `applyStatus` 1355, `sfx` 1535, `echoEnt` 1631, `feelOn` 1649, `skillLanding` 1772, `skillBlast` 1779, `skillContact` 1806, 스킬 엔진의 `zone` 2468, `skillArt` 2639, `useSkill` 2690, `updateSkills` 2777, `startSkillBody` 3903, `damage` 5365 |
| 장수·무기 렌더링 | `skillTip` 1688, `drawSkillAura` 1855, `heroLookNow` 3093, `drawFighter` 6054, `drawField` 6099 (내부 `drawFieldEffect` 6174), `heroGround` 6231, `heroBody` 6245, `heroBodyPose` 6258, `heroDir` 6360, `handAt` 6371, `weaponAngle` 6379, `drawWeapon` 6405, `bowImg` 6445, `drawBow` 6459, `throwGrip` 6512, `weaponTip` 6531, `bodyFrame` 6553, `drawHero8` 6579, `heroHead` 6877, `drawInvTimer` 6886 |
| 탄·스킬 효과 렌더링 | `shotKind` 3111, `drawShotS1` 3117, `drawAim` 3185, `drawBatteryRange` 3298, `barrageArt` 3664, `zoneFlightPose` 3749, `drawLaunchedSkill` 3873, `drawSkillShot` 3885, `drawAreaBodyFlight` 4027, `alienMotionOffset` 4088, `motionRing` 4162, `motionVolley` 4300, `nearestWaveDistance` 4357, `areaMotionPose` 4631, `drawTimedMotion` 4653, `showingSkillAct` 4751, `drawSkillPreparation` 4754, `drawMotionHero` 4780, `drawSkillMotionPrep` 4798, `drawSkillMotions` 4829, `drawSkillBodies` 4953, `drawSceneBody` 4988, `drawHeroProp` 4997, `commonSkillFx` 5065, `drawCommonSkillFx` 5081, `drawRepresentative` 5106, `drawSkills` 5159, `drawSkillFx` 5207, `drawGhost` 5343 |
| HUD | `drawHUD` 6808 |

## 유지한 전역 참조

| 위치 | 유지 이유 |
| --- | --- |
| `wantLang` 206 | 선택 국가에 따라 UI 언어 결정 |
| `newRun` 571–572 | 선택 국가 기록 및 런의 시작 자금 설정 |
| `startRound` 584–585, 591 | 런의 국가와 자금으로 능력치 계산, `r.st` 기록, 최초 장수의 국가 설정 |
| `restart` 1062 | 같은 선택 국가로 다시 시작 |
| `useInvuln` 1263, `useSkill` 2769·2771·2774, `drawMsgs` 6944–6945 | 외침 문구, 번역 이름, RTL, 음성 파일 및 말풍선 연출. 외침 음성은 외침 UI 정책에 포함했다. |
| `startEnding` 5752 | 1위 국가 전용 엔딩 분기 |
| `showResult` 5763, `drawResult` 7091 | 선택 국가의 기록 저장 및 결과 표시 |
| `drawHUD` 6809, `drawRoundPanel` 7046 | 런의 화폐·국가 표시 |

직접적인 `G.run.st` 참조는 없고, `r.st` 대입은 585행에 남아 있다.

## 검증 및 범위

- `node --check src/game.js` 통과.
- 임시 Node 테스트에서 도보·탑승 진입·탑승 중인 단일 장수의 렌더 호출 순서와 인수가 변경 전과 일치했다. 한국과 핀란드 두 장수를 제출했을 때 몸과 바닥에 서로 다른 텍스처 네 개를 사용했다.
- 샌드박스가 로컬 서버의 포트 바인딩을 막아 브라우저 픽셀 비교는 수행하지 못했다.
- 발밑 금빛의 자금과 아이템 크기 보정은 현재 런 값이다. 동일 국가 장수들이 동시에 같은 스킬을 쓸 때의 스킬 ID 기반 효과 레이어 예산과 비행 효과 중복 억제, 여러 장수의 전투 업데이트는 이후 단계에서 검증할 부분이다.
