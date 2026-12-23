// 시작점: 저장본 불러오기(이 기기 + 클라우드) → 화면 켜기
{
  const C = GS.core, hot = window.claude?.hot; let cloud = null, cloudOk = false, busy = false, sent = 0;
  const fail = m => { const d = document.createElement('p'); d.className = 'fatal'; load?.remove(); d.setAttribute('role', 'alert'); d.textContent = m; document.body.append(d); };
  async function push(force) { // 클라우드 저장은 1분에 한 번
    if (!cloudOk || busy || (!force && Date.now() - sent < 60000)) return; busy = true; sent = Date.now();
    try { await cloud.set(JSON.parse(JSON.stringify(GS.S))); } catch {} busy = false;
  }
  async function connect() {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
      cloud = db.doc('data/users/' + id + '/save'); const snap = await cloud.get(); if (snap.metadata?.fromCache) return;
      if (snap.exists) { const d = snap.data(), mine = GS.S; // 더 많이 자란 가게를 잇는다
        const score = s => (s.stardustTotal || 0) * 1e30 + (s.totalEarned || 0); if (d.v === 1 && score(d) > score(mine)) { C.adopt(d); GS.emit('load'); GS.UI.toast('다른 기기에서 하던 가게를 이어서 열었어요'); } }
      cloudOk = true; push(true);
    } catch {}
  }
  const load = document.getElementById('loading'), tell = k => { if (!load) return; load.querySelector('i').style.transform = `scaleX(${k})`; if (k >= 1) { load.classList.add('done'); setTimeout(() => load.remove(), 600); } };
  async function boot(data) {
    try { await GS.wasmReady; } catch { return fail('이 브라우저에서는 원석을 빚는 기능(WebAssembly)을 켤 수 없어요. 다른 브라우저로 열어 주세요.'); }
    C.load(); if (data?.v === 1 && data.savedAt >= GS.S.savedAt) { const o = C.offline; C.adopt(data); C.offline = o; }
    hot?.snapshot(() => { GS.S.savedAt = Date.now(); return JSON.parse(JSON.stringify(GS.S)); });
    tell(.3); GS.UI.init();
    try { await GS.Game.start(document.getElementById('stage'), tell); } catch (e) { console.error(e); return fail('3D 화면(WebGL)을 켤 수 없어요. 다른 브라우저로 열어 주세요.'); }
    GS.Audio?.setOn?.(GS.S.sound); GS.Audio?.setAmbienceOn?.(GS.S.ambience);
    addEventListener('pointerdown', () => { GS.Audio?.unlock?.(); GS.Audio?.setAmbience?.(GS.S.stage, GS.S.ambience); }, { once: true, capture: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { C.save(); push(true); } }); addEventListener('pagehide', () => C.save());
    GS.on('save', () => push(false)); connect();
  }
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
