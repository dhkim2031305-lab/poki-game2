# 할 일: 미리보기를 나라 묶음별 아티팩트로 나누고, 원본(스팀) 화질로

사용자: "현재 아티팩트는 스팀 기준으로 퀄리티 최대한 높여서" → 원본 그림이 605MB라 아티팩트 한 개 한도(256MB)를 넘어서 "나라별로 나눠".
미리보기 빌드는 `tools/build-preview-split.js`(dist/preview-split/index.html + a/<묶음>.wasm). 아래를 넣어 주세요.

고칠 수 있는 파일: `tools/build-preview-split.js`, `tools/web-resize.js`, `src/data.js`(아래 3번 몇 줄만). 다른 파일·git은 건드리지 않아요.
주석은 한국어, 줄 끝에. 줄 가운데 `//` 금지(뒤 코드가 주석이 돼요). 기존 동작(환경 변수 안 주면)은 지금과 똑같아야 해요.

1. **`PREVIEW_ONLY=usa,germany,...`** (나라 키 쉼표 목록): 그 나라들의 묶음(a/<나라>.wasm, <나라>~N)만 만들고, 다른 나라 그림은 아예 빼요(공통 묶음 common-N·index 인라인은 그대로). index.html `<head>`에 `window.__AW_ONLY__=[...]`를 넣어요.
2. **`PREVIEW_OUT=<폴더>`**: 출력 폴더(기본 dist/preview-split). 시작할 때 그 폴더를 비우고 만들어요(지금처럼).
3. **`src/data.js`**: `COUNTRIES`를 만든 바로 뒤(나라 30개 `C('key', ...)` 목록이 끝난 곳), `window.__AW_ONLY__`가 배열이면 그 나라만 남겨요(순서·rank는 그대로, 고르기 화면·AI 상대 고르기·팀전이 모두 이 목록을 쓰는지 확인하고, 안 쓰는 곳이 있으면 알려 주세요 — 고치지는 말고). 빌드 도구가 `C('key', 'xx'` 정규식으로 나라 30개를 세니 그 줄들은 건드리지 않아요.
4. **`PREVIEW_STEAM=1`**: 2배 그림을 줄이지 않아요(`WEB_FULL=1`처럼 원래 해상도 그대로). 대신 webp는 PIL로 다시 저장해 더 작아질 때만 바꿔요 — 품질 사양은 `PREVIEW_STEAM_Q`(기본 `"85"`, `tools/web-q.py`가 `"q"` 또는 `"q:alpha_q:method"`를 받아요). `tools/web-resize.js`의 `requalify`를 내보내(export) 재사용하고 캐시 키가 겹치지 않게.
5. 끝에 출력: 묶음별 크기와 폴더 전체 합(바이트·MB), 256MiB(268,435,456바이트)를 넘으면 경고.
6. `node --check`로 세 파일 확인, 그리고 `PREVIEW_ONLY=usa,korea PREVIEW_OUT=dist/pv-test PREVIEW_STEAM=1 WEB_Q_OFF=1 node tools/build-preview-split.js`를 한 번 돌려 동작 확인(시간이 오래 걸리면 결과 숫자만). 바꾼 것을 항목별로 짧게 정리해 주세요.
