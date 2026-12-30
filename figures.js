/* Zeichnet die Übungsbilder: eine Figur aus Gelenkpunkten, Start und Ende lassen sich ineinander bewegen.
   Pose: h Hüfte, t Oberkörperneigung (0 aufrecht, 90 nach rechts liegend), b Rückenkrümmung (+ rund, - hohl), n Kopfneigung,
   H Hand (absolut) oder Hr (relativ zur Schulter), F Knöchel, f Fußwinkel, ...2 = hintere Seite, v Ansicht s/f/b. */
const Fig = (() => {
  const T = 52, U = 30, A = 29, TH = 43, SH = 43, rad = d => d * Math.PI / 180;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
  function ik(o, t, l1, l2, dir) {
    let dx = t[0] - o[0], dy = t[1] - o[1], d = Math.hypot(dx, dy) || .01;
    const ux = dx / d, uy = dy / d; d = Math.min(d, l1 + l2 - .05); d = Math.max(d, Math.abs(l1 - l2) + .05);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    return { m: [o[0] + ux * a + uy * h * dir, o[1] + uy * a - ux * h * dir], e: [o[0] + ux * d, o[1] + uy * d] };
  }
  function solve(p) {
    const v = p.v || 's', t = rad(p.t || 0), tl = T * (p.ts || 1), u = [Math.sin(t), -Math.cos(t)], back = [u[1], -u[0]];
    const s = add(p.h, mul(u, tl)), hd = rad((p.t || 0) + (p.n || 0)), hu = [Math.sin(hd), -Math.cos(hd)];
    const head = p.hd ? add(s, p.hd) : add(s, mul(hu, 22)), j = { h: p.h, s, u, back, head, hu, v, p };
    j.mid = add(mul(add(p.h, s), .5), mul(back, (p.b || 0)));
    j.ctl = add(mul(add(p.h, s), .5), mul(back, (p.b || 0) * 2));
    if (v === 's') {
      let H = p.H || (p.Hr && add(s, p.Hr));
      if (p.bp === 'back') j.bar = add(s, add(mul(back, 10), mul(u, 1)));
      if (p.bp === 'hip') j.bar = add(p.h, add(mul(back, -15), mul(u, 2)));
      if (j.bar) H = j.bar;
      const H2 = p.H2 || H, F2 = p.F2 || p.F;
      j.a1 = ik(s, H, U, A, -1); j.a2 = ik(add(s, [2, 0]), add(H2, [2, 0]), U, A, -1);
      j.l1 = ik(p.h, p.F, TH, SH, 1); j.l2 = ik(p.h, F2, TH, SH, 1);
      for (const q of [j.a1, j.a2, j.l1, j.l2]) q.m[1] = Math.min(q.m[1], 198); // nichts ragt in den Boden
      j.f1 = p.f || 0; j.f2 = p.f2 ?? j.f1;
      j.bar = j.bar || j.a1.e;
    } else {
      const cx = p.h[0], sw = 18, hw = 9, mir = q => [2 * cx - q[0], q[1]], sy = s[1] + 3 - (p.sh || 0);
      j.sr = [cx + sw, sy]; j.sl = mir(j.sr); j.hr = [cx + hw, p.h[1]]; j.hl = mir(j.hr);
      j.a1 = ik(j.sr, p.H, U, A, -1); j.l1 = ik(j.hr, p.F, TH, SH, 1);
      j.a2 = { m: mir(j.a1.m), e: mir(j.a1.e) }; j.l2 = { m: mir(j.l1.m), e: mir(j.l1.e) };
      j.bar = [cx, j.a1.e[1]];
    }
    return j;
  }
  const r1 = x => Math.round(x * 10) / 10, P = q => r1(q[0]) + ' ' + r1(q[1]);
  const line = (pts, w, c, x = '') => `<path d="M${pts.map(P).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const circ = (c, r, f, x = '') => `<circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r}" fill="${f}" ${x}/>`;
  const rect = (x, y, w, h, f, r = 0) => `<rect x="${r1(x)}" y="${r1(y)}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
  const lerp = (a, b, k) => a + (b - a) * k, near = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  function plate(c, r) { return circ(c, r, 'var(--iron)') + circ(c, r - 3.5, 'var(--plate)') + circ(c, r * .42, 'var(--iron)') + circ(c, 2.4, 'var(--steel)'); }
  function db(c, ang) {
    if (ang == null) return circ(c, 9, 'var(--iron)') + circ(c, 6, 'var(--plate)') + circ(c, 2.4, 'var(--steel)');
    return `<g transform="translate(${P(c)}) rotate(${r1(ang)})">` + rect(-12, -2, 24, 4, 'var(--steel)', 1) + rect(-15, -8, 8, 16, 'var(--plate)', 2) + rect(7, -8, 8, 16, 'var(--plate)', 2) + rect(-17.5, -5, 3, 10, 'var(--iron)', 1) + rect(14.5, -5, 3, 10, 'var(--iron)', 1) + '</g>';
  }
  const props = {
    bench: (a, b, y) => rect(a + 8, y + 7, 5, 205 - y - 7, 'var(--iron)') + rect(b - 13, y + 7, 5, 205 - y - 7, 'var(--iron)') + rect(a + 2, 202, 17, 3, 'var(--iron)') + rect(b - 19, 202, 17, 3, 'var(--iron)') + rect(a, y, b - a, 9, 'var(--pad)', 4),
    dip: (a, b, y) => rect(a + 4, y, 5, 205 - y, 'var(--iron)') + rect(a - 14, 201, 50, 4, 'var(--iron)', 2) + rect(a, y - 2, b - a, 6, 'var(--steel)', 3),
    hang: (x, y) => rect(x - 26, -22, 5, y + 22, 'var(--iron)') + rect(x - 26, y - 2.5, 28, 4, 'var(--iron)') + circ([x, y], 4, 'var(--steel)'),
    bar: y => rect(40, -22, 6, 227, 'var(--iron)') + rect(194, -22, 6, 227, 'var(--iron)') + rect(40, y - 2.5, 160, 5, 'var(--steel)', 2),
    wall: (x, w) => rect(x, -22, w, 227, 'var(--wall)'),
    bike: a => {
      const B = [116, 170], R = [66, 171], F = [184, 171], S = [97, 116], K = [168, 118], q = [B[0] + 13 * Math.cos(a), B[1] + 13 * Math.sin(a)], z = [2 * B[0] - q[0], 2 * B[1] - q[1]], C = 'var(--plate)';
      const w = c => circ(c, 32, 'none', 'stroke="var(--iron)" stroke-width="4"') + [0, 1, 2, 3].map(i => { const t = a + i * Math.PI / 4, d = [31 * Math.cos(t), 31 * Math.sin(t)]; return line([add(c, d), add(c, mul(d, -1))], .8, 'var(--steel)'); }).join('') + circ(c, 3.5, 'var(--iron)');
      return w(R) + w(F) + line([B, z], 4, 'var(--steel)') + line([R, B, K, S, R], 4.5, C) + line([S, B], 4.5, C) + line([K, F], 4.5, 'var(--iron)') + line([S, [95, 111]], 4, 'var(--iron)') + line([[86, 111], [104, 111]], 6, 'var(--iron)') + line([K, [167, 111], [176, 111], [181, 117], [176, 124]], 4, 'var(--iron)') + circ(B, 8, 'none', 'stroke="var(--iron)" stroke-width="3"') + line([B, q], 4, 'var(--steel)') + line([add(q, [-6, 0]), add(q, [6, 0])], 4, 'var(--iron)');
    },
    mat: (a, b) => rect(a, 203, b - a, 4, 'var(--pad)', 2)
  };
  const joint = (j, k) => ({
    back: add(j.mid, mul(j.back, j.v === 's' ? 9 : 0)), belly: add(near(j.h, j.s, .4), mul(j.back, j.v === 's' ? -9 : 0)), hip: j.h, head: j.head,
    neck: near(j.s, j.head, .35), shoulder: j.sr || j.s, elbow: j.a1.m, hand: j.a1.e, knee: j.l1.m, foot: j.l1.e, knee2: j.l2.m, foot2: j.l2.e, elbow2: j.a2.m
  })[k];
  function body(ex, p, opt) {
    const j = solve(p), v = j.v, hl = opt.wrong ? [] : ex.m || [], M = 'var(--muscle)', far = 'var(--skin2)', skin = 'var(--skin)';
    const leg = (o, l, f, isFar) => {
      const sk = isFar ? far : skin, sh = isFar ? 'var(--short2)' : 'var(--short)', fr = rad(f);
      let foot = v === 's' ? line([l.e, add(l.e, [14 * Math.cos(fr), 14 * Math.sin(fr)])], 9, isFar ? 'var(--shoe2)' : 'var(--shoe)') : line([l.e, add(l.e, [l === j.l1 ? 4 : -4, 2])], 9, 'var(--shoe)');
      let s = foot + line([o, l.m], 16, sk) + line([l.m, l.e], 11.5, sk) + line([near(o, l.m, .3), near(o, l.m, .3)], 13, sk) + line([o, near(o, l.m, .5)], 18.5, sh);
      if (!isFar && hl.includes('thigh')) s += line([near(o, l.m, .3), near(o, l.m, .88)], 8, M);
      if (!isFar && hl.includes('ham')) { const d = v === 's' ? mul([(l.m[1] - o[1]) / TH, -(l.m[0] - o[0]) / TH], -4.5) : [0, 0]; s += line([add(near(o, l.m, .3), d), add(near(o, l.m, .85), d)], 6.5, M); }
      if (!isFar && hl.includes('calf')) { const d = mul([(l.e[1] - l.m[1]) / SH, -(l.e[0] - l.m[0]) / SH], v === 's' ? -2 : 0); s += line([add(near(l.m, l.e, .18), d), add(near(l.m, l.e, .5), d)], 7.5, M); }
      return s;
    };
    const arm = (o, a, isFar) => {
      const sk = isFar ? far : skin;
      let s = line([o, a.m], 11, sk) + line([a.m, a.e], 9, sk) + line([o, near(o, a.m, .38)], 13.5, isFar ? 'var(--shirt2)' : 'var(--shirt)') + circ(a.e, 5.2, sk);
      if (!isFar || v !== 's') {
        if (hl.includes('delt')) s += circ(near(o, a.m, .12), 6.2, M);
        const q = mul([(a.m[1] - o[1]) / U, -(a.m[0] - o[0]) / U], v === 's' ? 2.4 : 0);
        if (hl.includes('biceps')) s += line([add(near(o, a.m, .45), q), add(near(o, a.m, .82), q)], 6, M);
        if (hl.includes('triceps')) s += line([add(near(o, a.m, .45), mul(q, -1)), add(near(o, a.m, .85), mul(q, -1))], 6, M);
      }
      return s;
    };
    const headG = () => {
      const c = j.head, ang = (p.t || 0) + (p.n || 0);
      let s = v === 's' ? line([j.s, near(j.s, c, .6)], 9, skin) : (p.hd ? '' : line([j.s, c], 10, skin));
      s += circ(c, 11.5, skin);
      const face = p.face || v;
      s += `<g transform="translate(${P(c)}) rotate(${r1(v === 's' || p.face ? ang : 0)})">`;
      if (face === 's') s += '<path d="M10.8 -1l4 4.2l-4.6 1.4z" fill="var(--skin)"/><path d="M7.5 -9.5A12.2 12.2 0 1 0 -5 11C-3 5 -4 1 -1 -3C3 -4 7 -5 7.5 -9.5z" fill="var(--hair)"/><circle cx="6.5" cy="-.5" r="1.3" fill="var(--hair)"/>';
      else if (face === 'b') s += '<path d="M-12 3A12 12 0 1 1 12 3C8 10 -8 10 -12 3z" fill="var(--hair)"/>';
      else s += '<path d="M-12 -1A12 12 0 1 1 12 -1C8 -6 -7 -7 -12 -1z" fill="var(--hair)"/><circle cx="-4" cy="1" r="1.3" fill="var(--hair)"/><circle cx="4" cy="1" r="1.3" fill="var(--hair)"/>';
      return s + '</g>';
    };
    let o = '';
    if (v === 's') {
      const sp = c => `M${P(p.h)}Q${P(j.ctl)} ${P(j.s)}`, q = k => { const a = near(p.h, j.ctl, k), b = near(j.ctl, j.s, k); return near(a, b, k); };
      const load = !ex.eqd ? '' : ex.eqd === 'bb' ? plate(j.bar, ex.pr || 15) : null, da = p.da;
      const seg = (a, b, off, w) => line([.0, .25, .5, .75, 1].map(i => add(q(a + (b - a) * i), mul(j.back, off))), w, M);
      if (ex.eqd === 'db' && !ex.one) o += db(j.a2.e, da);
      o += arm(add(j.s, [2, 0]), j.a2, true) + leg(p.h, j.l2, j.f2, true);
      o += circ(p.h, 10.5, 'var(--short)');
      o += `<path d="${sp()}" fill="none" stroke="var(--shirt)" stroke-width="21" stroke-linecap="round"/>` + circ(p.h, 10.5, 'var(--short)');
      if (hl.includes('back')) o += seg(.45, .95, 5, 8); if (hl.includes('low')) o += seg(.12, .5, 5.5, 7);
      if (hl.includes('chest')) o += seg(.68, .92, -5.5, 9); if (hl.includes('abs')) o += seg(.2, .6, -5.5, 7);
      if (opt.spine) o += `<path d="${sp()}" transform="translate(${P(mul(j.back, 14.5))})" fill="none" stroke="${opt.wrong ? 'var(--bad)' : 'var(--ok)'}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>`;
      o += leg(p.h, j.l1, j.f1, false);
      if (hl.includes('glute')) o += circ(add(p.h, add(mul(j.back, 5), [0, 1])), 6.5, M);
      o += headG();
      if (ex.eqd === 'db') o += db(j.a1.e, da); if (load) o += load;
      o += arm(j.s, j.a1, false);
    } else {
      const bent = p.ts && p.ts < .8;
      o += leg(j.hl, j.l2, 0) + leg(j.hr, j.l1, 0);
      const arms = arm(j.sl, j.a2) + arm(j.sr, j.a1);
      const tors = `<path d="M${P(add(j.sl, [-3, -4]))}Q${P(add(j.s, [0, -5]))} ${P(add(j.sr, [3, -4]))}L${P(add(j.hr, [5, 2]))}L${P(add(j.hl, [-5, 2]))}z" fill="var(--shirt)" stroke="var(--shirt)" stroke-width="5" stroke-linejoin="round"/>` + rect(j.hl[0] - 9, j.h[1] - 5, 36, 13, 'var(--short)', 5);
      const lats = hl.includes('back') ? [j.sl, j.sr].map((q, i) => line([add(q, [i ? -5 : 5, 8]), add(near(q, i ? j.hr : j.hl, .6), [i ? -4 : 4, 0])], 9, M)).join('') : '';
      if (v === 'b') o += arms + tors + lats + headG();
      else o += tors + lats + (bent ? arms + headG() : headG() + arms);
      if (ex.eqd === 'db') o += db(j.a1.e, p.da ?? 0) + db(j.a2.e, -(p.da ?? 0));
    }
    return { o, j };
  }
  const TWEEN = ['h', 'H', 'Hr', 'H2', 'F', 'F2', 'hd'], NUM = ['t', 'b', 'n', 'f', 'f2', 'da', 'sh', 'ts'];
  function mix(a, b, k) {
    const p = { ...a };
    for (const q of TWEEN) { const x = a[q] || (q === 'H2' ? a.H : q === 'F2' ? a.F : 0), y = b[q] || (q === 'H2' ? b.H : q === 'F2' ? b.F : 0); if (x && y) p[q] = near(x, y, k); }
    for (const q of NUM) if (a[q] != null || b[q] != null) p[q] = lerp(a[q] || 0, b[q] || 0, k);
    if (a.da == null && b.da == null) delete p.da;
    if (!a.ts && !b.ts) delete p.ts;
    if (a.f2 == null && b.f2 == null) delete p.f2;
    return p;
  }
  function inner(ex, p, opt = {}) {
    const { o, j } = body(ex, p, opt); const pr = opt.props || (opt.wrong && ex.wp) ? opt.props || ex.wp : ex.props || [];
    let s = rect(-900, 205, 2040, 600, 'var(--floor)') + rect(-900, 205, 2040, 2.5, 'var(--floorline)') + pr.map(([k, ...a]) => props[k](...a)).join('') + o;
    if (opt.wrong && ex.f) { const c = joint(j, ex.f[0][0]); s += circ(c, 19, 'none', 'stroke="var(--bad)" stroke-width="4"'); }
    if (opt.dots) spread(ex.pos.map(([k]) => joint(j, k))).forEach((c, i) => { s += circ(c, 8.5, 'var(--dot)', 'stroke="var(--dotline)" stroke-width="2"') + `<text x="${r1(c[0])}" y="${r1(c[1] + 4)}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--dotline)">${i + 1}</text>`; });
    return s;
  }
  // Nummern auseinanderschieben, wenn Gelenke dicht beieinander liegen
  function spread(pts) {
    pts = pts.map(p => [...p]);
    for (let n = 0; n < 30; n++) for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) {
      let dx = pts[k][0] - pts[i][0], dy = pts[k][1] - pts[i][1], d = Math.hypot(dx, dy);
      if (d < 21) { if (d < 1) { dx = 1; dy = 0; d = 1; } const m = (21.5 - d) / 2 / d; pts[i][0] -= dx * m; pts[i][1] -= dy * m; pts[k][0] += dx * m; pts[k][1] += dy * m; }
    }
    return pts;
  }
  // Bodenübungen enger zuschneiden, damit die Figur groß bleibt
  function box(ex) {
    if (ex.vb) return ex.vb;
    let top = 999, x0 = 999, x1 = -999;
    for (const p of [ex.a, ex.b, ex.w]) if (p) { const j = solve(p); top = Math.min(top, j.head[1], j.a1.e[1], j.a2.e[1], j.l1.m[1], j.l1.e[1], j.l2.e[1], j.h[1]); for (const q of [j.head, j.h, j.a1.e, j.a2.e, j.a1.m, j.a2.m, j.l1.m, j.l2.m, j.l1.e, j.l2.e]) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); } }
    top -= 26; if ((ex.props || []).some(q => /hang|bar|wall/.test(q[0]))) top = Math.min(top, 20);
    top = Math.max(-22, Math.min(74, top));
    x0 -= 24; x1 += 24; if (x1 - x0 < 130) { const c = (x0 + x1) / 2; x0 = c - 65; x1 = c + 65; }
    return ex.vb = `${Math.round(x0)} ${Math.round(top)} ${Math.round(x1 - x0)} ${Math.round(220 - top)}`;
  }
  const svg = (ex, which, opt = {}) => {
    const p = which === 'w' ? ex.w : ex[which], label = `${ex.n}: ${{ a: 'Startposition', b: 'Endposition', w: 'Fehlerbild' }[which]}`;
    return `<svg class="fig" viewBox="${box(ex)}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="${label}">${inner(ex, p, { ...opt, wrong: which === 'w' })}</svg>`;
  };
  return { svg, inner, mix, solve, box };
})();
