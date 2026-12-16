// COMMON v3 · 게임 1·2 공통 (tools/common-sync.js로 맞춰요)
// (다) 측정용 fps 표시 (EDDIE-95, QA 591476df): 주소 ?fps=1 일 때만 왼쪽 위 HTML 판 — 최근 5초 평균 fps · 33ms 넘은 프레임 % · p95 · 그래픽 단계(자동 낮춤) · 후처리 · 배율 · 화면 크기
//   v3 (2026-12-16 QA·팀장): 한 번 길게 멈춘 프레임이 보이게 '최근 5초 최대 ms'·'판 시작 뒤 처음 3초 최대 ms' 줄 추가 — 게임이 판 시작에 m.start()를 불러요. 1초 넘는 멈춤도 최대값에는 넣어요(평균에선 뺌)
//   일반 플레이어 화면에는 안 나와요(측정 도구 — 게임 그림이 아님). 쓰는 법: const m = COMMON.fpsMeter(() => R3D.info(), level); 매 프레임 m && m.add(프레임 ms)
(function () {
  const C = window.COMMON = window.COMMON || {};
  C.fpsMeter = (getInfo, level) => {
    if (!/[?&]fps=1\b/.test(location.search)) return null;
    const el = document.createElement('div'), win = []; let last = 0, startAt = null, startMax = null, big = [];
    el.style.cssText = 'position:fixed;left:6px;top:6px;z-index:10;font:12px/1.35 monospace;color:#F2E3C6;background:rgba(0,0,0,.72);padding:4px 7px;border-radius:6px;pointer-events:none;white-space:pre';
    document.body.appendChild(el);
    return {
      start() { startAt = performance.now(); startMax = 0; },   // 판 시작 (게임이 불러요)
      add(ms) {
        if (document.hidden || ms <= 0) return;
        const now = performance.now();
        if (startAt != null && now - startAt <= 3000 + ms) startMax = Math.max(startMax, ms);   // 처음 3초 (그 3초 안에 끝난 프레임까지)
        big.push([now, ms]); while (big.length && now - big[0][0] > 5000) big.shift();
        if (ms > 1000) return;   // 평균·p95에는 1초 넘는 것(탭 전환 등)을 빼요
        win.push([now, ms]); while (win.length && now - win[0][0] > 5000) win.shift();
        if (now - last < 500 || win.length < 5) return; last = now;
        const ts = win.map(w => w[1]).sort((a, b) => a - b), sum = ts.reduce((a, b) => a + b, 0), slow = ts.filter(v => v > 33.4).length;
        let i = {}; try { i = getInfo() || {}; } catch {}
        el.textContent = `fps ${(ts.length * 1000 / sum).toFixed(1)} · >33ms ${(slow * 100 / ts.length).toFixed(1)}% · p95 ${ts[Math.floor(ts.length * .95)].toFixed(1)}ms\ngfx ${i.gfx || level}${i.low && i.gfx !== 'low' ? ' (자동 낮춤)' : ''} · 후처리 ${i.post || '-'} · 배율 ${(Math.min(window.devicePixelRatio || 1, i.cap ?? 9)).toFixed(2)}/${i.cap ?? '-'} · ${innerWidth}×${innerHeight}@${(window.devicePixelRatio || 1).toFixed(2)}\n최근 5초 최대 ${Math.max(...big.map(b => b[1])).toFixed(0)}ms · 판 시작 3초 최대 ${startMax == null ? '-' : startMax.toFixed(0) + 'ms'}`;
      },
    };
  };
})();
