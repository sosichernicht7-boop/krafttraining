/* Speicher: sofort im Browser, zusätzlich im privaten Bereich der Artifact-Datenbank. Neuester Stand (u) gewinnt. */
const Store = (() => {
  const KEY = 'kraft-v1', st = { profile: Coach.defaults(), active: null, sessions: {}, dirty: {}, bike: { u: 0, plan: null, hf: {}, done: {} } };
  const N = window.Native; // nur in der Android-App vorhanden
  let db = null, uid = null, remote = 'wait', onchange = () => {}, busy = false, got = { root: false, ses: false }, timer;
  try { const j = JSON.parse((N && N.load()) || localStorage.getItem(KEY)); if (j) { Object.assign(st, j); st.profile = { ...Coach.defaults(), ...j.profile }; } } catch {}
  function local() { try { if (N) return N.save(JSON.stringify(st)); localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch { return false; } }
  const root = () => db.collection('data/users/' + uid), ses = () => db.doc('data/users/' + uid + '/profile').collection('sessions');
  function mark(k) { st.dirty[k] = Date.now(); local(); clearTimeout(timer); timer = setTimeout(flush, k === 'active' ? 1200 : 250); }
  async function flush() {
    if (busy || remote !== 'ok') return; busy = true;
    try {
      for (const k of Object.keys(st.dirty)) {
        const v = st.dirty[k], s = k.startsWith('s:') ? k.slice(2) : null;
        const body = s ? st.sessions[s] : k === 'profile' ? st.profile : k === 'bike' ? st.bike : (st.active || { u: v, none: true });
        if (body) await (s ? ses().doc(s) : root().doc(k)).set(JSON.parse(JSON.stringify(body)));
        if (st.dirty[k] === v) delete st.dirty[k]; local();
      }
    } catch (e) { if (['revoked', 'not_granted', 'invalid_argument', 'capability_disabled'].includes(e?.code)) remote = 'off'; else { clearTimeout(timer); timer = setTimeout(flush, 15000); } onchange('status'); }
    busy = false; if (remote === 'ok' && Object.keys(st.dirty).length) { clearTimeout(timer); timer = setTimeout(flush, 1500); }
  }
  function ready() { if (got.root && got.ses && remote !== 'ok') { remote = 'ok'; onchange('ready'); flush(); } }
  async function connect() {
    try {
      if (!window.claude?.use) { remote = 'off'; return onchange('ready'); }
      const user = await claude.use('user'); uid = await user?.id(); db = await claude.use('db');
      if (!db || !uid) { remote = 'off'; return onchange('ready'); }
      const fail = () => { remote = 'off'; onchange('ready'); };
      root().onSnapshot(q => {
        let ch = false;
        for (const d of q.docs) {
          const v = d.data(); if (!v) continue;
          if (d.id === 'profile' && (v.u || 0) > (st.profile.u || 0)) { st.profile = { ...Coach.defaults(), ...structuredClone(v) }; ch = true; }
          if (d.id === 'bike' && (v.u || 0) > (st.bike.u || 0)) { st.bike = { ...Rad.clean(v), u: v.u }; ch = true; }
          if (d.id === 'active' && (v.u || 0) > (st.active?.u || st.activeU || 0)) { st.activeU = v.u; st.active = v.none ? null : structuredClone(v); ch = true; }
        }
        if (ch) { local(); onchange('data'); }
        if (!q.metadata.fromCache) { got.root = true; ready(); }
      }, fail);
      ses().limit(1000).onSnapshot(q => {
        let ch = false;
        for (const d of q.docs) { const v = d.data(); if (v && (v.u || 0) > (st.sessions[d.id]?.u || 0)) { st.sessions[d.id] = structuredClone(v); ch = true; } }
        if (ch) { local(); onchange('data'); }
        if (!q.metadata.fromCache) { got.ses = true; ready(); }
      }, fail);
    } catch { remote = 'off'; onchange('ready'); }
  }
  // ---------- Sicherung ----------
  const n0 = (v, max) => { v = Number(v); return isFinite(v) ? Math.max(0, Math.min(max, v)) : 0; };
  function saveBike() { st.bike.u = Date.now(); mark('bike'); }
  function exportText() { return JSON.stringify({ app: 'kraft-training', v: 1, saved: Date.now(), profile: st.profile, bike: st.bike, sessions: Object.values(st.sessions).filter(s => !s.del) }); }
  // liest eine Sicherung, übernimmt nur bekannte Felder und führt Trainings zusammen; wirft bei fremdem Inhalt
  function importText(t) {
    const j = JSON.parse(t); if (j?.app !== 'kraft-training' || !Array.isArray(j.sessions)) throw new Error('Keine Sicherung');
    let n = 0; const strs = a => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string');
    for (const s of j.sessions) {
      const id = String(s?.id || '').replace(/[^\w-]/g, '').slice(0, 40); if (!id || !(s.end > 0) || !Array.isArray(s.items)) continue;
      const old = st.sessions[id]; if (old && !old.del) continue;
      const items = s.items.filter(i => EXM[i?.id] && Array.isArray(i.sets)).map(i => ({ id: i.id, w: n0(i.w, 500), r: n0(i.r, 900), lo: n0(i.lo, 900), hi: n0(i.hi, 900), sets: i.sets.map(q => ({ w: n0(q?.w, 500), r: n0(q?.r, 900), f: ['e', 'o', 'h'].includes(q?.f) ? q.f : 'o' })) }));
      if (!items.length) continue;
      st.sessions[id] = { id, start: n0(s.start, 9e12), end: n0(s.end, 9e12), focus: strs(s.focus).filter(f => Coach.FOCUS[f]), items, warm: strs(s.warm).filter(m => MOB.by[m]), cool: strs(s.cool).filter(m => MOB.by[m]), u: Date.now() };
      mark('s:' + id); n++;
    }
    const q = j.profile; let prof = false;
    if (q?.ready && (!st.profile.ready || n0(q.u, 9e12) > (st.profile.u || 0))) {
      const d = Coach.defaults();
      for (const k of Object.keys(d.eq)) d.eq[k] = q.eq?.[k] ? 1 : 0;
      for (const k of Coach.PLATES) d.plates[k] = Math.round(n0(q.plates?.[k], 20));
      for (const e of EX) { const x = q.starts?.[e.id]; if (x?.w > 0) d.starts[e.id] = { w: n0(x.w, 400), at: n0(x.at, 9e12) }; if (q.off?.[e.id]) d.off[e.id] = 1; }
      for (const k of Object.keys(d.levels)) d.levels[k] = q.levels?.[k] == null ? null : n0(q.levels[k], 600);
      d.bar = n0(q.bar, 40); d.handle = n0(q.handle, 40); d.dbMode = q.dbMode === 'fix' ? 'fix' : 'adj'; d.fixed = String(q.fixed || '2').slice(0, 200);
      d.goal = q.goal === 'strength' ? 'strength' : 'muscle'; d.rest = [.75, 1, 1.35].includes(q.rest) ? q.rest : 1; d.sound = q.sound ? 1 : 0; d.ready = true;
      st.profile = d; d.u = Date.now(); mark('profile'); prof = true;
    }
    let bike = false; const B = Rad.clean(j.bike), nb = st.bike;
    if (B.plan && !nb.plan) { nb.plan = B.plan; bike = true; }
    for (const [k, o] of [['hf', B.hf], ['done', B.done]]) for (const d in o) if (!(d in nb[k])) { nb[k][d] = o[d]; bike = true; }
    if (bike) saveBike();
    return { n, prof, bike };
  }
  return {
    exportText, importText, saveBike, native: !!N, web: !!window.KRAFT_WEB, st, connect, flush, set on(f) { onchange = f; }, get remote() { return remote; }, localOk: local,
    list: () => Object.values(st.sessions).filter(s => !s.del).sort((a, b) => a.end - b.end),
    saveProfile() { st.profile.u = Date.now(); mark('profile'); },
    saveActive() { if (st.active) st.active.u = Date.now(); st.activeU = Date.now(); mark('active'); },
    addSession(s) { s.u = Date.now(); st.sessions[s.id] = s; mark('s:' + s.id); },
    delSession(id, back) { const s = st.sessions[id]; if (!s) return; if (back) delete s.del; else s.del = true; s.u = Date.now(); mark('s:' + id); }
  };
})();
