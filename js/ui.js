// 원석가게 DOM UI
window.GS = window.GS || {};
(function () {
'use strict';

const $ = (s, r) => (r || document).querySelector(s);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function btn(cls, text) { const b = el('button', cls, text); b.type = 'button'; return b; }
function setText(e, s) { s = String(s); if (e._t !== s) { e._t = s; e.textContent = s; } }
function setScale(e, v) {
  v = Math.round(Math.max(0, Math.min(1, v || 0)) * 500) / 500;
  if (e._s !== v) { e._s = v; e.style.transform = 'scaleX(' + v + ')'; }
}
function setCls(e, c, on) { on = !!on; if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }
function setHidden(e, h) { if (e.hidden !== !!h) e.hidden = !!h; }
function setAttr(e, k, v) { if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); }
function fmt(n) { return GS.fmt ? GS.fmt(n) : String(Math.floor(n)); }
function S() { return GS.S || {}; }
function core() { return GS.core || {}; }
function gemOf(x) { return x == null ? null : typeof x === 'string' ? GS.GEM[x] : typeof x === 'number' ? GS.GEMS[x] : x; }
function sfx(name, opt) { if (GS.Audio && GS.Audio.play) GS.Audio.play(name, opt); }

/* ───────── 그림 ───────── */
const svg = body => '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">' + body + '</svg>';
const P = (d, f) => '<path d="' + d + '" fill="' + f + '"/>';
const C = (x, y, r, f) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"/>';
const L = (d, c, w) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
const G = '#563014', GL = '#a26736', GD = '#331d10', T = '#879447', TL = '#d5dd91', TD = '#475326', R = '#dfab69', RL = '#fff0c9', RD = '#a56435', Y = '#db9d38', YL = '#ffe6a3', YD = '#925117', W = '#fff8e8';

// 작은 원석 하나 (x, y = 중심)
const gemlet = (x, y, s, a, b, c) =>
  '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' +
  P('M-8-3-4-8H4L8-3 0 9Z', b) + P('M-8-3H8L0 9Z', c) + P('M-8-3-4-8H0L-3-3 0 9Z', a) + '</g>';

const ICONS = {
  hand: P('M13 27V14c0-4 5-4 5 0v8-13c0-4 6-4 6 0v12-11c0-4 6-4 6 0v12-8c0-4 5-4 5 0v17c0 9-5 14-12 14-8 0-11-4-15-12l-3-6c-1-4 3-5 5-2z', '#e7a07e') +
    P('M30 12v11h1V14l-1-2zM35 19c2 0 2 2 2 3v9c0 9-6 14-13 14 6-2 8-7 8-14z', '#c2765c') +
    L('M15 15v10M20 10v11M26 11v10', '#ffd0b3', 2) + gemlet(25, 33, 1, RL, R, RD),
  crate: P('M5 18 24 10l19 8-19 8Z', GD) + gemlet(16, 15, .9, '#e2c8ff', '#9a5fe0', '#4f2391') + gemlet(32, 15, .9, TL, T, TD) + gemlet(24, 12, 1.1, YL, Y, YD) +
    P('M5 18l19 8v18L5 36Z', '#d99a5b') + P('M43 18l-19 8v18l19-8Z', '#a8683a') + L('M6 27l18 8M6 19l18 8', '#f3c28a', 2) + L('M42 27l-18 8', '#7c4724', 2) + L('M12 23v16M36 23v16', '#7c4724', 3),
  polish: P('M8 19 16 9h16l8 10-16 23Z', T) + P('M8 19h32L24 42Z', TD) + P('M8 19 16 9h8l-6 10 6 23Z', TL) + P('M18 19l6-10 6 10Z', '#f4f6bf') +
    P('M38 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z', Y) + P('M9 32l1.5 4 4 1.500-4 1.5L9 43l-1.500-4-4-1.500 4-1.5Z', Y),
  magnet: P('M7 24c0-23 34-23 34 0v17H30V24c0-8-12-8-12 0v17H7Z', G) + P('M7 24C7 12 15 7 23 7c-7 2-11 8-11 17v17H7Z', '#ad693e') + P('M35 12c4 3 6 7 6 12v17h-5V24c0-4 0-8-1-12Z', GD) +
    P('M7 33h11v10H7zM30 33h11v10H30z', '#e8e4f4') + P('M13 33h5v10h-5zM36 33h5v10h-5z', '#9fa9cc') + L('M22 42l2-5 2 5', T, 3),
  truck: P('M3 11h27v24H3Z', T) + P('M3 29h27v6H3Z', TD) + P('M3 11h27v4H3Z', TL) + gemlet(16, 22, 1.2, W, RL, R) +
    P('M30 18h9l7 9v8H30Z', G) + P('M33 21h5l4 6h-9Z', '#f4f6bf') + C(12, 36, 6, GD) + C(12, 36, 2.5, W) + C(37, 36, 6, GD) + C(37, 36, 2.5, W),
  shelf: P('M5 6h38v37H5Z', '#c98a52') + P('M9 10h30v13H9zM9 27h30v12H9z', '#6b3c22') + P('M5 6h38v4H5ZM5 6h4v37H5Z', '#f0c08a') +
    gemlet(16, 18, .75, RL, R, RD) + gemlet(27, 18, .85, '#e2c8ff', '#9a5fe0', '#4f2391') + gemlet(21, 34, .85, TL, T, TD) + gemlet(33, 34, .75, YL, Y, YD),
  eye: P('M3 25C12 10 36 10 45 25 36 40 12 40 3 25Z', W) + P('M3 25c9 11 33 11 42 0-6 20-36 20-42 0Z', R) + C(24, 24, 10, T) + C(24, 26, 8, TD) + C(24, 25, 4.500, GD) + C(20.500, 20.500, 3, '#fff') +
    L('M4 23C13 9 35 9 44 23', G, 3.500) + L('M10 14l-3-5M24 11V5M38 14l3-5', G, 3),
  mole: P('M6 44c0-24 6-36 18-36s18 12 18 36Z', '#7a5568') + P('M24 8c12 0 18 12 18 36H31c6-12 5-28-7-36Z', '#57384a') + P('M11 17c1-18 25-18 26 0Z', Y) + P('M11 17c0-9 6-13 11-13-5 3-7 8-7 13Z', YL) + P('M8 16h32v4H8Z', YD) +
    C(17, 26, 2.500, GD) + C(31, 26, 2.500, GD) + '<ellipse cx="24" cy="33" rx="9" ry="7" fill="#e9c6c4"/>' + '<ellipse cx="24" cy="30" rx="4.500" ry="3.500" fill="#ee5a92"/>' + C(22.500, 29, 1.200, '#fff') +
    P('M3 37c4-7 12-4 12 2v5H5Z', '#dfab69') + P('M45 37c-4-7-12-4-12 2v5h10Z', '#a56435'),
  boots: P('M11 6h17v21c2 4 15 4 16 12v5H11Z', G) + P('M11 6h6v34h-6Z', '#ad693e') + P('M11 39h33v5H11Z', GD) + P('M10 5h19v8H10Z', T) + P('M10 5h19v3H10Z', TL) +
    L('M31 32c4 1 8 3 9 6', '#a56435', 2.500) + L('M2 22h5M1 30h6M3 38h4', TD, 3),
  book: P('M9 6h29c3 0 4 1 4 4v33H12c-4 0-5-3-5-6V9c0-2 1-3 2-3Z', G) + P('M12 37h28v5H12c-3 0-3-5 0-5Z', W) + P('M9 6h5v31h-3c-2 0-3 1-4 2V9c0-2 1-3 2-3Z', GD) + P('M14 6h25v3H14Z', GL) +
    gemlet(27, 22, 1.350, TL, T, TD) + P('M32 37h6v9l-3-3-3 3Z', Y),
  geode: P('M4 27C4 13 14 6 25 6s20 9 19 22-11 16-21 15S4 39 4 27Z', '#9a7b72') + P('M9 27c0-10 7-16 16-16s15 7 14 17-8 11-16 10S9 36 9 27Z', RL) + P('M12 27c0-8 6-13 13-13s12 6 11 14-6 9-13 8-11-3-11-9Z', '#4f2391') +
    P('M13 29l4-11 4 12ZM19 34l5-19 6 18ZM28 31l5-12 2 13Z', '#9a5fe0') + P('M17 18l0 12-4-1ZM24 15v20l-5-1ZM33 19v13l-5-1Z', '#e2c8ff') + L('M7 20c3-7 8-10 12-11', '#d3b7ad', 2.500),
  loupe: L('M29 29 42 42', GD, 9) + L('M31 31 41 41', '#c98a52', 4) + C(19, 19, 16, G) + C(19, 19, 11.500, '#e2fbff') + P('M7.500 19a11.500 11.500 0 0 0 23 0c-5 7-18 7-23 0Z', '#7fd3ec') + gemlet(19, 20, 1, RL, R, RD) + L('M11 16c1-4 4-6 7-7', '#fff', 3),
  sun: L('M24 3v7M24 38v7M3 24h7M38 24h7M9 9l5 5M34 34l5 5M39 9l-5 5M14 34l-5 5', Y, 4.500) + C(24, 24, 11.500, Y) + P('M32 16a11.500 11.500 0 0 1-16 16c10 1 17-6 16-16Z', YD) + C(20, 20, 4.500, YL),
};
const icon = name => svg(ICONS[name] || ICONS.polish);
const speaker = P('M7 18h8l11-9v30L15 30H7Z', G) + P('M7 18h8l11-9v5l-10 8H7Z', GL);
const UI_ICONS = {
  coin: svg(C(24, 25, 21, YD) + C(24, 23, 21, Y) + C(24, 23, 15.500, YL) + P('M24 11l10 9-10 16-10-16Z', T) + P('M14 20h20L24 36Z', TD) + P('M24 11 14 20h7Z', TL)),
  soundOn: svg(speaker + L('M31 17c4 4 4 10 0 14M36 11c8 7 8 19 0 26', G, 4)),
  soundOff: svg(speaker + L('M31 18l12 12M43 18 31 30', G, 4)),
  menu: svg(L('M10 14h28M10 24h28M10 34h28', G, 5)),
  x: svg(L('M12 12l24 24M36 12 12 36', W, 6)),
  star: svg(P('M24 3l6 14 15 1-11 10 4 15-14-8-14 8 4-15L3 18l15-1Z', Y) + P('M24 3v32l-14 8 4-15L3 18l15-1Z', YL)),
  medal: svg(P('M12 3h10l6 16H18ZM36 3H26l-6 16h10Z', G) + C(24, 30, 15, YD) + C(24, 29, 14, Y) + P('M24 19l8 8-8 13-8-13Z', T) + P('M24 19l-8 8h8Z', TL)),
};

// 손님 여섯 명
function portrait(k) {
  const skin = ['#f2c29c', '#ffd9bd', '#d99a73', '#f8cdb0', '#e8b08c', '#c9855f'][k];
  const face = extra => C(24, 27, 13, skin) + C(19, 27, 1.800, GD) + C(29, 27, 1.800, GD) + C(16, 31, 2.500, 'rgba(238,90,146,.4)') + C(32, 31, 2.500, 'rgba(238,90,146,.4)') + L('M21 33q3 2.500 6 0', GD, 1.800) + (extra || '');
  const body = c => P('M6 48c2-12 34-12 36 0Z', c);
  const art = [
    () => body(GL) + C(24, 9, 7, '#c9c4d0') + face(P('M10 27C8 8 40 8 38 27c-4-10-10-9-14-12-3 4-10 4-14 12Z', '#e8e4f4') + L('M15 26h8M25 26h8', G, 1.200)),
    () => body(T) + face(P('M11 24C11 8 37 8 37 24Z', '#2648b8') + P('M22 20h22v5H22Z', '#101f66') + C(24, 12, 2.500, Y)),
    () => body('#4f2391') + face(P('M11 24C10 7 40 9 37 25c-2-7-6-8-9-9-4 5-12 4-17 8Z', '#3a2318') + P('M17 33q7-5 14 0-4 3-7 0-3 3-7 0Z', '#3a2318')),
    () => P('M9 46C6 2 42 2 39 46Z', '#8a3b1c') + body(R) + face(P('M11 26C11 9 37 9 37 25c-9-1-13-4-16-9-2 5-6 8-10 10Z', '#a9502a') + gemlet(36, 20, .55, TL, T, TD)),
    () => body(GD) + face(P('M12 22c6-5 18-5 24 0v-4H12Z', '#2e0b19') + P('M5 21c8-6 30-6 38 0-10-2-28-2-38 0ZM13 18 27 0l8 18Z', '#4f2391') + L('M14 17q10-4 20 0', Y, 3)),
    () => body('#925117') + C(12, 15, 6, '#4a2a18') + C(36, 15, 6, '#4a2a18') + face(P('M11 27C9 7 39 7 37 27c-3-8-9-9-13-9s-10 1-13 9Z', '#4a2a18') + C(33, 16, 3.500, '#e3174b')),
  ];
  return svg(C(24, 24, 24, ['#f7dfe1', '#d2ffe9', '#fff0b0', '#e2fbff', '#e2c8ff', '#ffd6c2'][k]) + art[k]());
}

/* ───────── 아이콘 캔버스: 프레임마다 4개까지만 ───────── */
const iconCache = new Map();
const iconQueue = [];
function paintSlot(slot, gemId, px, seed) {
  const key = gemId + ':' + px + ':' + seed;
  if (slot._k === key) return;
  slot._k = key;
  slot.textContent = '';
  iconQueue.push({ slot, gemId, px, seed, key });
}
function slotFor(gemId, px, seed) { const s = el('span', 'slot'); s.style.display = 'block'; paintSlot(s, gemId, px, seed == null ? 1 : seed); return s; }
function flushIcons(max) {
  let made = 0;
  for (let i = 0; i < iconQueue.length && made < max;) {
    const q = iconQueue[i];
    if (q.slot._k !== q.key || !q.slot.isConnected || !GS.Gems) { iconQueue.splice(i, 1); q.slot._k = null; continue; }
    if (q.slot.closest('[hidden]')) { i++; continue; } // 보이는 탭만
    iconQueue.splice(i, 1);
    let src = iconCache.get(q.key);
    if (!src) {
      src = GS.Gems.icon(q.gemId, q.px, q.seed);
      made++;
      iconCache.set(q.key, src);
      if (iconCache.size > 200) iconCache.delete(iconCache.keys().next().value);
    }
    let node = src;
    if (src.isConnected) { // 같은 그림이 이미 화면에 있으면 복사
      node = document.createElement('canvas');
      node.width = src.width; node.height = src.height;
      node.getContext('2d').drawImage(src, 0, 0);
    }
    node.setAttribute('aria-hidden', 'true');
    q.slot.textContent = '';
    q.slot.appendChild(node);
  }
}

/* ───────── 창 ───────── */
let modal = null;
const modalQueue = [];
function openModal(o) { if (modal) modalQueue.push(o); else showModal(o); }
function showModal(o) {
  const back = el('div', 'backdrop' + (o.celebrate ? ' celebrate' : ''));
  const box = el('div', o.celebrate ? 'inner' : 'dialog');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', o.title);
  box.tabIndex = -1;
  let body = box;
  if (!o.celebrate) {
    const head = el('header');
    const x = btn('x'); x.innerHTML = UI_ICONS.x; x.setAttribute('aria-label', '닫기');
    x.addEventListener('click', closeModal);
    head.append(el('h2', null, o.title), x);
    body = el('div', 'body');
    box.append(head, body);
  }
  back.appendChild(box);
  const prev = document.activeElement;
  const m = modal = { back, box, prev, onClose: null, born: performance.now() };
  $('#modals').appendChild(back);
  $('#app').inert = true;
  let downOnBack = false;
  back.addEventListener('pointerdown', e => { downOnBack = e.target === back; });
  back.addEventListener('click', e => {
    if (modal !== m || performance.now() - m.born < 400) return;
    if (o.celebrate || (e.target === back && downOnBack)) closeModal();
  });
  m.onClose = o.build(body) || null;
  const f = box.querySelector('[data-focus]') || box;
  f.focus({ preventScroll: true });
  box.scrollTop = 0;
}
function closeModal() {
  if (!modal) return;
  const m = modal; modal = null;
  if (m.onClose) m.onClose();
  m.back.remove();
  if (modalQueue.length) { showModal(modalQueue.shift()); modal.prev = m.prev; return; }
  $('#app').inert = false;
  if (m.prev && m.prev.isConnected && m.prev.focus) m.prev.focus({ preventScroll: true });
}
function onKey(e) {
  if (!modal) return;
  if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
  if (e.key !== 'Tab') return;
  const f = Array.from(modal.box.querySelectorAll('button')).filter(b => b.offsetParent);
  if (!f.length) { e.preventDefault(); return; }
  const first = f[0], last = f[f.length - 1], a = document.activeElement;
  if (!modal.box.contains(a)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && (a === first || a === modal.box)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
}

/* ───────── 알림 ───────── */
const toastQueue = [];
let toastCount = 0;
function toast(text, opts) {
  if (toastQueue.length > 5) toastQueue.shift();
  toastQueue.push(Object.assign({ text }, opts));
  pumpToasts();
}
function pumpToasts() {
  while (toastCount < 2 && toastQueue.length) {
    const t = toastQueue.shift();
    const n = el('div', 'toast');
    if (t.gem) n.appendChild(slotFor(t.gem, 40, t.seed));
    else if (t.icon && UI_ICONS[t.icon]) n.insertAdjacentHTML('beforeend', UI_ICONS[t.icon]);
    const d = el('div');
    d.appendChild(el('b', null, t.text));
    if (t.sub) d.appendChild(el('small', null, t.sub));
    n.appendChild(d);
    $('#toasts').appendChild(n);
    toastCount++;
    setTimeout(() => {
      n.classList.add('out');
      setTimeout(() => { n.remove(); toastCount--; pumpToasts(); }, 320);
    }, t.ms || 2800);
  }
}

/* ───────── 말끔해진 순간 ───────── */
let clearTimer = 0;
function showClear(d) {
  const box = $('#clear');
  clearTimeout(clearTimer);
  box.hidden = true;
  box.textContent = '';
  const parts = [];
  if (d && d.gain > 0) parts.push('+' + fmt(d.gain));
  if (d && d.streak > 0) parts.push('연속 ' + d.streak + '번째');
  box.append(el('b', null, '말끔해졌어요'), el('span', 'num', parts.join(' · ')));
  void box.offsetWidth; // 애니메이션 다시 시작
  box.hidden = false;
  clearTimer = setTimeout(() => { box.hidden = true; }, 2200);
}

/* ───────── 힌트: 한 번에 하나 ───────── */
let customHint = null, customUntil = 0, fullSince = 0, earSince = 0;
let earDone = false;
try { earDone = !!localStorage.getItem('gemshop.earHint'); } catch (e) { /* 저장 불가 */ }
function totalSorted() { let n = 0; const s = S().sorted || {}; for (const k in s) n += s[k]; return n; }
function currentHint(now) {
  if (customHint && now < customUntil) return customHint;
  const s = S(), c = core();
  if (!(s.stage > 0 || s.runs > 0) && totalSorted() < 8) return '원석을 쓸어 담아 같은 종류의 선반 칸에 놓아요';
  if (!earDone) {
    if (!earSince) earSince = now;
    if (now - earSince < 7) return '이어폰을 끼면 원석 소리가 더 좋아요';
    earDone = true;
    try { localStorage.setItem('gemshop.earHint', '1'); } catch (e) { /* 저장 불가 */ }
  }
  if (s.stage > 0 || s.runs > 0) return '';
  const bought = Object.values(s.up || {}).some(v => v > 0);
  if (!bought) {
    if (c.visibleUpgrades && c.visibleUpgrades().some(u => c.canBuy(u.id))) return '업그레이드를 살 수 있어요. 가게 장부를 봐요';
  } else if (!s.fulls) {
    if (!fullSince) fullSince = now;
    if (now - fullSince < 20) return '선반 한 칸을 가득 채우면 한 번에 팔리고 보너스를 받아요';
  }
  return '';
}
function hint(text) { customHint = text; customUntil = performance.now() / 1000 + 6; dirty = true; }

/* ───────── 탭 ───────── */
const tabArt = {
  shop: 'M4 11v10h16V11M2 9l2-6h16l2 6a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0ZM9 21v-6h6v6',
  grow: 'M13 4h7v7M20 4L10 14M10 5H4v15h15v-6',
  dex: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  box: 'M3 10l4-6h10l4 6-9 11ZM3 10h18M12 4l-4 6 4 11 4-11Z',
  log: 'M5 4h14v17H5zM9 2v4m6-4v4M9 11h6m-6 4h4',
};

const TABS = [['shop', '가게'], ['grow', '확장'], ['dex', '도감'], ['box', '보석함'], ['log', '기록']];
const pages = {}, tabBtns = {};
let tab = 'shop';
function buildTabs() {
  const bar = $('#tabs'), wrap = $('#pages');
  bar.textContent = ''; wrap.textContent = '';
  for (const [id, name] of TABS) {
    const b = btn('tab');
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${tabArt[id]}"/></svg>`;
    b.append(name);
    b.id = 'tab-' + id; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'page-' + id);
    const dot = el('span', 'dot'); dot.hidden = true; b.appendChild(dot); b._dot = dot;
    b.addEventListener('click', () => selectTab(id));
    b.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const i = (TABS.findIndex(t => t[0] === id) + d + TABS.length) % TABS.length;
      selectTab(TABS[i][0]); tabBtns[TABS[i][0]].focus();
    });
    bar.appendChild(b); tabBtns[id] = b;
    const p = el('section', 'page'); p.id = 'page-' + id; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id);
    wrap.appendChild(p); pages[id] = p;
  }
  selectTab(tab);
}
function selectTab(id) {
  tab = id;
  for (const [t] of TABS) {
    const on = t === id;
    tabBtns[t].setAttribute('aria-selected', on);
    tabBtns[t].tabIndex = on ? 0 : -1;
    pages[t].hidden = !on;
  }
  if (id === 'dex' || id === 'box') tabBtns[id]._dot.hidden = true;
  updatePanel();
}

/* ───────── 가게 (업그레이드) ───────── */
let qtyMode = 1, shopKey = null, shopRows = [];
let hold = null;
function bulk(u) {
  const c = core(), lv = (S().up || {})[u.id] || 0, left = Math.max(0, u.max - lv), one = c.cost(u.id);
  let n = 1, total = one, step = one;
  const limit = qtyMode === 'max' ? left : Math.min(qtyMode, left);
  while (n < limit) {
    step *= u.grow;
    if (qtyMode === 'max' && total + step > S().money) break;
    total += step; n++;
  }
  return { lv, n: Math.max(1, Math.min(n, left || 1)), total };
}
function doBuy(u, repeat) {
  const c = core();
  if (c.maxed(u.id)) return false;
  let n = qtyMode === 'max' ? u.max : qtyMode, got = 0;
  if (qtyMode === 10 && S().money < bulk(u).total * (1 - 1e-9)) n = 0; // ×10은 열 단계를 다 살 수 있을 때만
  while (got < n && c.canBuy(u.id) && c.buy(u.id)) got++;
  if (!got && !repeat) sfx('deny'); // 사는 소리는 play.js가 내요
  updatePanel();
  return got > 0;
}
function stopHold() { if (hold) { clearTimeout(hold.t); hold = null; } }
function bindHold(b, u) {
  b.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    stopHold();
    const h = hold = { b, fired: false, t: 0 };
    const run = () => {
      if (hold !== h) return;
      const ok = doBuy(u, h.fired);
      const first = !h.fired; h.fired = true;
      if (ok) h.t = setTimeout(run, first ? 420 : 110);
    };
    if (e.pointerType === 'touch') h.t = setTimeout(run, 140); // 스크롤하려던 손가락은 사지 않아요
    else run();
  });
  b.addEventListener('pointerup', () => { if (hold && hold.b === b && !hold.fired) doBuy(u); stopHold(); });
  b.addEventListener('pointercancel', stopHold);
  b.addEventListener('pointerleave', stopHold);
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('click', e => { if (e.detail === 0) doBuy(u); }); // 키보드
}
function priceTag() {
  const wrap = btn('tag-wrap'), tag = el('span', 'tag'), price = el('span', 'price num'), qty = el('span', 'qty'), near = el('span', 'near');
  tag.append(price, qty, near); wrap.appendChild(tag);
  return { wrap, price, qty, near };
}
function setTag(t, maxed, can, cost, qtyText, have) {
  setCls(t.wrap, 'can', can && !maxed);
  setCls(t.wrap, 'max', maxed);
  setAttr(t.wrap, 'aria-disabled', maxed || !can);
  setText(t.price, maxed ? '최고 단계' : cost);
  setHidden(t.qty, maxed);
  setText(t.qty, qtyText);
  if (!maxed && !can) setScale(t.near, have);
}
function buildShop() {
  const p = pages.shop, list = core().visibleUpgrades(), stage = S().stage || 0;
  p.textContent = ''; shopRows = [];
  const seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', '한 번에 살 개수');
  for (const [m, label] of [[1, '×1'], [10, '×10'], ['max', '최대']]) {
    const b = btn(null, label); b.setAttribute('aria-pressed', qtyMode === m);
    b.addEventListener('click', () => {
      qtyMode = m;
      for (const x of seg.children) x.setAttribute('aria-pressed', x === b);
      updatePanel();
    });
    seg.appendChild(b);
  }
  p.appendChild(seg);
  for (const u of list) {
    const row = el('div', 'up');
    const ic = el('div', 'up-ico'); ic.innerHTML = icon(u.icon);
    const mid = el('div');
    const name = el('div', 'up-name', u.name), lv = el('span', 'up-lv num'); name.appendChild(lv);
    const eff = el('div', 'up-eff'), now = el('span'), arrow = el('span', null, ' → '), next = el('b');
    eff.append(now, arrow, next);
    mid.append(name, el('div', 'up-desc', u.desc), eff);
    const t = priceTag(); bindHold(t.wrap, u);
    row.append(ic, mid, t.wrap);
    p.appendChild(row);
    shopRows.push({ u, lv, now, arrow, next, t });
  }
  const later = GS.UPGRADES.filter(u => u.stage === stage + 1);
  if (later.length && GS.STAGES[stage + 1]) {
    const tz = el('div', 'teaser'), sil = el('span', 'sil');
    sil.innerHTML = later.slice(0, 3).map(u => icon(u.icon)).join('');
    tz.append(sil, el('span', null, GS.STAGES[stage + 1].name + '에서 새 업그레이드 ' + later.length + '가지가 열려요'));
    p.appendChild(tz);
  }
}
function updateShop() {
  const c = core(); if (!c.visibleUpgrades) return;
  const key = (S().stage || 0) + '|' + c.visibleUpgrades().map(u => u.id).join();
  if (key !== shopKey) { shopKey = key; buildShop(); }
  const money = S().money;
  for (const r of shopRows) {
    const u = r.u, maxed = c.maxed(u.id), b = bulk(u);
    setText(r.lv, 'Lv.' + b.lv);
    setText(r.now, c.effect(u.id, b.lv));
    setHidden(r.arrow, maxed); setHidden(r.next, maxed);
    if (!maxed) setText(r.next, c.effect(u.id, b.lv + b.n));
    const can = !maxed && c.canBuy(u.id) && money >= b.total * (1 - 1e-9);
    setTag(r.t, maxed, can, fmt(b.total), '+' + b.n + '단계', money / b.total);
  }
}

// 새로 열리는 선반과 크리스탈 그림자 (최대 6개)
const shelfCount = gems => new Set(gems.map(g => g.tier != null ? g.tier : g.id)).size;
function silRow(gems, px, named) {
  const row = el('div', 'sils');
  gems.slice(0, 6).forEach(g => {
    if (!named) { row.appendChild(slotFor(g.id, px)); return; }
    const f = el('figure'); f.append(slotFor(g.id, px), el('figcaption', null, g.name)); row.appendChild(f);
  });
  if (gems.length > 6) row.appendChild(el('span', 'more num', '+' + (gems.length - 6)));
  return row;
}

/* ───────── 확장 ───────── */
let growKey = null, growRefs = null;
function nextInfo() {
  const c = core(); const i = c.expandInfo && c.expandInfo();
  if (!i) return null;
  let idx = typeof i.stage === 'number' ? i.stage : i.stage ? GS.STAGES.findIndex(s => s.id === (i.stage.id || i.stage)) : (S().stage || 0) + 1;
  if (!GS.STAGES[idx]) return null;
  return Object.assign({}, i, { idx, st: GS.STAGES[idx], gems: (i.newGems || []).map(gemOf).filter(Boolean) });
}
function meter(label) {
  const m = el('div', 'meter'), h = el('div', 'meter-h'), v = el('span', 'num'), bar = el('span', 'bar'), fill = el('i');
  h.append(el('span', null, label), v); bar.appendChild(fill); m.append(h, bar);
  return { m, v, fill };
}
function stageSteps() {
  const ol = el('ol', 'steps'), cur = S().stage || 0;
  GS.STAGES.forEach((s, i) => {
    const li = el('li', i < cur ? 'done' : i === cur ? 'here' : '');
    const d = el('div');
    d.append(el('div', 't', s.name), el('div', 'd', i === cur ? '지금 여기예요. ' + s.line : s.unlock));
    li.append(el('span', 'n', String(i + 1)), d);
    ol.appendChild(li);
  });
  return ol;
}
function buildGrow(info) {
  const p = pages.grow; p.textContent = ''; growRefs = {};
  const card = el('div', 'card');
  if (info) {
    card.append(el('p', 'sub', '다음 가게'), el('h2', null, info.st.name), el('p', 'sub', info.st.line), el('p', 'unlock', info.st.unlock + '. 수입 ×' + info.st.mult));
    if (info.gems.length) {
      card.appendChild(el('p', 'sub', '새 선반 ' + shelfCount(info.gems) + '칸, 새 크리스탈 ' + info.gems.length + '종'));
      card.appendChild(silRow(info.gems, 40));
    }
    const m = meter('모은 돈'), f = meter('가득 채운 선반');
    const go = btn('big-btn', '가게 넓히기');
    go.addEventListener('click', () => { if (core().expand()) updatePanel(); else sfx('deny'); });
    const why = el('p', 'sub'); why.style.marginTop = '8px';
    card.append(m.m, f.m, go, why);
    growRefs = { m, f, go, why };
  } else {
    card.append(el('p', 'sub', '가장 큰 가게까지 왔어요'), el('h2', null, '새 광맥 계약'), el('p', 'sub', '가게를 정리하고 새 광맥에서 다시 시작해요. 별빛 조각으로 영원히 남는 특전을 살 수 있어요.'));
    const gain = el('div', 'gain num');
    const go = btn('big-btn', '계약하기');
    go.addEventListener('click', confirmPrestige);
    const why = el('p', 'sub'); why.style.marginTop = '8px';
    card.append(gain, go, why);
    growRefs = { gain, go, why };
  }
  p.appendChild(card);
  if ((S().stardustTotal || 0) > 0) {
    p.appendChild(el('h3', 'head', '별빛 특전'));
    const have = el('p', 'note num'); p.appendChild(have);
    growRefs.have = have;
    growRefs.perks = GS.PERKS.map(k => {
      const row = el('div', 'perk'), d = el('div'), name = el('div', 'up-name', k.name), lv = el('span', 'up-lv num');
      name.appendChild(lv); d.append(name, el('div', 'up-desc', k.desc));
      const t = priceTag();
      t.wrap.addEventListener('click', () => { if (!(core().canPerk(k.id) && core().buyPerk(k.id))) sfx('deny'); updatePanel(); });
      row.append(d, t.wrap); p.appendChild(row);
      return { k, lv, t };
    });
  }
  p.appendChild(el('h3', 'head', '가게가 자라는 길'));
  p.appendChild(stageSteps());
}
function updateGrow() {
  const info = nextInfo();
  const key = (S().stage || 0) + '|' + (info ? info.idx : 'x') + '|' + ((S().stardustTotal || 0) > 0);
  if (key !== growKey) { growKey = key; buildGrow(info); }
  const r = growRefs;
  if (info) {
    setText(r.m.v, fmt(Math.min(S().money, info.cost)) + ' / ' + fmt(info.cost));
    setScale(r.m.fill, info.cost ? S().money / info.cost : 1);
    setText(r.f.v, Math.min(info.haveFulls, info.fulls) + ' / ' + info.fulls + '칸');
    setScale(r.f.fill, info.fulls ? info.haveFulls / info.fulls : 1);
    setAttr(r.go, 'aria-disabled', !info.ok);
    setText(r.why, info.ok ? '준비가 다 됐어요.' : info.haveFulls < info.fulls ? '선반을 ' + (info.fulls - info.haveFulls) + '칸 더 가득 채워요.' : fmt(info.cost - S().money) + '만 더 모으면 돼요.');
  } else {
    const g = core().starGain ? core().starGain() : 0;
    setText(r.gain, '별빛 조각 ' + fmt(g) + '개');
    setAttr(r.go, 'aria-disabled', !g);
    setText(r.why, g ? '' : '조금 더 벌면 별빛 조각을 받을 수 있어요.');
  }
  if (r.perks) {
    setText(r.have, '가진 별빛 조각 ' + fmt(S().stardust || 0) + '개');
    for (const x of r.perks) {
      const lv = (S().perks || {})[x.k.id] || 0, maxed = lv >= x.k.max, cost = core().perkCost(x.k.id);
      setText(x.lv, 'Lv.' + lv);
      setTag(x.t, maxed, core().canPerk(x.k.id), fmt(cost), '별빛 조각', (S().stardust || 0) / cost);
    }
  }
}
function confirmPrestige() {
  const g = core().starGain();
  if (!g) { sfx('deny'); return; }
  openModal({ title: '새 광맥 계약', build(body) {
    body.appendChild(el('div', 'gain num', '별빛 조각 ' + fmt(g) + '개'));
    const dl = el('dl', 'facts');
    dl.append(el('dt', null, '처음으로'), el('dd', null, '돈, 업그레이드, 가게 단계, 선반'),
      el('dt', null, '그대로'), el('dd', null, '별빛 조각과 특전, 도감, 보석함, 업적'));
    const ok = btn('big-btn', '계약하고 새로 시작하기'), no = btn('big-btn plain', '더 둘러보기');
    no.dataset.focus = '1';
    ok.addEventListener('click', () => { closeModal(); if (core().prestige()) refreshAll(); });
    no.addEventListener('click', closeModal);
    body.append(dl, ok, no);
  } });
}

/* ───────── 다음 확장 띠 ───────── */
let strip = null;
function buildStrip() {
  const b = $('#strip'); b.textContent = '';
  const name = el('span', 's-name'), val = el('span', 's-val num'), bars = el('span', 's-bars');
  const a = el('span', 'bar'), ai = el('i'), c = el('span', 'bar'), ci = el('i');
  a.appendChild(ai); c.appendChild(ci); bars.append(a, c); b.append(name, val, bars);
  strip = { b, name, val, bars, a: ai, c: ci };
  b.onclick = () => selectTab('grow');
}
function updateStrip() {
  const info = nextInfo();
  if (info) {
    setText(strip.name, info.ok ? '이제 ' + info.st.name + '로 넓힐 수 있어요' : '다음: ' + info.st.name);
    setText(strip.val, info.ok ? '' : '선반 ' + Math.min(info.haveFulls, info.fulls) + '/' + info.fulls);
    setScale(strip.a, info.cost ? S().money / info.cost : 1);
    setScale(strip.c, info.fulls ? info.haveFulls / info.fulls : 1);
    setHidden(strip.bars, info.ok);
    setCls(strip.b, 'ok', info.ok);
    setAttr(strip.b, 'aria-label', '다음 가게 ' + info.st.name + ', 돈 ' + Math.floor(Math.min(1, S().money / info.cost) * 100) + '%, 선반 ' + info.haveFulls + '/' + info.fulls);
  } else {
    const g = core().starGain ? core().starGain() : 0;
    setText(strip.name, '새 광맥 계약');
    setText(strip.val, '별빛 조각 ' + fmt(g) + '개');
    setHidden(strip.bars, true);
    setCls(strip.b, 'ok', g > 0);
    strip.b.removeAttribute('aria-label');
  }
}

/* ───────── 모양 명칭 ───────── */
const formOf = (id, seed) => GS.formOf ? GS.formOf(id, seed) : null;
const formsFor = id => (GS.formsFor && GS.formsFor(id)) || [];
const foundForm = (id, form) => !!((S().forms || {})[id] || {})[form];
const stoneName = (g, form) => form ? g.name + ' ' + form.name : g.name;
const formCount = id => { const all = formsFor(id); return all.length ? '모양 ' + all.filter(f => foundForm(id, f.id)).length + '/' + all.length : ''; };
const NATURAL_LINE = '천연 모양은 가끔 나오고 값을 두 배로 쳐요';

/* ───────── 도감 ───────── */
const seen = id => !!((S().codexSeen || {})[id] || (S().sorted || {})[id]);
let dexKey = null, dexFilter = '전체', dexForms = [];
const familyOf = g => g.family || '그 밖';
const DEX_HINT = '선반을 완판하면 새 크리스탈이 들어와요';
function updateDex() {
  const key = GS.GEMS.map(g => seen(g.id) ? 1 : 0).join('');
  if (key === dexKey) { for (const x of dexForms) setText(x.e, formCount(x.id)); return; }
  dexKey = key; dexForms = [];
  const p = pages.dex; p.textContent = '';
  const n = GS.GEMS.filter(g => seen(g.id)).length;
  const m = meter('크리스탈 도감'); setText(m.v, n + ' / ' + GS.GEMS.length); setScale(m.fill, n / GS.GEMS.length);
  m.m.classList.add('dex-head');
  p.append(m.m, el('p', 'note', DEX_HINT));

  const fams = [...new Set(GS.GEMS.map(familyOf))];
  fams.sort((a, b) => (a === '그 밖') - (b === '그 밖'));
  if (!fams.includes(dexFilter)) dexFilter = '전체';
  const chips = el('div', 'chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', '갈래로 보기');
  const grid = el('div', 'grid'), cells = [];
  const apply = () => {
    for (const b of chips.children) b.setAttribute('aria-pressed', b._f === dexFilter);
    for (const x of cells) x.c.hidden = dexFilter !== '전체' && x.f !== dexFilter;
  };
  if (fams.length > 1) {
    for (const f of ['전체', ...fams]) {
      const b = btn('chip', f); b._f = f;
      b.addEventListener('click', () => { dexFilter = f; apply(); });
      chips.appendChild(b);
    }
    p.appendChild(chips);
  }
  for (const g of GS.GEMS) {
    const known = seen(g.id);
    const c = btn('cell' + (known ? '' : ' unknown'));
    c.append(slotFor(g.id, 64), el('span', 'label', known ? g.name : '아직 몰라요'));
    if (known && GS.formsFor) {
      const e = el('span', 'forms num'); setText(e, formCount(g.id)); c.appendChild(e);
      dexForms.push({ id: g.id, e });
    }
    c.addEventListener('click', () => {
      if (known) openGem(g);
      else toast('아직 만나지 못한 크리스탈이에요', { sub: g.stage > (S().stage || 0) && GS.STAGES[g.stage] ? GS.STAGES[g.stage].name + '부터 들어올 수 있어요' : DEX_HINT });
    });
    cells.push({ c, f: familyOf(g) });
    grid.appendChild(c);
  }
  p.appendChild(grid);
  apply();
}

function formulaNode(str) {
  const f = document.createDocumentFragment();
  const re = /(\d\+|\d-(?![A-Za-z(])|\d+(?:\.\d+)?)/g;
  let last = 0, m;
  str = String(str || '');
  while ((m = re.exec(str))) {
    f.append(str.slice(last, m.index));
    const prev = str[m.index - 1] || '';
    if (/[+-]$/.test(m[0])) f.appendChild(el('sup', null, m[0]));
    else if (/[A-Za-z)\]]/.test(prev)) f.appendChild(el('sub', null, m[0]));
    else f.append(m[0]);
    last = m.index + m[0].length;
  }
  f.append(str.slice(last));
  return f;
}
function hardness(text, value) {
  const nums = (String(value != null ? value : text).match(/\d+(\.\d+)?/g) || []).map(Number).slice(0, 2);
  const h = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
  const d = el('div', 'hard'); d.setAttribute('role', 'img'); d.setAttribute('aria-label', '모스 굳기 10 중 ' + text);
  for (let i = 1; i <= 10; i++) d.appendChild(el('i', h >= i ? 'on' : h >= i - .5 ? 'half' : ''));
  d.appendChild(el('span', 'num', String(text)));
  return d;
}
const newSeed = () => (Math.random() * 4294967296) >>> 0;
function view3d(body, gemId, seed) {
  const wrap = el('div', 'view3d'), cv = el('canvas');
  cv.setAttribute('aria-label', gemOf(gemId).name + ' 3D 모습. 끌어서 돌려 보세요.');
  const cap = el('p', 'v-name');
  wrap.append(cv, cap); body.appendChild(wrap);
  let cur = seed;
  const label = () => { const f = formOf(gemId, cur); setHidden(cap, !f); if (f) setText(cap, stoneName(gemOf(gemId), f)); };
  const open = s => { cur = s; label(); if (GS.Inspect) GS.Inspect.open(cv, gemId, s); };
  label();
  requestAnimationFrame(() => { if (cv.isConnected) open(cur); });
  return open;
}
function fact(dl, k, v) {
  if (v == null || v === '') return;
  const dd = el('dd');
  if (v instanceof Node) { if (v.nodeType === 11) dd.className = 'formula'; dd.appendChild(v); } else dd.textContent = v;
  dl.append(el('dt', null, k), dd);
}
function openGem(g) {
  openModal({ title: g.name, build(body) {
    const info = (GS.CODEX || {})[g.id] || {};
    const forms = formsFor(g.id), first = forms.find(f => foundForm(g.id, f.id));
    const seed0 = first && GS.seedWithForm ? GS.seedWithForm(g.id, first.id) : 1;
    const open = view3d(body, g.id, seed0);
    const chips = el('div', 'fchips'), desc = el('p', 'sub f-desc');
    const select = id => {
      for (const c of chips.children) if (c._id != null) c.setAttribute('aria-pressed', c._id === id);
      const f = forms.find(x => x.id === id);
      setText(desc, f && foundForm(g.id, f.id) ? f.desc : '아직 정리해 본 적 없는 모양이에요');
    };
    const show = seed => { open(seed); const f = formOf(g.id, seed); if (f) select(f.id); };
    const other = btn('big-btn plain', '다른 원석 보기'); other.style.margin = '0 0 14px';
    other.addEventListener('click', () => { show(newSeed()); sfx('shiny'); });
    const dl = el('dl', 'facts');
    fact(dl, '영어 이름', info.en);
    fact(dl, '갈래', g.family);
    if (info.formula) fact(dl, '화학식', formulaNode(info.formula));
    if (info.hardness != null || info.hardnessText) fact(dl, '굳기', hardness(info.hardnessText || info.hardness, info.hardness));
    fact(dl, '결정계', info.crystal);
    fact(dl, '자라는 모습', info.habitText);
    fact(dl, '빛깔', info.color);
    fact(dl, '산지', info.origin);
    fact(dl, '의미', info.meaning);
    fact(dl, '이야기', info.note);
    fact(dl, '정리한 수', fmt((S().sorted || {})[g.id] || 0) + '개');
    if (core().price) fact(dl, '한 알 값', fmt(core().price(g.id)));
    body.appendChild(other);
    if (forms.length) {
      for (const f of forms) {
        const known = foundForm(g.id, f.id);
        const c = btn('fchip' + (f.natural ? ' natural' : '') + (known ? '' : ' unknown'));
        c.appendChild(el('span', null, known ? f.name : '?'));
        if (f.natural) { c.appendChild(el('small', null, '천연')); c.title = NATURAL_LINE; }
        if (known) {
          c._id = f.id;
          c.addEventListener('click', () => show(GS.seedWithForm(g.id, f.id)));
        } else {
          c.setAttribute('aria-label', '아직 못 만난 ' + (f.natural ? '천연 ' : '') + '모양');
          c.addEventListener('click', () => setText(desc, '아직 정리해 본 적 없는 모양이에요'));
        }
        chips.appendChild(c);
      }
      const sec = el('section', 'shapes');
      sec.append(el('h3', 'head num', '모양 ' + forms.filter(f => foundForm(g.id, f.id)).length + '/' + forms.length), chips, desc);
      if (forms.some(f => f.natural)) sec.appendChild(el('p', 'sub', NATURAL_LINE));
      body.appendChild(sec);
      const f = formOf(g.id, seed0); if (f) select(f.id);
    }
    body.appendChild(dl);
    return () => GS.Inspect && GS.Inspect.close();
  } });
}

/* ───────── 보석함 ───────── */
let boxKey = null;
const serialOf = seed => { const h = (seed >>> 0).toString(16).toUpperCase().padStart(8, '0'); return 'No. ' + h.slice(0, 4) + '-' + h.slice(4); };
function updateBox() {
  const box = S().box || [];
  const key = box.map(b => b.seed + (b.star ? '*' : '')).join();
  if (key === boxKey) return;
  boxKey = key;
  const p = pages.box; p.textContent = '';
  p.appendChild(el('p', 'note', '빛나는 원석을 정리하면 여기 남아요. 세상에 하나뿐인 돌이에요.'));
  if (!box.length) { p.appendChild(el('div', 'empty', '아직 비어 있어요. 반짝이는 돌을 찾으면 선반에 올려 보세요.')); return; }
  const grid = el('div', 'grid');
  for (const item of box) {
    const g = gemOf(item.gem); if (!g) continue;
    const c = btn('cell');
    const name = stoneName(g, formOf(g.id, item.seed));
    c.append(slotFor(g.id, 64, item.seed), el('span', 'label', name), el('span', 'forms num', (+item.carat).toFixed(1) + '캐럿'));
    if (item.star) c.insertAdjacentHTML('beforeend', UI_ICONS.star.replace('<svg', '<svg class="starred"'));
    c.setAttribute('aria-label', name + ' ' + serialOf(item.seed) + (item.star ? ', 별표' : ''));
    c.addEventListener('click', () => openStone(item));
    grid.appendChild(c);
  }
  p.appendChild(grid);
}
function ratio(label, v, text) {
  const m = meter(label); setText(m.v, text); m.fill.style.transform = 'scaleX(' + Math.max(.03, Math.min(1, v || 0)) + ')'; return m.m;
}
function openStone(item) {
  const g = gemOf(item.gem), form = formOf(g.id, item.seed);
  openModal({ title: stoneName(g, form), build(body) {
    view3d(body, g.id, item.seed);
    if (form) body.appendChild(el('p', 'f-line', form.desc + (form.natural ? '. 천연 모양이라 값을 두 배로 쳐요' : '')));
    const line = el('div', 'serial');
    line.append(el('b', 'num', serialOf(item.seed)), el('span', 'sub', '세상에 하나'));
    const carat = +item.carat || 0;
    const star = btn('big-btn plain');
    const paint = () => { setText(star, item.star ? '별표 풀기' : '별표하기'); star.setAttribute('aria-pressed', !!item.star); };
    paint();
    star.addEventListener('click', () => {
      const i = (S().box || []).indexOf(item);
      if (i >= 0) { core().toggleStar(i); paint(); updatePanel(); }
    });
    const note = el('p', 'sub', '별표한 돌은 사라지지 않아요.'); note.style.marginTop = '10px';
    body.append(line,
      ratio('캐럿', Math.log(carat / .5 + 1) / Math.log(121), carat.toFixed(2)),
      ratio('투명도', item.clarity, Math.round(item.clarity * 100) + '%'),
      ratio('희소도', item.rarity, Math.round(item.rarity * 100) + '%'),
      star, note);
    return () => GS.Inspect && GS.Inspect.close();
  } });
}

/* ───────── 소리 ───────── */
const soundOn = () => S().sound !== false;
const ambOn = () => S().ambience !== false;
function applySound() {
  if (!GS.Audio) return;
  if (GS.Audio.setOn) GS.Audio.setOn(soundOn());
  if (GS.Audio.setAmbienceOn) GS.Audio.setAmbienceOn(ambOn());
}
function setSound(key, on) {
  if (!GS.S) return;
  GS.S[key] = on;
  if (GS.Audio && GS.Audio.unlock) GS.Audio.unlock();
  applySound();
  if (core().save) core().save();
  paintSound();
}
const soundSwitches = [];
function soundToggles() {
  const wrap = el('div', 'sounds');
  for (const [key, name, desc, get] of [['sound', '효과음', '원석 소리. 끄면 모든 소리가 꺼져요', soundOn], ['ambience', '배경 소리', '가게에 흐르는 잔잔한 소리', ambOn]]) {
    const b = btn('toggle'), d = el('span');
    b.setAttribute('role', 'switch');
    d.append(el('b', null, name), el('small', null, desc));
    b.append(d, el('i'));
    b._get = get;
    b.setAttribute('aria-checked', get());
    b.addEventListener('click', () => setSound(key, !get()));
    wrap.appendChild(b);
    soundSwitches.push(b);
  }
  return wrap;
}
function paintSound() {
  const on = soundOn(), b = $('#btn-sound');
  b.innerHTML = on ? UI_ICONS.soundOn : UI_ICONS.soundOff;
  b.setAttribute('aria-label', on ? '소리 모두 끄기' : '소리 켜기');
  for (let i = soundSwitches.length - 1; i >= 0; i--) {
    const s = soundSwitches[i];
    if (!s.isConnected && i < soundSwitches.length - 4) soundSwitches.splice(i, 1);
    else s.setAttribute('aria-checked', s._get());
  }
}
function toggleAll() { setSound('sound', !soundOn()); }
function openMenu() {
  openModal({ title: '가게 안내', build(body) {
    const dl = el('dl', 'facts');
    fact(dl, '담기', '원석을 누른 채 같은 종류를 쓸어 담아요');
    fact(dl, '정리', '같은 종류의 칸에 놓아요. 다른 칸에 놓은 원석은 작업대로 튕겨 나와요');
    fact(dl, '완판', '한 칸이 가득 차면 통째로 팔리고 보너스를 받아요');
    fact(dl, '말끔', '탁자를 다 비우면 보너스가 있어요');
    const go = btn('big-btn', '가게로 돌아가기'); go.dataset.focus = '1'; go.addEventListener('click', closeModal);
    const rec = btn('big-btn plain', '기록 보기'); rec.addEventListener('click', () => { closeModal(); selectTab('log'); });
    const sounds = soundToggles(); sounds.style.marginTop = '14px';
    body.append(dl, sounds, go, rec);
  } });
}

/* ───────── 기록 ───────── */
let logKey = null, logRefs = null, resetArmed = false;
function progressOf(t) {
  const s = S(); if (!t) return null;
  if (core().progress) return core().progress(t);
  return typeof s[t.kind] === 'number' ? s[t.kind] : null;
}
const STATS = [
  ['지금까지 번 돈', s => fmt(s.totalEarned || 0)],
  ['정리한 원석', () => fmt(totalSorted()) + '개'],
  ['말끔하게 비운 횟수', s => fmt(s.clears || 0) + '번'],
  ['최고 연속', s => fmt(s.bestStreak || 0) + '번'],
  ['가득 채운 선반', s => fmt(s.fulls || 0) + '칸'],
  ['한 손에 가장 많이', s => fmt(s.bestHand || 0) + '개'],
  ['단골 주문', s => fmt(s.ordersDone || 0) + '번'],
  ['깨뜨린 지오드', s => fmt(s.geodes || 0) + '개'],
  ['빛나는 원석', s => fmt(s.shinies || 0) + '개'],
  ['골든타임', s => fmt(s.golds || 0) + '번'],
  ['새 광맥 계약', s => fmt(s.runs || 0) + '번'],
  ['가게 연 시간', s => { const m = Math.floor((s.playSec || 0) / 60); return m >= 60 ? Math.floor(m / 60) + '시간 ' + (m % 60) + '분' : m + '분'; }],
];
function buildLog() {
  const p = pages.log; p.textContent = ''; resetArmed = false;
  const list = GS.ACHIEVEMENTS || [], done = S().ach || {};
  p.appendChild(el('h3', 'head', '소리'));
  p.appendChild(soundToggles());
  p.appendChild(el('h3', 'head num', '업적 ' + list.filter(a => done[a.id]).length + ' / ' + list.length));
  const achs = [];
  list.slice().sort((a, b) => !!done[a.id] - !!done[b.id]).forEach(a => {
    const row = el('div', 'ach' + (done[a.id] ? ' done' : ''));
    row.innerHTML = UI_ICONS.medal;
    const d = el('div');
    d.append(el('div', 't', a.name), el('div', 'd', a.desc));
    if (!done[a.id] && a.test && a.test.n > 1 && progressOf(a.test) != null) {
      const bar = el('span', 'bar'), fill = el('i'); bar.appendChild(fill); d.appendChild(bar);
      achs.push({ a, fill });
    } else if (done[a.id]) d.appendChild(el('div', 'd', '달성했어요'));
    row.appendChild(d); p.appendChild(row);
  });
  p.appendChild(el('h3', 'head', '가게 기록'));
  const dl = el('dl', 'stats');
  const stats = STATS.map(([k, f]) => { const dd = el('dd', 'num'); dl.append(el('dt', null, k), dd); return { dd, f }; });
  p.appendChild(dl);
  const reset = btn('big-btn plain', '처음부터 다시 하기');
  const ask = el('div', 'card'); ask.hidden = true; ask.style.marginTop = '12px';
  const yes = btn('big-btn danger', '모두 지우기'), no = btn('big-btn plain', '그만두기');
  ask.append(el('p', null, '정말 지울까요? 가게, 보석함, 업적이 모두 사라지고 되돌릴 수 없어요.'), no, yes);
  reset.addEventListener('click', () => { resetArmed = true; ask.hidden = false; reset.hidden = true; no.focus(); ask.scrollIntoView({ block: 'nearest' }); });
  no.addEventListener('click', () => { resetArmed = false; ask.hidden = true; reset.hidden = false; reset.focus(); });
  yes.addEventListener('click', () => { if (!resetArmed) return; core().reset(); refreshAll(); });
  p.append(reset, ask);
  logRefs = { achs, stats };
}
function updateLog() {
  const key = Object.keys(S().ach || {}).length + '|' + (GS.ACHIEVEMENTS || []).length + '|' + (S().runs || 0);
  if (key !== logKey) { logKey = key; buildLog(); }
  for (const x of logRefs.achs) setScale(x.fill, progressOf(x.a.test) / x.a.test.n);
  for (const x of logRefs.stats) setText(x.dd, x.f(S()));
}

const UPDATERS = { shop: updateShop, grow: updateGrow, dex: updateDex, box: updateBox, log: updateLog };
function updatePanel() {
  if (!GS.S || !strip) return;
  updateStrip();
  UPDATERS[tab]();
  const info = nextInfo();
  setHidden(tabBtns.grow._dot, !(info && info.ok) || tab === 'grow');
}
function refreshAll() {
  shopKey = growKey = dexKey = boxKey = logKey = null;
  lastStage = S().stage || 0;
  moneyShown = S().money || 0;
  applySound();
  paintSound();
  updatePanel();
}

/* ───────── 복귀, 확장 축하 ───────── */
let offlineShown = false;
function welcomeBack() {
  const o = core().offline;
  if (offlineShown || !o || !(o.gain > 0)) return;
  offlineShown = true;
  openModal({ title: '어서 오세요, 사장님', build(body) {
    const m = Math.max(1, Math.round(o.sec / 60));
    body.appendChild(el('p', null, (m >= 60 ? Math.floor(m / 60) + '시간 ' + (m % 60) + '분' : m + '분') + ' 동안 가게가 이만큼 벌었어요.'));
    body.appendChild(el('div', 'gain num', '+' + fmt(o.gain)));
    const ok = btn('big-btn', '받기'); ok.dataset.focus = '1'; ok.addEventListener('click', closeModal);
    body.appendChild(ok);
    return () => { if (core().claimOffline) core().claimOffline(); sfx('coin'); };
  } });
}
let lastStage = 0;
function onStage(d) {
  const i = d && typeof d.stage === 'number' ? d.stage : S().stage;
  const up = i > lastStage;
  lastStage = i;
  updatePanel();
  if (!up || (d && d.quiet) || !GS.STAGES[i]) return;
  const st = GS.STAGES[i];
  openModal({ title: st.name, celebrate: true, build(body) {
    body.append(el('p', null, '가게를 넓혔어요'), el('h2', null, st.name), el('p', null, st.line));
    const fresh = GS.GEMS.filter(g => g.stage === i);
    const gems = silRow(fresh, 72, true);
    const ul = el('ul');
    const li = (ic, text) => { const x = el('li'); x.innerHTML = ic; x.appendChild(el('span', null, text)); ul.appendChild(x); };
    li(UI_ICONS.medal, st.unlock + ', 수입 ×' + st.mult);
    li(icon('shelf'), '새 선반 ' + shelfCount(fresh) + '칸, 새 크리스탈 ' + fresh.length + '종');
    GS.UPGRADES.filter(u => u.stage === i).forEach(u => li(icon(u.icon), u.name + ': ' + u.desc));
    const go = btn('big-btn', '눌러서 계속하기'); go.dataset.focus = '1';
    body.append(gems, ul, go);
  } });
}

/* ───────── 주문 ───────── */
let orderRef = null, orderObj = null;
function updateOrder() {
  const o = core().order, box = $('#order');
  if (!o) { setHidden(box, true); orderObj = null; return; }
  const g = gemOf(o.gem), cust = (GS.CUSTOMERS || [])[o.cust] || { name: '손님', kind: 0 };
  if (orderObj !== o) {
    orderObj = o;
    box.textContent = '';
    const top = el('div', 'o-top'), face = el('div', 'portrait'), txt = el('div');
    face.innerHTML = portrait((((cust.kind != null ? cust.kind : o.cust || 0) % 6) + 6) % 6);
    const ask = typeof o.ask === 'string' ? o.ask : (cust.ask || [])[o.ask || 0] || g.name + ' 주세요';
    txt.append(el('div', 'o-name', cust.name), el('div', 'o-ask', ask.replace(/\{gem\}/g, g.name).replace(/\{n\}/g, o.need)));
    top.append(face, txt);
    const mid = el('div', 'o-mid'), gem = el('span', 'o-gem'), count = el('span', 'o-count num'), reward = el('span', 'o-reward num');
    paintSlot(gem, g.id, 30, 1);
    mid.append(gem, el('span', 'o-gname', g.name), count, reward);
    const prog = el('span', 'bar'), pi = el('i'), time = el('span', 'bar time'), ti = el('i');
    prog.appendChild(pi); time.appendChild(ti);
    box.append(top, mid, prog, time);
    orderRef = { count, reward, pi, ti, time };
    setHidden(box, false);
  }
  const r = orderRef;
  setText(r.count, Math.min(o.have, o.need) + '/' + o.need);
  setText(r.reward, '+' + fmt(o.reward));
  setScale(r.pi, o.have / o.need);
  setScale(r.ti, o.total ? o.left / o.total : 1);
  setCls(r.time, 'low', o.total && o.left / o.total < .25);
}

/* ───────── 매 프레임 ───────── */
let refs = null, moneyShown = 0, slowT = 1, fastT = 1, dirty = true, batch = 0;
function pileCount(p) { return typeof p === 'number' ? p : p ? p.length || p.size || 0 : 0; }
function frame(dt) {
  if (!refs || !GS.S) return;
  dt = Math.min(dt > 1 ? dt / 1000 : dt || .016, .1);
  const money = GS.S.money || 0;
  moneyShown += (money - moneyShown) * Math.min(1, dt * 10);
  if (Math.abs(money - moneyShown) < Math.max(1, money * .001)) moneyShown = money;
  setText(refs.money, fmt(Math.floor(moneyShown)));
  flushIcons(3);

  fastT += dt; slowT += dt;
  if (fastT >= .08) {
    fastT = 0;
    const game = GS.Game || {};
    const tr = game.truck || 0;
    setScale(refs.pourFill, tr);
    setCls(refs.pour, 'ready', tr >= 1);
    setAttr(refs.pour, 'aria-disabled', tr < 1);

    const left = pileCount(game.pile);
    setHidden(refs.tidy, !left);
    if (left) {
      // game.tidy가 없으면 이번 배송에서 가장 많았던 수를 기준으로
      batch = Math.max(batch, left);
      setScale(refs.tidyFill, typeof game.tidy === 'number' ? game.tidy : 1 - left / batch);
      setText(refs.tidyLabel, '남은 원석 ' + left);
    } else batch = 0;

    const goldOn = (GS.S.stage || 0) >= 3;
    setHidden(refs.gold, !goldOn);
    if (goldOn) {
      const t = game.goldLeft || 0, g = game.goldGauge || 0;
      setCls(refs.gold, 'on', t > 0);
      setCls(refs.gold, 'ready', t <= 0 && g >= 1);
      setScale(refs.goldFill, t > 0 ? 1 : g);
      setText(refs.goldLabel, t > 0 ? Math.ceil(t) + '초' : '골든타임');
      setAttr(refs.gold, 'aria-disabled', t > 0 || g < 1);
    }
  }
  if (slowT >= .2 || dirty) {
    slowT = 0; dirty = false;
    setText(refs.rate, '초당 ' + fmt(core().rate ? core().rate() : 0));
    updateOrder();
    updatePanel();
    const h = currentHint(performance.now() / 1000);
    setHidden(refs.hint, !h);
    if (h) setText(refs.hint, h);
    welcomeBack();
  }
}

/* ───────── 시작 ───────── */
function init() {
  refs = {
    money: $('#money'), rate: $('#rate'), hint: $('#hint'),
    tidy: $('#tidy'), tidyFill: $('#tidy .bar i'), tidyLabel: $('#tidy .tidy-label'),
    pour: $('#btn-pour'), pourFill: $('#btn-pour .fill'),
    gold: $('#btn-gold'), goldFill: $('#btn-gold .fill'), goldLabel: $('#btn-gold .gold-label'),
  };
  $('#coin').innerHTML = UI_ICONS.coin;
  $('#btn-menu').innerHTML = UI_ICONS.menu;
  $('.pour-ico').innerHTML = icon('crate');
  $('.gold-ico').innerHTML = icon('sun');
  lastStage = S().stage || 0;
  moneyShown = S().money || 0;
  buildStrip();
  buildTabs();
  paintSound();
  applySound();
  if (GS.Game) GS.Game.paused = false;

  const unlock = () => { if (GS.Audio && GS.Audio.unlock) GS.Audio.unlock(); };
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
  document.addEventListener('keydown', onKey);
  window.addEventListener('pointerup', stopHold);
  window.addEventListener('blur', stopHold);
  $('#btn-sound').addEventListener('click', toggleAll);
  $('#btn-menu').addEventListener('click', openMenu);
  refs.pour.addEventListener('click', () => { if (!(GS.Game && GS.Game.pour())) sfx('deny'); });
  refs.gold.addEventListener('click', () => { if (GS.Game.goldGauge >= 1 && !(GS.Game.goldLeft > 0)) GS.Game.startGold(); else sfx('deny'); });

  if (GS.on) {
    const later = () => { dirty = true; };
    GS.on('buy', later); GS.on('order', later);
    GS.on('full', () => { if ((S().fulls || 0) <= 1) hint('한 칸이 가득 차서 통째로 팔렸어요. 보너스도 받았어요'); later(); });
    GS.on('clear', d => { showClear(d); later(); });
    GS.on('box', d => {
      later();
      const it = d && d.item; const g = it && gemOf(it.gem);
      if (!g) return;
      if (tab !== 'box') tabBtns.box._dot.hidden = false;
      toast('보석함에 담았어요', { gem: g.id, seed: it.seed, sub: stoneName(g, formOf(g.id, it.seed)) + ' ' + (+it.carat).toFixed(1) + '캐럿' });
    });
    GS.on('stage', onStage);
    GS.on('prestige', () => { refreshAll(); toast('새 광맥에서 다시 시작해요', { icon: 'star' }); });
    GS.on('load', refreshAll);
    GS.on('ach', d => { const a = d && (d.a || d); if (a && a.name) toast(a.name, { icon: 'medal', sub: '업적을 달성했어요' }); later(); });
    GS.on('newgem', d => {
      const g = d && gemOf(d.gem); if (!g) return;
      if (tab !== 'dex') tabBtns.dex._dot.hidden = false;
      toast('새 크리스탈: ' + g.name, { gem: g.id, sub: '도감에 적어 뒀어요' }); later();
    });
    GS.on('swap', d => {
      const to = d && gemOf(d.to), from = d && gemOf(d.from); if (!to) return;
      toast('선반에 새 손님: ' + to.name, { gem: to.id, sub: from ? from.name + ' 자리에 들어왔어요' : '새 크리스탈이 들어왔어요' });
      later();
    });
    GS.on('orderDone', d => {
      const o = d && d.order; const cust = o && (GS.CUSTOMERS || [])[o.cust];
      const th = cust && cust.thanks && cust.thanks.length ? cust.thanks[Math.floor(Math.random() * cust.thanks.length)] : '고마워요!';
      toast(th, { icon: 'star', sub: (cust ? cust.name + ', ' : '') + '+' + fmt(d.gain || 0) });
      later();
    });
  }
}

GS.UI = { init, frame, toast, hint };
})();
