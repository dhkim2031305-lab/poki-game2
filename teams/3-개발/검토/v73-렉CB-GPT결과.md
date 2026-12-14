# 렉 줄이기 C·B 및 체력바 높이

## 변경 위치

| 파일·줄 | 변경 |
| --- | --- |
| [game.js:373](src/game.js#L373), [game.js:11115](src/game.js#L11115) | `QUALITY_LEVELS`, `QUALITY_MAX`, `QUALITY_DEFAULT`와 화질 메뉴를 추가했습니다. 설정을 기기에 저장합니다. `?q=high\|mid\|low`도 플랫폼 상한을 따릅니다. 자동은 데스크톱에서 빌드 상한, 터치 기기에서 보통으로 시작하며 전투 3초 평균이 40fps 미만이면 낮음으로 전환합니다. |
| [game.js:529](src/game.js#L529) | `reduceArt`, `releaseFighterArt`, `applyQuality`로 1배 사본을 한 번 만들고 2배 이미지 참조를 놓습니다. 라운드 명단 밖의 나라 전투 시트와 해당 텍스처를 정리합니다. 교대 출전 장수와 공용 이미지, 선택 화면 얼굴·국기는 보존합니다. |
| [game.js:1243](src/game.js#L1243), [render3d.js:132](src/render3d.js#L132) | 기존 A의 `warmDuelArt`, 워밍업 줄, `?nowarm=1`을 이어 사용합니다. 새 방을 먼저 세우고 로딩 화면 뒤에서 인트로 전장 경로를 실제로 한 번 렌더합니다. `G.dbgWarm().scene`에 준비 시간과 새 텍스처 수를 기록합니다. |
| [game.js:9355](src/game.js#L9355), [game.js:9559](src/game.js#L9559) | `fighterCell`, `drawFighterCell`로 몸 칸의 발 기준점과 판 회전 중심을 옮겨 `R3D.cellTex`와 `R3D.sprite`로 표시합니다. 일반 발밑 빛과 층 표식은 키를 캐시하고, 방향 호는 고정 타원 텍스처를 셰이더에서 잘라 조준이 바뀌어도 다시 올리지 않습니다. |
| [render3d.js:87](src/render3d.js#L87), [render3d.js:928](src/render3d.js#L928), [render3d.js:1051](src/render3d.js#L1051), [ui.js:198](src/ui.js#L198) | 시트 폭 기준 상한은 4096과 GPU 실제 한도 중 작은 값입니다. 전투 시트와 바닥 스킬 채도 변형을 칸 단위로 처리합니다. 캔버스 필터가 없는 기기도 큰 시트의 색칠 사본을 칸 단위로 만듭니다. `R.dropArt`, `R.setQuality`로 텍스처를 해제하고 교체한 칸을 기존 A 큐에 다시 넣습니다. |
| [game.js:10922](src/game.js#L10922) | `headBar`가 `reactLift`를 화면 높이로 환산해 체력바와 층 배지를 올립니다. |
| [i18n.js:326](src/i18n.js#L326), [platforms/web.js:4](platforms/web.js#L4), [platforms/poki.js:8](platforms/poki.js#L8), [platforms/crazygames.js:19](platforms/crazygames.js#L19), [platforms/gamedistribution.js:19](platforms/gamedistribution.js#L19) | 화질 5개 문구를 20개 언어로 추가했습니다. 사이트용 빌드는 보통까지 선택할 수 있고 Poki의 기본값은 낮음입니다. |
| [tools/web-resize.js:25](tools/web-resize.js#L25), [tools/build-preview-split.js:15](tools/build-preview-split.js#L15) | 웹 빌드의 1배 변환은 기존 조건을 따릅니다. Steam 분할 미리보기(`PREVIEW_STEAM=1` 또는 `WEB_FULL=1`)는 높음 상한과 런타임 축소에 쓸 기준 크기를 담습니다. |

## C에서 캔버스가 필요한 경우

- 따로 든 무기, 활·투석기, 던지기 잔상, 흰 피격 번쩍임과 머리 위 피격 불꽃, 색 외곽선, 불에 그을림, 스킬 단계·시전 자세, 탑승 자세, 가려진 장수 실루엣을 캔버스로 합성합니다. 따로 든 무기는 일반 몸 판과 분리할 수 있는 경우 무기 부분만 캔버스로 그립니다.
- 몸과 무기의 상대 위치·각도, 그림·칸, 변형, 투명도, 색이 달라질 때만 해당 판을 다시 그립니다. 발밑 무적 타이머가 코드 도형으로 표시되거나 장수가 반투명할 때는 발밑 요소를 한 캔버스로 합성합니다.

## B 메모리 추정

- RGBA 4바이트 기준으로 한국·미국 걷기 시트는 각각 13,824×768에서 42.47MB입니다. 1배인 6,912×384에서는 10.62MB로, 시트 한 장당 약 31.85MB를 줄입니다. 두 장을 모두 보통·낮음으로 쓰면 약 63.70MB를 줄이고, 2배 걷기 시트를 쓰는 다른 나라가 한 장 빠질 때마다 최대 약 42.47MB를 추가로 줄입니다.
- 기존 프로파일의 2,100–2,200MB가 전부 2배 이미지였다면 절감 상한은 약 1,575–1,650MB입니다. 실제 1배 자산과 공용 그림이 섞여 있으므로 이 수치는 전체 절감 실측치가 아닙니다. `G.dbgQuality()`의 `decodedMB`는 현재 `UI.img`의 RGBA 환산 크기, `reducedMB`는 현재 축소 사본의 추정 절감량, `releasedMB`는 세션에서 놓은 이미지의 누적 환산 크기입니다. 브라우저 프로세스 RSS와 GPU 메모리는 별도입니다.

## 인트로 첫 프레임

코드상 맵 크기가 바뀌면 방을 비운 뒤 `R.begin()`에서 바닥 텍스처, 맵 면과 입체 장식을 다시 만듭니다. 기존 `prewarmScene()`의 탐색과 컴파일은 그 이전에 끝날 수 있었습니다. 같은 크기의 맵에서도 랜드마크와 동적 판은 `drawField()`에서 처음 나타나며, 실제 그림자맵과 GPU 렌더 경로는 첫 렌더가 필요합니다. 새 방 구성과 숨은 첫 렌더를 인트로 표시 전에 실행합니다. 항목별 소요 시간과 인트로 첫 프레임 개선 폭은 브라우저에서 아직 확인하지 못했습니다.

## 확인 및 전후 측정

- 수정한 JS 10개 모두 `node --check`를 통과했습니다. Node 모의 환경에서 칸 자르기와 재사용, 위치·회전 합성, 발밑 방향 변경 시 바닥 텍스처 재사용, 화질 전환과 텍스처 교체, 비출전 시트 정리, 띄워짐·회오리의 체력바 이동을 확인했습니다. 한국·미국 Steam 분할 미리보기도 임시 폴더에 빌드했습니다.
- Chrome과 Chromium 헤드리스가 샌드박스의 소켓 권한 제한으로 시작하지 못했습니다. 실제 WebGL 셰이더 실행, 2D/3D 캡처 비교, 브라우저 FPS·CPU·메모리 실측은 남았습니다.
- Claude 측정은 `teams/3-개발/test/perf.js`로 한국 1대1, 같은 상대·맵·뷰포트·CPU 배율·화질을 맞춥니다. `main` 모드는 스크래치의 기준본 JS를 가로채므로 변경판은 현재 JS를 제공하는 로컬 웹이나 새 Steam 분할 미리보기를 대상으로 실행합니다. 높은 화질의 C 효과는 같은 2배 자산으로 20초 `texSubImage2D`, `drawImage`, `getImageData`를 비교하고 보통·낮음에서는 별도로 `imgMB`와 `G.dbgQuality()`를 비교합니다.
- 인트로는 같은 빌드와 화질에서 기본 URL과 `?nowarm=1`을 비교합니다. 스크립트가 전투 시작 때 프레임 배열을 초기화하므로 그 전에 로딩 마지막 프레임, 인트로 첫 프레임, 새 텍스처 수, `G.dbgWarm().scene`을 남깁니다. 걷기·좌우 뒤집기·공격·띄워짐·회오리·스킬·탑승 캡처를 같은 카메라 위치에서 비교합니다.
