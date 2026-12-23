// 상태와 경제. 화면(DOM)을 전혀 모르므로 node에서도 돌아간다(dev/sim.mjs).
window.GS = window.GS || {};
{
  const KEY = 'gemshop.v1';
  const fresh = () => ({
    v: 1, salt: (Math.random() * 2 ** 32) >>> 0, serial: 0,
    money: 0, runEarned: 0, totalEarned: 0, stage: 0, up: {}, shelves: {}, sorted: {},
    fulls: 0, stageFulls: 0, ordersDone: 0, geodes: 0, golds: 0, shinies: 0, bestHand: 0,
    clears: 0, streak: 0, bestStreak: 0,
    stardust: 0, stardustTotal: 0, perks: {}, runs: 0, ach: {}, codexSeen: {}, box: [], lineup: [], sold: {}, forms: {},
    sound: true, ambience: true, playSec: 0, rate: 0, savedAt: 0, gold: 0,
  });
  GS.S = fresh();

  const ev = {};
  GS.on = (n, f) => { (ev[n] ||= []).push(f); };
  GS.emit = (n, d) => { for (const f of ev[n] || []) f(d); };

  const UNITS = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정'];
  GS.fmt = n => {
    if (!isFinite(n)) return '셀 수 없음';
    if (n < 1e4) return n < 10 && n % 1 > 0.05 ? n.toFixed(1) : Math.floor(n + 1e-6).toLocaleString('ko-KR');
    let i = 0;
    while (n >= 1e4 && i < UNITS.length - 1) { n /= 1e4; i++; }
    const s = n >= 1000 ? Math.floor(n).toLocaleString('ko-KR') : n >= 100 ? Math.floor(n) : (Math.floor(n * 10) / 10).toFixed(1).replace('.0', '');
    return s + UNITS[i];
  };

  const S = () => GS.S, lv = id => S().up[id] || 0, pk = id => S().perks[id] || 0;
  const HAND = [4, 6, 8, 11, 14, 18, 23, 29, 36, 45, 56, 70, 90, 120, 160];
  const calc = {
    hand: l => HAND[Math.min(l, 14)] + 6 * pk('p_hand'),
    reach: l => 1.05 + 0.15 * l,
    cargo: l => Math.round(16 * 1.19 ** l * (1 + 0.25 * pk('p_cargo'))),
    polish: l => 1.17 ** l,
    truck: l => 9 * 0.87 ** l,
    shelf: l => 8 + 2 * l,
    shiny: l => 0.01 + 0.006 * l + 0.02 * pk('p_shiny'),
    mole: l => l + pk('p_mole'),
    boots: l => 1 + 0.2 * l,
    regular: l => 1 + 0.35 * l,
    geode: l => 10 + 3 * l,
    taste: l => l,
    gold: l => 10 + l,
  };
  const EFF = {
    hand: v => v + '개', cargo: v => v + '개', polish: v => '×' + (v < 100 ? v.toFixed(1) : GS.fmt(v)),
    reach: v => Math.round(v * 30) + 'cm', truck: v => v.toFixed(1) + '초', shelf: v => v + '칸',
    shiny: v => (v * 100).toFixed(1) + '%', mole: v => v + '마리', boots: v => '×' + v.toFixed(1),
    regular: v => '×' + v.toFixed(1), geode: v => v + '알', taste: v => '+' + v * 12 + '%', gold: v => v + '초',
  };

  let recent = [], clock = 0, orderWait = 12;
  const C = GS.core = {
    order: null, offline: null,
    stat: new Proxy({}, { get: (_, k) => calc[k] ? calc[k](lv(k)) : undefined }),
    effect: (id, l) => EFF[id](calc[id](l)),
    maxed: id => lv(id) >= GS.UP[id].max,
    cost: id => Math.round(GS.UP[id].base * GS.UP[id].grow ** lv(id)),
    canBuy: id => !C.maxed(id) && S().money >= C.cost(id) && GS.UP[id].stage <= S().stage,
    buy(id) {
      if (!C.canBuy(id)) return false;
      S().money -= C.cost(id); S().up[id] = lv(id) + 1;
      GS.emit('buy', { id }); GS.emit('money'); return true;
    },
    visibleUpgrades: () => GS.UPGRADES.filter(u => u.stage <= S().stage),
    // 지금 선반에 놓인 크리스탈들(등급마다 하나)
    unlockedGems() {
      const l = S().lineup, n = GS.STAGE_TIERS[S().stage];
      for (let t = 0; t < n; t++) if (!GS.GEM[l[t]] || GS.GEM[l[t]].tier !== t) l[t] = C.nextSpecies(t);
      return l.slice(0, n).map(id => GS.GEM[id]);
    },
    nextSpecies(t) { // 아직 못 본 크리스탈부터
      const cur = S().lineup[t], a = GS.GEMS.filter(g => g.tier === t && g.id !== cur), b = a.filter(g => !S().codexSeen[g.id]), p = b.length ? b : a;
      return p[Math.floor(Math.random() * p.length)].id;
    },
    // 완판된 칸에 새 크리스탈 들이기. 작업대가 비어 있을 때만 부른다. 남아 있던 돌은 덤으로 함께 팔린다.
    restock() {
      const s = S(), out = [];
      for (const k of Object.keys(s.sold)) {
        const t = +k, from = s.lineup[t]; if (!from || C.order?.gem === from) continue; delete s.sold[k];
        const left = s.shelves[t] || 0, gain = left ? C.gain(C.price(from) * left * C.fullBonus()) : 0; s.shelves[t] = 0;
        s.lineup[t] = C.nextSpecies(t); out.push({ tier: t, from, to: s.lineup[t], gain, left });
      }
      out.forEach(x => GS.emit('swap', x)); return out;
    },
    achMult: () => 1 + 0.01 * Object.keys(S().ach).length,
    price: id => GS.GEM[id].value * calc.polish(lv('polish')) * GS.STAGES[S().stage].mult
      * (1 + 0.5 * pk('p_value')) * C.achMult() * Math.max(1, calc.cargo(lv('cargo')) / 260),
    crateSize: () => Math.min(260, calc.cargo(lv('cargo'))),
    fullBonus: () => 0.6 + 0.09 * lv('shelf'),
    goldMult: () => S().gold > 0 ? 3 + 0.3 * lv('gold') : 1,
    handMult: n => 1 + 0.04 * Math.min(40, Math.max(0, n - 1)),

    nextSeed() { // 일대일 섞기: 한 저장 안에서 같은 시드가 두 번 나오지 않는다
      let h = (S().serial++ + S().salt) >>> 0;
      h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
      return h >>> 0;
    },
    rollGem() {
      const st = S().stage, t = lv('taste');
      let sum = 0; const w = C.unlockedGems().map((g, i, a) => {
        const d = st - g.stage, k = i - (GS.STAGE_TIERS[g.stage - 1] || 0);
        const v = (d === 0 ? (st ? 0.55 : 1) * (1 + 0.12 * t) : d === 1 ? 1 : d === 2 ? 0.55 : 0.32) * (1 - 0.14 * k);
        sum += v; return [g.id, v];
      });
      let r = Math.random() * sum;
      for (const [id, v] of w) if ((r -= v) <= 0) return id;
      return w[0][0];
    },
    rollShiny: () => Math.random() < calc.shiny(lv('shiny')),

    gain(x) {
      const s = S(); s.money += x; s.runEarned += x; s.totalEarned += x;
      recent.push([clock, x]); GS.emit('money'); return x;
    },
    // 원석 하나가 선반에 놓였다
    place(id, { shiny = false, mult = 1, form } = {}) {
      const s = S(), p = C.price(id) * mult * C.goldMult() * (shiny ? 10 : 1) * (form !== undefined && GS.isNatural(form) && !GS.RAW_ONLY.has(id) ? 2 : 1), out = { gain: C.gain(p) };
      s.sorted[id] = (s.sorted[id] || 0) + 1;
      if (!s.codexSeen[id]) { s.codexSeen[id] = 1; GS.emit('newgem', { gem: id }); }
      if (form !== undefined) (s.forms[id] ||= {})[form] = 1;
      if (shiny) s.shinies++;
      const t = GS.GEM[id].tier; s.shelves[t] = (s.shelves[t] || 0) + 1;
      const cap = calc.shelf(lv('shelf'));
      if (s.shelves[t] >= cap) {
        s.shelves[t] = 0; s.sold[t] = 1; s.fulls++; s.stageFulls++;
        out.full = C.gain(C.price(id) * cap * C.fullBonus() * C.goldMult());
        GS.emit('full', { gem: id, gain: out.full });
      }
      const o = C.order;
      if (o && o.gem === id && ++o.have >= o.need) {
        s.ordersDone++; C.order = null; orderWait = 14 + Math.random() * 12;
        out.order = C.gain(o.reward); GS.emit('orderDone', { order: o, gain: o.reward }); GS.emit('order', null);
      }
      return out;
    },
    // 작업대가 말끔히 비었다. value = 이번에 들여온 원석의 값 합
    clear(value, n) {
      const s = S(); s.clears++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak);
      const gain = C.gain(value * 0.5 * (1 + 0.1 * Math.min(10, s.streak - 1)));
      GS.emit('clear', { gain, streak: s.streak, n }); return gain;
    },
    breakStreak() { S().streak = 0; },
    addBox(item) {
      const b = S().box; b.unshift({ ...item, at: Date.now() });
      if (b.length > 60) { // 별표 없는 것 중 가장 평범한 돌을 내보낸다
        let k = -1; b.forEach((x, i) => { if (i && !x.star && (k < 0 || x.rarity < b[k].rarity)) k = i; });
        b.splice(k < 0 ? 0 : k, 1);
      }
      GS.emit('box', { item });
    },
    toggleStar(i) { const b = S().box[i]; if (b) b.star = !b.star; },

    rate: () => S().rate,
    expandInfo() {
      const n = S().stage + 1, st = GS.STAGES[n]; if (!st) return null;
      return { stage: n, cost: st.cost, fulls: st.fulls, haveFulls: Math.min(S().stageFulls, st.fulls),
        ok: S().money >= st.cost && S().stageFulls >= st.fulls, newGems: GS.GEMS.filter(g => g.stage === n) };
    },
    expand() {
      const e = C.expandInfo(); if (!e || !e.ok) return false;
      S().money -= e.cost; S().stage = e.stage; S().stageFulls = 0; orderWait = 6;
      GS.emit('stage', { stage: e.stage }); GS.emit('money'); C.save(); return true;
    },
    starGain: () => S().stage < 4 ? 0 : Math.floor(5 * (S().runEarned / 6e10) ** 0.4),
    prestige() {
      const g = C.starGain(), s = S(); if (g < 1) return false;
      s.stardust += g; s.stardustTotal += g; s.runs++;
      Object.assign(s, { money: 0, runEarned: 0, stage: pk('p_stage'), up: {}, shelves: {}, sold: {}, lineup: [], stageFulls: 0, streak: 0, rate: 0, gold: 0 });
      recent = []; C.order = null; GS.emit('prestige', { stars: g }); GS.emit('stage', { stage: s.stage, quiet: true }); C.save(); return true;
    },
    perkCost: id => { const p = GS.PERKS.find(p => p.id === id); return p.base + pk(id) * p.step; },
    canPerk: id => pk(id) < GS.PERKS.find(p => p.id === id).max && S().stardust >= C.perkCost(id),
    buyPerk(id) {
      if (!C.canPerk(id)) return false;
      S().stardust -= C.perkCost(id); S().perks[id] = pk(id) + 1; GS.emit('buy', { id }); C.save(); return true;
    },

    tick(dt) {
      const s = S(); clock += dt; s.playSec += dt; if (s.gold > 0) s.gold = Math.max(0, s.gold - dt);
      if (s.stage >= 1) {
        if (C.order) { C.order.left -= dt; if (C.order.left <= 0) { C.order = null; orderWait = 10; GS.emit('order', null); } }
        else if ((orderWait -= dt) <= 0) C.newOrder();
      }
      if ((C._r = (C._r || 0) + dt) > 0.5) {
        C._r = 0; while (recent.length && recent[0][0] < clock - 20) recent.shift();
        s.rate = recent.reduce((a, r) => a + r[1], 0) / Math.min(20, Math.max(4, clock)); C.checkAch();
      }
      if ((C._s = (C._s || 0) + dt) > 10) { C._s = 0; C.save(); }
    },
    newOrder() {
      const gs = C.unlockedGems(), g = gs[Math.floor(Math.random() * gs.length)], list = GS.CUSTOMERS || [];
      const need = Math.max(4, Math.min(40, Math.round(C.crateSize() * 0.22))), cust = Math.floor(Math.random() * list.length);
      const asks = list[cust]?.ask || ['{gem} {n}개 부탁해요'];
      C.order = { gem: g.id, need, have: 0, reward: need * C.price(g.id) * 4 * calc.regular(lv('regular')), left: 120, total: 120, cust,
        ask: asks[Math.floor(Math.random() * asks.length)].replace('{gem}', g.name).replace('{n}', need) };
      GS.emit('order', C.order);
    },
    progress(test) {
      const s = S();
      switch (test.kind) {
        case 'sortedAll': return Object.values(s.sorted).reduce((a, b) => a + b, 0);
        case 'sorted': return s.sorted[test.gem] || 0;
        case 'fulls': return s.fulls; case 'hand': return s.bestHand; case 'earned': return s.totalEarned;
        case 'stage': return s.runs ? 4 : s.stage; case 'orders': return s.ordersDone; case 'geodes': return s.geodes;
        case 'golds': return s.golds; case 'shinies': return s.shinies; case 'runs': return s.runs;
        case 'clears': return s.clears; case 'species': return Object.keys(s.codexSeen).length; case 'streak': return s.bestStreak;
      }
      return 0;
    },
    checkAch() {
      for (const a of GS.ACHIEVEMENTS || []) if (!S().ach[a.id] && C.progress(a.test) >= a.test.n) { S().ach[a.id] = 1; GS.emit('ach', { a }); }
    },

    save() { S().savedAt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S())); } catch {} GS.emit('save'); },
    adopt(data) { // 저장본 받아들이기(없는 값은 새 값으로 채움)
      if (!data || data.v !== 1) return false;
      GS.S = Object.assign(fresh(), JSON.parse(JSON.stringify(data))); GS.S.gold = 0; recent = []; C.order = null; C.offline = null;
      const sec = Math.min(8 * 3600, (Date.now() - GS.S.savedAt) / 1000);
      if (GS.S.savedAt && sec > 90 && calc.mole(lv('mole')) > 0 && GS.S.rate > 0) C.offline = { sec, gain: GS.S.rate * sec * 0.4 };
      return true;
    },
    load() { let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch {} const ok = C.adopt(d); GS.emit('load'); return ok; },
    claimOffline() { if (C.offline) { const g = C.offline.gain; C.offline = null; const s = S(); s.money += g; s.runEarned += g; s.totalEarned += g; GS.emit('money'); } },
    reset() { const { sound, ambience } = S(); GS.S = fresh(); Object.assign(GS.S, { sound, ambience }); recent = []; C.order = null; C.offline = null; GS.emit('load'); GS.emit('stage', { stage: 0, quiet: true }); C.save(); },
  };
}
