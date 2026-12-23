// 놀이 화면: 상자 하역 → 같은 종류끼리 쓸어 담기 → 선반에 가지런히 → 작업대가 말끔해지는 순간
window.GS = window.GS || {};
{
  const V = THREE.Vector3, Q = THREE.Quaternion, C = GS.core, R0 = 0.42, NB = 420, SLOTS = 760;
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
  let canvas, renderer, scene, cam, batch, L, fx, W, H, bodies, free = [], t = 0, last = 0, stage = -1;
  let gems = new Set(), pile = new Set(), fly = [], held = [], rebounds = [], cells = [], moles = [], geodes = [], leaving = [];
  let hand = { down: false, any: false, kind: -1, p: new V(), g: new V(), vx: 0, tick: 0 }, hover = -1, ray = new THREE.Raycaster(), ptr = new THREE.Vector2(9, 9), over = false;
  let truckT = 0, crate = null, delivery = { n: 0, value: 0, done: true }, calm = 0, ring, blobs, sparks, wave = -9, goldGauge = 0, rain = 0, rustleAt = 0;
  const sound = (n, o) => { try { GS.Audio?.play(n, o); } catch {} };
  const pan = x => clamp(x / (L?.W || 6), -1, 1);

  // ---------- 화면 배치 ----------
  function layout() {
    const a = W / H, k = Math.tan(cam.fov * Math.PI / 360) * a, Wv = Math.min(11, k * 27), hw = clamp(k * 21.4 - .55, 2.6, 7.2), top = 8.55;
    const list = C.unlockedGems(), n = list.length, x0 = -Wv + .35, x1 = Wv - .35, y0 = 1.25, y1 = top;
    let best = null;
    for (let c = 1; c <= n; c++) { if (W < 560 && n > 10 && c > 4) break; const r = Math.ceil(n / c), cw = Math.min(3.1, (x1 - x0) / c), ch = Math.min(2.9, (y1 - y0) / r), s = Math.min(cw * .92, ch * 1.05) - (c * r - n) * .02; if (!best || s > best.s) best = { c, r, cw, ch, s }; }
    // 확장할 때 책장 폭이 줄어들지 않게 같은 공간 안에 칸을 나눈다.
    const shelfWidth = 2 * Math.min(10.5, k * 16, Wv - .4);
    if (n === 4) best = { c: 2, r: 2, cw: shelfWidth / 2, ch: 3.38 };
    else {
      best.cw = Math.max(best.cw, shelfWidth / best.c);
      if (best.r === 2) best.ch = 3.38;
    }
    const { c, r, cw, ch } = best, z = -3.4 + 1.25, y00 = y0 + Math.max(0, (y1 - y0 - r * ch) * .45);
    const out = list.map((g, i) => { const row = Math.floor(i / c), inRow = Math.min(c, n - row * c), col = i - row * c;
      return { gem: g.id, tier: g.tier, kind: GS.Gems.kindOf(g.id), x: (col - (inRow - 1) / 2) * cw, y: y00 + (r - 1 - row) * ch + ch / 2 + .21, z, w: cw - .26, h: ch - .66, d: 1.15 }; });
    return { key: `${W}x${H}:${GS.S.stage}`, aspect: a, W: Wv, H: top + .5, wallZ: -3.4, floorY: 0, tray: { x: 0, y: 0, z: 3.2, hw, hd: 2.55, rim: .7 }, cells: out };
  }
  // 칸 안의 i번째 자리: 계단식 진열대처럼 앞줄부터 가지런히
  function slotAt(c, i, cap) {
    const rows = cap <= 10 ? 2 : cap <= 18 ? 3 : 4, cols = Math.ceil(cap / rows), row = Math.floor(i / cols), col = i % cols, inRow = Math.min(cols, cap - row * cols);
    const r = Math.min(c.w * .94 / cols / 1.72, c.h / (1.05 + rows * .95)), py = (c.h - r * 2.1) / Math.max(1, rows - 1);
    return { x: c.x + (col - (inRow - 1) / 2) * (c.w * .94 / cols), y: c.y - c.h / 2 + r * 1.02 + row * Math.min(py, r * 1.75), z: c.z - .18 - row * .24, s: Math.min(r * 1.18, GS.S.stage === 0 ? .59 : R0) };
  }
  const POSES = {}, TILT = { 6: .3, 9: .55, 13: .5, 16: .6, 18: .45, 20: .75, 21: .3, 23: .8, 25: -.12, 24: .4 }; // 모양마다 똑같이 정돈된 자세
  const pose = g => { const h = g.shape ??= GS.Gems.shape(g.kind, g.seed); return POSES[h] ||= new Q().setFromEuler(new THREE.Euler(TILT[h] ?? .2, h === 25 ? .2 : h === 12 || h === 21 || h === 22 ? .25 : .45, 0)); };

  // 가게를 먼저 열고(plain: 가벼운 재질), 무거운 재질은 뒤에서 준비되는 대로 갈아입힌다(dress)
  let warm = false, dressing = 0; const liteOf = new WeakMap();
  function plain() {
    scene.traverse(o => { const m = o.material; if (!m?.isMeshStandardMaterial) return; let l = liteOf.get(m);
      if (!l) liteOf.set(m, l = new THREE.MeshLambertMaterial({ map: m.map, color: m.color, vertexColors: m.vertexColors, flatShading: m.flatShading, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity, side: m.side, transparent: m.transparent, opacity: m.opacity }));
      o.userData.rich = m; o.material = l; });
  }
  const rest = ms => new Promise(r => setTimeout(r, ms));
  async function cook(mesh, m) { // 화면을 멈추지 않고 재질 하나를 준비한다
    const g = new THREE.Group(), c = mesh.isInstancedMesh ? new THREE.InstancedMesh(mesh.geometry, m, 1) : new THREE.Mesh(mesh.geometry, m); if (mesh.instanceColor) c.instanceColor = mesh.instanceColor; g.add(c);
    const at = renderer.getRenderTarget(); renderer.setRenderTarget(post.main); let p; try { p = renderer.compileAsync(g, cam, scene); } finally { renderer.setRenderTarget(at); } await Promise.race([p, rest(60000)]);
  }
  async function dress() {
    const me = ++dressing; if (level > 2) return; const by = new Map(); scene.traverse(o => { const m = o.userData.rich; if (m) (by.get(m) || by.set(m, []).get(m)).push(o); });
    for (const [m, os] of by) { await cook(os[0], m).catch(() => {}); if (me !== dressing) return; os.forEach(o => { o.material = m; delete o.userData.rich; }); await rest(60); }
  }
  async function finish() {
    await rest(250); const m = batch.finish(); await rest(30); await cook(batch.obj, m).catch(() => {}); batch.obj.material = m; GS.Gems.ready(); warm = true; await rest(200); await dress(); steady = true; slow = seen = 0;
  }

  function rebuild() {
    const oldCells = Object.fromEntries(cells.map(c => [c.gem, c.items]));
    L = layout(); L.cells.forEach(c => { c.items = oldCells[c.gem] || []; delete oldCells[c.gem]; c.inflight = 0; c.flash = 0; c.hot = false; });
    Object.values(oldCells).flat().forEach(kill); cells = L.cells;
    fly.forEach(f => { const c = cells.find(c => c.kind === f.g.kind); if (c) { f.cell = c; c.inflight++; f.idx = c.items.length + c.inflight - 1; } });
    if (GS.Shop) { GS.Shop.build(scene, L, GS.S.stage); plain(); if (warm) dress(); }
    GS.wasm.phys_tray(L.tray.x, L.tray.z, L.tray.hw, L.tray.hd, L.tray.rim); GS.wasm.phys_wake(0, 0, 99);
    if (GS.Shop?.envColors) { const e = GS.Shop.envColors; batch.u.sky.value.copy(e.sky); batch.u.ground.value.copy(e.ground); batch.u.key.value.copy(e.key); }
    if (GS.Shop?.lightDir) batch.u.L.value.copy(GS.Shop.lightDir).normalize();
    stage = GS.S.stage; cells.forEach((c, i) => { settle(c); GS.Shop?.setCell(i, c.items.length, C.stat.shelf, false, 0); });
  }
  function settle(c) { const cap = C.stat.shelf; c.items.forEach((g, i) => Object.assign(g, { to: slotAt(c, i, cap) })); }
  function fillShelves() { // 저장본의 선반 채우기
    for (const c of cells) { c.items.forEach(kill); c.items = []; const n = Math.min(GS.S.shelves[c.tier] || 0, C.stat.shelf - 1);
      for (let i = 0; i < n; i++) { const g = make(c.kind, false); if (!g) break; const s = slotAt(c, i, C.stat.shelf); g.p.set(s.x, s.y, s.z); g.s = s.s; g.q.copy(pose(g)); g.to = s; g.st = 'shelf'; c.items.push(g); } }
  }

  // ---------- 원석 ----------
  function make(kind, shiny, seed = C.nextSeed()) {
    const slot = batch.add(kind, seed, shiny); if (!slot) return null;
    const g = { kind, seed, shiny, slot, st: 'pile', p: new V(), v: new V(), q: new Q().random(), s: R0 * slot.size, base: R0 * slot.size, glow: 0, body: -1 }; gems.add(g); return g;
  }
  function kill(g) { if (!gems.delete(g)) return; if (g.body >= 0) unbody(g); pile.delete(g); batch.remove(g.slot); }
  function body(g, x, y, z, vx = 0, vy = 0, vz = 0) {
    if (!free.length) return false; const b = g.body = free.pop(), o = b * 16;
    bodies.set([x, y, z, g.r || g.s * .98, x - vx, y - vy, z - vz, 1, g.q.x, g.q.y, g.q.z, g.q.w, rnd(-.2, .2), rnd(-.2, .2), rnd(-.2, .2), 0], o); return true;
  }
  function unbody(g) { bodies[g.body * 16 + 7] = 0; free.push(g.body); g.body = -1; }
  // 손에 들거나 튕기는 중인 돌이 작업대로 돌아올 물리 슬롯은 비워 둔다.
  const availableBodies = () => free.length - held.length - rebounds.length;
  function drop(kind, x, y, z, vx, vy, vz) {
    if (availableBodies() <= 0) return null; const g = make(kind, C.rollShiny()); if (!g) return null;
    if (!body(g, x, y, z, vx, vy, vz)) { kill(g); return null; } g.p.set(x, y, z); pile.add(g); delivery.n++; delivery.value += C.price(GS.GEMS[kind].id); delivery.done = false; return g;
  }

  // ---------- 하역 ----------
  function pour(auto) {
    const n = C.crateSize(); if (truckT < 1 || crate || pile.size + held.length + rebounds.length + n > 330) return false;
    if (pile.size || held.length || rebounds.length || geodes.length) C.breakStreak(); else { delivery = { n: 0, value: 0, done: true }; if (!fly.length && !moles.some(m => m.bag.length)) restock(); }
    truckT = 0; crate = { t: 0, n, out: 0, dur: .55 + Math.min(1.5, n / 110), x: rnd(-1, 1) * L.tray.hw * .35, geode: GS.S.stage >= 2 && Math.random() < .35 + .05 * (GS.S.up.geode || 0) };
    setTimeout(() => sound('pour', { n, pan: pan(crate?.x || 0) }), 480); return true;
  }
  function restock() { // 완판된 칸에 새 크리스탈이 들어온다
    for (const x of C.restock()) { const c = cells.find(c => c.tier === x.tier); if (!c) continue;
      c.items.forEach((g, i) => { g.st = 'leave'; leaving.push({ g, t: .2 - i * .03, c, from: new V(g.to.x, g.to.y, g.to.z) }); }); c.items = [];
      c.gem = x.to; c.kind = GS.Gems.kindOf(x.to); c.flash = .8; if (x.gain) pop(c.x, c.y, c.z, '+' + GS.fmt(x.gain)); burst(tmp.set(c.x, c.y, c.z + .3), GS.GEM[x.to].c[0], 12, 1.1); }
  }
  function stepCrate(dt) {
    if (!crate) return; const c = crate, z = L.tray.z - .5; c.t += dt; const a = clamp(c.t / .5, 0, 1), p = c.t - .5, e = clamp((c.t - .55 - c.dur - .25) / .5, 0, 1);
    const y = 5.0 + (1 - ease(a)) * 6 + ease(e) * 7, tilt = clamp(p / .35, 0, 1) * (1 - e); GS.Shop?.setCrate(c.x, y, z, ease(tilt), true);
    if (p > .12) { const want = Math.min(c.n, Math.ceil((p - .12) / c.dur * c.n));
      while (c.out < want) { c.out++; if (!drop(GS.Gems.kindOf(C.rollGem()), c.x + rnd(-1.1, 1.1), y - .9 + rnd(-.5, .5), z + rnd(-.3, .7), rnd(-.05, .05), rnd(-.12, -.05), rnd(-.02, .05))) { c.out = c.n; break; } } }
    if (c.geode && p > c.dur * .7) { c.geode = false; addGeode(c.x + rnd(-1, 1), y - .8, z + .3); }
    if (e >= 1) { crate = null; GS.Shop?.setCrate(0, 40, 0, 0, false); }
  }

  // ---------- 지오드 ----------
  let geoGeo, geoMat, crackMat, halfGeo;
  function geoAssets() {
    if (geoGeo) return; const nz = (x, y, z) => Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.9 - x) * .5 + Math.sin(y * 6.3 + z * 5.1) * .25;
    geoGeo = new THREE.IcosahedronGeometry(1, 5); const p = geoGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .93 + nz(x, y, z) * .09; p.setXYZ(i, x * k, y * k, z * k); } geoGeo.computeVertexNormals();
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#7a5a48'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { x.fillStyle = ['#8d6c57', '#64483a', '#9c7d66', '#573d31'][i & 3]; x.globalAlpha = .5; x.beginPath(); x.arc(rnd(128), rnd(128), rnd(1, 5), 0, 7); x.fill(); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; geoMat = new THREE.MeshLambertMaterial({ map: tx }); crackMat = new THREE.MeshBasicMaterial({ color: 0xc58bff });
    halfGeo = new THREE.SphereGeometry(.93, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const c2 = document.createElement('canvas'); c2.width = c2.height = 256; const g = c2.getContext('2d'), gr = [[128, '#5d4436'], [116, '#e9dccb'], [106, '#8fa3b8'], [99, '#f3ece6'], [92, '#6a7f9c'], [85, '#ffffff'], [79, '#5a2a94'], [60, '#3a1268'], [36, '#220740']];
    for (const [r, col] of gr) { g.fillStyle = col; g.beginPath(); for (let a = 0; a <= 64; a++) { const an = a / 64 * 6.2832, rr = r + Math.sin(an * 5) * 2.4 + Math.sin(an * 3 + 1) * 3; g.lineTo(128 + Math.cos(an) * rr, 128 + Math.sin(an) * rr); } g.fill(); }
    GS._agate = new THREE.CanvasTexture(c2); GS._agate.colorSpace = THREE.SRGBColorSpace;
  }
  function addGeode(x, y, z) {
    if (availableBodies() <= 0) return;
    geoAssets(); const m = new THREE.Group(), ball = new THREE.Mesh(geoGeo, geoMat); ball.castShadow = true; m.add(ball); const lines = [];
    for (let i = 0; i < 4; i++) { const pts = [], ax = new V().randomDirection(), b = new V().crossVectors(ax, new V().randomDirection()).normalize(), c = new V().crossVectors(ax, b), a0 = rnd(6);
      for (let k = 0; k < 9; k++) { const a = a0 + k * .24; pts.push(new V().addScaledVector(b, Math.cos(a)).addScaledVector(c, Math.sin(a)).addScaledVector(ax, rnd(-.13, .13)).normalize().multiplyScalar(.985)); }
      const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1), 24, .035, 5), crackMat); l.visible = false; m.add(l); lines.push(l); }
    const g = { r: .82, s: .82, q: new Q().random(), p: new V(x, y, z), body: -1, m, lines, hp: 4, shake: 0, age: 0 };
    if (!body(g, x, y, z, 0, -.08, .02)) return; m.scale.setScalar(.86); scene.add(m); geodes.push(g); delivery.done = false;
  }
  function hitGeode(g) {
    g.hp--; g.shake = 1; g.lines[g.hp].visible = true; sound('crack', { n: 4 - g.hp, pan: pan(g.p.x) }); GS.wasm.phys_push(g.p.x, g.p.z, 2, -.10); burst(g.p, 0xb99a80, 8, .9);
    if (g.hp > 0) return;
    const { x, y, z } = g.p; unbody(g); scene.remove(g.m); g.lines.forEach(l => l.geometry.dispose()); geodes.splice(geodes.indexOf(g), 1); GS.S.geodes++; sound('geode', { pan: pan(x) }); GS.wasm.phys_push(x, z, 3, -.16);
    for (const s of [-1, 1]) { const h = new THREE.Group(), o = new THREE.Mesh(halfGeo, geoMat), d = new THREE.Mesh(new THREE.CircleGeometry(.92, 40), new THREE.MeshLambertMaterial({ map: GS._agate })); d.rotation.x = Math.PI / 2; d.material.side = THREE.DoubleSide; h.add(o, d);
      for (let i = 0; i < 16; i++) { const a = rnd(6.28), r = Math.sqrt(rnd()) * .55, k = new THREE.Mesh(CONE, CONEM); k.position.set(Math.cos(a) * r, -.10, Math.sin(a) * r); k.scale.setScalar(rnd(.6, 1.2)); k.rotation.set(Math.PI + rnd(-.4, .4), 0, rnd(-.4, .4)); h.add(k); }
      h.position.set(x, y + .4, z); scene.add(h); leaving.push({ half: h, t: 0, s, v: new V(s * 3.2, 7, .8) }); }
    const ks = cells.slice(-Math.max(3, GS.S.stage)).map(c => c.kind), n = Math.min(C.stat.geode, availableBodies());
    for (let i = 0; i < n; i++) { const a = rnd(6.28), v = rnd(.03, .09); drop(ks[Math.floor(rnd(ks.length))], x + Math.cos(a) * .3, y + .4 + i * .02, z + Math.sin(a) * .3, Math.cos(a) * v, rnd(.12, .24), Math.sin(a) * v); }
    burst(g.p, 0xc58bff, 34, 2.2);
  }
  const CONE = new THREE.ConeGeometry(.12, .34, 6), CONEM = new THREE.MeshLambertMaterial({ color: 0x9a55e8, emissive: 0x4a1690, flatShading: true });

  // ---------- 손 ----------
  const plane = new THREE.Plane(new V(0, 1, 0), 0), tmp = new V(), tmp2 = new V(), tq = new Q();
  function at(y, out) { plane.constant = -y; return ray.ray.intersectPlane(plane, out); }
  function aim(e) { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, cam); }
  const WALL = -1.15; // 손이 이보다 뒤로 가면 선반 앞면을 따라 위로 올라간다
  function reachTo(out) { // 손끝이 가리키는 곳: 작업대 위, 또는 선반 앞
    if (at(1.75, out) && out.z > WALL) { hand.wall = false; out.z = Math.min(out.z, 6.2); }
    else { const o = ray.ray.origin, d = ray.ray.direction, k = (WALL - o.z) / d.z; out.set(o.x + d.x * k, clamp(o.y + d.y * k, 1.75, 10.5), WALL + .35); hand.wall = true; }
    out.x = clamp(out.x, -L.W, L.W); return out;
  }
  const gold = () => GS.S.gold > 0;
  function nearest(max) { let best = null, bs = 1e9; for (const g of pile) { const d = ray.ray.distanceToPoint(g.p); if (d < max) { const s = d + ray.ray.origin.distanceTo(g.p) * .35; if (s < bs) { bs = s; best = g; } } } return best; }
  function down(e) {
    if (e.button || hand.down) return; hand.pointer = e.pointerId; aim(e); try { canvas.setPointerCapture(e.pointerId); } catch {} GS.Audio?.unlock?.();
    for (const g of geodes) if (ray.ray.distanceToPoint(g.p) < 1.0) { hitGeode(g); return; }
    const g = nearest(R0 * .95) || nearest(1.0); hand.down = true; hand.kind = g ? g.kind : -1; hand.any = gold(); over = true;
    at(.5, hand.g); reachTo(hand.p); if (g) take(g);
  }
  function take(g) { pile.delete(g); if (g.body >= 0) { GS.wasm.phys_wake(g.p.x, g.p.z, 1.3); unbody(g); } g.st = 'hand'; g.v.set(0, 0, 0); held.push(g); sound('pick', { n: held.length, pan: pan(g.p.x) }); }
  // 손의 보간 위치가 아닌 포인터 광선과 실제 선반 앞면의 교점으로 칸을 고른다.
  function shelfAtPointer() {
    const { origin, direction } = ray.ray;
    let hit = null, assisted = null, nearestEdge = Infinity;
    for (const c of cells) {
      const point = ray.ray.at((c.z - origin.z) / direction.z, tmp);
      const dx = Math.abs(point.x - c.x) - c.w / 2 - .13;
      const dy = Math.abs(point.y - c.y + .21) - c.h / 2 - .33; // 아래쪽 이름표 포함
      const inside = dx <= 0 && dy <= 0;
      if (inside) hit = c;
      // 맞는 칸만 경계 바깥까지 조금 여유를 둔다. 골든타임엔 바로 가리킨 칸이 우선.
      const margin = Math.min(.24, c.w * .10, c.h * .13);
      if (dx > margin || dy > margin || !held.some(g => g.kind === c.kind)) continue;
      if (inside) return c;
      const edge = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
      if (edge <= margin && edge < nearestEdge) { assisted = c; nearestEdge = edge; }
    }
    return assisted || hit;
  }

  function rebound(g, c, i) {
    const tray = L.tray, a = i * 2.4, radius = .19 * Math.sqrt(i);
    const from = ray.ray.at((c.z - ray.ray.origin.z) / ray.ray.direction.z, new V());
    from.x = clamp(from.x, c.x - c.w / 2, c.x + c.w / 2) + Math.cos(a) * radius;
    from.y = Math.max(c.y - c.h / 2 + .25, from.y) + Math.sin(a) * radius * .5;
    from.z += .45;
    const x = clamp(from.x * .72 + Math.cos(a) * radius, tray.x - tray.hw + .7, tray.x + tray.hw - .7);
    const z = tray.z + rnd(-1, .8);
    g.st = 'rebound'; g.s = g.base;
    rebounds.push({ g, start: g.p.clone(), from, x, z, t: -.08, duration: .30 + .035 * from.y });
  }

  function stepRebounds(dt) {
    for (let i = rebounds.length - 1; i >= 0; i--) {
      const r = rebounds[i], { g, start, from, x, z, duration } = r;
      r.t += dt;
      // 빠른 드래그도 놓은 칸까지 닿은 뒤 앞으로 튕긴다.
      if (r.t < 0) { g.p.lerpVectors(start, from, 1 + r.t / .08); continue; }
      // 물리 엔진의 중력(26)에 맞춘 포물선과 그 끝의 속도
      const k = Math.min(1, r.t / duration), lift = 13 * duration ** 2, dy = 1.55 - from.y;
      g.p.set(from.x + (x - from.x) * k, from.y + dy * k + lift * k * (1 - k), from.z + (z - from.z) * k);
      g.q.premultiply(tq.setFromAxisAngle(tmp2.set(1, 0, 0), dt * 9));
      if (k < 1) continue;
      // 작업대 벽을 넘은 뒤에만 WASM 물리에 넘겨 바닥과 다른 돌에 부딪히게 한다.
      const frames = duration * 60;
      if (!body(g, x, g.p.y, z, (x - from.x) / frames, (dy - lift) / frames, (z - from.z) / frames)) continue;
      GS.wasm.phys_wake(x, z, 1.4);
      g.st = 'pile'; pile.add(g); rebounds.splice(i, 1);
    }
  }
  function putDown() { // 선반이 아닌 곳에 놓으면 그 자리에 도로 떨어진다
    const T = L.tray, mx = T.hw - .7, mz = T.hd - .7, x = clamp(hand.p.x, T.x - mx, T.x + mx), z = clamp(hand.p.z, T.z - mz, T.z + mz), left = [];
    held.forEach((g, i) => { const a = i * 2.39996, d = .3 * Math.sqrt(i); g.s = g.base; const X = clamp(x + Math.cos(a) * d, T.x - mx, T.x + mx), Z = clamp(z + Math.sin(a) * d, T.z - mz, T.z + mz), Y = 1.7 + (i % 5) * .35;
      if (!body(g, X, Y, Z, 0, -.02, 0)) { left.push(g); return; } g.p.set(X, Y, Z); g.st = 'pile'; pile.add(g); });
    held = left; GS.wasm.phys_wake(x, z, 2.5); sound('rustle', { v: .4, pan: pan(x) });
  }
  function up(e) {
    if (!hand.down || e.pointerId !== hand.pointer) return;
    hand.down = false; hand.kind = -1;
    if (!held.length) return;
    if (e.type !== 'pointerup') { putDown(); return; }
    aim(e);
    const target = shelfAtPointer();
    if (!target) { putDown(); return; }
    // 골든타임에도 실제로 맞은 돌만 콤보와 판매에 포함한다.
    const missed = held.filter(g => g.kind !== target.kind);
    if (missed.length) {
      missed.forEach((g, i) => rebound(g, target, i));
      sound('deny', { pan: pan(target.x) });
      held = held.filter(g => g.kind === target.kind);
    }
    const n = held.length;
    if (!n) return;
    GS.S.bestHand = Math.max(GS.S.bestHand, n);
    const gap = Math.min(.05, .75 / n), lot = { left: n, gain: 0, n };
    held.forEach((g, i) => toss(g, .02 + i * gap, C.handMult(n), lot, i + 1));
    held = [];
  }
  function toss(g, delay, mult, lot, n) {
    const c = cells.find(c => c.kind === g.kind); if (!c) return kill(g); const cap = C.stat.shelf, idx = (c.items.length + c.inflight) % cap; c.inflight++;
    g.st = 'fly'; fly.push({ g, cell: c, idx, t: -delay, d: .42 + rnd(.06), from: g.p.clone(), q0: g.q.clone(), s0: g.s, mult, lot, n });
  }
  function land(f) {
    const { g, cell: c } = f, id = c.gem; c.inflight = Math.max(0, c.inflight - 1); g.st = 'shelf'; g.to = slotAt(c, c.items.length, C.stat.shelf); g.bounce = 1; c.items.push(g);
    if (g.shiny) { const tr = GS.Gems.traits(g.kind, g.seed); C.addBox({ gem: id, seed: g.seed, carat: +tr[8].toFixed(2), clarity: +tr[3].toFixed(3), rarity: +tr[9].toFixed(3) }); sound('shiny', { pan: pan(c.x) }); burst(g.p, 0xffe9a8, 16, 1.4); }
    const form = GS.formId(id, g.seed), fresh = !GS.S.forms[id]?.[form], r = C.place(id, { shiny: g.shiny, mult: f.mult, form });
    if (GS.isNatural(form)) { burst(g.p, 0xfff0cf, 5, .8); if (fresh) pop(c.x, c.y + c.h * .5, c.z, GS.GEM[id].name + ' ' + GS.FORMS[form][0], 'name'); } sound('place', { n: f.n, pan: pan(c.x) }); c.flash = Math.max(c.flash, .16); spark(g.to.x, g.to.y, g.to.z + .25, GS.GEMS[g.kind].c[0], 1);
    if (GS.S.stage >= 3 && !gold()) goldGauge = Math.min(1, goldGauge + 1 / 520);
    if (f.lot) { f.lot.gain += r.gain; if (!--f.lot.left) pop(c.x, c.y + .2, c.z, '+' + GS.fmt(f.lot.gain), f.lot.n > 12 ? 'big' : ''); }
    if (r.full) { c.flash = 1; sound('full', { pan: pan(c.x) }); pop(c.x, c.y + c.h * .35, c.z, '완판 +' + GS.fmt(r.full), 'full'); const set = c.items; c.items = [];
      set.forEach((x, i) => { x.st = 'leave'; leaving.push({ g: x, t: -i * .022, c, from: tmp.set(x.to.x, x.to.y, x.to.z).clone() }); }); setTimeout(() => sound('sold', { pan: pan(c.x) }), 520); }
    if (r.order) burst(tmp.set(c.x, c.y, c.z + .4), 0x7ff0e4, 20, 1.6);
  }

  // ---------- 반짝임, 숫자 ----------
  const NS = 260; let sp = [], spI = 0;
  function spark(x, y, z, col, s = 1, v) { const p = sp[spI = (spI + 1) % NS]; p.p.set(x, y, z); p.v.copy(v || tmp2.set(rnd(-.5, .5), rnd(.3, 1), rnd(-.2, .4))); p.c.set(col); p.t = 0; p.d = rnd(.5, .95); p.s = s * rnd(.7, 1.3); }
  function burst(p, col, n, k) { for (let i = 0; i < n; i++) spark(p.x, p.y, p.z, col, rnd(.7, 1.5), new V().randomDirection().multiplyScalar(k * rnd(.4, 1.3)).add(tmp2.set(0, k * .5, 0))); }
  function pop(x, y, z, text, cls) {
    if (!fx || fx.childElementCount > 10 || cls === 'name' && fx.querySelectorAll('.name').length > 1) return; const v = tmp.set(x, y, z).project(cam), d = document.createElement('span'); d.textContent = text; d.className = 'pop ' + (cls || '');
    d.style.left = clamp((v.x + 1) / 2 * W, 46, W - 46) + 'px'; d.style.top = (1 - v.y) / 2 * H + 'px'; fx.append(d); d.addEventListener('animationend', () => d.remove()); setTimeout(() => d.remove(), 2400);
  }

  // ---------- 두더지 ----------
  function stepMoles(dt) {
    const n = C.stat.mole, z = -.55; while (moles.length < n) moles.push({ x: rnd(-1, 1) * L.tray.hw, y: 0, z: z - (moles.length % 3) * .42, ry: 0, walk: rnd(6), hat: moles.length, st: 'idle', bag: [], wait: rnd(1), carrying: false }); moles.length = Math.min(moles.length, n);
    const sp = 2.6 * C.stat.boots, carry = 1 + Math.floor((GS.S.up.boots || 0) / 3);
    for (const m of moles) {
      const lim = L.W - .7, go = x => { x = clamp(x, -lim, lim); const d = x - m.x; if (Math.abs(d) < .12) return true; m.x += Math.sign(d) * Math.min(Math.abs(d), sp * dt); m.walk += dt * (7 + sp); m.ry += (Math.sign(d) * 1.15 - m.ry) * Math.min(1, dt * 10); return false; };
      m.carrying = m.bag.length > 0; m.y = m.st === 'cheer' ? Math.abs(Math.sin(t * 9 + m.hat)) * .25 : 0;
      if (m.st === 'idle') { m.ry += ((m.x > 0 ? -.2 : .2) - m.ry) * dt * 4; if ((m.wait -= dt) < 0 && pile.size && !crate) { const a = [...pile]; m.tg = a[Math.floor(rnd(a.length))]; m.st = 'fetch'; } }
      else if (m.st === 'fetch') { if (!pile.has(m.tg)) { m.st = m.bag.length ? 'bring' : 'idle'; m.wait = .1; continue; }
        if (go(m.tg.p.x)) { m.ry *= .8; const g = m.tg; pile.delete(g); GS.wasm.phys_wake(g.p.x, g.p.z, 1.2); if (g.body >= 0) unbody(g); g.st = 'bag'; g.mole = m; g.off = m.bag.length; m.bag.push(g); sound('pick', { n: 1 + m.bag.length, pan: pan(m.x), v: .4 });
          if (m.bag.length < carry) { let b = null, bd = 2.6; for (const q of pile) if (q.kind === g.kind) { const d = Math.abs(q.p.x - m.x); if (d < bd) { bd = d; b = q; } } m.tg = b; m.st = b ? 'fetch' : 'bring'; } else m.st = 'bring'; m.kind = g.kind; } }
      else if (m.st === 'bring') { const c = cells.find(c => c.kind === m.kind); if (!c || go(c.x)) { m.bag.forEach((g, i) => toss(g, i * .06, 1, null, 1 + i)); m.bag = []; m.st = 'idle'; m.wait = .15; } }
      else if (m.st === 'cheer') { m.ry *= .9; if ((m.wait -= dt) < 0) { m.st = 'idle'; m.wait = rnd(.4); } }
    }
    GS.Shop?.moles(moles);
  }

  // ---------- 한 프레임 ----------
  function step(dt) {
    t += dt; C.tick(dt); truckT = Math.min(1, truckT + dt / C.stat.truck); stepCrate(dt);
    const S = GS.S, w = GS.wasm, isGold = gold();
    if (isGold && (rain += dt * 16) > 1) { rain--; if (pile.size < 300) drop(GS.Gems.kindOf(C.rollGem()), rnd(-1, 1) * (L.tray.hw - .6), 9 + rnd(2), L.tray.z + rnd(-1, 1) * 1.8, 0, -.1, 0); }
    // 쓸어 담기
    if (hand.down) {
      ray.setFromCamera(ptr, cam); const px = hand.g.x, pz = hand.g.z; if (at(.5, tmp)) { tmp.x = clamp(tmp.x, -L.W, L.W); tmp.z = clamp(tmp.z, -2.5, 6.2); hand.g.copy(tmp); }
      const v = Math.hypot(hand.g.x - px, hand.g.z - pz) / Math.max(dt, .004); hand.p.lerp(reachTo(tmp), 1 - Math.exp(-26 * dt));
      const cap = C.stat.hand * (isGold ? 2 : 1), reach = C.stat.reach * (isGold ? 1.6 : 1); hand.any = isGold;
      if (hand.kind < 0 && !isGold) { const g = nearest(.6); if (g) hand.kind = g.kind; }
      hand.tick += dt * (26 + cap * 1.5);
      if (!hand.wall && held.length < cap && hand.tick >= 1) { const c = []; for (const g of pile) if (isGold || g.kind === hand.kind) { const d = Math.hypot(g.p.x - hand.g.x, g.p.z - hand.g.z); if (d < reach) c.push([d, g]); }
        c.sort((a, b) => a[0] - b[0]); for (const [, g] of c) { if (hand.tick < 1 || held.length >= cap) break; hand.tick--; take(g); } } hand.tick = Math.min(hand.tick, 1);
      if (v > .6 && !hand.wall) { w.phys_push(hand.g.x, hand.g.z, .95, -Math.min(.012, v * .0014)); if (t - rustleAt > .08 && pile.size > 4) { rustleAt = t; sound('rustle', { v: clamp(v / 14, .1, 1), pan: pan(hand.g.x) }); } }
    }
    held.forEach((g, i) => { const a = i * 2.39996, r = .30 * Math.sqrt(i), y = i % 3 * .2; tmp.set(hand.p.x + Math.cos(a + t) * r, hand.p.y + y + Math.sin(t * 3 + i) * .04, hand.p.z + Math.sin(a + t) * r * .8);
      g.p.lerp(tmp, 1 - Math.exp(-(20 - Math.min(11, i * .15)) * dt)); g.s += (g.base * .92 - g.s) * dt * 8; tq.setFromAxisAngle(tmp2.set(.2, 1, .1).normalize(), dt * 1.4); g.q.premultiply(tq); });
    stepRebounds(dt);
    // 물리
    let noise = 0; acc = Math.min(acc + dt, .07); while (acc >= 1 / 60) { acc -= 1 / 60; noise += w.phys_step(1 / 60); } if (noise > .9 && t - rustleAt > .09 && !crate) { rustleAt = t; sound('rustle', { v: clamp(noise / 9, .05, .5) }); }
    for (const g of pile) { const o = g.body * 16; g.p.set(bodies[o], bodies[o + 1], bodies[o + 2]); g.q.set(bodies[o + 8], bodies[o + 9], bodies[o + 10], bodies[o + 11]); }
    for (const g of geodes) { const o = g.body * 16; g.p.set(bodies[o], bodies[o + 1], bodies[o + 2]); g.shake *= Math.exp(-7 * dt); g.age += dt; g.m.position.copy(g.p); g.m.position.x += Math.sin(t * 70) * g.shake * .09; g.m.quaternion.set(bodies[o + 8], bodies[o + 9], bodies[o + 10], bodies[o + 11]); if (g.age > 9 && C.stat.mole && (g.auto = (g.auto || 0) + dt) > .8) { g.auto = 0; hitGeode(g); } }
    // 날아가 놓이기
    for (let i = 0; i < fly.length; i++) { const f = fly[i]; f.t += dt; if (f.t < 0) { f.from.copy(f.g.p); continue; } const k = Math.min(1, f.t / f.d), e = ease(k), s = slotAt(f.cell, f.idx % C.stat.shelf, C.stat.shelf);
      tmp.set(s.x, s.y, s.z); f.g.p.lerpVectors(f.from, tmp, e); f.g.p.y += Math.sin(e * Math.PI) * (1.3 + f.from.distanceTo(tmp) * .07); f.g.p.z += Math.sin(e * Math.PI) * .7; f.g.q.slerpQuaternions(f.q0, pose(f.g), ease(Math.min(1, k * 1.15))); f.g.s = f.s0 + (s.s - f.s0) * e;
      if (k >= 1) { fly.splice(i--, 1); land(f); } }
    // 선반 위
    const waveK = t - wave;
    cells.forEach((c, i) => { const hot = hand.down && (c.kind === hand.kind || (hand.any && held.some(g => g.kind === c.kind))); c.flash = Math.max(0, c.flash - dt * 1.5); GS.Shop?.setCell(i, c.items.length, C.stat.shelf, hot, c.flash);
      for (const g of c.items) { const s = g.to; g.bounce = (g.bounce || 0) * Math.exp(-9 * dt); g.p.lerp(tmp.set(s.x, s.y + Math.abs(Math.sin((g.bounce || 0) * 5)) * .06, s.z), 1 - Math.exp(-18 * dt)); g.q.slerp(pose(g), 1 - Math.exp(-10 * dt)); g.s += (s.s - g.s) * Math.min(1, dt * 10);
        const wv = Math.exp(-(((s.x + L.W) / (2 * L.W) * 1.4 - waveK) ** 2) * 18); g.glow += ((hot ? .35 : 0) + wv * .9 + (g.bounce > .3 ? .5 : 0) - g.glow) * Math.min(1, dt * 14); } });
    // 떠나는 원석(완판), 지오드 반쪽
    for (let i = 0; i < leaving.length; i++) { const l = leaving[i]; l.t += dt;
      if (l.half) { l.v.y -= 20 * dt; l.half.position.addScaledVector(l.v, dt); if (l.half.position.y < .45) { l.half.position.y = .45; l.v.multiplyScalar(.4); l.v.y = Math.abs(l.v.y) * .3; } l.half.rotation.z += -l.s * l.v.length() * .012; l.half.rotation.x += (2.5 - l.half.rotation.x) * dt * 5; const s = l.t > 1.6 ? Math.max(0, 1 - (l.t - 1.6) * 3) : 1; l.half.scale.setScalar(s * .9); if (!s) { scene.remove(l.half); l.half.children[1].geometry.dispose(); l.half.children[1].material.dispose(); leaving.splice(i--, 1); } continue; }
      const g = l.g, k = clamp((l.t - .38) / .55, 0, 1); g.glow = l.t < .4 ? Math.max(0, Math.sin(clamp(l.t / .4, 0, 1) * Math.PI)) * 1.3 : .5; const e = k * k; g.p.set(l.from.x + (0 - l.from.x) * e * .25, l.from.y + e * 5.5, l.from.z + e * 3.5); g.s = l.g.to.s * (1 + .15 * Math.sin(k * 3)) * (1 - e * .9); tq.setFromAxisAngle(tmp2.set(0, 1, 0), dt * 5 * k); g.q.premultiply(tq);
      if (k >= 1) { kill(g); leaving.splice(i--, 1); } }
    stepMoles(dt);
    // 말끔!
    if (!delivery.done && delivery.n && !pile.size && !rebounds.length && !held.length && !fly.length && !crate && !geodes.length && !isGold && !moles.some(m => m.bag.length)) {
      delivery.done = true; calm = 2.1; wave = t; C.clear(delivery.value, delivery.n); sound('clear'); moles.forEach(m => { m.st = 'cheer'; m.wait = 1.6; });
      for (let i = 0; i < 26; i++) spark(rnd(-1, 1) * L.tray.hw, rnd(.05, .4), L.tray.z + rnd(-1, 1) * L.tray.hd, 0xfff1c9, rnd(.8, 1.7), new V(0, rnd(.4, 1.3), 0));
    }
    calm = Math.max(0, calm - dt); if (truckT >= 1 && !crate && !calm && delivery.done && !pile.size && !geodes.length && !hand.down) pour(true);
  }
  function draw(dt) {
    const D = batch.data, hk = hand.down ? hand.kind : hover, any = gold(); let nb = 0; const m = blobs.instanceMatrix.array;
    if (!hand.down && over) { ray.setFromCamera(ptr, cam); const g = nearest(.5); hover = g ? g.kind : -1; }
    for (const g of gems) { const o = g.slot.o;
      if (g.st === 'pile') { const want = hk < 0 || any ? 0 : g.kind === hk ? (hand.down ? .75 : .4) : hand.down ? -.45 : 0; g.glow += (want - g.glow) * Math.min(1, dt * 12); if (g.shiny && Math.random() < dt * 1.6) spark(g.p.x, g.p.y + .3, g.p.z, 0xfff0b8, 1.3, tmp2.set(0, .3, 0));
        if (g.p.y < 3 && nb < NB) { const k = nb++ * 16, h = clamp(1 - (g.p.y - .3) / 2.4, .25, 1), s = g.s * (2.5 + g.p.y * .3) * h; m.fill(0, k, k + 16); m[k] = s; m[k + 5] = 1; m[k + 10] = s; m[k + 12] = g.p.x + .10; m[k + 13] = .012 + nb * .00002; m[k + 14] = g.p.z + .04; m[k + 15] = 1; } }
      else if (g.st === 'bag') { const M = g.mole; tmp.set(M.x + Math.sin(M.ry) * .1, M.y + 1.28 + g.off * .3, M.z + .12); g.p.lerp(tmp, 1 - Math.exp(-16 * dt)); g.s += (g.base * .75 - g.s) * dt * 8; g.glow *= .9; }
      else if (g.st === 'hand' || g.st === 'fly') g.glow += (.35 - g.glow) * Math.min(1, dt * 10);
      D[o] = g.p.x; D[o + 1] = g.p.y; D[o + 2] = g.p.z; D[o + 3] = g.s; D[o + 4] = g.q.x; D[o + 5] = g.q.y; D[o + 6] = g.q.z; D[o + 7] = g.q.w; D[o + 19] = g.glow; }
    batch.tex.needsUpdate = true; batch.u.time.value = t; batch.u.floorY.value = L.tray.y;
    blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;
    const rr = C.stat.reach * (any ? 1.6 : 1); ring.visible = hand.down && !hand.wall && hand.g.z > .3; if (hand.down) { ring.position.set(hand.g.x, .5, hand.g.z); const s = ring.scale.x + (rr - ring.scale.x) * Math.min(1, dt * 14); ring.scale.set(s, 1, s); ring.children[0].material.color.set(hand.kind >= 0 && !any ? GS.GEMS[hand.kind].c[0] : 0xfff3cf); ring.children[0].material.opacity = held.length >= C.stat.hand * (any ? 2 : 1) ? .25 + .25 * Math.sin(t * 12) : .6; } else ring.scale.set(.4, 1, .4);
    const P = sparks.geometry.attributes.position.array, K = sparks.geometry.attributes.color.array; sp.forEach((p, i) => { p.t += dt; const k = p.t / p.d; if (k >= 1) { P[i * 3 + 1] = -99; return; } p.v.y -= 1.2 * dt; p.p.addScaledVector(p.v, dt); P[i * 3] = p.p.x; P[i * 3 + 1] = p.p.y; P[i * 3 + 2] = p.p.z; const a = Math.sin(Math.PI * Math.min(1, k * 1.6 + .15)) ** 1 * p.s * .8; K[i * 3] = p.c.r * a; K[i * 3 + 1] = p.c.g * a; K[i * 3 + 2] = p.c.b * a; });
    sparks.geometry.attributes.position.needsUpdate = sparks.geometry.attributes.color.needsUpdate = true;
    GS.Shop?.update(t, dt); calls = 0; post.render(scene, cam, any ? 1 : 0, batch);
  }
  let slow = 0, seen = 0, steady = false, prev = 0, dpr = 1, post, calls = 0, acc = 0, level = 0, frames = 0;
  // 화질 4단계: 느리면 1초 안에 내려간다. 원석이 손을 따라오는 게 먼저다.
  function quality(q) { level = q; dpr = Math.min([2, 1.25, 1, .7][q], window.devicePixelRatio || 1); post.level(q); if (W) sizeUp(); }
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (raw > 5) bg(raw); if (GS.Game.paused) return;
    ++frames; const spike = raw > .12 && prev < .05; prev = raw; // 준비하느라 잠깐 멈춘 것은 느린 기기로 치지 않는다
    if (raw < 2 && frames > 4 && !spike && (steady || raw > .05)) { slow += raw; seen++; if (seen >= 40 || slow > .9) { const ms = slow / seen; if (ms > .026 && level < 3) { quality(ms > .07 ? 3 : level + 1); frames = 0; } slow = seen = 0; } }
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = level < 1 || level < 3 && frames % 3 === 0 || frames < 3;
    const dt = Math.min(.15, Math.max(.001, raw)), n = Math.ceil(dt / .034); for (let i = 0; i < n; i++) step(dt / n); draw(dt); GS.UI?.frame(dt);
  }
  function bg(sec) { // 탭이 가려져 있던 동안: 두더지가 있으면 벌던 속도의 일부
    sec = Math.min(sec, 8 * 3600); if (sec > 20 && C.stat.mole > 0 && GS.S.rate > 0) { const g = C.gain(GS.S.rate * .4 * sec); GS.UI?.toast?.('쉬는 동안 두더지가 +' + GS.fmt(g)); }
  }
  function sizeUp() { renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); post.size(Math.round(W * dpr), Math.round(H * dpr)); }
  function resize() { const p = canvas.parentElement; W = Math.max(200, p.clientWidth); H = Math.max(200, p.clientHeight); sizeUp(); canvas.style.width = '100%'; canvas.style.height = '100%'; cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); rebuild(); }

  GS.Game = {
    paused: false, pour: () => pour(false), get truck() { return crate ? 0 : truckT; }, get pile() { return pile.size + rebounds.length + geodes.length; }, get tidy() { return delivery.n ? clamp(1 - (pile.size + held.length + rebounds.length) / delivery.n, 0, 1) : 1; },
    get goldGauge() { return gold() ? GS.S.gold / C.stat.gold : goldGauge; }, get goldLeft() { return GS.S.gold; },
    startGold() { if (GS.S.stage < 3 || goldGauge < 1 || gold()) return false; goldGauge = 0; GS.S.gold = C.stat.gold; GS.S.golds++; delivery.done = false; sound('gold'); wave = t; return true; },
    resize,
    async start(cv, tell = () => {}) {
      canvas = cv; renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.debug.checkShaderErrors = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
      post = new GS.Post(renderer); { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), n = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; quality(/swiftshader|basic render|llvmpipe|software/i.test(n) ? 3 : matchMedia('(pointer: coarse)').matches ? 1 : 0); } scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(35, 1, 2, 90); cam.position.set(0, 14, 23); cam.lookAt(0, 2.45, -1); fx = document.getElementById('fx') || canvas.parentElement.appendChild(Object.assign(document.createElement('div'), { id: 'fx' }));
      batch = new GS.Gems.Batch(SLOTS); scene.add(batch.mesh()); bodies = new Float32Array(GS.wasm.memory.buffer, GS.wasm.phys_bodies(), NB * 16); for (let i = NB - 1; i >= 0; i--) free.push(i);
      const bc = document.createElement('canvas'); bc.width = bc.height = 64; const x = bc.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(8,2,6,.75)'); g.addColorStop(.55, 'rgba(8,2,6,.35)'); g.addColorStop(1, 'rgba(8,2,6,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); blobs = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false, toneMapped: false }), NB); blobs.frustumCulled = false; scene.add(blobs);
      ring = new THREE.Group(); const rg = new THREE.Mesh(new THREE.RingGeometry(.955, 1, 72), new THREE.MeshBasicMaterial({ transparent: true, opacity: .6, depthTest: false, side: THREE.DoubleSide, toneMapped: false })); rg.rotation.x = -Math.PI / 2; rg.renderOrder = 5; ring.add(rg); scene.add(ring);
      const sc = document.createElement('canvas'); sc.width = sc.height = 64; const s = sc.getContext('2d'); s.translate(32, 32); const sg = s.createRadialGradient(0, 0, 0, 0, 0, 14); sg.addColorStop(0, '#fff'); sg.addColorStop(1, 'rgba(255,255,255,0)'); s.fillStyle = sg; s.fillRect(-32, -32, 64, 64); s.fillStyle = '#fff'; for (let i = 0; i < 2; i++) { s.beginPath(); s.moveTo(0, -31); s.quadraticCurveTo(2, -2, 31, 0); s.quadraticCurveTo(2, 2, 0, 31); s.quadraticCurveTo(-2, 2, -31, 0); s.quadraticCurveTo(-2, -2, 0, -31); s.fill(); }
      const pg2 = new THREE.BufferGeometry(); pg2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3).fill(-99), 3)); pg2.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NS * 3), 3)); sparks = new THREE.Points(pg2, new THREE.PointsMaterial({ size: .55, map: new THREE.CanvasTexture(sc), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); sparks.frustumCulled = false; scene.add(sparks); sp = Array.from({ length: NS }, () => ({ p: new V(), v: new V(), c: new THREE.Color(), t: 9, d: 1, s: 1 }));
      canvas.style.touchAction = 'none'; canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', e => { if (hand.down && hand.pointer !== e.pointerId) return; aim(e); over = true; }); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up); canvas.addEventListener('pointerleave', () => { if (!hand.down) { over = false; hover = -1; } }); for (const n of ['touchstart', 'touchmove']) canvas.addEventListener(n, e => e.preventDefault(), { passive: false }); canvas.addEventListener('contextmenu', e => e.preventDefault());
      addEventListener('keydown', e => { if (e.code === 'Space' && !e.target.closest?.('button,input,a,[role=dialog]')) { e.preventDefault(); pour(false); } });
      new ResizeObserver(() => { const p = canvas.parentElement; if (Math.abs(p.clientWidth - W) > 1 || Math.abs(p.clientHeight - H) > 1) resize(); }).observe(canvas.parentElement);
      GS.on('stage', d => { if (GS.S.stage !== stage) { rebuild(); if (!d.quiet) { sound('expand'); wave = t; } GS.Audio?.setAmbience?.(GS.S.stage, true); } if (d.quiet) { clearAll(); } });
      GS.on('load', () => { clearAll(); if (GS.S.stage !== stage) rebuild(); fillShelves(); });
      GS.on('buy', d => { if (d.id === 'shelf') cells.forEach(settle); sound('buy'); }); GS.on('orderDone', () => sound('orderDone')); GS.on('order', o => o && sound('order')); GS.on('ach', () => sound('ach'));
      GS.Gems.use(renderer); resize(); fillShelves(); truckT = 1; tell(.55); await rest(20);
      renderer.setRenderTarget(post.main); await Promise.race([renderer.compileAsync(scene, cam).catch(() => {}), rest(8000)]); renderer.setRenderTarget(null); tell(.95);
      last = performance.now(); requestAnimationFrame(now => { frame(now); tell(1); finish(); });
    },
    get level() { return level; }, get dressed() { return steady; },
    _dbg: { get gems() { return gems; }, get pile() { return pile; }, get cells() { return cells; }, get geodes() { return geodes; }, get cam() { return cam; }, get info() { return renderer.info.render; }, step, addGeode, set gauge(v) { goldGauge = v; }, set truck(v) { truckT = v; } },
  };
  function clearAll() { [...gems].forEach(kill); fly = []; held = []; rebounds = []; leaving.forEach(l => l.half && scene.remove(l.half)); leaving = []; geodes.forEach(g => { unbody(g); scene.remove(g.m); }); geodes = []; moles = []; cells.forEach(c => { c.items = []; c.inflight = 0; }); crate = null; GS.Shop?.setCrate(0, 40, 0, 0, false); delivery = { n: 0, value: 0, done: true }; truckT = 1; hand.down = false; }
}
