// 2.5D 렌더러 (B안 · 사용자 결정 "b안" 2026-11-25) — Three.js r149 (src/vendor/three.min.js, MIT)
// 바닥·벽 = 진짜 3D (살짝 기운 원근 카메라, 조명, 그림자)
// 장수·외계인·화폐 = 카메라를 보는 2D 판(빌보드) · 스킬 효과 = 3D 판 · HUD와 일부 연출 = 2D 캔버스
(() => {
  const T = window.THREE, FIELD = window.DATA.FIELD, UI = window.UI;
  const R = { ok: false, built: false };
  window.R3D = R;
  if (!T) return;
  const { DUEL, DUEL_FIELD } = window.DATA;
  const W = FIELD.W, H = FIELD.H;
  const scale = DUEL.view.h / H;
  // 싸움터 크기는 인원에 따라 바뀌어요 (GDD M-2, EDD2-15): R.setArena()가 DUEL_FIELD를 다시 읽고 방을 새로 지어요
  let arenaW, arenaH, x0, x1, y0, y1;
  const readArena = () => {
    arenaW = DUEL_FIELD.W / scale; arenaH = DUEL_FIELD.H / scale;
    x0 = DUEL_FIELD.floor.x0 / scale; x1 = DUEL_FIELD.floor.x1 / scale;
    y0 = DUEL_FIELD.floor.y0 / scale; y1 = DUEL_FIELD.floor.y1 / scale;
  };
  readArena();
  const WALL = { h: 30, low: 9 };
  const boundsPlanes = (left, back, right, front) => [
    new T.Plane(new T.Vector3(1, 0, 0), -left),
    new T.Plane(new T.Vector3(-1, 0, 0), right),
    new T.Plane(new T.Vector3(0, 0, 1), -back),
    new T.Plane(new T.Vector3(0, 0, -1), front),
  ];
  const floorPlanes = boundsPlanes(x0, y0, x1, y1);
  const arenaPlanes = boundsPlanes(0, 0, arenaW, arenaH);
  const setPlanes = (planes, left, back, right, front) => { planes[0].constant = -left; planes[1].constant = right; planes[2].constant = -back; planes[3].constant = front; };
  let room = null;   // 바닥·벽·조명 묶음 (크기가 바뀌면 통째로 새로)
  const effectTopPlane = new T.Plane();
  const effectPlanes = [...arenaPlanes, effectTopPlane];
  let effectTopY, arenaMaterials;
  const viewProjection = new T.Matrix4();
  const PITCH = 48;                 // 카메라가 내려다보는 각도(도) — 90이면 위에서 똑바로 · 56 → 48 (GDD 3-3 D, GPT 검토 [제안])
  R.PITCH = PITCH;
  let renderer, scene, camera, gl, sun, impactLight;
  const camUp = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3();
  let viewportW = W;
  let pixelCap = 2, view = { x: 0, y: 0, w: 1, h: 1, cw: 1, ch: 1 };

  R.init = gameCanvas => {
    try {
      gl = document.createElement('canvas'); gl.id = 'game3d';
      // WebGL이 없으면 three.js를 만들지 않아요 (만들면 console.error를 여러 번 찍어서 사이트 QA 도구가 에러로 셀 수 있음 — QA 7053b9a)
      { const probe = document.createElement('canvas'); const ok = !!(window.WebGLRenderingContext && (probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl'))); if (!ok) return false; }
      renderer = new T.WebGLRenderer({ canvas: gl, antialias: false, alpha: false, stencil: true, powerPreference: 'high-performance' });
    } catch (e) { console.warn('[3D] WebGL 초기화 실패', e); return false; }
    gameCanvas.parentNode.insertBefore(gl, gameCanvas);
    gl.style.display = 'none';
    // 컨텍스트를 잃으면 game.js가 안내 화면을 표시해요.
    gl.addEventListener('webglcontextlost', () => { R.lost = true; gl.style.display = 'none'; console.warn('[3D] WebGL 컨텍스트 잃음'); });
    renderer.setClearColor(0x0A0B0F, 1);
    renderer.autoClear = false;
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(34, W / H, 20, 4000);   // 화각 30 → 34 (GDD 3-3 D)
    R.ok = true;
    return true;
  };

  // ---------- 텍스처 ----------
  const texCache = {};
  function texOf(img, key, mip = true) {
    if (texCache[key]) return texCache[key];
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (Math.max(w, h) > maxTex()) {
      const ratio = maxTex() / Math.max(w, h), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * ratio)); c.height = Math.max(1, Math.round(h * ratio));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      img = c;
    }
    const t = new T.Texture(img); t.needsUpdate = true; t.userData.key = key;   // 이름표 (조준 오차 점검 EDDIE-66)
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    if (!mip) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; }
    return (texCache[key] = t);
  }
  // 칸 시트의 한 칸: 같은 그림을 쓰는 복제 텍스처(칸마다 offset만 달라요)
  // 그래픽 카드가 받는 텍스처 최대 폭(iOS는 흔히 4096)보다 넓은 시트(보스 5760)는 칸 하나씩 잘라 올려요 — 쓰는 칸만 올라가 메모리도 아껴요
  const TEST_MAX = (() => { try { const m = /[?&]maxtex=(\d+)/.exec(location.search); return m ? +m[1] : 4096; } catch { return 4096; } })();   // 시험용: ?maxtex=2048
  const maxTex = () => Math.min(TEST_MAX, renderer.capabilities.maxTextureSize || 4096);
  // 칸 수를 그림에서 읽기 (게임 1 EDDIE-93 ⑧, 58078283): 부르는 쪽이 6칸이라 해도 그림이 11·12칸(가로÷세로)이면
  //   그 칸 수로 잘라요. 정수 칸 i(0~5)는 같은 순간 칸으로(i × 10/5 = 0,2,4…10), 소수 칸(재생 시간 그대로의 진행 0~6)은 촘촘한 칸으로 — 전체 재생 시간은 그대로
  R.cellN = (name, n) => { const im = UI.img[name]; if (n !== 6 || !im?.naturalWidth) return n; const m = Math.round(im.naturalWidth / im.naturalHeight); return m === 11 || m === 12 ? m : n; };
  R.cellOf = (name, n, i) => { const m = R.cellN(name, n); if (m === n) return Math.floor(i); return Number.isInteger(i) ? Math.round(i * (m - 1) / (n - 1)) : Math.min(m - 1, Math.max(0, Math.floor(i * m / n))); };
  R.cellTex = (name, variant, n, i, exact = false) => {
    if (!exact) { const m = R.cellN(name, n); if (m !== n) { i = R.cellOf(name, n, i); n = m; } else i = Math.floor(i); }
    if (variant === 'lit' && UI.img[name + '-lit']?.naturalWidth) return R.cellTex(name + '-lit', null, n, i, true);   // 디자인 빛 받은 시트 (EDDIE-60)
    const key = name + '|' + (variant || '') + '#' + n + ':' + i;
    if (texCache[key]) return texCache[key];
    const im = UI.img[name]; if (!im || !im.naturalWidth || i < 0 || i >= n) return null;
    cellMade.set(key, [name, variant, n, i]);   // 저사양 전환 때 다시 미리 올리려고 적어 둬요 (렉 A)
    // r149은 복제 텍스처마다 시트 전체를 따로 올려요(칸 6개 = 시트 6번·메모리 6배, 저사양 폰 2초 멈춤 — QA fps 회귀 EDDIE-65) → 늘 칸 하나씩 잘라 올려요
    {
      const sw = im.naturalWidth / n, sh = im.naturalHeight, ratio = Math.min(1, maxTex() / Math.max(sw, sh));
      const cw = Math.max(1, Math.round(sw * ratio)), ch = Math.max(1, Math.round(sh * ratio));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const cc = c.getContext('2d'); cc.drawImage(im, i * sw, 0, sw, sh, 0, 0, cw, ch);
      let src = c;
      if (variant) { const v = document.createElement('canvas'); v.width = cw; v.height = ch; paintVariant(v.getContext('2d'), c, cw, ch, variant, ch / 48 * .8); src = v; }
      const t = texOf(src, key); t.userData.aspect = sw / sh; return t;
    }
  };
  // 렉 줄이기 (사용자 2026-11-28 "왜 렉이 걸리죠?"): 처음 쓰는 순간 그래픽 카드에 그림을 올리느라 멈칫해요 → 판 시작 때 미리 올려 둬요
  // 렉 A (사용자 2026-12-14 "렉 걸리는 거 해결", 기획 A): 미리 올리기 줄 — 한 프레임에 몇 ms씩만 나눠서 (인트로·카운트다운·싸움 중)
  //   항목 = [그림 이름, 칸 수, 칸] 또는 [그림 이름, 0](통째) 또는 함수(그 밖의 첫 사용 준비 — 공격 발 높이 재기 등)
  const warmQ = [], cellMade = new Map();
  R.warmQueue = (names, fns = []) => {
    for (const name of names) {
      const im = UI.img[name]; if (!im || !im.naturalWidth) continue;
      const n = Math.max(1, Math.round(im.naturalWidth / im.naturalHeight));
      if (n > 1) for (let i = 0; i < n; i++) warmQ.push([name, n, i]); else warmQ.push([name, 0]);
    }
    for (const f of fns) warmQ.push(f);
    R.warmTotal = (R.warmTotal || 0) + names.length + fns.length;
  };
  R.warmStep = (ms = 4) => {
    if (!warmQ.length || !renderer) return 0;
    const t0 = performance.now();
    while (warmQ.length && performance.now() - t0 < ms) {
      const it = warmQ.shift();
      try {
        if (typeof it === 'function') { it(); continue; }
        const [name, n, i, variant] = it, t = n ? R.cellTex(name, variant, n, i, true) : R.tex(name);
        if (t && renderer.initTexture) renderer.initTexture(t);
      } catch {}
    }
    return warmQ.length;
  };
  R.warmLeft = () => warmQ.length;
  R.prewarmScene = () => {   // 맵을 세운 뒤 장면의 모든 텍스처를 바로 올리고 셰이더도 미리 컴파일 (인트로 첫 프레임 1.8초 멈춤 → 불러오기 화면 안으로)
    if (!renderer || !scene || (!R.built && !build())) return;
    const seen = new Set();
    scene.traverse(o => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) for (const k of ['map', 'alphaMap', 'normalMap', 'emissiveMap', 'aoMap', 'bumpMap', 'roughnessMap']) { const t = m[k]; if (t && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch {} } } });
    try { if (camera) renderer.compile(scene, camera); } catch {}
    return seen.size;
  };
  R.warm = names => {
    if (!renderer || !renderer.initTexture) return;
    for (const name of names) {
      const im = UI.img[name]; if (!im || !im.naturalWidth) continue;
      const n = Math.max(1, Math.round(im.naturalWidth / im.naturalHeight));
      for (let i = 0; i < n; i++) { const t = n > 1 ? R.cellTex(name, null, n, i) : R.tex(name); if (t) try { renderer.initTexture(t); } catch {} }
    }
  };
  R.tex = (name, variant) => {
    if (variant === 'lit' && UI.img[name + '-lit']?.naturalWidth) return R.tex(name + '-lit');   // 디자인 빛 받은 시트 (EDDIE-60, litPaint 대신)
    const key = name + '|' + (variant || '');
    if (texCache[key]) return texCache[key];
    const im = UI.img[name]; if (!im || !im.naturalWidth) return null;
    if (im.naturalWidth > maxTex() && /^(?:walk|dir|attack|pose|react2?|sheet|skill\/(?:seq|prop))\//.test(name)) return null;
    if (!variant) return texOf(im, key);
    // 맞음 번쩍임(흰) · 몸 색 외곽선 — 처음 한 번만 만들어 둬요
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'), k = im.naturalHeight / 48 * (im.naturalWidth > im.naturalHeight * 4 ? .8 : 1);
    paintVariant(x, im, c.width, c.height, variant, k);
    return texOf(c, key);
  };
  // (출시팀 부탁 2026-12-14 오프닝 싸움 장면 녹화)
  const SHADOW_COLOR = '#151c25';
  R.paintShadow = c => {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = SHADOW_COLOR;
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.restore();
  };
  // 판 그림 변형: lit(림 라이트) · white(맞음 번쩍) · 색(몸 색 외곽선) — filter 없는 iOS에서도 같은 모양 (UI.blit)
  function paintVariant(x, im, w, h, variant, k) {
    if (variant === 'ground-muted') {
      x.filter = 'saturate(.72)'; x.drawImage(im, 0, 0, w, h); x.filter = 'none';
      return;
    }
    if (variant === 'lit') return litPaint(x, im, w, h);   // 예비 도형: -lit 그림이 없을 때만
    if (variant === 'recording-shadow') {
      x.drawImage(im, 0, 0, w, h);
      R.paintShadow(x);
      return;
    }
    if (variant === 'gray') {
      x.drawImage(im, 0, 0, w, h);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = '#272727';
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'source-over';
      return;
    }
    const W0 = im.naturalWidth || im.width, H0 = im.naturalHeight || im.height;
    if (variant === 'white') return UI.blit(x, im, 0, 0, W0, H0, 0, 0, w, h, { white: true });
    if (UI.FILTER_OK) { x.filter = `drop-shadow(0 0 ${1.5 * k}px ${variant}) drop-shadow(0 0 ${0.5 * k}px ${variant})`; x.drawImage(im, 0, 0, w, h); x.filter = 'none'; return; }
    const t = UI.tinted(im, variant), o = 1.4 * k; for (const [ox, oy] of [[-o, 0], [o, 0], [0, -o], [0, o]]) x.drawImage(t, ox, oy, w, h); x.drawImage(im, 0, 0, w, h);
  }
  // 외계인 입체감 (사용자 "몬스터들은 다 2d"): 빛 쪽(왼쪽 위) 가장자리 림 라이트 + 발 쪽 어둡게(접지) — 처음 한 번만 만들어요
  function litPaint(x, im, w, h) {
    x.drawImage(im, 0, 0);
    const k = Math.max(2, Math.round(h / 90));
    const t = document.createElement('canvas'); t.width = w; t.height = h; const y = t.getContext('2d');
    y.drawImage(im, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#FFE9C8'; y.fillRect(0, 0, w, h);   // 실루엣
    y.globalCompositeOperation = 'destination-out'; y.drawImage(im, k, k);                                           // 빛 쪽 가장자리만 남겨요
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .55; x.drawImage(t, 0, 0); x.restore();
    x.save(); x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, h, 0, h * .45); g.addColorStop(0, 'rgba(8,6,14,.45)'); g.addColorStop(1, 'rgba(8,6,14,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const s = x.createLinearGradient(0, 0, w, 0); s.addColorStop(0, 'rgba(255,240,220,.06)'); s.addColorStop(1, 'rgba(8,6,14,.22)');   // 오른쪽(빛 반대) 살짝 어둡게
    x.fillStyle = s; x.fillRect(0, 0, w, h); x.restore();
  }
  function canvasTex(c) { const t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; }
  function gradTex(stops, w = 64, h = 64, radial = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    // 예비 도형 (그림이 없을 때만 — EDDIE-60): gradTex
    const g = radial ? x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2) : x.createLinearGradient(0, 0, w, 0);
    stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    return canvasTex(c);
  }
  // 반복 텍스처 (디자인팀 10차 src/assets/3d/) — 없으면 null
  function repTex(name) {
    const im = UI.img[name]; if (!im || !im.naturalWidth) return null;
    const t = texOf(im, name); t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t;
  }
  // 문 앞 바닥 빛: 왼쪽 보라 · 오른쪽 초록 (room 그림에 있던 빛을 코드로)
  // ---------- 방 만들기 (에셋 로딩 뒤 처음 그릴 때 한 번) ----------
  // 벽 상자: 옆면 = wall(가로 60단위마다 반복, 세로 = 높이 30), 윗면 = wall-top(긴 쪽으로 반복, 짧은 쪽 = 두께)
  // pillar = 기둥 그림을 네 옆면에 (그림 가운데 기둥 부분만)
  function wallBox(x0, z0, x1, z1, h, mats) {
    const g = new T.BoxGeometry(x1 - x0, h, z1 - z0);
    g.translate((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv, alongX = x1 - x0 >= z1 - z0, t = alongX ? z1 - z0 : x1 - x0;
    for (let i = 0; i < p.count; i++) {
      const face = Math.floor(i / 4), X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
      if (face === 2) {
        if (alongX) uv.setXY(i, X / (t * 4), (Z - z0) / t);
        else uv.setXY(i, Z / (t * 4), (X - x0) / t);
      } else if (face === 3) uv.setXY(i, 0, 0);
      else uv.setXY(i, (face < 2 ? Z : X) / 60, Y / WALL.h);
    }
    const m = new T.Mesh(g, mats); m.castShadow = true; m.receiveShadow = true; room.add(m);
    return m;
  }
  // 나라별 맵 바닥 (디자인팀 src/assets/map/<나라>.webp, 2340×1320 · 가장자리 7% 벽 띠 포함): 싸움터 전체에 한 장으로 깔아요. 없으면 돌바닥 반복
  R.setFloorMap = name => {
    R.wantFloor = name;
    if (!R.floorMesh) return false;
    const im = name && UI.img[name];
    const loaded = Boolean(im?.naturalWidth);
    for (const wall of R.walls) wall.visible = !loaded;
    if (!loaded) { R.floorMesh.material = R.floorBase; return false; }
    const key = 'floormap|' + name;
    let m = R.floorMaps?.[key];
    if (!m) { const t = texOf(im, name); m = new T.MeshLambertMaterial({ map: t, stencilWrite: !R.low, stencilRef: 1, stencilZPass: T.ReplaceStencilOp }); (R.floorMaps ??= {})[key] = m; }
    R.floorMesh.material = m;
    return true;
  };
  // 진짜 3D 단 (사용자 2026-12-12 "입체로 만들어 주라고"): 맵 가운데 상징물 자리에 높이 있는 상자를 세워요.
  //   윗면 = 맵 그림의 그 자리(잘라 붙임 — 디자인 윗면 그림이 오면 바꿔요) · 옆면 = 돌벽 반복 · 그림자를 드리우고 받아요
  R.setPlatform = p => { R.wantPlat = p; if (room) { placePlatform(); placeLandmark(); } };
  // 층 가장자리 색 띠 (사용자 2026-12-12 "층별로 다 구분 두라니까"): 윗면 둘레에 그 층 색 얇은 띠
  function edgeStrip(pts, h, col) {
    const wdt = Math.max(2, arenaW * .004), pos = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1, nx = -dz / l * wdt / 2, nz = dx / l * wdt / 2;
      const q = [[a.x - nx, a.y - nz], [b.x - nx, b.y - nz], [b.x + nx, b.y + nz], [a.x + nx, a.y + nz]].map(([x, z]) => [x, h + .8, z]);
      pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(col), side: T.DoubleSide, transparent: true, opacity: .9 })); m.renderOrder = 40; return m;
  }
  // 입체 구분 (사용자 2026-12-13 "선 말고 입체감", GDD 3-3 E-2): 색 띠 대신 ① 단 밑 접지 어둠(AO) ② 윗면 가장자리 돌 턱(살짝 내민 처마돌) — 빛·그림자가 모서리를 또렷하게
  const insetTex = () => {};   // (윗면 색 테두리 자르기는 뺐어요 — 디자인이 테두리 없는 그림으로 바꿈 174cce8)
  const aoTexCache = new Map();
  function aoTex(fx, fy) {   // 네모 둘레가 부드럽게 어두운 그림 (가운데는 상자 밑이라 안 보여요) · fx·fy = 둘레 폭 비율
    const key = fx.toFixed(2) + ',' + fy.toFixed(2); if (aoTexCache.has(key)) return aoTexCache.get(key);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const ix = 256 * fx, iy = 256 * fy, blur = Math.min(ix, iy) * .9;
    x.shadowColor = 'rgba(0,0,0,1)'; x.shadowBlur = blur; x.shadowOffsetX = 1000; x.fillStyle = '#000';
    x.fillRect(ix * .55 - 1000, iy * .55, 256 - ix * 1.1, 256 - iy * 1.1);
    const t = new T.CanvasTexture(c); aoTexCache.set(key, t); return t;
  }
  function aoPlane(r, h, m, alpha) {   // 단 r(x0..y1) 밑 높이 h 바닥에 둘레 m 만큼 어둠
    const w = r.x1 - r.x0 + m * 2, d = r.y1 - r.y0 + m * 2, g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate((r.x0 + r.x1) / 2, h + .7, (r.y0 + r.y1) / 2);
    const mat = new T.MeshBasicMaterial({ map: aoTex(m / w, m / d), color: 0x000000, transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const o = new T.Mesh(g, mat); o.renderOrder = 2; return o;
  }
  const lipMat = new T.MeshLambertMaterial({ color: 0xD8CDBE });
  function lipRing(r, h, k, tex) {   // 윗면 둘레 돌 턱: 높이 lh, 안쪽 폭 lw, 바깥으로 lo 내밀어요 — 위는 해를 받아 밝고 아래로 그림자 한 줄 · tex = 디자인 턱 그림(korea-ledge)
    const lh = Math.max(4, arenaW * .0022) * (k > 1 ? 1.15 : 1), lw = Math.max(6, arenaW * .0035), lo = Math.max(2, arenaW * .0012), grp = new T.Group(), im = tex && UI.img[tex];
    for (const [x0, z0, x1, z1] of [[r.x0 - lo, r.y1 - lw, r.x1 + lo, r.y1 + lo], [r.x0 - lo, r.y0 - lo, r.x1 + lo, r.y0 + lw], [r.x0 - lo, r.y0 + lw, r.x0 + lw, r.y1 - lw], [r.x1 - lw, r.y0 + lw, r.x1 + lo, r.y1 - lw]]) {
      const g = new T.BoxGeometry(x1 - x0, lh, z1 - z0); g.translate((x0 + x1) / 2, h + lh / 2, (z0 + z1) / 2);
      let mat = lipMat;
      if (im?.naturalWidth) { const t = texOf(im, tex).clone(); t.wrapS = T.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(Math.max(x1 - x0, z1 - z0) / (lh * 6))), 1); t.needsUpdate = true; mat = new T.MeshLambertMaterial({ map: t }); }
      const o = new T.Mesh(g, mat); o.castShadow = true; o.receiveShadow = true; grp.add(o);
    }
    return grp;
  }
  function railRing(r, h, tex, gaps = []) {   // 돌 난간 (디자인 korea-rail-side, 투명 — 난간 사이 비침): 윗면 둘레에 세워요 · 계단·사다리 자리(gaps)는 비워요
    const im = UI.img[tex], grp = new T.Group(); if (!im?.naturalWidth) return grp;
    const rh = Math.max(20, arenaW * .009), ins = 3, base = texOf(im, tex);
    const sides = [['s', r.x0, r.x1, r.y1 - ins], ['n', r.x0, r.x1, r.y0 + ins], ['w', r.y0, r.y1, r.x0 + ins], ['e', r.y0, r.y1, r.x1 - ins]];
    for (const [side, a0, a1, c] of sides) {
      const cut = gaps.filter(g => g.side === side).map(g => side === 's' || side === 'n' ? [g.x0 - 4, g.x1 + 4] : [g.y0 - 4, g.y1 + 4]).sort((p, q) => p[0] - q[0]);
      const segs = []; let a = a0; for (const [g0, g1] of cut) { if (g0 > a) segs.push([a, Math.min(g0, a1)]); a = Math.max(a, g1); } if (a < a1) segs.push([a, a1]);
      for (const [s0, s1] of segs) {
        const len = s1 - s0; if (len < 8) continue;
        const t = base.clone(); t.wrapS = T.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(len / (rh * 3))), 1); t.needsUpdate = true;
        const g = new T.PlaneGeometry(len, rh); const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: t, transparent: true, alphaTest: .4, side: T.DoubleSide }));
        if (side === 's' || side === 'n') m.position.set((s0 + s1) / 2, h + rh / 2, c); else { m.rotation.y = Math.PI / 2; m.position.set(c, h + rh / 2, (s0 + s1) / 2); }
        m.castShadow = true; grp.add(m);
      }
    }
    return grp;
  }
  function platformMaterial(name, options = {}) {
    const im = name && UI.img[name];
    const map = im?.naturalWidth ? texOf(im, name).clone() : null;
    if (map) { map.wrapS = T.RepeatWrapping; map.needsUpdate = true; }
    return new T.MeshLambertMaterial({ map, ...options });
  }
  function faceBatch() {
    const positions = [], uv = [], indices = [];
    return {
      quad(a, b, c, d, u0, u1, v0 = 0, v1 = 1) {
        const i = positions.length / 3;
        positions.push(...a, ...b, ...c, ...d);
        uv.push(u0, v0, u0, v1, u1, v1, u1, v0);
        indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
      },
      mesh(material, cast = true, receive = true) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        g.setIndex(indices);
        g.computeVertexNormals();
        const mesh = new T.Mesh(g, material);
        mesh.castShadow = cast; mesh.receiveShadow = receive;
        return mesh;
      }
    };
  }
  function platformContour(r) {
    const points = (r.shape || [{ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y0 }, { x: r.x1, y: r.y1 }, { x: r.x0, y: r.y1 }])
      .map(q => new T.Vector2(q.x, q.y));
    if (T.ShapeUtils.isClockWise(points)) points.reverse();
    const normals = points.map((a, i) => {
      const b = points[(i + 1) % points.length];
      return new T.Vector2(b.y - a.y, a.x - b.x).normalize();
    });
    return points.map((point, i) => {
      const normal = normals[i], prev = normals[(i + points.length - 1) % points.length];
      const miter = normal.clone().add(prev).divideScalar(1 + normal.dot(prev));
      return (offset, height) => [point.x + miter.x * offset, height, point.y + miter.y * offset];
    });
  }
  function contourBand(batch, contour, profile, period, v0 = 0, v1 = 1) {
    for (let i = 0; i < contour.length; i++) {
      const a = contour[i], b = contour[(i + 1) % contour.length];
      for (let j = 1; j < profile.length; j++) {
        const q0 = a(...profile[j - 1]), q1 = a(...profile[j]), q2 = b(...profile[j]), q3 = b(...profile[j - 1]);
        const repeat = Math.max(1, Math.round(Math.hypot(q3[0] - q0[0], q3[2] - q0[2]) / period));
        batch.quad(q0, q1, q2, q3, 0, repeat, v0, v1);
      }
    }
  }
  function stoneTrim(r, h, height, overhang, tex, base = false) {
    const contour = platformContour(r), batch = faceBatch();
    contourBand(batch, contour, [[-overhang, h - height], [overhang, h - height], [overhang, h], [-overhang, h]], height * 8);   // 아랫면·바깥면·윗면을 한 메시로
    if (base) {
      const foot = height * 1.6;
      contourBand(batch, contour, [[overhang * .65, 0], [overhang * .65, foot], [-overhang, foot + height * .45]], foot * 5);   // 별 모양 돌벽 하부의 넓은 굽
    }
    return batch.mesh(platformMaterial(tex, { color: 0xddd1bf }));
  }
  function platformInstances(geometry, material, placements) {
    const mesh = new T.InstancedMesh(geometry, material, placements.length);
    const transform = new T.Object3D();
    placements.forEach(([x, y, z, w, h, d], i) => {
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }
  function solidRailRing(r, h, tex, gaps) {
    const group = new T.Group(), panels = faceBatch(), stones = [];
    const height = Math.max(20, arenaW * .009), post = height * .28, inset = post * .6;
    const sides = [
      ['n', r.x0 + inset - post / 2, r.x1 - inset + post / 2, r.y0 + inset],
      ['s', r.x0 + inset - post / 2, r.x1 - inset + post / 2, r.y1 - inset],
      ['w', r.y0 + inset + post / 2, r.y1 - inset - post / 2, r.x0 + inset],
      ['e', r.y0 + inset + post / 2, r.y1 - inset - post / 2, r.x1 - inset]
    ];
    for (const [side, start, end, c] of sides) {
      const horizontal = side === 's' || side === 'n';
      const cut = gaps.filter(g => g.side === side)
        .map(g => horizontal ? [g.x0 - 4, g.x1 + 4] : [g.y0 - 4, g.y1 + 4])
        .sort((a, b) => a[0] - b[0]);
      const segments = [];
      let cursor = start;
      for (const [lo, hi] of cut) {
        if (lo > cursor) segments.push([cursor, Math.min(lo, end)]);
        cursor = Math.max(cursor, hi);
      }
      if (cursor < end) segments.push([cursor, end]);
      const point = (u, y, depth = 0) => horizontal ? [u, y, c + depth] : [c + depth, y, u];
      for (const [lo, hi] of segments) {
        const length = hi - lo;
        if (length < post * 2) continue;
        const bays = Math.max(1, Math.round(length / (height * 1.1)));
        const spacing = (length - post) / bays;
        for (let j = 0; j <= bays; j++) {
          stones.push([...point(lo + post / 2 + j * spacing, h + height * .45), post, height * .9, post]);
        }
        const depth = post * .9;
        stones.push([...point((lo + hi) / 2, h + height * .9), horizontal ? length : depth, height * .23, horizontal ? depth : length]);
        const left = lo + post / 2, right = hi - post / 2;
        const low = h + height * .02, high = h + height * .89;
        for (const sign of [-1, 1]) {
          const offset = sign * post * .24;
          const [a, b] = sign === (horizontal ? 1 : -1) ? [right, left] : [left, right];
          panels.quad(point(a, low, offset), point(a, high, offset), point(b, high, offset), point(b, low, offset), 0, bays / 4);
        }
      }
    }
    if (stones.length) {
      group.add(platformInstances(new T.BoxGeometry(1, 1, 1), lipMat, stones));
      group.add(panels.mesh(platformMaterial(tex, { alphaTest: .4 })));
    }
    return group;
  }
  function hallPillars(r, tex) {
    const height = r.h1 - r.h0, radius = height * .095, y = (r.h0 + r.h1) / 2, columns = [];
    const x0 = r.x0 + radius, x1 = r.x1 - radius, z0 = r.y0 + radius, z1 = r.y1 - radius;
    const along = (lo, hi) => Math.max(1, Math.round((hi - lo) / (height * 1.65)));
    const nx = along(x0, x1), nz = along(z0, z1);
    for (let i = 0; i <= nx; i++) {
      const x = x0 + (x1 - x0) * i / nx;
      for (const z of [r.y0, r.y1]) columns.push([x, y, z, radius, height, radius]);
    }
    for (let i = 0; i <= nz; i++) {
      const z = z0 + (z1 - z0) * i / nz;
      for (const x of [r.x0, r.x1]) columns.push([x, y, z, radius, height, radius]);
    }
    const mat = platformMaterial(tex);
    if (mat.map) { mat.map.offset.set(.243, 0); mat.map.repeat.set(.036, 1); }   // 합성 그림에서 붉은 기둥 한 줄만 둘레에 감아요
    return platformInstances(new T.CylinderGeometry(1, 1, 1, 8), mat, columns);
  }
  function solidEaves(r, y, thickness, overhang, sideTex, underTex, tileTex) {
    const contour = platformContour(r), group = new T.Group();
    const skirt = faceBatch(), soffit = faceBatch(), tiles = faceBatch();
    const bottom = y - thickness * .55, tileHeight = thickness * .66;
    contourBand(soffit, contour, [[0, y - thickness], [overhang, bottom]], thickness * 3);
    contourBand(skirt, contour, [[overhang, bottom], [overhang, y], [0, y]], thickness * 3, 0, tileTex ? .51 : 1);
    group.add(soffit.mesh(platformMaterial(underTex || sideTex, { color: 0xcccccc }), false));
    group.add(skirt.mesh(platformMaterial(sideTex, { color: 0xd9d9d9 }), false));
    if (!tileTex) return group;
    for (let i = 0; i < contour.length; i++) {
      const a = contour[i], b = contour[(i + 1) % contour.length];
      const start = a(overhang, y), end = b(overhang, y);
      const repeats = Math.max(1, Math.round(Math.hypot(end[0] - start[0], end[2] - start[2]) / (tileHeight * 6)));
      const profile = [0, .7, 1, .15, .5, .4], steps = repeats * 14 * profile.length;   // 그림 한 폭의 큰 막새와 작은 막새 14쌍
      const point = (j, top) => {
        const f = j / steps, wave = profile[j % profile.length];
        const offset = top ? overhang * .35 : overhang + .3 + wave * tileHeight * .18;
        const height = top ? y + tileHeight * .35 : y - tileHeight * (.53 + wave * .16);
        const p = a(offset, height), q = b(offset, height);
        return [p[0] + (q[0] - p[0]) * f, height, p[2] + (q[2] - p[2]) * f];
      };
      const rim = j => {
        const p = a(overhang - .2, bottom), q = b(overhang - .2, bottom), f = j / steps;
        return [p[0] + (q[0] - p[0]) * f, bottom, p[2] + (q[2] - p[2]) * f];
      };
      for (let j = 0; j < steps; j++) {
        const left = point(j, false), right = point(j + 1, false);
        const u0 = j * repeats / steps, u1 = (j + 1) * repeats / steps;
        tiles.quad(left, point(j, true), point(j + 1, true), right, u0, u1);
        tiles.quad(rim(j), left, right, rim(j + 1), u0, u1, .23, .23);   // 막새 밑에서 처마 옆면으로 이어지는 면
      }
    }
    group.add(tiles.mesh(platformMaterial(tileTex, { alphaTest: .4 }), false));
    return group;
  }
  // 계단·사다리 (맵-기준 3절, 2026-12-13): q = { kind, side(s·n·w·e = 붙은 위층 변), x0..y1, h0(아래층 높이), h1(위층 높이), tex }
  const stepMat = new T.MeshLambertMaterial({ color: 0xCDBFAE }), riserMat = new T.MeshLambertMaterial({ color: 0x8E8172 }), woodMat = new T.MeshLambertMaterial({ color: 0x8A5A2B });
  function rampMesh(q) {
    const grp = new T.Group(), dh = q.h1 - q.h0, ns = q.side === 's' || q.side === 'n';
    const len = ns ? q.y1 - q.y0 : q.x1 - q.x0, wid = ns ? q.x1 - q.x0 : q.y1 - q.y0;
    const at = (u, v, y) => { // u = 위층 쪽으로 0..len, v = 폭 방향 0..wid → 세상 좌표
      if (q.side === 's') return [q.x0 + v, y, q.y1 - u]; if (q.side === 'n') return [q.x0 + v, y, q.y0 + u];
      if (q.side === 'w') return [q.x0 + u, y, q.y0 + v]; return [q.x1 - u, y, q.y0 + v]; };
    if (q.kind === 'stair') {
      const im = q.tex && UI.img[q.tex];
      if (im?.naturalWidth) {   // 디자인 계단 정면 그림: 경사면 한 장(위쪽 = 위층) + 양옆 삼각 벽
        const t = texOf(im, q.tex).clone(); t.repeat.set(1, 1); t.needsUpdate = true;   // 계단 정면 그림 한 장 (디자인 1024×1024)
        const P = [...at(0, 0, q.h0), ...at(0, wid, q.h0), ...at(len, wid, q.h1), ...at(len, 0, q.h1)], g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
        const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: t, side: T.DoubleSide })); m.receiveShadow = true; grp.add(m);
        for (const v of [0, wid]) { const W = [...at(0, v, q.h0), ...at(len, v, q.h0), ...at(len, v, q.h1)], wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(W, 3)); wg.computeVertexNormals(); const wm = new T.Mesh(wg, riserMat); wm.material.side = T.DoubleSide; grp.add(wm); }
      } else {   // 그림이 없으면 돌계단 상자 (디딤판 밝게 · 챌판 어둡게 — 빛으로 단이 보여요)
        const n = Math.max(3, Math.round(dh / 16)), sl = len / n;
        for (let i = 0; i < n; i++) {
          const y1 = q.h0 + dh * (i + 1) / n, a = at(i * sl, 0, 0), b = at((i + 1) * sl, wid, 0);
          const g = new T.BoxGeometry(Math.abs(b[0] - a[0]) || 1, y1 - q.h0, Math.abs(b[2] - a[2]) || 1); g.translate((a[0] + b[0]) / 2, (q.h0 + y1) / 2, (a[2] + b[2]) / 2);
          const m = new T.Mesh(g, [riserMat, riserMat, stepMat, riserMat, riserMat, riserMat]); m.castShadow = true; m.receiveShadow = true; grp.add(m);
        }
      }
    } else {   // 사다리: 위층 옆면에 붙여 세움 — 디자인 그림(세로 반복, 투명)이 있으면 그걸, 없으면 나무 기둥 2개 + 가로대
      const im = q.tex && UI.img[q.tex], wv = wid * .9, v0 = (wid - wv) / 2, u = len - wv * .04, rt = Math.max(1, wv * .09), gap = Math.max(4, wv * .32);   // 크기는 사다리 폭 비율로 (방 단위)
      if (im?.naturalWidth) {
        const t = texOf(im, q.tex).clone(); t.wrapT = T.RepeatWrapping; t.repeat.set(1, Math.max(1, Math.round(dh / (wv * 2)))); t.needsUpdate = true;
        const P = [...at(u, v0, q.h0), ...at(u, v0 + wv, q.h0), ...at(u, v0 + wv, q.h1 + gap * .6), ...at(u, v0, q.h1 + gap * .6)], g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
        const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .3, side: T.DoubleSide })); grp.add(m);
      } else {
        const top = dh + gap * .6, rail = v => { const a = at(u - rt, v, 0), b = at(u, v + rt, 0), g = new T.BoxGeometry(Math.abs(b[0] - a[0]) || rt, top, Math.abs(b[2] - a[2]) || rt); g.translate((a[0] + b[0]) / 2, q.h0 + top / 2, (a[2] + b[2]) / 2); const m = new T.Mesh(g, woodMat); m.castShadow = true; grp.add(m); };
        rail(v0); rail(v0 + wv - rt);
        for (let y = q.h0 + gap * .7; y < q.h1 + gap * .3; y += gap) { const a = at(u - rt * .8, v0, 0), b = at(u - rt * .2, v0 + wv, 0), g = new T.BoxGeometry(Math.abs(b[0] - a[0]) || rt * .6, rt * .7, Math.abs(b[2] - a[2]) || rt * .6); g.translate((a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2); grp.add(new T.Mesh(g, woodMat)); }
      }
    }
    return grp;
  }
  // 경사 지붕 (GDD 3-3 E): 아래 네모 b(넓음, 높이 h0) → 위 네모 t(높이 h1). 옆면 4장(무리 0) + 윗면(무리 1)
  function frustumGeo(b, t, h0, h1) {
    const P = [], UV = [], idx = [], add = (x, y, z, u, v) => { P.push(x, y, z); UV.push(u, v); return P.length / 3 - 1; };
    const bc = [[b.x0, b.y1], [b.x1, b.y1], [b.x1, b.y0], [b.x0, b.y0]], tc = [[t.x0, t.y1], [t.x1, t.y1], [t.x1, t.y0], [t.x0, t.y0]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, L = Math.hypot(bc[j][0] - bc[i][0], bc[j][1] - bc[i][1]), ur = Math.max(1, Math.round(L / ((h1 - h0) * 6)));
      const a = add(bc[i][0], h0, bc[i][1], 0, 0), c = add(bc[j][0], h0, bc[j][1], ur, 0), d = add(tc[j][0], h1, tc[j][1], ur, 1), e = add(tc[i][0], h1, tc[i][1], 0, 1);
      idx.push(a, c, d, a, d, e);
    }
    const s0 = idx.length;
    const a = add(t.x0, h1, t.y1, 0, 0), c = add(t.x1, h1, t.y1, 1, 0), d = add(t.x1, h1, t.y0, 1, 1), e = add(t.x0, h1, t.y0, 0, 1);
    idx.push(a, c, d, a, d, e);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(idx);
    g.addGroup(0, s0, 0); g.addGroup(s0, idx.length - s0, 1); g.computeVertexNormals(); return g;
  }
  R.platTops = [];
  R.lightLevel = k => { R.platTops.forEach((mat, i) => { if (mat?.emissive) mat.emissive.setScalar(i === k ? .12 : 0); }); };   // 장수가 선 층 윗면 살짝 밝게
  function disposePlatform() {
    const platform = R.platMesh;
    if (!platform) return;
    room.remove(platform);
    platform.traverse(o => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
      if (!o.isMesh) return;
      for (const mat of new Set([o.material].flat())) {
        if ([lipMat, stepMat, riserMat, woodMat].includes(mat)) continue;
        if (mat.map && mat.map !== texCache[mat.map.userData.key] && o.renderOrder !== 2) mat.map.dispose();   // 공유 그림과 접지 그림 캐시는 보존해요
        mat.dispose();
      }
    });
    R.platMesh = null;
  }
  function platformTrim(m, p, r, h, level) {
    const gaps = (p.ramps || []).filter(q => q.to === level);
    if (R.low) { m.add(lipRing(r, h, level, p.ledge)); return; }
    if (p.solidTrim) {
      m.add(stoneTrim(r, h, Math.max(4, arenaW * .0028), Math.max(2, arenaW * .002), p.ledge));
      if (p.rail) m.add(solidRailRing(r, h, p.rail, gaps));
    } else m.add(p.rail ? railRing(r, h, p.rail, gaps) : lipRing(r, h, level, p.ledge));
  }
  function placePlatform() {
    disposePlatform();
    const p = R.wantPlat; if (!p || !room) return;
    const w = p.x1 - p.x0, d = p.y1 - p.y0, g = new T.BoxGeometry(w, p.h, d);
    g.translate((p.x0 + p.x1) / 2, p.h / 2, (p.y0 + p.y1) / 2);
    const im = p.top && UI.img[p.top];
    let topMat;
    if (im?.naturalWidth) {   // 맵 그림에서 단 자리만 잘라 윗면에 (v는 그림 위쪽 = 1)
      const t = texOf(im, p.top).clone(); t.needsUpdate = true;
      if (p.topFull) { t.repeat.set(1, 1); t.offset.set(0, 0); if (!p.shape) insetTex(t); }   // 디자인 윗면 그림(단 크기 한 장)
      else { t.repeat.set(w / arenaW, d / arenaH); t.offset.set(p.x0 / arenaW, 1 - p.y1 / arenaH); }   // 임시: 맵 그림에서 단 자리 잘라 붙임
      topMat = new T.MeshLambertMaterial({ map: t, color: 0xF2EEE8 });
    } else topMat = new T.MeshLambertMaterial({ color: 0x9A9086 });
    const sideImg = p.side && UI.img[p.side];
    let sideMat;
    if (sideImg?.naturalWidth) { const t = texOf(sideImg, p.side).clone(); t.wrapS = T.RepeatWrapping; t.needsUpdate = true; sideMat = new T.MeshLambertMaterial({ map: t }); sideMat.userData.rep = t; }   // 디자인 옆면 띠 (가로로 이어짐)
    else sideMat = new T.MeshLambertMaterial({ color: 0xB8A994 });   // 임시: 밝은 돌색
    let m;
    if (p.shape) {   // 다각형 단 (미국 별 받침): 모양 그대로 밀어 올려요 — 윗면 UV = 맵 그림 좌표, 옆면 = 돌벽
      const sh = new T.Shape(p.shape.map(q => new T.Vector2(q.x, -q.y)));
      const eg = new T.ExtrudeGeometry(sh, { depth: p.h, bevelEnabled: false });
      eg.rotateX(-Math.PI / 2);
      g.dispose();
      if (topMat.map) { if (p.topFull) { topMat.map.repeat.set(1 / w, 1 / d); topMat.map.offset.set(-p.x0 / w, 1 + p.y0 / d - 0); } else { topMat.map.repeat.set(1 / arenaW, 1 / arenaH); topMat.map.offset.set(0, 1); } }
      if (sideMat.userData.rep) sideMat.userData.rep.repeat.set(1 / (p.h * 4), 1 / p.h);
      m = R.platMesh = new T.Mesh(eg, [topMat, sideMat]);
    } else { if (sideMat.userData.rep) sideMat.userData.rep.repeat.set(Math.max(w, d) / (p.h * 4), 1); m = R.platMesh = new T.Mesh(g, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]); }
    m.castShadow = true; m.receiveShadow = true;
    if (!R.low) for (const mat of [topMat, sideMat]) Object.assign(mat, { stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp });
    room.add(m);
    sideMat.color.multiplyScalar(.62);   // 옆면은 어둡게 — 높이가 읽히게
    R.platTops = [null, topMat];
    if (p.edge) m.add(edgeStrip(p.shape || [{ x: p.x0, y: p.y0 }, { x: p.x1, y: p.y0 }, { x: p.x1, y: p.y1 }, { x: p.x0, y: p.y1 }], p.h, p.edge));
    else if (p.shape && p.baseTrim) {
      m.add(stoneTrim(p, p.h, p.h * .11, Math.max(3, arenaW * .002), p.side, true));
    } else if (!p.shape) {
      m.add(aoPlane(p, 0, Math.min(120, Math.max(30, p.h * .7)), .5));
      platformTrim(m, p, p, p.h, 1);
    }
    for (const b of p.ups || []) {   // 2층부터(건물 몸채·한국 위 월대 등): 아래층 위에 한 단씩 — 건물 그림이 서는 층부터는 보이지 않는 높이만, 아니면 돌 상자
      const hh = Math.max(1, b.h1 - b.h0), bw = b.x1 - b.x0, bd = b.y1 - b.y0, bg = new T.BoxGeometry(bw, hh, bd); bg.translate((b.x0 + b.x1) / 2, b.h0 + hh / 2, (b.y0 + b.y1) / 2);
      const faceMat = (name, top) => {   // 층 상자 면 그림 (디자인 2026-12-12): 윗면 = 네모 한 장(crop이면 그 부분만) · 옆면 = 가로로 반복
        const im = name && UI.img[name]; if (!im?.naturalWidth) return null;
        const t = texOf(im, name).clone(); t.needsUpdate = true;
        if (top) { const c = b.crop; if (c) { t.repeat.set(c[2] - c[0], c[3] - c[1]); t.offset.set(c[0], 1 - c[3]); } else insetTex(t); }
        else { t.wrapS = T.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(Math.max(bw, bd) / (hh * 4))), 1); }
        return new T.MeshLambertMaterial({ map: t });
      };
      const plain = new T.MeshLambertMaterial({ color: 0xA89A88, transparent: !b.show, opacity: b.show ? 1 : 0, depthWrite: b.show });
      const tm = faceMat(b.top, true), sm = faceMat(b.side, false);
      if (sm) sm.color.setScalar(.62);
      let bm;
      if (b.base) { bg.dispose(); bm = new T.Mesh(frustumGeo(b.base, b, b.h0, b.h1), [sm || plain, tm || plain]); if (sm) { sm.side = T.DoubleSide; sm.color.setScalar(.9); if (sm.map) sm.map.repeat.set(1, 1); } }   // 경사 지붕 (UV가 변 길이만큼 이미 반복)
      else bm = new T.Mesh(bg, tm || sm ? [sm || plain, sm || plain, tm || plain, plain, sm || plain, sm || plain] : plain);
      const em = !R.low && !p.solidTrim && faceMat(b.eave, false);
      if (!R.low && p.solidTrim && b.eave) {
        const thickness = Math.max(4, hh * .45), overhang = Math.max(3, arenaW * .008);
        m.add(solidEaves(b.base || b, b.base ? b.h0 : b.h1, thickness, overhang, b.eave, p.eaveUnder, p.eaveTile));
      }
      if (em) {   // 처마 띠: 윗면 둘레에 바깥으로 조금 내민 얇은 띠 (지붕은 아래 가장자리, 상자는 위 가장자리)
        const R0 = b.base || b, y = b.base ? b.h0 : b.h1, th = Math.max(4, (b.h1 - b.h0) * .45), o = Math.max(3, arenaW * .006);
        em.color.setScalar(.85); if (em.map) em.map.repeat.set(Math.max(1, Math.round((R0.x1 - R0.x0) / (th * 3))), 1);
        for (const [x0, z0, x1, z1] of [[R0.x0 - o, R0.y1, R0.x1 + o, R0.y1 + o], [R0.x0 - o, R0.y0 - o, R0.x1 + o, R0.y0], [R0.x0 - o, R0.y0, R0.x0, R0.y1], [R0.x1, R0.y0, R0.x1 + o, R0.y1]]) {
          const eg = new T.BoxGeometry(x1 - x0, th, z1 - z0); eg.translate((x0 + x1) / 2, y - th / 2, (z0 + z1) / 2);
          const um = faceMat(p.eaveUnder, false); if (um) { um.color.setScalar(.8); if (um.map) um.map.repeat.set(Math.max(1, Math.round(Math.max(x1 - x0, z1 - z0) / (th * 3))), 1); }   // 처마 밑 단청 (아랫면)
          m.add(new T.Mesh(eg, um ? [em, em, em, um, em, em] : em));
        }
        const tim = p.eaveTile && UI.img[p.eaveTile];
        if (tim?.naturalWidth) {   // 처마 끝 기와 (투명): 처마 띠 바깥 위쪽에 한 줄
          const tt = th * .55;
          for (const [side, a0, a1, c] of [['s', R0.x0 - o, R0.x1 + o, R0.y1 + o + .8], ['n', R0.x0 - o, R0.x1 + o, R0.y0 - o - .8], ['w', R0.y0 - o, R0.y1 + o, R0.x0 - o - .8], ['e', R0.y0 - o, R0.y1 + o, R0.x1 + o + .8]]) {
            const len = a1 - a0, t = texOf(tim, p.eaveTile).clone(); t.wrapS = T.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(len / (tt * 6))), 1); t.needsUpdate = true;
            const pm = new T.Mesh(new T.PlaneGeometry(len, tt), new T.MeshLambertMaterial({ map: t, transparent: true, alphaTest: .4, side: T.DoubleSide }));
            if (side === 's' || side === 'n') pm.position.set((a0 + a1) / 2, y - tt / 2 + 1, c); else { pm.rotation.y = Math.PI / 2; pm.position.set(c, y - tt / 2 + 1, (a0 + a1) / 2); }
            m.add(pm);
          }
        }
      }
      if (b.pillars) m.add(hallPillars(b, b.pillars));
      bm.castShadow = b.show; bm.receiveShadow = true; m.add(bm);
      R.platTops.push(tm || (b.show ? plain : null));
      if (b.edge && (b.show || tm)) m.add(edgeStrip([{ x: b.x0, y: b.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }], b.h1, b.edge));
      else if (!b.edge && (b.show || tm) && !b.base) { m.add(aoPlane(b, b.h0, Math.min(110, Math.max(26, hh * .6)), .55)); const kb = 2 + (p.ups || []).indexOf(b); if (!b.eave) platformTrim(m, p, b, b.h1, kb); }   // 색 띠 대신 접지 어둠 + 돌 턱 (처마 띠가 있으면 턱 없이)
    }
    for (const q of p.ramps || []) m.add(rampMesh(q));   // 계단·사다리
  }
  function build() {
    const roomImg = UI.img.room; if (!roomImg || !roomImg.naturalWidth) return false;
    room = new T.Group(); scene.add(room);
    const floorT = repTex('3d/floor'), wallT = repTex('3d/wall'), topT = repTex('3d/wall-top');
    const roomTex = texOf(roomImg, 'room');
    // 바닥: 돌바닥 텍스처 반복(약 260단위) · 없으면 room 그림
    let floorMat;
    if (floorT) { floorT.repeat.set(arenaW / 260, arenaH / 260); floorMat = new T.MeshLambertMaterial({ map: floorT }); }
    else floorMat = new T.MeshLambertMaterial({ color: 0x403c42 });
    // At wide aspects the perspective frustum can see past the far corners.
    // Extend the floor's edge pixels there while keeping the map UVs and arena bounds.
    const sidePadding = arenaW / 4;
    const floorGeometry = new T.PlaneGeometry(arenaW + sidePadding * 2, arenaH);
    const floorUV = floorGeometry.attributes.uv;
    for (let i = 0; i < floorUV.count; i++) {
      floorUV.setX(i, (floorUV.getX(i) * (arenaW + sidePadding * 2) - sidePadding) / arenaW);
    }
    const floor = R.floorMesh = new T.Mesh(floorGeometry, floorMat);
    R.floorBase = floorMat;
    floor.rotation.x = -Math.PI / 2; floor.position.set(arenaW / 2, 0, arenaH / 2); floor.receiveShadow = true; room.add(floor);
    // 가장자리 어둡게 (방 조명)
    const vig = new T.Mesh(new T.PlaneGeometry(arenaW, arenaH), new T.MeshBasicMaterial({ map: gradTex([[0, 'rgba(6,5,10,0)'], [.62, 'rgba(6,5,10,.05)'], [1, 'rgba(6,5,10,.55)']], 256, 256), transparent: true, depthWrite: false }));
    vig.rotation.x = -Math.PI / 2; vig.position.set(arenaW / 2, .3, arenaH / 2); vig.renderOrder = -5; room.add(vig);

    const side = new T.MeshLambertMaterial(wallT ? { map: wallT } : { color: 0x5A5560 });
    const top = new T.MeshLambertMaterial(topT ? { map: topT, color: 0xB4ADBA } : { map: roomTex });
    const mats = [side, side, top, side, side, side];
    R.walls = [
      wallBox(0, 0, arenaW, y0, WALL.h, mats),
      wallBox(0, y0, x0, y1, WALL.h, mats),
      wallBox(x1, y0, arenaW, y1, WALL.h, mats),
      wallBox(0, y1, arenaW, arenaH, WALL.low, mats),
    ];

    // 조명: 은은한 환경광 + 왼쪽 위 앞에서 오는 따뜻한 빛 (그림자는 오른쪽 뒤로)
    room.add(new T.HemisphereLight(0xC9C2DC, 0x3A3346, .42));   // E-2 (2026-12-13): 환경광 더 약하게 · 해 더 세게 → 윗면 밝고 옆면 확실히 어둡게   // 입체감: 해를 조금 세게, 환경광은 조금 약하게 → 그림자가 또렷 (2026-12-12)
    sun = new T.DirectionalLight(0xFFE6C4, .95);
    sun.position.set(arenaW * .5 - 260, 520, arenaH * .5 + 180); sun.target.position.set(arenaW / 2, 0, arenaH / 2);
    room.add(sun); room.add(sun.target);
    sun.castShadow = R.quality !== 'low';
    const shadowSpan = Math.hypot(arenaW, arenaH) / 2 + 260;
    const lightDir = sun.position.clone().sub(sun.target.position).normalize();
    sun.position.copy(sun.target.position).addScaledVector(lightDir, shadowSpan + 100);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -shadowSpan;
    sc.right = sc.top = shadowSpan;
    sc.near = 50;
    sc.far = 2 * shadowSpan + 150;
    sc.updateProjectionMatrix();
    const shadowSize = R.quality === 'mid' ? 512 : pixelCap >= 2 && !(window.matchMedia?.('(pointer: coarse)').matches) ? 2048 : 1024;
    sun.shadow.mapSize.setScalar(shadowSize); sun.shadow.bias = -0.0015; sun.shadow.normalBias = .6;
    // 불투명한 방 표면이 보이는 픽셀만 스킬 빌보드에 허용해요.
    arenaMaterials = new Set([floorMat, side, top]);
    if (!R.low) for (const mat of arenaMaterials) {
      Object.assign(mat, { stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp });
    }
    fitCamera();
    updateViewport();
    R.built = true;
    if (R.wantFloor) R.setFloorMap(R.wantFloor);
    placePlatform(); placeLandmark();   // 방을 다시 지으면 3D 상징물도 다시 놓아요
    return true;
  }

  // 카메라: PITCH도로 내려다보며 방 전체(먼 벽 위 ~ 앞 벽)가 화면에 꼭 차게 거리를 맞춰요
  function fitCamera() {
    const th = PITCH * Math.PI / 180, dir = new T.Vector3(0, -Math.sin(th), -Math.cos(th));
    // 먼 벽은 윗면 앞쪽 모서리까지만 (그 위는 HUD 자리라 조금 잘려도 돼요) → 캐릭터가 더 크게
    const pts = [[42, WALL.h, 46], [W - 42, WALL.h, 46], [21, 0, 360], [W - 21, 0, 360], [W / 2, WALL.h * .6, 23]].map(p => new T.Vector3(...p));
    let zc = H / 2;
    const place = D => { camera.position.set(W / 2, 0, zc).addScaledVector(dir, -D); camera.lookAt(W / 2, 0, zc); camera.updateMatrixWorld(); };
    const ext = () => { let y0 = 9, y1 = -9, xm = 0; for (const p of pts) { v1.copy(p).project(camera); y0 = Math.min(y0, v1.y); y1 = Math.max(y1, v1.y); xm = Math.max(xm, Math.abs(v1.x)); } return { y0, y1, xm }; };
    for (let D = 400; D < 4000; D += 4) {
      for (let i = 0; i < 25; i++) { place(D); const e = ext(); zc -= (e.y0 + e.y1) / 2 * 60; }
      place(D); const e = ext();
      if (e.y1 - e.y0 <= 1.97 && e.xm <= 1.02) { const z = window.DATA?.DUEL?.VIEW?.zoom || 1; if (z !== 1) place(D * z); R.camDir = dir.clone(); R.camDist = D * z; break; }   // 줌아웃: 같은 가운데에서 카메라만 더 멀리 (GDD M-8)
    }
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  }

  function updateViewport() {
    camera.aspect = viewportW / H;
    camera.updateProjectionMatrix();
  }

  R.setArena = () => {
    const w = DUEL_FIELD.W / scale, h = DUEL_FIELD.H / scale;
    if (w === arenaW && h === arenaH) return;
    readArena();
    setPlanes(floorPlanes, x0, y0, x1, y1);
    setPlanes(arenaPlanes, 0, 0, arenaW, arenaH);
    resetRoom();
  };
  function resetRoom() {
    if (room) {
      disposePlatform();
      scene.remove(room);
      const materials = new Set();
      room.traverse(o => {
        o.geometry?.dispose?.();
        for (const m of [o.material].flat()) if (m) materials.add(m);
        if (o.isLight && o.shadow?.map) o.shadow.map.dispose();
      });
      for (const m of materials) {
        if (Object.values(R.floorMaps ?? {}).includes(m)) continue;
        if (m.map && !m.map.userData.key) m.map.dispose();
        m.dispose();
      }
      room = null;
    }
    R.built = false; R.floorMesh = null; R.walls = []; R.platMesh = null;
  }
  R.setViewWidth = width => {
    if (viewportW === width) return;
    viewportW = width;
    if (R.built) updateViewport();
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  R.minZoomForHeight = (height, pixels) => {
    if (!R.camDist) return DUEL.VIEW.normalZoom;
    const referenceHeight = Math.min(720, 1280 * DUEL.view.h / DUEL.view.w);   // 기준 해상도에 실제 전장 화면 높이를 맞춰요
    const focalPixels = referenceHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
    return Math.min(DUEL.VIEW.maxZoom, pixels * R.camDist / (height * focalPixels));
  };
  R.fitOpponent = (dx, dy, lift, frame, minZoom) => {
    v1.set(dx, lift, dy);
    const offset = v1.dot(R.camDir);
    const projection = camera.projectionMatrix.elements;
    const x = dx * projection[0] / 2, y = -v1.dot(camUp) * projection[5] / 2;   // 화면 폭·높이에 대한 상대 위치의 분자
    const depth = Math.max(x / (x < 0 ? frame.left : frame.right), y / (y < 0 ? frame.top : frame.bottom), camera.near);
    const distance = depth - offset;
    const zoom = distance > 0 ? R.camDist / distance : Infinity;
    const farDepth = Math.max(camera.near, R.camDist / minZoom + offset);
    const sx = x / farDepth, sy = y / farDepth;
    return { zoom, x: clamp(sx, frame.left, frame.right) - sx, y: clamp(sy, frame.top, frame.bottom) - sy };
  };

  R.follow = (x, y, lift, zoom, shiftX, shiftY, shakeX, shakeY) => {
    camera.position.set(x + shakeX, lift, y + shakeY).addScaledVector(R.camDir, -R.camDist / zoom);
    const far = R.camDist / zoom + Math.hypot(arenaW, arenaH) + 600;
    if (far > camera.far || far < camera.far - 1200) {
      camera.far = far + 300;
      camera.updateProjectionMatrix();
    }
    const projection = camera.projectionMatrix.elements;
    projection[8] = -2 * shiftX;   // 투영 중심 이동은 화면 비율로 적용해요
    projection[9] = 2 * shiftY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();   // 커서 조준도 이동한 투영 중심을 써요
    camera.updateMatrixWorld();

    const topNdc = v1.set(camera.position.x, WALL.h, 0).project(camera).y;
    effectTopY = clamp((1 - topNdc) * H / 2, 0, H);
    const vp = viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
    effectTopPlane.setComponents(topNdc * vp[3] - vp[1], topNdc * vp[7] - vp[5],
      topNdc * vp[11] - vp[9], topNdc * vp[15] - vp[13]).normalize();
  };

  R.clipArena = ctx => {
    ctx.beginPath(); ctx.rect(0, 0, viewportW, H); ctx.clip();
  };

  R.clipEffectTop = ctx => {
    ctx.beginPath();
    ctx.rect(0, effectTopY, viewportW, H - effectTopY);
    ctx.clip();
  };
  R.effectTop = () => effectTopY;   // 효과 그림이 잘리는 윗선(먼 벽 윗선)의 화면 세로 자리 — R.proj의 y와 같은 단위 (키 큰 효과를 이 선 아래에 맞출 때: 포르투갈1 파도, 2026-12-16)

  // ---------- 판(빌보드)·바닥 무늬 풀 ----------
  const geoUp = new T.PlaneGeometry(1, 1); geoUp.translate(0, .5, 0);     // 아래 가운데가 발
  const geoFlat = new T.PlaneGeometry(1, 1); geoFlat.rotateX(-Math.PI / 2);
  const pool = { s: [], d: [], a: [], b: [], m: [] }, used = { s: 0, d: 0, a: 0, b: 0, m: 0 };
  // 3D 장수 모델 (사용자 2026-12-12 "장수도 입체로", 디자인 TripoSR 시범): 작은 GLB 읽기 — 위치·꼭짓점 색·면 번호만 (뼈대·텍스처 없음, 위쪽 +z)
  const models = {}, modelMat = new T.MeshLambertMaterial({ vertexColors: true, color: 0xffffff });
  modelMat.color.setScalar(1.7);   // 꼭짓점 색이 조명에서 어둡게 나와서 밝게 (시범)
  R.loadModel = (name, url) => {
    if (models[name] !== undefined) return;
    models[name] = null;
    fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(ab => {
      const dv = new DataView(ab), jl = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, jl))), bin = 20 + jl + 8;
      const prim = j.meshes[0].primitives[0], acc = i => j.accessors[i], view = a => j.bufferViews[a.bufferView];
      const slice = (a, Type, n) => { const off = bin + (view(a).byteOffset || 0) + (a.byteOffset || 0); return new Type(ab.slice(off, off + a.count * n * Type.BYTES_PER_ELEMENT)); };
      const g = new T.BufferGeometry(), pa = acc(prim.attributes.POSITION);
      g.setAttribute('position', new T.BufferAttribute(slice(pa, Float32Array, 3), 3));
      const ca = prim.attributes.COLOR_0 != null && acc(prim.attributes.COLOR_0);
      if (ca) { const n = ca.type === 'VEC4' ? 4 : 3, T8 = ca.componentType === 5121 ? Uint8Array : ca.componentType === 5123 ? Uint16Array : Float32Array; g.setAttribute('color', new T.BufferAttribute(slice(ca, T8, n), n, ca.componentType !== 5126)); }
      if (prim.indices != null) { const ia = acc(prim.indices); g.setIndex(new T.BufferAttribute(slice(ia, ia.componentType === 5125 ? Uint32Array : Uint16Array, 1), 1)); }
      g.computeBoundingBox(); const b0 = g.boundingBox;
      if (b0.max.z - b0.min.z > (b0.max.y - b0.min.y) * 1.3) g.rotateX(-Math.PI / 2);   // 예전 시범(위쪽 +z): +z → +y, 정면 -y → +z(카메라 쪽) · glTF 표준(위쪽 +y, 정면 +z, 디자인 v2 고침 2026-12-12)은 그대로
      g.computeBoundingBox(); const bb = g.boundingBox; g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2); g.scale(1 / (bb.max.y - bb.min.y), 1 / (bb.max.y - bb.min.y), 1 / (bb.max.y - bb.min.y));
      g.computeVertexNormals();
      models[name] = g;
    }).catch(() => { models[name] = false; });
  };
  // ---------- 3D 상징물 (디자인 GLB, 사용자 2026-12-15 GDD 3-3 J · 맵-기준 6-5) ----------
  //   디자인 teams/2-디자인/3d-landmark: 확장·압축·노드 변환 없는 기본 glTF 2.0 — 메시마다 POSITION + TEXCOORD_0(또는 COLOR_0) + 인덱스, 재질은 baseColorTexture(JPEG/PNG 내장)·doubleSided·MASK.
  //   그래서 큰 GLTFLoader 없이 여기서 바로 읽어요. 단위 = 장수 키 1, +y 위, +z 카메라 쪽, 원점 = 맵 정가운데 바닥. 노드 rail1v1 = 1대1 옥상 난간(1대1에서만 켜요).
  const land3d = {};   // 나라 키 → null(읽는 중) · false(없음) · Group
  let landNow = null;  // { key, cx, cz, unit, unitY, solo }
  function parseLandmark(ab) {
    const dv = new DataView(ab), jl = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, jl))), bin = 20 + jl + 8;
    const view = i => j.bufferViews[i];
    const arr = (i, Type, n) => { const a = j.accessors[i], v = view(a.bufferView), off = bin + (v.byteOffset || 0) + (a.byteOffset || 0); return new Type(ab.slice(off, off + a.count * n * Type.BYTES_PER_ELEMENT)); };
    const texs = (j.textures || []).map(t => {
      const im = j.images[t.source], v = view(im.bufferView), img = new Image(), tex = new T.Texture(img);
      tex.flipY = false; tex.wrapS = tex.wrapT = T.RepeatWrapping;   // glTF: UV 위아래 그대로 · 기본 반복
      img.onload = () => { tex.needsUpdate = true; URL.revokeObjectURL(img.src); };
      img.src = URL.createObjectURL(new Blob([new Uint8Array(ab, bin + (v.byteOffset || 0), v.byteLength)], { type: im.mimeType || 'image/png' }));
      return tex;
    });
    const mats = (j.materials || []).map(m => {
      const pb = m.pbrMetallicRoughness || {}, f = pb.baseColorFactor || [1, 1, 1, 1];
      const mat = new T.MeshLambertMaterial({ color: new T.Color(f[0], f[1], f[2]), map: pb.baseColorTexture ? texs[pb.baseColorTexture.index] : null,
        side: m.doubleSided ? T.DoubleSide : T.FrontSide, alphaTest: m.alphaMode === 'MASK' ? m.alphaCutoff ?? .5 : 0 });
      if (m.emissiveFactor) { mat.emissive = new T.Color(...m.emissiveFactor); if (m.emissiveTexture) mat.emissiveMap = texs[m.emissiveTexture.index]; }   // 화로 불꽃
      if (m.doubleSided) mat.shadowSide = T.BackSide;   // 양면 재질은 그림자 지도에 뒷면만 — 빛 받는 면이 자기 그림자로 얼룩지는 것(계단 무늬)을 줄여요
      mat.name = m.name || ''; return mat;
    });
    const plain = new T.MeshLambertMaterial({ color: 0x9A9086, side: T.DoubleSide });
    const add = (ni, parent) => {
      const n = j.nodes[ni], o = new T.Group(); o.name = n.name || '';
      if (n.matrix) { o.matrix.fromArray(n.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale); }
      else { if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); }
      if (n.mesh != null) for (const pr of j.meshes[n.mesh].primitives) {
        if ((pr.mode ?? 4) !== 4 || pr.attributes.POSITION == null) continue;
        let g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(arr(pr.attributes.POSITION, Float32Array, 3), 3));
        if (pr.attributes.TEXCOORD_0 != null) g.setAttribute('uv', new T.BufferAttribute(arr(pr.attributes.TEXCOORD_0, Float32Array, 2), 2));
        const ci = pr.attributes.COLOR_0, ca = ci != null && j.accessors[ci];
        if (ca) { const k = ca.type === 'VEC4' ? 4 : 3, C = ca.componentType === 5121 ? Uint8Array : ca.componentType === 5123 ? Uint16Array : Float32Array; g.setAttribute('color', new T.BufferAttribute(arr(ci, C, k), k, ca.componentType !== 5126)); }
        if (pr.indices != null) { const ia = j.accessors[pr.indices]; g.setIndex(new T.BufferAttribute(arr(pr.indices, ia.componentType === 5125 ? Uint32Array : ia.componentType === 5123 ? Uint16Array : Uint8Array, 1), 1)); g = g.toNonIndexed(); }
        g.computeVertexNormals();   // 노멀이 없어요 = 면마다 각지게 (인덱스를 풀어 면 노멀)
        let mat = pr.material != null ? mats[pr.material] : plain;
        if (ca && !mat.vertexColors) { mat = mat.clone(); mat.vertexColors = true; }
        const mesh = new T.Mesh(g, mat); mesh.castShadow = mat.name !== 'sea'; mesh.receiveShadow = true; o.add(mesh);   // 물 면(디자인 `sea`, 맵 밖까지 아주 큰 판)은 그림자를 드리우지 않아요
      }
      (n.children || []).forEach(c => add(c, o)); parent.add(o);
    };
    const grp = new T.Group(); (j.scenes?.[j.scene || 0]?.nodes || []).forEach(i => add(i, grp));
    let tris = 0; grp.traverse(o => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; }); grp.userData.tris = tris;
    return grp;
  }
  function placeLandmark() {
    for (const g of Object.values(land3d)) if (g && g.parent && (!landNow || land3d[landNow.key] !== g || g.parent !== room)) g.parent.remove(g);
    const g = landNow && land3d[landNow.key], on = !!(g && room);
    if (R.platMesh) R.platMesh.visible = !on;   // 모델이 서면 층 상자(윗면·옆면 그림)는 숨겨요 — 충돌·높이 판정은 그대로
    R.landmark3dOn = on; if (!on) return;
    if (g.parent !== room) room.add(g);
    g.position.set(landNow.cx, 0, landNow.cz); g.scale.set(landNow.unit, landNow.unitY, landNow.unit);
    const rail = g.getObjectByName('rail1v1'); if (rail) rail.visible = !!landNow.solo;
  }
  R.loadLandmark = (key, url) => {
    if (land3d[key] !== undefined) return;
    land3d[key] = null;
    fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(ab => { land3d[key] = parseLandmark(ab); placeLandmark(); }).catch(() => { land3d[key] = false; });
  };
  R.setLandmark3D = o => { landNow = o || null; placeLandmark(); };   // o = { key, cx, cz, unit, unitY, solo } (방 단위) · null = 끔
  // 가리면 반투명 (기획 전달 2026-12-15 "에펠탑 가로 아치가 장수 머리를 가리면 반투명" · 디자인 부탁 legm·lat): 카메라에서 장수(몸통)까지 선이 이 재질의 조각에 막히면 그 재질을 .35까지 천천히 흐리게, 안 막히면 다시 진하게
  const FADE_MATS = new Set(['legm', 'lat', 'rail1v1']), fadeRay = new T.Raycaster(), fadeTo = new T.Vector3(), fadeDir = new T.Vector3();   // rail1v1 = 1대1 옥상 난간 (디자인 2026-12-16 "반투명 대상으로", 29곳 GLB 재질 이름 통일)
  R.landmarkOcclude = (pts, dt = .016) => {   // pts = [[x, y(높이), z], ...] 방 단위
    const g = landNow && land3d[landNow.key]; if (!g || !R.landmark3dOn || !camera) return 0;
    const meshes = g.userData.fadeMeshes ??= (() => { const m = []; g.traverse(o => { if (o.isMesh && FADE_MATS.has(o.material?.name)) m.push(o); }); return m; })();
    if (!meshes.length) return 0;
    let hit = false;
    for (const [x, y, z] of pts) {
      fadeTo.set(x, y, z); fadeDir.copy(fadeTo).sub(camera.position); const d = fadeDir.length(); fadeDir.divideScalar(d || 1);
      fadeRay.set(camera.position, fadeDir); fadeRay.far = d;
      if (fadeRay.intersectObjects(meshes, false).length) { hit = true; break; }
    }
    const want = hit ? .35 : 1;
    for (const m of meshes) { const mat = m.material; const cur = mat.userData.fade ?? 1, next = cur + (want - cur) * Math.min(1, dt * 8);
      mat.userData.fade = next; const on = next < .99; if (mat.transparent !== on) { mat.transparent = on; mat.needsUpdate = true; } mat.opacity = next; mat.depthWrite = !on; }
    return hit ? 1 : 0;
  };
  R.landmark3dInfo = () => { const g = landNow && land3d[landNow.key]; return { on: !!R.landmark3dOn, key: landNow?.key || null, state: landNow ? (g ? 'ready' : land3d[landNow.key] === null ? 'loading' : 'none') : 'off', tris: g ? g.userData.tris : 0, rail: g ? !!g.getObjectByName('rail1v1')?.visible : false }; };
  // (출시팀 부탁 2026-12-14 오프닝 싸움 장면 녹화)
  R.modelPending = name => models[name] === null;
  R.hasModel = name => !!models[name];
  const MODEL_TILT = 0;   // 카메라 쪽 기울이기 (.42로 해 봤더니 시범 모델이 어두운 덩어리로 보여서 0)
  // 모델을 발(x, y)에 세워요: hgt = 키, o = { yaw(보는 방향 라디안, 0 = 카메라 쪽), lean(앞으로 기울기), roll, bob, lift, alpha }
  R.model = (name, x, y, hgt, o = {}) => {
    const g = models[name]; if (!g || !R.built) return false;
    let grp = pool.m[used.m++];
    if (!grp) { grp = new T.Group(); const mm = new T.Mesh(g, modelMat.clone()); mm.castShadow = true; mm.rotation.order = 'YXZ'; grp.add(mm); grp.userData.m = mm; scene.add(grp); pool.m.push(grp); }
    const m = grp.userData.m;
    if (m.geometry !== g) m.geometry = g;
    grp.visible = true;
    grp.position.set(x, (o.lift || 0) + (o.bob || 0), y);
    grp.rotation.set(MODEL_TILT, 0, o.tilt || 0);   // tilt = 화면에서 옆으로 기울기 (맞는 동작)   // 카메라 쪽으로 조금 눕혀 세워요 (위에서 내려다보면 키가 줄어 보여서 — 2D 판은 카메라를 똑바로 봐요)
    m.rotation.set(o.lean || 0, o.yaw || 0, o.roll || 0);
    m.scale.setScalar(hgt);
    const a = o.alpha ?? 1; m.material.transparent = true; m.material.opacity = a;   // 늘 투명 판 순서로 그려 구조물·건물 그림(먼저 그림) 위에 보여요 (2026-12-12)
    const vertexColors = !o.silhouette;
    if (m.material.vertexColors !== vertexColors) {
      m.material.vertexColors = vertexColors;
      m.material.needsUpdate = true;
      if (vertexColors) m.material.color.copy(modelMat.color);
      else m.material.color.set(SHADOW_COLOR);
    }
    m.material.emissive?.setScalar(o.silhouette ? 0 : o.flash || 0);
    m.renderOrder = 100 + y;
    return true;
  };
  const alienSprites = [], additiveSkillSprites = [];
  const spriteCorner = new T.Vector3();
  function spriteBounds(m) {
    m.updateWorldMatrix(true, false);
    const bounds = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
    for (const x of [-.5, .5]) for (const y of [0, 1]) {
      spriteCorner.set(x, y, 0).applyMatrix4(m.matrixWorld).project(camera);
      bounds.left = Math.min(bounds.left, spriteCorner.x);
      bounds.right = Math.max(bounds.right, spriteCorner.x);
      bounds.bottom = Math.min(bounds.bottom, spriteCorner.y);
      bounds.top = Math.max(bounds.top, spriteCorner.y);
    }
    return bounds;
  }

  function orderSkillSprites() {
    if (!additiveSkillSprites.length || !alienSprites.length) return;
    const aliens = alienSprites.map(m => ({ bounds: spriteBounds(m), order: m.renderOrder }));
    for (const m of additiveSkillSprites) {
      const b = spriteBounds(m);
      for (const { bounds: a, order } of aliens) {
        if (b.left < a.right && b.right > a.left && b.bottom < a.top && b.top > a.bottom) {
          m.renderOrder = Math.min(m.renderOrder, order - .001);
        }
      }
    }
  }
  function getSprite() {
    let o = pool.s[used.s++];
    if (!o) {
      // alphaTest: 그림자를 그림 모양대로 (r149는 그림자 계산에 재질의 map·alphaTest를 그대로 써요)
      const mat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, alphaTest: .12 });
      const m = new T.Mesh(geoUp, mat); m.castShadow = true;
      const g = new T.Group(); g.add(m); scene.add(g);
      o = { g, m }; pool.s.push(o);
    }
    o.g.visible = true; return o;
  }
  // tex 판을 발(x, y)에 세워요. hgt = 게임 단위 키, mo = UI.sprite와 같은 움직임(ox·oy·rot·sx·sy·flip·alpha)
  R.sprite = (tex, x, y, hgt, mo = {}, o = {}) => {
    if (!tex || !R.built) return;
    const s = getSprite(), m = s.m, img = tex.image, asp = o.aspect || tex.userData.aspect || img.width / img.height;
    s.g.position.set(x, o.lift ?? (R.autoLift?.(x, y) || 0), y);   // 높이를 안 주면 그 자리 층 높이 (스킬 효과가 높은 층에서 바닥 높이에 그려지던 것, 2026-12-13)
    if (o.upright != null) s.g.rotation.set(-o.upright * Math.PI / 180, 0, 0);   // 카메라보다 덜 눕혀 세워요 (원근이 판에 걸려 입체감)
    else s.g.quaternion.copy(camera.quaternion);
    m.position.set(mo.ox || 0, -(mo.oy || 0) - (o.below || 0), 0);
    m.rotation.set(0, 0, -(mo.rot || 0));
    m.scale.set(hgt * asp * (mo.sx || 1) * (mo.flip ? -1 : 1), hgt * (mo.sy || 1), 1);
    if (o.center) {
      const half = m.scale.y / 2;
      m.position.x += Math.sin(m.rotation.z) * half;
      m.position.y -= Math.cos(m.rotation.z) * half;
    }
    if (m.material.map !== tex) { if (!m.material.map) m.material.needsUpdate = true; m.material.map = tex; }
    m.material.opacity = mo.alpha != null ? mo.alpha : 1;
    if (mo.color != null) m.material.color.set(mo.color);
    else m.material.color.setScalar(mo.tint != null ? mo.tint : 1);
    m.material.clippingPlanes = o.effect ? effectPlanes : null;
    m.material.stencilWrite = !!o.effect && !R.low;
    if (m.material.stencilWrite) {
      m.material.stencilRef = 1;
      m.material.stencilFunc = T.EqualStencilFunc;
    }
    m.material.blending = o.add ? T.AdditiveBlending : T.NormalBlending;
    const alphaTest = o.effect ? 0 : .12;
    if (m.material.alphaTest !== alphaTest) {
      m.material.alphaTest = alphaTest;
      m.material.needsUpdate = true;
    }
    // 효과와 벽 뒤 캐릭터는 깊이를 검사하고, 캐릭터와 효과는 발 위치 순서로 겹쳐요.
    // 장수·스킬 효과·탄·화폐는 언제나 구조물·건물 그림 위에 (사용자 신고 2026-12-12 "캐릭터 안 보여"·"스킬이 구조물에 가려져서", GDD 3-2):
    //   구조물·건물(under)은 다른 모든 판보다 먼저 그리고, 효과는 단·건물 상자에 가려지지 않게 깊이 검사를 안 해요 (맨 위 벽 뒤만 검사)
    m.material.depthTest = o.top || o.noFloor ? false : (!!o.depth || y < y0 + 4);   // top: 항상 맨 앞 (거북선 접촉 불꽃 — QA M20) · noFloor: 바닥 아래로 내려간 부분도 보이게 (스팀 스킬 효과판, 게임 1 c416a351 B-026)
    m.renderOrder = o.under ? 49 + y * .0001 + (o.orderOffset || 0) * .01 : o.renderOrder ?? (100 + y + (o.orderOffset || 0));
    m.castShadow = o.shadow !== false;
    if (o.alien) alienSprites.push(m);
    if (o.behindAliens) additiveSkillSprites.push(m);
  };
  function groundArcMaterial() {
    const mat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const arc = { value: new T.Vector4() };
    mat.userData.arc = arc;
    // 타원 텍스처에서 보는 방향에 해당하는 호만 보여요.
    mat.onBeforeCompile = shader => {
      shader.uniforms.groundArc = arc;
      shader.fragmentShader = 'uniform vec4 groundArc;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 p = vec2(vUv.x - .5, .5 - vUv.y) * groundArc.zw;
        float aim = dot(p, groundArc.xy) / max(length(p), .0001);
        diffuseColor.a *= smoothstep(cos(.37), cos(.33), aim);
      `);
    };
    return mat;
  }
  // 바닥 무늬 (발밑 빛·화폐 시간 고리) — 캔버스를 바닥에 깔아요. d = 깊이 (게임 단위)
  R.decal = (tex, x, y, w, d, o = {}) => {
    if (!tex || !R.built) return;
    const group = o.arc ? 'a' : 'd';
    let s = pool[group][used[group]++];
    if (!s) {
      const mat = o.arc ? groundArcMaterial() : new T.MeshBasicMaterial({ transparent: true, depthWrite: false });
      s = new T.Mesh(geoFlat, mat); scene.add(s); pool[group].push(s);
    }
    if (o.arc) {
      const { direction, scaleX, scaleY } = o.arc;
      s.material.userData.arc.value.set(Math.cos(direction), Math.sin(direction), scaleX, scaleY);
    }
    s.visible = true;
    if (s.material.map !== tex) { if (!s.material.map) s.material.needsUpdate = true; s.material.map = tex; }
    if (o.clip) {
      const [x0, y0, x1, y1] = o.clip;
      const planes = s.userData.clipPlanes ||= [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, z]) => new T.Plane(new T.Vector3(x, 0, z)));
      [-x0, -y0, x1, y1].forEach((v, i) => { planes[i].constant = v; });
      s.material.clippingPlanes = planes;   // 상징물 윗면 가장자리에서 점령 구역 그림을 잘라요
    } else s.material.clippingPlanes = o.effect ? floorPlanes : null;
    s.material.blending = o.add ? T.AdditiveBlending : T.NormalBlending;
    s.material.opacity = o.alpha != null ? o.alpha : 1;
    s.material.color.set(o.color != null ? o.color : 0xffffff);
    s.material.depthTest = !o.top && !o.effect;   // 스킬 효과 바닥 그림은 단·건물 상자에 가려지지 않게 (2026-12-12) · top: 장수 그림보다 앞에 (맵 덮개 — 여신상 윗부분)   // 흰 그림을 원소 색으로 물들이기 (충격파 고리 EDDIE-58)
    s.rotation.y = -(o.angle || 0);
    s.material.side = o.flipX ? T.DoubleSide : T.FrontSide;   // 좌우 뒤집은 바닥 그림 (EDDIE-77 16방향 왼쪽) — 음수 크기면 뒷면이 보여요
    s.position.set(x, .6 + (o.lift ?? (R.autoLift?.(x, y) || 0)), y); s.scale.set(o.flipX ? -w : w, 1, d); s.renderOrder = o.order != null ? o.order : 50;
  };
  // 발밑 접촉 그림자 (해 그림자와 별개로 발이 바닥에 붙어 보이게)
  let blobTex = null;
  R.blob = (x, y, r, a, effect = false, lift = 0) => {
    if (!R.built || (R.low && effect)) return;
    if (!blobTex) blobTex = gradTex([[0, 'rgba(0,0,0,1)'], [.55, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]);
    R.decal(blobTex, x, y, r * 2, r * 1.2, { alpha: a, order: 40, effect, lift });
  };
  R.impactLight = (x, y, intensity) => {
    if (!impactLight) {
      impactLight = new T.PointLight(0xff9b4a, 0, 140, 2);
      scene.add(impactLight);
    }
    if (intensity <= impactLight.intensity) return;
    impactLight.position.set(x, 20, y);
    impactLight.intensity = intensity;
  };
  R.canvasTex = canvasTex;

  // ---------- 그리기 ----------
  R.show = on => { if (gl) gl.style.display = on ? 'block' : 'none'; };
  R.resize = (Wpx, Hpx, dpr) => {
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(dpr, pixelCap)); renderer.setSize(Wpx, Hpx, false);
    view.cw = Wpx; view.ch = Hpx;
  };
  // 한 프레임 시작: 지난 프레임 판을 모두 숨겨요
  R.begin = () => {
    if (!R.built && !build()) return false;
    if (impactLight) impactLight.intensity = 0;
    alienSprites.length = additiveSkillSprites.length = 0;
    for (const k in pool) { for (let i = 0; i < used[k]; i++) (k === 's' ? pool[k][i].g : pool[k][i]).visible = false; used[k] = 0; }
    return true;
  };
  // 전장 상자(CSS px, 왼쪽 위 기준)에 그려요. 흔들림은 상자를 옮겨서
  R.render = (x, y, w, h) => {
    if (!R.built) return;
    for (const k in pool) for (let i = used[k]; i < pool[k].length; i++) (k === 's' ? pool[k][i].g : pool[k][i]).visible = false;
    orderSkillSprites();
    renderer.setViewport(0, 0, view.cw, view.ch); renderer.clear(true, true, !R.low);
    renderer.setViewport(x, view.ch - y - h, w, h);
    renderer.render(scene, camera);
  };
  // 배경용 (나라 고르기·결과 화면): 빈 방을 천천히 도는 카메라로 화면 전체에 그려요
  const savePos = new T.Vector3(), saveQ = new T.Quaternion();
  R.backdrop = (t, cw, ch, still) => {
    if (!R.begin()) return false;
    savePos.copy(camera.position); saveQ.copy(camera.quaternion);
    const a = still ? 0 : Math.sin(t * .12) * .5, r = 760, cxz = [arenaW / 2, arenaH / 2];
    camera.position.set(cxz[0] + Math.sin(a) * r * .55, 520, cxz[1] + Math.cos(a) * r * .55);
    camera.aspect = cw / ch; camera.updateProjectionMatrix(); camera.lookAt(cxz[0], 0, cxz[1]);
    renderer.setViewport(0, 0, view.cw, view.ch); renderer.clear(true, true, !R.low); renderer.render(scene, camera);
    camera.position.copy(savePos); camera.quaternion.copy(saveQ); camera.aspect = viewportW / H; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    return true;
  };
  // 바닥 점(x, y, 높이 hgt) → 전장 좌표(0~viewportW, 0~H) + 그 자리에서 게임 단위 1의 크기
  const out = { x: 0, y: 0, s: 1 };
  R.proj = (x, y, hgt = 0, forArrow = false) => {
    v1.set(x, hgt, y);
    if (forArrow) {
      v1.applyMatrix4(camera.matrixWorldInverse);
      v1.z = Math.min(v1.z, -camera.near);   // 카메라 뒤 장수의 화살표가 반대쪽으로 뒤집히지 않게 해요
      v1.applyMatrix4(camera.projectionMatrix);
    } else v1.project(camera);
    out.x = (v1.x + 1) / 2 * viewportW; out.y = (1 - v1.y) / 2 * H;
    v2.set(x, hgt, y).addScaledVector(camUp, 10).project(camera);
    out.s = Math.hypot((v2.x - v1.x) / 2 * viewportW, (v2.y - v1.y) / 2 * H) / 10;
    return out;
  };
  // 전장 좌표의 화면 점 → 바닥(높이 hgt) 위 점 (마우스 조준)
  const ray = new T.Raycaster(), nd = new T.Vector2();
  R.unproj = (fx, fy, hgt = 0, point = {}) => {
    if (!camera) return null;
    nd.set(fx / viewportW * 2 - 1, 1 - fy / H * 2); ray.setFromCamera(nd, camera);
    const o = ray.ray.origin, d = ray.ray.direction; if (Math.abs(d.y) < 1e-4) return null;
    const k = (hgt - o.y) / d.y; point.x = o.x + d.x * k; point.y = o.z + d.z * k; return point;
  };
  R.low = false;
  R.quality = 'high';
  R.dropArt = (names, rewarm = false) => {
    const discarded = new Set();
    for (const key of Object.keys(texCache)) {
      const cell = cellMade.get(key), name = cell?.[0] || key.split('|')[0];
      if (!names.has(name)) continue;
      const tex = texCache[key];
      discarded.add(tex);
      tex.dispose();
      delete texCache[key];
      cellMade.delete(key);
      if (rewarm && cell) warmQ.push([cell[0], cell[2], cell[3], cell[1]]);
    }
    for (const group of ['s', 'd']) for (const item of pool[group]) {
      const material = (group === 's' ? item.m : item).material;
      if (discarded.has(material.map)) { material.map = null; material.needsUpdate = true; }
    }
    for (const [key, mat] of Object.entries(R.floorMaps ?? {})) {
      if (!discarded.has(mat.map)) continue;
      mat.dispose(); delete R.floorMaps[key];
    }
    if (!rewarm) for (let i = warmQ.length - 1; i >= 0; i--) if (names.has(warmQ[i][0])) warmQ.splice(i, 1);
  };
  R.setQuality = (quality, changed = new Set()) => {
    const rebuild = quality !== R.quality || [...changed].some(n => /^(room$|map3d?\/|3d\/)/.test(n));
    if (rebuild) resetRoom();
    if (changed.size) R.dropArt(changed, true);
    R.quality = quality;
    R.low = quality === 'low';
    pixelCap = R.low ? .75 : quality === 'mid' ? 1.5 : 2;
    if (renderer) {
      renderer.shadowMap.enabled = !R.low;
      renderer.shadowMap.type = quality === 'mid' ? T.BasicShadowMap : T.PCFShadowMap;
      for (const mat of Object.values(R.floorMaps ?? {})) mat.stencilWrite = !R.low;
      R.resize(view.cw, view.ch, window.devicePixelRatio || 1);
    }
  };
  R.lowQuality = (_ratio, changed) => R.setQuality('low', changed);
  R.info = () => ({ maxTex: renderer.capabilities.maxTextureSize, low: R.low, quality: R.quality, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures, pitch: PITCH });
})();
