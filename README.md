# Orbit Hop

행성 궤도를 돌다가 탭해서 다음 행성으로 뛰어가는 원터치 캐주얼 HTML5 게임이에요.

- 조작: 화면 탭 / 클릭 / 스페이스바
- 파일: `index.html` 하나 (외부 의존성 없음)
- Poki SDK: `gameLoadingFinished`, `gameplayStart/Stop`, 재시작 전 `commercialBreak` 연동. SDK가 없으면 그냥 건너뛰어요.
- 테스트용: `index.html?debug` 로 열면 `window.__oh` 에서 게임 상태를 볼 수 있어요.

## 로컬 실행

```bash
npx serve .
```
