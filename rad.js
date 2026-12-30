/* Radtraining: liest eine Plandatei und rechnet Pulsbereiche aus der Schwellen-HF. Der Plan selbst ist nicht Teil der App. */
const Rad = (() => {
  const KIND = { norm: 'Training', rest: 'Erholungswoche', test: 'Schwellentest', gp: 'Generalprobe', tour: 'Tour' };
  const PCT = { 1: [0, .81], 2: [.81, .89], 3: [.90, .93], 4: [.94, .99] }, ZN = { 1: 'sehr locker', 2: 'locker, reden möglich', 3: 'zügig', 4: 'hart, nur kurz' };
  const r = x => Math.floor(x + .5 + 1e-9);
  const zone = (hf, z) => z === 1 ? `unter ${r(hf * .81)}` : `${r(hf * PCT[z][0])}–${r(hf * PCT[z][1])}`;
  // Platzhalter im Plan: {2} = Bereich von Z2, {2max} = Obergrenze von Z2
  const hfText = (t, hf) => t.replace(/\{([1-4])(max)?\}/g, (_, z, m) => m ? r(hf * PCT[z][1]) : zone(hf, +z));
  const str = (x, n) => String(x ?? '').slice(0, n), isDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d + 'T12:00'));
  function parse(j) {
    if (j?.app !== 'kraft-radplan' || !Array.isArray(j.days)) throw new Error('Kein Radplan');
    const list = (a, n, l) => (Array.isArray(a) ? a : []).slice(0, n).map(x => str(x, l));
    const days = j.days.filter(d => isDay(d?.d)).slice(0, 400).map(d => ({ d: d.d, kw: Math.max(1, Math.min(53, d.kw | 0)), k: KIND[d.k] ? d.k : 'norm', t: str(d.t, 400), tf: list(d.tf, 4, 80), hf: list(d.hf, 4, 120), km: Math.max(0, Math.min(400, Number(d.km) || 0)), kraft: d.kraft ? 1 : 0 })).sort((a, b) => a.d < b.d ? -1 : 1);
    if (!days.length) throw new Error('Leerer Plan');
    return { title: str(j.title, 80), sub: str(j.sub, 120), notes: list(j.notes, 12, 500), days };
  }
  const weeks = p => { const w = []; for (const d of p.days) { let x = w.at(-1); if (!x || x.kw !== d.kw) w.push(x = { kw: d.kw, days: [], km: 0 }); x.days.push(d); x.km += d.km; } for (const x of w) x.k = ['tour', 'gp', 'test', 'rest'].find(k => x.days.some(d => d.k === k)) || 'norm'; return w; };
  const today = (n = new Date()) => `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  const diff = (a, b) => Math.round((Date.parse(b + 'T00:00Z') - Date.parse(a + 'T00:00Z')) / 864e5);
  function clean(b) { // Radteil einer Sicherung
    const o = { u: 0, plan: null, hf: {}, done: {} };
    try { if (b?.plan) o.plan = parse({ ...b.plan, app: 'kraft-radplan' }); } catch {}
    for (const [d, v] of Object.entries(b?.hf || {})) if (isDay(d) && v >= 100 && v <= 220) o.hf[d] = Math.round(v);
    for (const d of Object.keys(b?.done || {})) if (isDay(d)) o.done[d] = 1;
    return o;
  }
  const hfNow = b => { const k = Object.keys(b.hf).sort(); return k.length ? b.hf[k.at(-1)] : null; };
  // Figur am Rad: a = Kurbelwinkel
  const BB = [116, 170], pedal = a => [BB[0] + 13 * Math.cos(a), BB[1] + 13 * Math.sin(a)];
  const pose = a => { const p = pedal(a), q = pedal(a + Math.PI); return { h: [99, 104], t: 47, b: 3, n: -30, H: [173, 108], F: [p[0] - 8, p[1] - 6], F2: [q[0] - 8, q[1] - 6], f: 12, f2: 12 }; };
  const fig = { id: 'rad', n: 'Radfahren', m: ['thigh', 'calf', 'glute'], cyc: 1, pose, a: pose(1.1), b: pose(1.1), props: [['bike', 1.1]], vb: '14 24 212 196' };
  return { KIND, ZN, zone, hfText, parse, weeks, today, diff, clean, hfNow, fig, pose };
})();
