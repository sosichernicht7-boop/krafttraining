{
const $ = s => document.querySelector(s), st = Store.st, { FOCUS, EQ, PLATES, kg, num } = Coach;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const I = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = { ok: I('<path d="M5 12.5l4.5 4.5L19 7"/>'), swap: I('<path d="M4 8h14l-4-4M20 16H6l4 4"/>'), x: I('<path d="M6 6l12 12M18 6L6 18"/>'), play: I('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'), pause: I('<path d="M8 5v14M16 5v14"/>'), prev: I('<path d="M15 5l-7 7 7 7"/>'), next: I('<path d="M9 5l7 7-7 7"/>'),
  train: I('<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>'), book: I('<path d="M5 4h14v16H5zM9 8h6M9 12h6"/>'), log: I('<path d="M4 19V5M4 19h16M7 15l4-5 3 3 5-7"/>'), set: I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>') };
const dstr = t => new Date(t).toLocaleDateString('de', { weekday: 'short', day: 'numeric', month: 'short' });
const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
let ui = { tab: 'train', focus: [], min: 45, eq: null, plan: null, step: 0, cat: 'legs', hist: null, sum: null, chartI: null };
let sheet = null, booted = false, pausedFig = matchMedia('(prefers-reduced-motion:reduce)').matches, audio = null, toastT;
try { Object.assign(ui, JSON.parse(localStorage.getItem('kraft-ui') || '{}')); } catch {}
const keepUi = () => { try { localStorage.setItem('kraft-ui', JSON.stringify({ focus: ui.focus, min: ui.min, eq: ui.eq, plan: ui.plan })); } catch {} };
const P = () => st.profile, S = () => Store.list(), A = () => st.active;
const eqNow = () => ui.eq || { ...P().eq };
const cat = id => EXM[id] || MOB.by[id] || (id === 'rad' ? Rad.fig : undefined);
const fname = f => f.map(x => FOCUS[x]?.n || x).join(' + ');

// ---------- Gewichte in Worten ----------
const loadTxt = (ex, w) => ex.ld === 'bb' ? kg(w) + ' kg' : ex.ld === 'db2' ? `2 × ${kg(w)} kg` : ex.ld === 'db1' ? kg(w) + ' kg' : w > 0 ? `+${kg(w)} kg` : 'Körpergewicht';
const repTxt = (ex, r) => ex.ld === 'time' ? r + ' s' : r + ' Wdh';
function plateTxt(ex, w) {
  const s = Coach.perSide(P(), ex, w); if (!s) return '';
  if (!s.length) return ex.ld === 'bb' ? 'Nur die Stange' : 'Nur der Griff';
  return `Pro Seite: ${s.map(kg).join(' + ')} kg`;
}
const line = it => { const ex = EXM[it.id]; return `${it.n} × ${repTxt(ex, it.r)}${ex.side ? ' je Seite' : ''}<br>${loadTxt(ex, it.w)}`; };

// ---------- Bewegte Figur ----------
const stage = (id, extra = '', cls = '') => `<div class="stage ${cls}" data-anim="${id}">${extra}${Fig.svg(cat(id), 'a')}${cat(id).hold ? '' : `<button class="play" data-a="fig" aria-label="Bewegung anhalten oder abspielen">${pausedFig ? IC.play : IC.pause}</button>`}</div>`;
const hero = (id, t) => `<div class="stage hero" data-anim="${id}"><h1>${t}</h1>${Fig.svg(EXM[id], 'a')}</div>`;
let lastF = 0, clock = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (t - lastF < 33) return; const dt = Math.min(100, t - lastF); lastF = t; if (pausedFig || document.hidden) return; clock += dt;
  const list = document.querySelectorAll('[data-anim]');
  for (const e of list) {
    if (sheet && !e.closest('#sheet')) continue;
    const x = cat(e.dataset.anim); if (!x || x.hold) continue;
    if (x.cyc) { const a = clock / 1000 * 4.2; e.querySelector('.fig').innerHTML = Fig.inner(x, Rad.pose(a), { props: [['bike', a]] }); continue; }
    const c = (clock % 3800) / 3800, k0 = c < .1 ? 0 : c < .45 ? (c - .1) / .35 : c < .6 ? 1 : c < .95 ? 1 - (c - .6) / .35 : 0, k = k0 * k0 * (3 - 2 * k0);
    e.querySelector('.fig').innerHTML = Fig.inner(x, Fig.mix(x.a, x.b, k));
  }
}

// ---------- Töne ----------
function wakeAudio() { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch {} }
function beep(f = 880, d = .12, at = 0) { if (!P().sound || !audio) return; try { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.frequency.value = f; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + d); } catch {} }
const gong = () => { beep(880, .15); beep(1320, .35, .17); try { if (window.Native) return Native.vibrate(); navigator.vibrate?.([200, 80, 200]); } catch {} };
let lock = null; async function awake() { if (window.Native) return; try { if (A() && !document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { awake(); tick(); });

// ---------- Zeitgeber: eine Folge von Abschnitten mit festen Endzeiten ----------
const T = () => A()?.timer;
function setTimer(kind, phases, info = {}) { A().timer = { kind, phases, i: 0, end: Date.now() + phases[0].s * 1000, ...info }; Store.saveActive(); lastS = null; }
let lastS = null;
function tick() {
  const t = T(); if (!t) return;
  if (t.left == null) {
    let moved = false;
    while (Date.now() >= t.end) {
      if (t.i + 1 >= t.phases.length) { gong(); return endTimer(); }
      t.i++; t.end += t.phases[t.i].s * 1000; moved = true;
    }
    if (moved) { gong(); Store.saveActive(); lastS = null; render(); }
  }
  const s = Math.ceil((t.left ?? (t.end - Date.now())) / 1000);
  if (s === lastS) return; lastS = s;
  if (t.left == null && s <= 3 && s > 0) beep(660, .09);
  const n = $('#cd'); if (n) n.textContent = t.kind === 'hold' ? s : mmss(s);
  const b = $('#cdb'); if (b) b.style.width = Math.min(100, 100 * s / t.phases[t.i].s) + '%';
}
setInterval(tick, 200);
function endTimer() {
  const a = A(), t = a.timer; a.timer = null;
  if (t.kind === 'hold') return check(t.set, true);
  if (t.kind === 'mob') { a.phase = a.phase === 'warm' ? 'lift' : 'end'; Store.saveActive(); return a.phase === 'end' ? finish() : render(true); }
  if (t.kind === 'rest' && t.go) { a.idx = t.go; Store.saveActive(); return render(true); }
  Store.saveActive(); render();
}

// ---------- Training ----------
function start() {
  const p = ui.plan; wakeAudio();
  st.active = { id: 't' + Date.now().toString(36), start: Date.now(), focus: p.focus, eq: p.eq, items: p.items, warm: p.warm, cool: p.cool, warmIds: p.warm, idx: 0, phase: 'warm', timer: null };
  ui.plan = null; keepUi(); Store.saveActive(); awake(); render(true);
}
function startMob() {
  const a = A(), ph = [];
  for (const id of a[a.phase]) {
    const x = MOB.by[id], s = Coach.moveSec(x); ph.push({ id, s: 5, l: 'Mach dich bereit', prep: 1 });
    if (x.side) ph.push({ id, s: s / 2, l: 'Erste Seite' }, { id, s: s / 2, l: 'Andere Seite', mir: 1 }); else ph.push({ id, s, l: x.hold ? 'Halten und ruhig atmen' : 'Locker bewegen' });
  }
  wakeAudio(); setTimer('mob', ph); render(true);
}
function skipMob(dir) {
  const t = T(), id = t.phases[t.i].id; let i = t.i;
  if (dir > 0) { while (i < t.phases.length && t.phases[i].id === id) i++; if (i >= t.phases.length) return endTimer(); }
  else { i = t.phases.findIndex(p => p.id === id); if (i === t.i || t.phases[t.i].prep) { const pr = t.phases[i - 1]; if (pr) i = t.phases.findIndex(p => p.id === pr.id); } }
  t.i = i; t.end = Date.now() + t.phases[i].s * 1000; if (t.left != null) t.left = t.phases[i].s * 1000; lastS = null; Store.saveActive(); render(true);
}
const openSets = it => { for (let i = 0; i < it.n; i++) if (!it.done[i]) return i; return -1; };
const allDone = it => openSets(it) < 0;
function nextIdx(a) { for (let k = 1; k <= a.items.length; k++) { const i = (a.idx + k) % a.items.length; if (!allDone(a.items[i])) return i; } return null; }
function check(i, held) {
  const a = A(), it = a.items[a.idx], ex = EXM[it.id]; wakeAudio();
  if (it.done[i]) { it.done[i] = null; if (T()?.set === i && T()?.idx === a.idx) a.timer = null; Store.saveActive(); return render(); }
  if (ex.ld === 'time' && !held) {
    const ph = [{ s: 5, l: 'Mach dich bereit' }, { s: it.plan?.[i] ?? it.r, l: 'Halten' }]; if (ex.side) ph.push({ s: 5, l: 'Seite wechseln' }, { s: it.plan?.[i] ?? it.r, l: 'Halten' });
    setTimer('hold', ph, { set: i, idx: a.idx }); return render();
  }
  it.done[i] = { w: it.w, r: it.plan?.[i] ?? it.r, f: null, at: Date.now() };
  const go = allDone(it) ? nextIdx(a) : undefined;
  if (go === null) a.timer = { kind: 'rate', set: i, idx: a.idx, phases: [{ s: 1 }], left: 1000, i: 0 };
  else setTimer('rest', [{ s: it.rest, l: 'Pause' }], { set: i, idx: a.idx, go });
  Store.saveActive(); render();
}
function warmCheck(k) { const a = A(), it = a.items[a.idx], w = it.warm[k]; wakeAudio(); w.d = w.d ? 0 : 1; if (w.d) setTimer('rest', [{ s: 45, l: 'Kurze Pause' }], { idx: a.idx }); Store.saveActive(); render(); }
function finish() {
  const a = A(), items = a.items.map(it => ({ id: it.id, w: it.w, r: it.r, lo: it.lo, hi: it.hi, sets: it.done.filter(Boolean).map(s => ({ w: s.w, r: s.r, f: s.f || 'o' })) })).filter(i => i.sets.length);
  a.timer = null; try { lock?.release(); } catch {}
  if (items.length) {
    const before = S(), s = { id: a.id, start: a.start, end: Date.now(), focus: a.focus, items, warm: a.warm, cool: a.cool };
    Store.addSession(s);
    const pr = items.filter(i => { const e = Coach.entries(before, i.id); return e.length && best(EXM[i.id], [i]) > best(EXM[i.id], e); }).map(i => i.id);
    ui.sum = { id: s.id, pr };
  }
  st.active = null; Store.saveActive(); render(true);
}
const metric = ex => Coach.weighted(ex) ? 'kg' : ex.ld === 'time' ? 's' : 'Wdh';
const best = (ex, E) => Math.max(0, ...E.flatMap(e => e.sets.map(s => Coach.weighted(ex) ? s.w : s.r)));
const vol = s => s.items.reduce((v, i) => v + i.sets.reduce((q, x) => q + x.w * x.r * (EXM[i.id]?.ld === 'db2' ? 2 : 1) * (EXM[i.id]?.side ? 2 : 1), 0), 0);

// ---------- Ansichten ----------
const chip = (a, on, t) => `<button class="chip" data-a="${a}" aria-pressed="${!!on}">${t}</button>`;
const thumb = (id, w) => `<span class="th">${Fig.svg(cat(id), w || (cat(id).hold ? 'b' : 'b'))}</span>`;
const stepper = (a, v, u, l) => `<div class="step" role="group" aria-label="${l}"><button data-a="${a}:-1" aria-label="${l} weniger">−</button><span>${v}<small>${u}</small></span><button data-a="${a}:1" aria-label="${l} mehr">+</button></div>`;

function vHome() {
  if (!P().ready) return vSetup();
  const last = S().at(-1), eq = eqNow();
  return `<div class="stage hero" ${ui.focus.length ? `data-anim="${FOCUS[ui.focus.at(-1)].ex}"` : 'data-anim="squat"'}><h1>Was trainierst du heute?</h1>${Fig.svg(EXM[ui.focus.length ? FOCUS[ui.focus.at(-1)].ex : 'squat'], 'a')}</div>
  <div class="in">${bikeCard()}<section><h2>Krafttraining</h2><p class="mute">Du kannst mehrere kombinieren.${last ? ` Zuletzt am ${dstr(last.end)}: ${esc(fname(last.focus))}.` : ''}</p>
  <div class="tiles">${Object.entries(FOCUS).map(([k, f]) => `<button class="tile" data-a="focus:${k}" aria-pressed="${ui.focus.includes(k)}"><i>${IC.ok}</i>${Fig.svg(EXM[f.ex], f.at)}<b>${f.n}</b></button>`).join('')}</div></section>
  <section><h2>Dauer</h2><div class="chips">${[30, 45, 60, 75].map(m => chip('min:' + m, ui.min === m, m + ' min')).join('')}</div><p class="mute sm">Inklusive je 5 Minuten Aufwärmen und Dehnen.</p></section>
  <section><h2>Heute verfügbar</h2><div class="chips">${Object.keys(EQ).filter(k => k !== 'rack' && P().eq[k]).map(k => chip('eq:' + k, eq[k], EQ[k])).join('')}</div><p class="mute sm">Eigengewicht ist immer dabei.</p></section>
  <button class="btn" data-a="plan" ${ui.focus.length ? '' : 'disabled'}>${ui.focus.length ? 'Training vorschlagen' : 'Wähl zuerst einen Bereich'}</button></div>`;
}
function vPlan() {
  const p = ui.plan, m = Math.round((p.items.reduce((s, i) => s + Coach.secs(i), 0) + Coach.routineSecs(p.warm) + Coach.routineSecs(p.cool)) / 60);
  const rt = (k, t) => `<details><summary>${t}: ${p[k].length} Übungen, ${Math.round(Coach.routineSecs(p[k]) / 60)} min</summary><div class="list">${p[k].map(id => `<button class="li two" data-a="info:${id}">${thumb(id)}<span><b>${MOB.by[id].n}</b><span class="mute">${Coach.moveSec(MOB.by[id])} s${MOB.by[id].side ? ', beide Seiten' : ''}</span></span></button>`).join('')}</div></details>`;
  return `<div class="in"><section><h1>${esc(fname(p.focus))}</h1><p class="mute">${p.items.length} Übungen, ungefähr ${m} Minuten</p></section>
  ${p.items.length ? '' : '<p class="note">Mit dieser Auswahl gibt es keine passende Übung. Schalte mehr Geräte ein.</p>'}
  <section>${rt('warm', 'Aufwärmen')}<div class="list">${p.items.map((it, i) => `<div class="li"><button data-a="info:${it.id}" aria-label="Haltung ansehen">${thumb(it.id)}</button><button data-a="info:${it.id}" style="text-align:left"><b>${EXM[it.id].n}</b><span class="mute">${line(it)}</span></button><button class="ic" data-a="swap:${i}" aria-label="${EXM[it.id].n} tauschen">${IC.swap}</button></div>`).join('')}</div>${rt('cool', 'Dehnen')}</section>
  <button class="btn" data-a="start" ${p.items.length ? '' : 'disabled'}>Training starten</button><div class="row2"><button class="btn sec" data-a="plan">Neu mischen</button><button class="btn sec" data-a="unplan">Auswahl ändern</button></div></div>`;
}
function bar(title, sub) {
  const a = A(), n = a.items.map(it => it.done.filter(Boolean).length / it.n);
  return `<div class="bar"><div><b>${title}</b><span class="mute sm">${sub}</span><div class="prog"><i><u style="width:${a.phase === 'warm' ? 0 : 100}%"></u></i>${n.map(x => `<i><u style="width:${x * 100}%"></u></i>`).join('')}<i><u style="width:0"></u></i></div></div><button class="ic" data-a="quit" aria-label="Training beenden">${IC.x}</button></div>`;
}
function vMob() {
  const a = A(), warm = a.phase === 'warm', ids = a[a.phase], t = T(), title = warm ? 'Aufwärmen' : 'Dehnen';
  if (!t) return bar(title, esc(fname(a.focus))) + `${stage(ids[0])}<div class="in"><section><h1>${warm ? '5 Minuten aufwärmen' : '5 Minuten dehnen'}</h1><p>${warm ? 'Die Übungen passen zu deiner Auswahl und laufen automatisch weiter.' : 'Geh nur so weit, bis es angenehm zieht. Nicht wippen und ruhig weiteratmen.'}</p></section><button class="btn" data-a="mob">${warm ? 'Aufwärmen starten' : 'Dehnen starten'}</button>
  <div class="list">${ids.map(id => `<button class="li two" data-a="info:${id}">${thumb(id)}<span><b>${MOB.by[id].n}</b><span class="mute">${Coach.moveSec(MOB.by[id])} s${MOB.by[id].side ? ', beide Seiten' : ''}</span></span></button>`).join('')}</div>
  <button class="btn sec" data-a="${warm ? 'skipwarm' : 'finish'}">${warm ? 'Aufwärmen überspringen' : 'Ohne Dehnen abschließen'}</button></div>`;
  const ph = t.phases[t.i], x = MOB.by[ph.id], k = ids.indexOf(ph.id), nx = ids[k + 1];
  return bar(title, `${k + 1} von ${ids.length}`) + stage(ph.id, '', ph.mir ? 'mir' : '') + `<div class="in mob"><div><h2>${x.n}</h2><p class="mute">${ph.l}</p><div class="big" id="cd"></div></div><p>${x.s}</p><div class="r1"><button class="ic" data-a="mv:-1" aria-label="Vorherige Übung">${IC.prev}</button><button class="btn" data-a="pause">${t.left != null ? 'Weiter' : 'Pause'}</button><button class="ic" data-a="mv:1" aria-label="Nächste Übung">${IC.next}</button></div><p class="mute sm">${nx ? 'Danach: ' + MOB.by[nx].n : 'Das ist die letzte Übung.'}</p></div>`;
}
const FE = { e: 'Leicht', o: 'Passend', h: 'Schwer' };
function vLift() {
  const a = A(), it = a.items[a.idx], ex = EXM[it.id], cur = openSets(it), t = T(), wl = Coach.weighted(ex) || ex.ld === 'add';
  const plates = plateTxt(ex, it.w);
  return bar(`Übung ${a.idx + 1} von ${a.items.length}`, esc(fname(a.focus))) + stage(it.id) + `<div class="in">
  <section><h1>${ex.n}</h1><p class="mute">${ex.mt}</p><div class="row2"><button class="btn sec" data-a="info:${it.id}">Haltung</button><button class="btn sec" data-a="swap:${a.idx}">Tauschen</button></div></section>
  <section>${wl ? `<div class="wt"><div><b>${ex.ld === 'db2' ? 'Gewicht je Hantel' : ex.ld === 'add' ? 'Zusatzgewicht' : 'Gewicht'}</b><span class="mute sm" style="display:block">${plates || (ex.ld === 'add' ? 'Rucksack oder Dip-Gürtel' : '')}</span></div>${stepper('w', kg(it.w), 'kg', 'Gewicht')}</div>` : ''}
  <p class="${it.guess ? 'note' : 'mute sm'}">${esc(it.why)}.${it.guess ? ' Pass das Gewicht nach dem ersten Satz an.' : ''}</p></section>
  <section>${it.warm.length ? `<div><h3>Aufwärmsätze</h3>${it.warm.map((w, k) => `<div class="set ${w.d ? 'done' : ''}"><button class="chk" data-a="wc:${k}" aria-label="Aufwärmsatz ${k + 1} abhaken" aria-pressed="${!!w.d}">${IC.ok}</button><div><b>${loadTxt(ex, w.w)}</b><span class="mute sm">${plateTxt(ex, w.w)}</span></div><b>${w.r} Wdh</b></div>`).join('')}</div>` : ''}
  <div><h3>Arbeitssätze</h3>${Array.from({ length: it.n }, (_, i) => { const d = it.done[i]; return `<div class="set ${d ? 'done' : i === cur ? 'cur' : ''}"><button class="chk ${ex.ld === 'time' ? 'go' : ''}" data-a="chk:${i}" aria-label="Satz ${i + 1} ${ex.ld === 'time' && !d ? 'starten' : 'abhaken'}" aria-pressed="${!!d}">${ex.ld === 'time' && !d ? IC.play : IC.ok}</button><div><b>Satz ${i + 1}</b>${d ? `<button class="feel" data-a="cyc:${i}">${d.f ? FE[d.f] : 'Wie war es?'}</button>` : `<span class="mute sm">${loadTxt(ex, it.w)}</span>`}</div>${stepper('r:' + i, d ? d.r : it.plan?.[i] ?? it.r, ex.ld === 'time' ? 's' : ex.side ? 'je Seite' : 'Wdh', 'Wiederholungen Satz ' + (i + 1))}</div>`; }).join('')}</div>
  <div class="row2"><button class="lnk" data-a="sets:1">Satz hinzufügen</button><button class="lnk" data-a="sets:-1" style="text-align:right">Satz entfernen</button></div></section>
  <div class="row2"><button class="btn sec" data-a="go:-1" ${a.idx ? '' : 'disabled'}>Zurück</button>${a.idx < a.items.length - 1 ? '<button class="btn sec" data-a="go:1">Nächste Übung</button>' : '<button class="btn" data-a="cool">Zum Dehnen</button>'}</div></div>`;
}
function vRest() {
  const a = A(), t = T(); if (!a || a.phase !== 'lift' || !t || t.kind === 'mob') return '';
  const it = a.items[t.idx], d = t.set != null && it?.done[t.set], fe = d ? `<div class="fe" role="group" aria-label="Wie war der Satz?">${Object.entries(FE).map(([k, n]) => `<button data-a="fe:${k}" aria-pressed="${d.f === k}">${n}</button>`).join('')}</div>` : '';
  if (t.kind === 'rate') return `<div class="rest"><div><b>Letzter Satz geschafft. Wie war er?</b>${fe}<button class="skip" data-a="cool">Weiter zum Dehnen</button></div></div>`;
  if (t.kind === 'hold') return `<div class="rest"><div><div class="r1"><div class="big"><small>${t.phases[t.i].l}</small><span id="cd"></span></div><button data-a="holdend">Fertig</button><button data-a="stop">Abbrechen</button></div><div class="tb"><i id="cdb"></i></div></div></div>`;
  return `<div class="rest"><div><div class="r1"><div class="big"><small>${t.go != null ? 'Pause, dann ' + EXM[a.items[t.go].id].n : t.phases[0].l}</small><span id="cd"></span></div><button data-a="add:-15" aria-label="15 Sekunden kürzer">−15</button><button data-a="add:15" aria-label="15 Sekunden länger">+15</button><button class="skip" data-a="skip">Weiter</button></div><div class="tb"><i id="cdb"></i></div>${d ? '<b>Wie war der Satz?</b>' + fe : ''}</div></div>`;
}
function vSum() {
  const s = st.sessions[ui.sum.id]; if (!s) { ui.sum = null; return vHome(); }
  const v = Math.round(vol(s)), n = s.items.reduce((q, i) => q + i.sets.length, 0);
  return hero('ohp', 'Training geschafft') + `<div class="in"><section class="kpi"><div><div class="big">${Math.max(1, Math.round((s.end - s.start) / 6e4))}</div><span>Minuten</span></div><div><div class="big">${n}</div><span>Sätze</span></div><div><div class="big">${v.toLocaleString('de')}</div><span>kg bewegt</span></div></section>
  ${ui.sum.pr.length ? `<p class="note"><b>Neuer Bestwert:</b> ${ui.sum.pr.map(i => EXM[i].n).join(', ')}</p>` : ''}
  <section><h2>So geht es beim nächsten Mal weiter</h2><div class="list">${s.items.map(i => { const ex = EXM[i.id], x = Coach.next(P(), S(), ex); return `<div class="li two">${thumb(i.id)}<span><b>${ex.n}</b><span class="mute"><strong>${loadTxt(ex, x.w)}, ${repTxt(ex, x.r)}</strong><br>${esc(x.why)}</span></span></div>`; }).join('')}</div></section><button class="btn" data-a="sumok">Fertig</button></div>`;
}
const CATS = { legs: 'Beine', chest: 'Brust', back: 'Rücken', arms: 'Arme & Schultern', abs: 'Bauch', warm: 'Aufwärmen', cool: 'Dehnen' };
function vBook() {
  const c = ui.cat, l = MOB[c] || EX.filter(e => Coach.PART[e.p] === c);
  return `<div class="in"><h1>Übungen</h1><div class="chips">${Object.entries(CATS).map(([k, n]) => chip('cat:' + k, c === k, n)).join('')}</div><div class="list">${l.map(x => `<button class="li two" data-a="info:${x.id}">${thumb(x.id)}<span><b>${x.n}</b><span class="mute">${x.mt ? x.mt + (P().off[x.id] ? '. Wird nicht vorgeschlagen' : !Coach.usable(P(), x) ? '. Gerät fehlt' : '') : Coach.moveSec(x) + ' s' + (x.side ? ', beide Seiten' : '')}</span></span></button>`).join('')}</div></div>`;
}
function vHist() {
  const L = S(), used = EX.filter(e => Coach.entries(L, e.id).length);
  if (!L.length) return hero('deadlift', 'Verlauf') + '<div class="in"><p>Nach deinem ersten Training siehst du hier deine Bestwerte, den Fortschritt pro Übung und alle Einheiten.</p><button class="btn" data-a="tab:train">Training planen</button></div>';
  if (!used.some(e => e.id === ui.hist)) ui.hist = used.map(e => [Coach.entries(L, e.id).length, e.id]).sort((a, b) => b[0] - a[0])[0][1];
  const ex = EXM[ui.hist], E = Coach.entries(L, ex.id), m = metric(ex), b = best(ex, E), x = Coach.next(P(), L, ex), mon = L.filter(s => Date.now() - s.end < 30 * 864e5);
  return `<div class="in"><h1>Verlauf</h1><section class="kpi"><div><div class="big">${mon.length}</div><span>Trainings in 30 Tagen</span></div><div><div class="big">${L.length}</div><span>Trainings gesamt</span></div><div><div class="big">${Math.round(mon.reduce((q, s) => q + (s.end - s.start), 0) / 6e4)}</div><span>Minuten in 30 Tagen</span></div></section>
  <section><h2>Fortschritt</h2><select id="histsel" aria-label="Übung wählen">${used.map(e => `<option value="${e.id}" ${e.id === ex.id ? 'selected' : ''}>${e.n}</option>`).join('')}</select>
  <p id="tip"><b>Bestwert ${kg(b)} ${m}</b></p><svg class="chart" id="chart" role="img" aria-label="${ex.n}: Bestwert je Training in ${m}"></svg><p class="mute">Nächstes Mal: ${loadTxt(ex, x.w)}, ${repTxt(ex, x.r)}. ${esc(x.why)}.</p></section>
  <section><h2>Alle Trainings</h2><div>${[...L].reverse().map(s => `<details><summary>${dstr(s.end)}: ${esc(fname(s.focus))}</summary><div style="padding-bottom:14px;display:grid;gap:8px">${s.items.filter(i => EXM[i.id]).map(i => `<div><b>${EXM[i.id].n}</b><br><span class="mute">${i.sets.map(q => `${q.w > 0 ? kg(q.w) + ' kg × ' : ''}${repTxt(EXM[i.id], q.r)}`).join(', ')}</span></div>`).join('')}<button class="lnk" data-a="del:${esc(s.id)}" style="color:var(--red)">Training löschen</button></div></details>`).join('')}</div></section></div>`;
}
function drawChart() {
  const g = $('#chart'); if (!g) return; const ex = EXM[ui.hist], E = Coach.entries(S(), ex.id), V = E.map(e => best(ex, [e])), W = g.clientWidth, H = 210, m = metric(ex);
  let lo = Math.min(...V), hi = Math.max(...V); const pad = Math.max((hi - lo) * .15, hi * .05, 1); lo = Math.max(0, lo - pad); hi += pad;
  const X = i => E.length < 2 ? W / 2 : 46 + i * (W - 62) / (E.length - 1), Y = v => 12 + (hi - v) / (hi - lo) * (H - 46), sel = ui.chartI ?? E.length - 1, tk = [Math.min(...V), Math.max(...V)].filter((v, i, a) => a.indexOf(v) === i);
  g.setAttribute('viewBox', `0 0 ${W} ${H}`);
  g.innerHTML = tk.map(v => `<line x1="42" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="36" y="${Y(v) + 4}" text-anchor="end">${kg(v)}</text>`).join('') + `<path d="M${V.map((v, i) => X(i) + ' ' + Y(v)).join('L')}" fill="none" stroke="var(--blue)" stroke-width="2.5" stroke-linejoin="round"/>` + V.map((v, i) => E.length < 16 || i === sel ? `<circle cx="${X(i)}" cy="${Y(v)}" r="${i === sel ? 7 : 4.5}" fill="var(--blue)" stroke="var(--bg)" stroke-width="2"/>` : '').join('') + `<text x="${E.length < 2 ? W / 2 : 46}" y="${H - 8}" ${E.length < 2 ? 'text-anchor="middle"' : ''}>${dstr(E[0].at)}</text>` + (E.length > 1 ? `<text x="${W - 4}" y="${H - 8}" text-anchor="end">${dstr(E.at(-1).at)}</text>` : '');
  $('#tip').innerHTML = `<b>${kg(V[sel])} ${m}</b> am ${dstr(E[sel].at)}<br><span class="mute">Bestwert ${kg(Math.max(...V))} ${m}</span>`;
  g.onpointerdown = g.onpointermove = e => { const r = g.getBoundingClientRect(); let b = 0; E.forEach((_, i) => { if (Math.abs(X(i) - e.clientX + r.left) < Math.abs(X(b) - e.clientX + r.left)) b = i; }); if (b !== ui.chartI) { ui.chartI = b; drawChart(); } };
}
const chartRO = new ResizeObserver(() => drawChart());

// ---------- Radtraining ----------
const dlong = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(d + 'T12:00').toLocaleDateString('de-AT', o);
const nextRide = () => st.bike.plan?.days.find(d => d.d >= Rad.today() && !st.bike.done[d.d]);
const when = d => { const n = Rad.diff(Rad.today(), d); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n === -1 ? 'Gestern' : dlong(d); };
function wkNow() { const w = Rad.weeks(st.bike.plan), n = nextRide(); return n ? w.findIndex(x => x.days.includes(n)) : w.length - 1; }
function bikeCard() {
  const n = nextRide(), p = st.bike.plan;
  return `<button class="bikec" data-a="bike"><span class="bf">${Fig.svg(Rad.fig, 'a')}</span><span class="bt"><b>Radtraining</b><span>${n ? `${when(n.d)}: ${esc(n.t)}` : p ? 'Du bist am Ende deines Plans.' : 'Plan einspielen und Fahrten abhaken'}</span></span></button>`;
}
function ride(d) {
  const b = st.bike, hf = Rad.hfNow(b), on = !!b.done[d.d], zones = d.hf.some(x => /\{/.test(x));
  return `<article class="ride k-${d.k}"><div class="rh"><div><b>${when(d.d)}</b>${/^(Heute|Morgen|Gestern)$/.test(when(d.d)) ? `<span class="mute sm">${dlong(d.d)}</span>` : ''}</div>${d.k !== 'norm' ? `<span class="tag">${Rad.KIND[d.k]}</span>` : ''}</div>
  <p class="rt">${esc(d.t)}</p><dl><dt>Trittfrequenz</dt><dd>${d.tf.map(esc).join('<br>')}</dd><dt>Puls${zones && !hf ? ' (Beispiel)' : ''}</dt><dd>${d.hf.map(x => esc(Rad.hfText(x, hf || 160))).join('<br>')}</dd></dl>
  <div class="${d.kraft ? 'row2' : ''}"><button class="btn ${on ? 'okb' : 'sec'}" data-a="ride:${d.d}" aria-pressed="${on}">${on ? 'Erledigt' : 'Abhaken'}</button>${d.kraft ? '<button class="btn sec" data-a="bikekraft">Kraft starten</button>' : ''}</div></article>`;
}
function vBike() {
  const b = st.bike, p = b.plan, top = t => `<div class="stage hero" data-anim="rad"><h1>${t}</h1>${Fig.svg(Rad.fig, 'a')}</div>`, back = '<button class="btn sec" data-a="bikeoff">Zurück zum Krafttraining</button>';
  if (!p) return top('Radtraining') + `<div class="in"><p>Spiel deine Plandatei ein. Danach siehst du hier jede Woche mit Aufgabe, Trittfrequenz und Puls und kannst die Fahrten abhaken.</p><button class="btn" data-a="imppl">Radplan einspielen</button>${back}</div>`;
  const W = Rad.weeks(p), i = Math.min(ui.kw ?? wkNow(), W.length - 1), w = W[i], mx = Math.max(...W.map(x => x.km), 1), tour = p.days.find(d => d.k === 'tour'), left = tour && Rad.diff(Rad.today(), tour.d), nd = p.days.filter(d => b.done[d.d]).length, hf = Rad.hfNow(b), tests = p.days.filter(d => d.k === 'test'), kinds = [...new Set(W.map(x => x.k))];
  return top('Radtraining') + `<div class="in"><section class="kpi"><div><div class="big">${left > 0 ? left : left === 0 ? 'Heute' : '✓'}</div><span>${left > 0 ? (left === 1 ? 'Tag' : 'Tage') + ' bis zur Tour' : left === 0 ? 'geht die Tour los' : 'Tour gestartet'}</span></div><div><div class="big">${nd}/${p.days.length}</div><span>Einheiten erledigt</span></div><div><div class="big">${hf || '–'}</div><span>Schwellen-HF</span></div></section>
  <section><div><h2>Woche ${i + 1} von ${W.length}</h2><p class="mute">KW ${w.kw}, ${dlong(w.days[0].d, { day: 'numeric', month: 'long' })} bis ${dlong(w.days.at(-1).d, { day: 'numeric', month: 'long' })}${w.km ? `, ${w.km} km` : ''}</p></div>
  <div><div class="wk">${W.map((x, k) => `<button data-a="kw:${k}" class="k-${x.k}" aria-label="Woche ${k + 1}, ${x.km} Kilometer, ${Rad.KIND[x.k]}" ${k === i ? 'aria-current="true"' : ''}><i style="height:${Math.max(6, x.km / mx * 100)}%"></i></button>`).join('')}</div><p class="lg">${kinds.map(k => `<span class="k-${k}"><i></i>${Rad.KIND[k]}</span>`).join('')}</p><p class="mute sm">Je höher der Balken, desto mehr Kilometer auf den Ausfahrten. Tipp auf eine Woche.</p></div>
  ${!hf ? '<p class="note">Die Pulswerte sind Beispiele für eine Schwellen-HF von 160. Fahr bis zum ersten Test so locker, dass du dabei reden kannst.</p>' : ''}
  ${w.days.map(ride).join('')}<div class="row2"><button class="btn sec" data-a="kw:${i - 1}" ${i ? '' : 'disabled'}>Woche davor</button><button class="btn sec" data-a="kw:${i + 1}" ${i < W.length - 1 ? '' : 'disabled'}>Woche danach</button></div></section>
  <section><h2>Deine Pulsbereiche</h2>${tests.length ? `<p class="mute">Trag nach jedem Schwellentest den Durchschnittspuls der letzten 20 Minuten ein. Die App rechnet dann alle Pulswerte im Plan um.</p><div>${tests.map(t => `<label class="fld"><span>Test am ${dlong(t.d, { day: 'numeric', month: 'long' })}<span class="mute sm" style="display:block">Schläge pro Minute</span></span><input type="text" inputmode="numeric" id="hf-${t.d}" data-hf="${t.d}" value="${b.hf[t.d] || ''}" placeholder="z. B. 160" autocomplete="off"></label>`).join('')}</div>` : ''}
  <div class="zn">${[1, 2, 3, 4].map(z => `<div><b>Z${z}</b><span>${Rad.ZN[z]}</span><strong>${Rad.zone(hf || 160, z)}</strong></div>`).join('')}</div>${hf ? '' : '<p class="mute sm">Beispiel für 160</p>'}</section>
  ${p.notes.length ? `<section><h2>Gut zu wissen</h2><ul class="dots">${p.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></section>` : ''}
  <button class="btn sec" data-a="imppl">Anderen Plan einspielen</button>${back}</div>`;
}

// ---------- Einstellungen und Ersteinrichtung ----------
const secEq = () => `<section><h2>Deine Geräte</h2><div class="chips">${Object.entries(EQ).map(([k, n]) => chip('own:' + k, P().eq[k], n)).join('')}</div><p class="mute sm">Bankdrücken und Kniebeugen mit der Langhantel kommen nur vor, wenn du eine Ablage hast.</p></section>
  ${P().eq.bb || P().eq.db ? `<section><h2>Stange und Scheiben</h2><p class="mute">Damit schlägt die App nur Gewichte vor, die du auflegen kannst.</p><div>${P().eq.bb ? fld('bar', 'Langhantelstange', 'kg', P().bar) : ''}</div>
  ${P().eq.db ? `<div class="chips">${chip('dbm:adj', P().dbMode === 'adj', 'Kurzhanteln mit Scheiben')}${chip('dbm:fix', P().dbMode === 'fix', 'Feste Kurzhanteln')}</div>${P().dbMode === 'adj' ? `<div>${fld('handle', 'Kurzhantelgriff', 'kg', P().handle)}</div>` : `<label>Vorhandene Gewichte in kg, mit Leerzeichen getrennt<input type="text" id="f-fixed" data-c="fixed" value="${esc(P().fixed)}" autocomplete="off"></label>`}` : ''}
  <p><b>Anzahl der Scheiben insgesamt</b></p><div class="plates">${PLATES.map(p => `<div><p>${kg(p)} kg</p>${stepper('pl:' + p, P().plates[p] || 0, 'Stück', kg(p) + '-kg-Scheiben')}</div>`).join('')}</div></section>` : ''}`;
const fld = (k, n, u, v, ph = '') => `<label class="fld"><span>${n}<span class="mute sm" style="display:block">${u}</span></span><input type="text" inputmode="decimal" id="f-${k}" data-c="${k}" value="${v == null ? '' : kg(v)}" placeholder="${ph}" autocomplete="off"></label>`;
function secNow() {
  const L = EX.filter(e => Coach.weighted(e) && e.eq.every(q => P().eq[q])), main = ['bbsquat', 'goblet', 'deadlift', 'bench', 'dbbench', 'floorpress', 'ohp', 'dbohp', 'bbrow', 'dbrow', 'dbcurl'].filter(i => L.some(e => e.id === i));
  const f = e => { const q = Coach.estimate(P(), e), last = Coach.entries(S(), e.id).at(-1); return fld('st-' + e.id, e.n, (e.ld === 'db2' ? 'kg je Hantel' : 'kg gesamt') + (last ? ', zuletzt ' + kg(last.w) : ''), P().starts[e.id]?.w ?? null, q.est ? '≈ ' + kg(Coach.floorTo(Coach.loads(P(), e), q.w)) : 'kg'); };
  const lv = { pushup: ['Liegestütze', 'am Stück'], pullup: ['Klimmzüge', 'am Stück'], dips: ['Dips', 'am Stück'], plank: ['Unterarmstütz', 'Sekunden'] };
  return `<section><h2>Dein Jetztstand</h2><p class="mute">Welches Gewicht schaffst du derzeit etwa 10-mal sauber? Trag ein, was du weißt. Den Rest schätzt die App vorsichtig.</p>${L.length ? `<div>${main.map(i => f(EXM[i])).join('')}</div><details><summary>Weitere Übungen</summary>${L.filter(e => !main.includes(e.id)).map(f).join('')}</details>` : ''}</section>
  <section><h2>Mit dem eigenen Körper</h2><p class="mute">Wie viele schaffst du sauber? Trag 0 ein, wenn noch keine klappt.</p><div>${Object.entries(lv).filter(([k]) => (k !== 'pullup' || P().eq.pull) && (k !== 'dips' || P().eq.dip)).map(([k, [n, u]]) => fld('lv-' + k, n, u, P().levels[k], '0')).join('')}</div></section>`;
}
const secGoal = () => `<section><h2>Ziel</h2><div class="chips">${chip('goal:muscle', P().goal === 'muscle', 'Muskelaufbau')}${chip('goal:strength', P().goal === 'strength', 'Maximalkraft')}</div><p class="mute sm">${P().goal === 'muscle' ? '8 bis 12 Wiederholungen mit mittlerem Gewicht. Gut für den Einstieg.' : '4 bis 6 Wiederholungen mit schwerem Gewicht und langer Pause. Nur mit sicherer Technik.'}</p></section>
  <section><h2>Pausen</h2><div class="chips">${[[.75, 'Kurz'], [1, 'Normal'], [1.35, 'Lang']].map(([v, n]) => chip('rs:' + v, P().rest === v, n)).join('')}</div><p class="mute sm">Schwere Übungen ${Coach.restFor(P(), EXM.bbrow)} s, kleine Übungen ${Coach.restFor(P(), EXM.dbcurl)} s.</p></section>`;
function vSetup() {
  const k = ui.step;
  if (!k) return hero('dbohp', 'Dein Krafttraining') + `<div class="in"><p>Sag der App zuerst, welche Geräte und Scheiben du hast und wo du gerade stehst. Danach bekommst du Trainings mit passenden Gewichten.</p><button class="btn" data-a="st:1">Einrichten</button>${bikeCard()}<button class="btn sec" data-a="setupok">Später einrichten</button><button class="lnk" data-a="imp" style="text-align:center">Vorhandene Sicherung einspielen</button><p class="mute sm">Bei Schmerzen hör sofort auf. Mit Vorerkrankungen, besonders an Rücken, Schulter oder Herz, sprich vorher mit einer Ärztin oder einem Arzt.</p></div>`;
  return `<div class="in"><p class="mute">Schritt ${k} von 3</p>${[secEq, secNow, secGoal][k - 1]()}<div class="row2"><button class="btn sec" data-a="st:${k - 1}">Zurück</button><button class="btn" data-a="${k === 3 ? 'setupok' : 'st:' + (k + 1)}">${k === 3 ? 'Fertig' : 'Weiter'}</button></div></div>`;
}
function vProfile() {
  const off = Object.keys(P().off).filter(i => EXM[i]);
  return `<div class="in"><h1>Einstellungen</h1>${secNow()}${secEq()}${secGoal()}<section><h2>Ton</h2><div class="chips">${chip('snd', P().sound, P().sound ? 'Signalton an' : 'Signalton aus')}</div><p class="mute sm">${Store.native ? 'Während des Trainings bleibt der Bildschirm von selbst an. Der Ton folgt der Medienlautstärke.' : Store.web && navigator.wakeLock ? 'Während des Trainings bleibt der Bildschirm von selbst an, außer im Energiesparmodus. Der Ton folgt der Medienlautstärke.' : 'Lass den Bildschirm während der Pause an, sonst kann der Ton ausbleiben. Die Zeit selbst läuft richtig weiter.'}</p></section>
  ${off.length ? `<section><h2>Ausgeblendete Übungen</h2><div class="chips">${off.map(i => chip('on:' + i, false, EXM[i].n + ' wieder zeigen')).join('')}</div></section>` : ''}
  <section><h2>Speicherung</h2><p id="sync">${syncTxt()}</p></section>
  <section><h2>Sicherung</h2><p class="mute">${Store.native || Store.web ? 'Speichere ab und zu eine Sicherung, zum Beispiel in Google Drive. Damit bekommst du beim Handywechsel alles zurück.' : 'Damit nimmst du deine Einstellungen und Trainings in die eigenständige App mit.'}</p>
  <button class="btn sec" data-a="exp">Sicherung speichern</button>${Store.native ? '' : '<button class="btn sec" data-a="copy">Sicherung kopieren</button>'}<button class="btn sec" data-a="imp">Sicherung einspielen</button></section></div>`;
}
const syncTxt = () => Store.native ? 'Alles liegt nur auf diesem Handy. Die App hat keinen Zugriff auf das Internet.' : Store.web ? 'Alles liegt nur in diesem Browser auf deinem Gerät. Nichts davon wird ins Internet übertragen. Löschst du in Chrome die Websitedaten, ist auch dein Verlauf weg.' : Store.remote === 'ok' ? (Object.keys(st.dirty).length ? 'Wird gerade gesichert …' : 'Alles ist privat in deinem Claude-Konto gesichert.') : Store.remote === 'wait' ? 'Verbindung wird aufgebaut. Bis dahin wird auf diesem Gerät gespeichert.' : 'Die Daten liegen gerade nur in diesem Browser. Öffne die App angemeldet in Claude, damit sie gesichert werden.';

// ---------- Übungsblatt und Tausch ----------
const head = t => `<div class="bar shd"><div><b>${t}</b></div><button class="ic" data-a="close" aria-label="Schließen">${IC.x}</button></div>`;
function vInfo(id) {
  const x = cat(id), close = head(x.n);
  if (!x.pos) return close + stage(id) + `<div class="in"><h1>${x.n}</h1><p>${x.s}</p></div>`;
  const L = Coach.entries(S(), id).at(-1);
  return close + stage(id) + `<div class="in"><section><h1>${x.n}</h1><p class="mute">${x.mt}</p>${L ? `<p>Zuletzt: ${loadTxt(x, L.w)}, ${L.sets.map(s => s.r).join(' / ')} ${x.ld === 'time' ? 's' : 'Wdh'}</p>` : ''}</section>
  <section><h2>Richtige Haltung</h2><div class="pair"><figure>${Fig.svg(x, 'a', { spine: 1 })}<figcaption>Start</figcaption></figure><figure>${Fig.svg(x, 'b', { spine: 1, dots: 1 })}<figcaption>Ende</figcaption></figure></div><ol class="num">${x.pos.map(p => `<li><span>${p[1]}</span></li>`).join('')}</ol><p class="mute sm">Rot sind die Muskeln, die arbeiten. Die grün gepunktete Linie zeigt den Rücken.</p></section>
  <section><h2>So geht die Übung</h2><ul>${x.s.map(s => `<li>${s}</li>`).join('')}</ul><p><b>Atmung:</b> ${x.at}</p></section>
  <section><h2>Häufige Fehler</h2><figure class="bad">${Fig.svg(x, 'w', { spine: 1 })}<figcaption>Falsch: ${x.f[0][1]}</figcaption></figure>${x.f.length > 1 ? `<ul class="x">${x.f.slice(1).map(f => `<li><span>${f[1]}</span></li>`).join('')}</ul>` : ''}</section>
  <button class="btn sec" data-a="off:${id}">${P().off[id] ? 'Wieder vorschlagen' : 'Nicht mehr vorschlagen'}</button></div>`;
}
function vSwap(i) {
  const c = A() || ui.plan, it = c.items[i], used = new Set(c.items.map(q => q.id)), L = Coach.alts(P(), S(), it.id, c.eq, used);
  return head('Übung tauschen') + `<div class="in"><section><h1>Übung tauschen</h1><p class="mute">Statt ${EXM[it.id].n}. Ganz oben stehen die ähnlichsten Übungen.</p></section>${L.length ? `<div class="list">${L.map(e => { const x = Coach.item(P(), S(), e, it.n); return `<button class="li two" data-a="take:${i}:${e.id}">${thumb(e.id)}<span><b>${e.n}</b><span class="mute">${e.mt}<br>${loadTxt(e, x.w)}, ${repTxt(e, x.r)}</span></span></button>`; }).join('')}</div>` : '<p>Mit den gewählten Geräten gibt es gerade keine Alternative.</p>'}
  ${c.items.length > 1 ? `<button class="btn red" data-a="drop:${i}">Übung ganz weglassen</button>` : ''}</div>`;
}
const vImp = pl => head(pl ? 'Radplan einspielen' : 'Sicherung einspielen') + `<div class="in"><section><h1>${pl ? 'Radplan einspielen' : 'Sicherung einspielen'}</h1><p>${pl ? 'Wähl die Plandatei aus, zum Beispiel radplan.json in deinen Downloads. Abgehakte Fahrten und dein Puls bleiben erhalten.' : 'Trainings aus der Sicherung kommen zu deinen vorhandenen dazu. Es wird nichts gelöscht.'}</p></section>
  ${Store.native ? '<button class="btn" data-a="impfile">Datei auswählen</button>' : '<label class="btn" style="text-align:center;cursor:pointer">Datei auswählen<input type="file" id="impf" accept=".json,application/json,text/plain" style="position:absolute;opacity:0;width:1px;height:1px"></label>'}
  <section><label for="imptx"><b>Oder kopierten Text einfügen</b></label><textarea id="imptx" rows="5" style="width:100%;border:1.5px solid var(--line);border-radius:10px;background:var(--card);color:inherit;font:16px/1.4 monospace;padding:10px"></textarea><button class="btn sec" data-a="imptext">Text übernehmen</button></section></div>`;
function takeIn(t) {
  try {
    const j = JSON.parse(t);
    if (j?.app === 'kraft-radplan') { st.bike.plan = Rad.parse(j); Store.saveBike(); sheet = null; renderSheet(); ui.tab = 'train'; ui.bike = true; ui.kw = null; render(true); return toast('Dein Radplan ist eingespielt.'); }
  } catch { return toast('Diese Datei passt nicht zur App.'); }
  try { const r = Store.importText(t); sheet = null; renderSheet(); render(true); toast(r.n || r.prof || r.bike ? `Übernommen: ${r.n} ${r.n === 1 ? 'Training' : 'Trainings'}${r.prof ? ', deine Einstellungen' : ''}${r.bike ? ', dein Radtraining' : ''}.` : 'Alles aus dieser Sicherung ist schon da.'); }
  catch { toast('Das ist keine gültige Sicherung dieser App.'); }
}
const expName = () => { const d = new Date(); return `kraft-training-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`; };
// Aufrufe aus der Android-Hülle
window.appImported = t => takeIn(t);
window.appExported = ok => toast(ok ? 'Sicherung gespeichert.' : 'Die Sicherung konnte nicht gespeichert werden.');
window.appBack = () => {
  if (sheet) act.close(); else if (A()) act.quit(); else if (ui.sum) act.sumok(); else if (!P().ready && ui.step) act.st(ui.step - 1); else if (P().ready && ui.tab !== 'train') act.tab('train'); else if (ui.bike) act.bikeoff(); else if (ui.plan) act.unplan(); else return false;
  return true;
};
// Web-App: Die Zurück-Taste schließt zuerst Fenster und Ansichten, erst danach die App
if (Store.web) {
  const arm = () => { if (!history.state?.kraft) history.pushState({ kraft: 1 }, ''); };
  document.addEventListener('click', arm);
  addEventListener('popstate', () => { if (window.appBack()) arm(); else history.back(); });
}
const vQuit = () => `<div class="in"><h1>Training beenden?</h1><p>Abgehakte Sätze werden gespeichert und zählen für die nächste Steigerung.</p><button class="btn" data-a="close">Weiter trainieren</button><button class="btn sec" data-a="finish">Beenden und speichern</button><button class="btn red" data-a="discard">Training verwerfen</button></div>`;

function renderSheet(top) { const s = $('#sheet'); s.className = sheet ? 'sheet' : ''; s.innerHTML = !sheet ? '' : sheet[0] === 'info' ? vInfo(sheet[1]) : sheet[0] === 'swap' ? vSwap(sheet[1]) : sheet[0] === 'imp' ? vImp(sheet[1]) : vQuit(); if (top) s.scrollTop = 0; }
let lastView = '';
function render(top) {
  const a = A(), m = $('#main'); window.Native?.keepAwake(!!a);
  const v = a ? (a.phase === 'lift' ? vLift() : vMob()) : ui.sum ? vSum() : ui.tab === 'train' ? (ui.bike ? vBike() : ui.plan ? vPlan() : vHome()) : { book: vBook, log: vHist, prof: vProfile }[ui.tab]();
  const y = m.scrollTop, open = [...m.querySelectorAll('details')].map(d => d.open), key = a ? a.phase + a.idx : ui.tab + !!ui.plan + ui.step + !!ui.bike;
  m.innerHTML = v; if (!top && key === lastView) { m.querySelectorAll('details').forEach((d, i) => d.open = open[i]); m.scrollTop = y; } else m.scrollTop = 0; lastView = key;
  $('#rest').innerHTML = vRest(); lastS = null; tick();
  const nav = $('#nav'); nav.hidden = !!a || !!ui.sum || !P().ready; nav.style.display = nav.hidden ? 'none' : '';
  nav.innerHTML = [['train', 'Training', IC.train], ['book', 'Übungen', IC.book], ['log', 'Verlauf', IC.log], ['prof', 'Einstellungen', IC.set]].map(([k, n, i]) => `<button data-a="tab:${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${i}${n}</button>`).join('');
  chartRO.disconnect(); if ($('#chart')) { drawChart(); chartRO.observe($('#chart')); }
}
function toast(t, undo) { $('#live').innerHTML = `<div class="toast">${t}${undo ? ` <button class="lnk" data-a="undo" style="color:inherit;text-decoration:underline;margin-left:10px">Rückgängig</button>` : ''}</div>`; toast.undo = undo; clearTimeout(toastT); toastT = setTimeout(() => $('#live').innerHTML = '', 6000); }

// ---------- Aktionen ----------
const save = () => { Store.saveProfile(); render(); };
const act = {
  tab(k) { ui.tab = k; ui.bike = false; render(true); }, cat(k) { ui.cat = k; render(true); },
  focus(k) { const f = ui.focus; ui.focus = f.includes(k) ? f.filter(x => x !== k) : k === 'full' ? ['full'] : [...f.filter(x => x !== 'full'), k]; keepUi(); render(); },
  min(m) { ui.min = +m; keepUi(); render(); }, eq(k) { const e = eqNow(); e[k] = e[k] ? 0 : 1; ui.eq = e; keepUi(); render(); },
  plan() { const e = eqNow(); e.rack = P().eq.rack; ui.plan = Coach.plan(P(), S(), { focus: ui.focus, min: ui.min, eq: e }); keepUi(); render(true); }, unplan() { ui.plan = null; keepUi(); render(true); },
  start, mob: startMob, mv: d => skipMob(+d), skipwarm() { A().phase = 'lift'; A().timer = null; Store.saveActive(); render(true); },
  pause() { const t = T(); if (t.left != null) { t.end = Date.now() + t.left; delete t.left; } else t.left = t.end - Date.now(); wakeAudio(); Store.saveActive(); render(); },
  info(id) { sheet = ['info', id]; renderSheet(true); }, swap(i) { sheet = ['swap', +i]; renderSheet(true); }, quit() { sheet = ['quit']; renderSheet(true); }, close() { sheet = null; renderSheet(); },
  take(i, id) { const c = A() || ui.plan, old = c.items[i], it = Coach.item(P(), S(), EXM[id], old.n); c.items[i] = it; Coach.warmSets(P(), c.items.filter(q => !q.done.some(Boolean) && !q.warm.some(w => w.d))); if (A()) { A().timer = null; Store.saveActive(); } else keepUi(); act.close(); render(); },
  drop(i) { const c = A() || ui.plan; c.items.splice(i, 1); if (A()) { A().timer = null; A().idx = Math.min(A().idx, c.items.length - 1); Store.saveActive(); } else keepUi(); act.close(); render(true); },
  w(d) { const it = A().items[A().idx], L = Coach.loads(P(), EXM[it.id]), n = +d > 0 ? Coach.above(L, it.w) : Coach.below(L, it.w); if (n == null) return toast(+d > 0 ? 'Mehr geht mit deinen Scheiben nicht.' : 'Leichter geht es nicht.'); it.w = n; it.guess = false; it.why = 'Von dir angepasst'; Store.saveActive(); render(); },
  r(i, d) { const it = A().items[A().idx], ex = EXM[it.id], s = ex.ld === 'time' ? 5 : 1; if (it.done[i]) it.done[i].r = Math.max(0, it.done[i].r + d * s); else { it.plan ||= []; it.plan[i] = Math.max(s, (it.plan[i] ?? it.r) + d * s); } Store.saveActive(); render(); },
  chk: i => check(+i), wc: k => warmCheck(+k),
  cyc(i) { const d = A().items[A().idx].done[i]; d.f = { e: 'o', o: 'h', h: 'e' }[d.f] || 'e'; Store.saveActive(); render(); },
  fe(k) { const t = T(); A().items[t.idx].done[t.set].f = k; Store.saveActive(); render(); },
  sets(d) { const it = A().items[A().idx]; if (+d < 0 && (it.n < 2 || it.done[it.n - 1])) return; it.n = Math.min(8, it.n + +d); Store.saveActive(); render(); },
  go(d) { const a = A(); if (T()?.kind === 'hold') a.timer = null; if (T()) delete T().go; a.idx = Math.max(0, Math.min(a.items.length - 1, a.idx + +d)); Store.saveActive(); render(true); },
  add(s) { const t = T(); t.end += s * 1000; t.phases[0].s = Math.max(5, t.phases[0].s + +s); lastS = null; Store.saveActive(); tick(); }, skip: () => endTimer(), stop() { A().timer = null; Store.saveActive(); render(); },
  holdend() { const t = T(), a = A(), it = a.items[t.idx], ph = t.phases[t.i], d = Math.round(ph.s - (t.end - Date.now()) / 1000); if (ph.l !== 'Halten') return act.stop(); a.timer = null; it.plan ||= []; it.plan[t.set] = Math.max(1, d); check(t.set, true); },
  cool() { const a = A(); a.phase = 'cool'; a.timer = null; Store.saveActive(); render(true); },
  finish() { sheet = null; renderSheet(); if (!A().items.some(i => i.done.some(Boolean))) toast('Kein Satz abgehakt, darum wurde nichts gespeichert.'); finish(); },
  discard() { const old = A(); try { lock?.release(); } catch {} sheet = null; renderSheet(); st.active = null; Store.saveActive(); render(true); toast('Training verworfen.', () => { old.timer = null; st.active = old; Store.saveActive(); render(true); }); },
  sumok() { ui.sum = null; ui.tab = 'train'; render(true); },
  del(id) { Store.delSession(id); render(); toast('Training gelöscht.', () => { Store.delSession(id, true); render(); }); }, undo() { toast.undo?.(); $('#live').innerHTML = ''; },
  own(k) { P().eq[k] = P().eq[k] ? 0 : 1; ui.eq = null; keepUi(); save(); }, dbm(m) { P().dbMode = m; save(); }, pl(p, d) { P().plates[p] = Math.max(0, Math.min(20, (P().plates[p] || 0) + 2 * d)); save(); },
  goal(g) { P().goal = g; save(); }, rs(v) { P().rest = +v; save(); }, snd() { P().sound = P().sound ? 0 : 1; save(); if (P().sound) { wakeAudio(); gong(); } },
  off(id) { if (P().off[id]) delete P().off[id]; else P().off[id] = 1; save(); renderSheet(); }, on(id) { delete P().off[id]; save(); },
  st(k) { ui.step = +k; render(true); }, setupok() { P().ready = true; ui.step = 0; Store.saveProfile(); render(true); },
  bike() { ui.bike = true; ui.kw = null; render(true); }, bikeoff() { ui.bike = false; render(true); }, imppl() { sheet = ['imp', 1]; renderSheet(true); },
  kw(i) { const n = Rad.weeks(st.bike.plan).length; ui.kw = Math.max(0, Math.min(n - 1, +i)); render(); },
  ride(d) { const b = st.bike; if (b.done[d]) delete b.done[d]; else b.done[d] = 1; ui.kw = ui.kw ?? wkNow(); Store.saveBike(); render(); },
  bikekraft() {
    wakeAudio(); const items = ['squat', 'lunge', 'calf', 'bridge', 'plank'].map(i => ({ ...Coach.item(P(), S(), EXM[i], 2) })), f = ['legs', 'abs'];
    for (const i of items) i.rest = 45;
    st.active = { id: 't' + Date.now().toString(36), start: Date.now(), focus: f, eq: eqNow(), items, warm: [], cool: Coach.routine('cool', f, S()), idx: 0, phase: 'lift', timer: null };
    Store.saveActive(); awake(); render(true);
  },
  async exp() {
    if (window.Native) return Native.exportFile(expName(), Store.exportText());
    if (Store.web) { const l = document.createElement('a'), u = URL.createObjectURL(new Blob([Store.exportText()], { type: 'application/json' })); l.href = u; l.download = expName(); document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return toast('Sicherung wird heruntergeladen.'); }
    try { const d = await window.claude?.use('downloads'); if (!d) throw 0; await d.save({ filename: expName(), data: Store.exportText() }); } catch { toast('Speichern ging hier nicht. Nimm „Sicherung kopieren“.'); }
  },
  async copy() { try { await navigator.clipboard.writeText(Store.exportText()); toast('Kopiert. Füg den Text in der anderen App unter „Sicherung einspielen“ ein.'); } catch { toast('Kopieren ging hier nicht. Nimm „Sicherung speichern“.'); } },
  imp() { sheet = ['imp']; renderSheet(true); }, impfile() { Native.importFile(); }, imptext() { takeIn($('#imptx').value.trim()); },
  fig() { pausedFig = !pausedFig; document.querySelectorAll('.play').forEach(b => b.innerHTML = pausedFig ? IC.play : IC.pause); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [k, ...a] = b.dataset.a.split(':'); act[k]?.(...a); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet) act.close(); });
document.addEventListener('change', e => {
  if (e.target.id === 'impf') { e.target.files[0]?.text().then(takeIn); return; }
  if (e.target.id === 'histsel') { ui.hist = e.target.value; ui.chartI = null; return render(); }
  if (e.target.dataset?.hf) {
    const d = e.target.dataset.hf, x = e.target.value.trim(), v = Math.round(num(x));
    if (!x) delete st.bike.hf[d]; else if (v >= 100 && v <= 220) st.bike.hf[d] = v; else { e.target.value = st.bike.hf[d] || ''; return toast('Bitte einen Puls zwischen 100 und 220 eintragen.'); }
    Store.saveBike(); return render();
  }
  const k = e.target.dataset?.c; if (!k) return; const raw = e.target.value.trim(), v = num(raw), p = P();
  if (k === 'fixed') p.fixed = raw || '2';
  else if (k === 'bar' || k === 'handle') { if (v == null || v < 0 || v > 40) { e.target.value = kg(p[k]); return toast('Bitte eine Zahl zwischen 0 und 40 eintragen.'); } p[k] = v; }
  else if (k.startsWith('st-')) { const id = k.slice(3); if (!raw) delete p.starts[id]; else if (v > 0 && v <= 400) p.starts[id] = { w: v, at: Date.now() }; else { e.target.value = ''; return toast('Bitte ein Gewicht in kg eintragen.'); } }
  else if (k.startsWith('lv-')) p.levels[k.slice(3)] = raw === '' ? null : Math.max(0, Math.min(600, Math.round(v || 0)));
  Store.saveProfile();
});
Store.on = w => { if (w === 'status' || (w === 'ready' && booted)) { const s = $('#sync'); if (s) s.textContent = syncTxt(); return; } if (!booted) { if (w === 'ready' || P().ready) boot(); return; } if (!document.activeElement?.matches('input')) render(); };
// Private Vorschau: ein beiliegender Plan wird angezeigt, solange keiner eingespielt ist
async function preload() { if (!window.KRAFT_PLAN || st.bike.plan) return; try { const p = Rad.parse(await (await fetch(window.KRAFT_PLAN)).json()); if (!st.bike.plan) { st.bike.plan = p; render(); } } catch {} }
function boot() { if (booted) return; booted = true; preload(); render(true); if (A()) awake(); }
function begin(d) { if (d?.tab) Object.assign(ui, d); if (P().ready || A()) boot(); else setTimeout(boot, 8000); Store.connect(); requestAnimationFrame(frame); }
window.claude?.hot?.snapshot?.(() => ({ tab: ui.tab, step: ui.step, cat: ui.cat, sum: ui.sum }));
if (window.claude?.hot?.ready) claude.hot.ready(begin); else begin(window.claude?.hot?.data);
}
