GDD 3-3 I-1의 한국·미국 맵 입체 메시 작업을 적용했습니다. 이동·충돌·층 판정은 기존 좌표와 규칙을 사용합니다.

| 함수 | 변경 |
|---|---|
| `solidRailRing` | 한국 월대 두 층에 돌기둥과 손잡이 상자를 배치하고, 기둥 사이에 `rail-side`를 안팎 양쪽으로 붙였습니다. 계단·사다리 개구부는 비웠습니다. |
| `stoneTrim` | 한국 월대의 `ledge`를 윗면·바깥면·아랫면이 있는 돌 띠로 만들었습니다. 미국은 별 모양을 따라 `base-wall`로 상단 턱과 하단 굽을 둘렀습니다. |
| `solidEaves` | 한국 지붕 두 층에 둥근 막새가 반복되는 기와 끝, 두께 있는 처마 옆면, 비스듬한 단청 밑면을 붙였습니다. |
| `hallPillars` | 한국 3층 벽에 `wd-wall`을 쓰고, 둘레에 `pillar-side`를 입힌 8각 기둥을 배치했습니다. 난간 기둥·손잡이와 전각 기둥은 `InstancedMesh` 3개로 묶었습니다. |
| `startDuelRound` · `placePlatform` | 두 맵의 기존 면 그림을 메시 생성에 연결했습니다. 플랫폼 교체 시 메시와 전용 재질을 해제합니다. |

**성능과 검증.** Three.js r149에서 플랫폼 전체의 메시와 그리기 호출을 집계했습니다. 실제 프레임에서는 화면에 보이는 범위와 그림자 설정에 따라 호출 수가 달라집니다.

| 맵 | 메시 | 기본 패스 호출 | 그림자 패스 호출 |
|---|---:|---:|---:|
| 한국 | 60 → 41 (−19) | 116 → 57 (−59) | 36 → 27 (−9) |
| 미국 | 21 → 22 (+1) | 27 → 28 (+1) | 12 → 13 (+1) |

한국 플랫폼의 삼각형은 1대1 기준 228개에서 34,096개로 늘었습니다. 수정한 JS 세 파일의 `node --check`를 통과했고, 1대1~3대3에서 두 맵의 메시 생성과 한국 난간의 계단·사다리 개구부를 확인했습니다. 브라우저 실행이 환경에서 차단되어 화면과 폰 60fps는 미확인입니다. **새 이미지로 인한 웹 용량 증가는 0B**입니다.

**나머지 28개 맵 디자인 재료.** `src/assets/map3d/`를 확인한 결과, 아래 28곳 모두 전용 `rail-side`(난간), `ledge`(돌 턱), `eave-tile`(기와 끝), `eave-under`(처마 밑), `eave-side`(처마 옆), `pillar-side`(기둥), `wd-wall`(기둥 사이 벽), `base-wall`(받침 벽)이 없습니다. 각 상징물에 들어가는 구조에 해당하는 면만 제작하면 됩니다.

`australia`, `austria`, `canada`, `chile`, `colombia`, `czechia`, `denmark`, `finland`, `france`, `germany`, `greece`, `hungary`, `ireland`, `israel`, `italy`, `japan`, `lithuania`, `luxembourg`, `mexico`, `netherlands`, `newzealand`, `poland`, `portugal`, `slovakia`, `spain`, `sweden`, `switzerland`, `turkiye`