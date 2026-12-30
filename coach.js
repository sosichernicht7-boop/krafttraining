/* Trainingslogik ohne Oberfläche: verfügbare Gewichte, Steigerung, Zusammenstellung. */
const Coach = (() => {
  const FOCUS = {
    full: { n: 'Ganzkörper', ex: 'pushup', at: 'a', sl: ['squat', 'push_h', 'pull_v', 'hinge', 'push_v', 'pull_h', 'core', 'lunge', 'biceps', 'triceps', 'calf', 'backext'] },
    legs: { n: 'Beine', ex: 'lunge', at: 'b', sl: ['squat', 'hinge', 'lunge', 'glute', 'calf', 'squat', 'hinge', 'lunge', 'glute'] },
    arms: { n: 'Arme & Schultern', ex: 'dbohp', at: 'a', sl: ['push_v', 'biceps', 'triceps', 'sidedelt', 'reardelt', 'biceps', 'triceps', 'push_v'] },
    back: { n: 'Rücken & Wirbelsäule', ex: 'pullup', at: 'b', sl: ['pull_h', 'pull_v', 'backext', 'scap', 'pull_h', 'hinge', 'reardelt', 'backext', 'mob', 'scap'] },
    chest: { n: 'Brust', ex: 'bench', at: 'a', sl: ['push_h', 'push_h', 'push_h', 'triceps', 'push_h', 'push_h'] },
    abs: { n: 'Bauch', ex: 'hangraise', at: 'b', sl: ['core', 'core', 'core', 'core', 'core', 'backext'] }
  };
  const PART = { squat: 'legs', hinge: 'legs', lunge: 'legs', glute: 'legs', calf: 'legs', push_h: 'chest', push_v: 'arms', biceps: 'arms', triceps: 'arms', sidedelt: 'arms', reardelt: 'arms', pull_v: 'back', pull_h: 'back', scap: 'back', backext: 'back', mob: 'back', core: 'abs' };
  const EQ = { db: 'Kurzhanteln', bb: 'Langhantel', bench: 'Hantelbank', rack: 'Ablage für die Langhantel', dip: 'Dip-Station', pull: 'Klimmzugstange' };
  const PLATES = [0.5, 1.25, 2.5, 5, 10, 15, 20, 25];
  const defaults = () => ({ u: 0, ready: false, eq: { db: 1, bb: 1, bench: 1, dip: 1, pull: 1, rack: 0 }, bar: 20, dbMode: 'adj', handle: 2, fixed: '2 4 6 8 10 12', plates: { 0.5: 0, 1.25: 8, 2.5: 8, 5: 8, 10: 4, 15: 0, 20: 0, 25: 0 }, starts: {}, levels: { pushup: null, pullup: null, dips: null, plank: null }, goal: 'muscle', rest: 1, off: {}, sound: 1 });
  const num = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : null; };
  const kg = w => String(Math.round(w * 100) / 100).replace('.', ',');

  // alle Summen, die sich mit n(Scheibe) Stück auflegen lassen -> { Summe: [Scheiben] }
  let memo = {};
  function sums(plates, div) {
    const key = JSON.stringify(plates) + div; if (memo[key]) return memo[key];
    let m = new Map([[0, []]]);
    for (const p of [...PLATES].reverse()) {
      const c = Math.floor((plates[p] || 0) / div), nx = new Map(m);
      for (const [s, l] of m) for (let i = 1; i <= c; i++) { const t = Math.round((s + p * i) * 100) / 100; if (t <= 150 && (!nx.has(t) || nx.get(t).length > l.length + i)) nx.set(t, [...l, ...Array(i).fill(p)]); }
      m = nx;
    }
    return memo[key] = m;
  }
  function loads(P, ex) {
    if (ex.ld === 'bb') return [...sums(P.plates, 2).keys()].map(s => P.bar + 2 * s).sort((a, b) => a - b);
    if (ex.ld === 'db1' || ex.ld === 'db2') {
      if (P.dbMode === 'fix') { const l = P.fixed.split(/[\s;]+|,\s+/).map(num).filter(x => x > 0).sort((a, b) => a - b); return l.length ? l : [2]; }
      return [...sums(P.plates, ex.ld === 'db2' ? 4 : 2).keys()].map(s => P.handle + 2 * s).sort((a, b) => a - b);
    }
    if (ex.ld === 'add') return [...sums(P.plates, 1).keys()].filter(x => x <= 40).sort((a, b) => a - b);
    return [0];
  }
  function perSide(P, ex, w) {
    if (ex.ld === 'bb') return sums(P.plates, 2).get(Math.round((w - P.bar) / 2 * 100) / 100);
    if ((ex.ld === 'db1' || ex.ld === 'db2') && P.dbMode === 'adj') return sums(P.plates, ex.ld === 'db2' ? 4 : 2).get(Math.round((w - P.handle) / 2 * 100) / 100);
    return null;
  }
  const floorTo = (L, w) => { let r = L[0]; for (const x of L) if (x <= w + .001) r = x; return r; };
  const above = (L, w) => L.find(x => x > w + .001), below = (L, w) => [...L].reverse().find(x => x < w - .001);
  const conv = (w, r, r2) => w * (1 + r / 30) / (1 + r2 / 30);
  const weighted = ex => ex.ld === 'bb' || ex.ld === 'db1' || ex.ld === 'db2';
  function range(P, ex) {
    if (!weighted(ex)) return [ex.lo, ex.hi];
    if (P.goal === 'strength') return ex.iso ? [8, 12] : [4, 6];
    return ex.iso ? [10, 15] : [8, 12];
  }
  // geschätztes 10er-Gewicht aus den eingetragenen Werten derselben Familie
  function estimate(P, ex) {
    const s = P.starts[ex.id]; if (s && s.w > 0) return { w: s.w, own: 1 };
    const known = EX.filter(e => e.fam === ex.fam && P.starts[e.id]?.w > 0).map(e => P.starts[e.id].w / e.r);
    if (known.length) return { w: Math.min(...known) * ex.r * .85, est: 1 };
    return { w: 0, none: 1 };
  }
  const entries = (S, id) => S.flatMap(s => s.items.filter(i => i.id === id && i.sets.length).map(i => ({ ...i, at: s.end }))).sort((a, b) => a.at - b.at);

  function first(P, ex) {
    const [lo, hi] = range(P, ex);
    if (ex.ld === 'time') { const l = P.levels[ex.lv]; return { w: 0, r: l ? Math.max(10, Math.min(hi, Math.round(l * .7 / 5) * 5)) : lo, why: 'Startwert' }; }
    if (!weighted(ex)) { const l = P.levels[ex.lv]; return { w: 0, r: l && !ex.max ? Math.max(1, Math.min(hi, Math.round(l * .7))) : lo, why: l ? 'Aus deinem Jetztstand' : 'Startwert' }; }
    const e = estimate(P, ex), t = Math.round((lo + hi) / 2), L = loads(P, ex), w = e.none ? L[0] : floorTo(L, conv(e.w, 10, t) * 1.04);
    return { w, r: t, why: e.own ? 'Aus deinem Jetztstand' : e.est ? 'Vorsichtig geschätzt aus deinen anderen Gewichten' : 'Noch kein Startgewicht eingetragen, beginn leicht', guess: !e.own };
  }
  // Vorgabe fürs nächste Mal aus dem letzten Eintrag
  function next(P, S, ex, now = Date.now()) {
    const E = entries(S, ex.id), l = E[E.length - 1], st = P.starts[ex.id];
    if (!l || (st && st.at > l.at)) return first(P, ex);
    const [lo, hi] = range(P, ex), L = loads(P, ex), cnt = {};
    for (const s of l.sets) cnt[s.w] = (cnt[s.w] || 0) + 1;
    const w = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || b - a)[0], sets = l.sets.filter(s => s.w === w), n = sets.length;
    const T = l.r, all = sets.every(s => s.r >= T), hard = sets.filter(s => s.f === 'h').length, easy = sets.every(s => s.f === 'e'), minR = Math.min(...sets.map(s => s.r));
    const wt = weighted(ex);
    if (now - l.at > 21 * 864e5) return wt ? { w: floorTo(L, w * .9), r: Math.max(lo, Math.min(hi, T)), why: 'Längere Pause, darum etwas leichter' } : { w: floorTo(L, w), r: Math.max(1, Math.round(T * .8)), why: 'Längere Pause, darum etwas weniger' };
    if (ex.ld === 'time') {
      if (all && hard <= n / 2) return { w: 0, r: Math.min(hi, T + (easy ? 10 : 5)), why: T >= hi ? 'Höchstwert erreicht, halte ihn' : 'Geschafft, darum länger halten' };
      return all ? { w: 0, r: T, why: 'War schwer, gleiche Zeit nochmal' } : { w: 0, r: Math.max(10, Math.min(T, Math.round(minR / 5) * 5)), why: 'Zeit nicht geschafft, darum kürzer' };
    }
    if (!wt) {
      if (all && hard <= n / 2) {
        if (T >= hi) { const a = ex.ld === 'add' && above(L, w); return a ? { w: a, r: Math.max(lo, Math.round(hi * .6)), why: 'Alle Wiederholungen geschafft, jetzt mit Zusatzgewicht' } : { w, r: T, why: 'Höchstwert erreicht, mach sie langsamer' }; }
        return { w, r: Math.min(hi, T + (easy ? 2 : 1)), why: 'Geschafft, darum mehr Wiederholungen' };
      }
      if (all) return { w, r: T, why: 'War schwer, gleiche Vorgabe nochmal' };
      if (minR < T * .6) return w > 0 ? { w: below(L, w) ?? 0, r: T, why: 'Zu schwer, darum weniger Zusatzgewicht' } : { w, r: Math.max(1, Math.round((minR + T) / 2)), why: 'Nicht geschafft, darum weniger' };
      return { w, r: T, why: 'Fast geschafft, gleiche Vorgabe nochmal' };
    }
    if (T < lo || T > hi + 3) { const t = Math.round((lo + hi) / 2); return { w: floorTo(L, conv(w, Math.min(minR, T), t) * .97), r: t, why: 'An dein neues Ziel angepasst' }; }
    if (all && hard <= n / 2) {
      if (T >= hi || easy) {
        let a = above(L, w);
        if (!a) return { w, r: Math.min(20, T + 1), why: 'Mehr Scheiben sind nicht da, darum mehr Wiederholungen' };
        if (easy) a = Math.max(a, floorTo(L, Math.min(w * 1.15, conv(w, minR + 2, T))));
        if (a / w > 1.15 && !(easy && T >= hi) && T < hi + 3) return { w, r: T + (easy ? 2 : 1), why: `Der Sprung auf ${kg(a)} kg ist groß, darum erst mehr Wiederholungen` };
        return { w: a, r: Math.max(lo, Math.min(hi, Math.floor((w * (1 + T / 30) / a - 1) * 30 + .001))), why: easy ? 'War leicht, darum mehr Gewicht' : 'Alle Wiederholungen geschafft, darum mehr Gewicht' };
      }
      return { w, r: T + 1, why: 'Geschafft, darum eine Wiederholung mehr' };
    }
    if (all) return { w, r: T, why: 'War schwer, gleiche Vorgabe nochmal' };
    if (sets.filter(s => s.r < Math.min(lo, T)).length > n / 2 || (n === 1 && minR < lo)) { const b = below(L, w); return b != null ? { w: Math.max(b, floorTo(L, w * .92)), r: Math.max(lo, Math.min(T, hi)), why: 'Zu schwer, darum weniger Gewicht' } : { w, r: lo, why: 'Leichter geht es mit deinen Scheiben nicht' }; }
    return { w, r: T, why: 'Fast geschafft, gleiche Vorgabe nochmal' };
  }

  const usable = (P, ex, eq) => ex.eq.every(q => P.eq[q] && (!eq || eq[q] || (q === 'rack' && eq.bb))) && !P.off[ex.id];
  function fits(P, S, ex) {
    if (!ex.lv || (!ex.min && !ex.max)) return true;
    const best = Math.max(P.levels[ex.lv] || 0, ...entries(S, ex.lv).map(e => Math.max(...e.sets.map(s => s.r))), 0);
    return (!ex.min || best >= ex.min) && (!ex.max || best <= ex.max);
  }
  const hits = (ex, p) => ex.p === p || ex.p2 === p;
  const restFor = (P, ex) => Math.round((weighted(ex) ? (ex.iso ? 60 : P.goal === 'strength' ? 150 : 90) : ex.c ? 75 : ex.p === 'mob' ? 20 : 45) * P.rest / 5) * 5;
  function item(P, S, ex, sets = 3) {
    const x = next(P, S, ex), [lo, hi] = range(P, ex);
    return { id: ex.id, w: x.w, r: x.r, why: x.why, guess: x.guess || false, lo, hi, n: ex.p === 'mob' ? 2 : sets, rest: restFor(P, ex), done: [], warm: [] };
  }
  function secs(it) {
    const ex = EXM[it.id], one = (ex.ld === 'time' ? it.r + 5 : it.r * 3.5) * (ex.side ? 2 : 1);
    return it.n * (one + it.rest + 8) + it.warm.length * 70 + 50;
  }
  function warmSets(P, items) {
    const seen = {};
    for (const it of items) {
      const ex = EXM[it.id]; it.warm = [];
      if (!weighted(ex) || !ex.c || seen[ex.fam]) continue; seen[ex.fam] = 1;
      const L = loads(P, ex);
      for (const [k, r] of [[.5, 8], [.75, 4]]) { const w = floorTo(L, it.w * k); if (w < it.w * .88 && w <= it.w * k + .01 && !it.warm.some(q => q.w === w)) it.warm.push({ w, r, d: 0 }); }
    }
    return items;
  }
  function pick(P, S, p, eq, used, rnd = Math.random) {
    let c = EX.filter(e => hits(e, p) && usable(P, e, eq) && fits(P, S, e) && !used.has(e.id));
    if (!c.length) return null;
    const recent = [...S].sort((a, b) => b.end - a.end).slice(0, 6), age = e => { const i = recent.findIndex(s => s.items.some(q => q.id === e.id)); return i < 0 ? 6 : i; };
    // zuletzt Trainiertes seltener, Übungen mit Gewicht etwas öfter
    const sc = c.map(e => ({ e, s: (1 + age(e) * 1.4) * (e.p === p ? 1 : .35) * (weighted(e) || e.ld === 'add' ? 1.5 : 1) * (.45 + rnd()) }));
    return sc.sort((a, b) => b.s - a.s)[0].e;
  }
  function plan(P, S, { focus, min, eq }) {
    const lists = focus.map(f => FOCUS[f].sl), slots = [], used = new Set(), items = [], budget = min * 60 - 600;
    for (let i = 0; i < 12; i++) for (const l of lists) if (l[i]) slots.push(l[i]);
    let t = 0; const cap = Math.max(3, Math.round(min / 7.5));
    for (const p of slots) {
      if (items.length >= cap) break;
      const ex = pick(P, S, p, eq, used); if (!ex) continue;
      const it = item(P, S, ex), d = secs(it) + (weighted(ex) && ex.c && !items.some(q => EXM[q.id].fam === ex.fam) ? 130 : 0);
      if (items.length >= Math.max(2, lists.length) && t + d > budget + 90) continue;
      used.add(ex.id); items.push(it); t += d;
    }
    for (const it of items) if (t + secs(it) / it.n < budget && it.n === 3) { t += secs(it) / 3; it.n = 4; }
    const rank = i => { const e = EXM[i.id]; return e.p === 'core' || e.p === 'mob' || e.p === 'calf' ? 2 : e.c ? 0 : 1; };
    items.sort((a, b) => rank(a) - rank(b)); // schwere Übungen zuerst, Rumpf zuletzt
    return { focus, min, eq, items: warmSets(P, items), warm: routine('warm', focus, S), cool: routine('cool', focus, S) };
  }
  const moveSec = x => x.hold ? (x.side ? 50 : 40) : x.all ? 60 : 40;
  // rund 5 Minuten, reihum aus den gewählten Bereichen
  function routine(kind, focus, S = []) {
    const areas = focus.includes('full') ? ['legs', 'chest', 'back', 'arms', 'abs'] : [...focus], out = [], last = [...S].sort((a, b) => b.end - a.end)[0]?.[kind] || [];
    const pool = MOB[kind].map(x => ({ x, k: Math.random() + (last.includes(x.id) ? .6 : 0) })).sort((a, b) => a.k - b.k).map(q => q.x);
    let t = 0; if (kind === 'warm') { out.push('w_march'); t = 60; }
    for (let i = 0, miss = 0; t + 5 * out.length < 272 && miss < areas.length; i++) {
      const a = areas[i % areas.length], x = pool.find(q => q.g.includes(a) && !out.includes(q.id));
      if (!x) { miss++; continue; } miss = 0; out.push(x.id); t += moveSec(x);
    }
    for (const x of pool) { if (t + 5 * out.length >= 272) break; if (!out.includes(x.id)) { out.push(x.id); t += moveSec(x); } }
    return out;
  }
  const routineSecs = ids => ids.reduce((s, i) => s + moveSec(MOB.by[i]) + 5, 0);
  function alts(P, S, id, eq, used) {
    const ex = EXM[id], c = EX.filter(e => e.id !== id && !used.has(e.id) && usable(P, e, eq) && fits(P, S, e));
    const same = c.filter(e => hits(e, ex.p) || (ex.p2 && hits(e, ex.p2))), part = c.filter(e => !same.includes(e) && PART[e.p] === PART[ex.p]);
    return [...same, ...part].slice(0, 8);
  }
  return { FOCUS, PART, EQ, PLATES, defaults, num, kg, loads, perSide, floorTo, above, below, weighted, range, estimate, entries, next, item, secs, warmSets, plan, routine, routineSecs, moveSec, alts, usable, pick, restFor };
})();
