'use strict';
/* Группа ботов в бою: кто прикрывает огнём, кто обходит, когда кинуть дым, светошумовую или осколочную, когда стрелять из РПГ.
   Решает компьютер, который ведёт ботов; остальным приходят готовые броски, выстрелы и позы. */
const TAC_ON = [.35, .8, 1], TAC_RPG = [0, .3, .5];
const Tactics = {
  t: 0, L: [], side: 1, tm: 0, reset() { this.t = 0; this.tm = 0; this.L = []; this.fl = this.sm = this.rp = 0; },
  k() { return TAC_ON[G.cfg.dif] ?? .8; },
  /* снаряжение: дым и светошумовые у опытных, один-два гранатомёта на всех */
  gear(b) {
    b.smk = b.fls = b.rk = 0; if (b.kind === 'dummy') return; const pm = b.kind === 'pmc', k = this.k(); if (Math.random() < (pm ? .7 : .2) * k) b.smk = 1; if (Math.random() < (pm ? .6 : .12) * k) b.fls = 1;
    const wv = G.mode === 'waves', n = wv ? Waves.n : 0; if (wv ? n < 4 : !pm) return; const has = G.actors.filter(a => a.rg && !a.dead).length, max = wv && n > 8 && G.cfg.dif === 2 ? 2 : 1; if (has < max && Math.random() < (wv ? .4 : 1) * (TAC_RPG[G.cfg.dif] ?? .3)) { b.rk = 2; b.rg = 1; }
  },
  /* труба РПГ: за спиной, в руках или рядом с телом */
  tube(a) {
    if (!a.rg) return; if (!a.rpgM) { a.rpgM = buildRpg(); a.body.g.add(a.rpgM.root); } const r = a.rpgM.root, R = a.rig, N = R.j[J.neck]; if (a.rp) { r.visible = true; a.tb = 0; return; }
    if (a.dead || a.ko) { if (a.tb !== 2) { a.tb = 2; const p = R.j[J.pel], x = p.x + .45, z = p.z + .2; r.position.set(x, a.G.W.floor(x, z, p.y + .3, .05, .2).y + .05, z); r.rotation.set(0, (a.yaw || 0) + .7, 1.5); r.visible = true; } return; }
    a.tb = 1; r.visible = true; a.rpgM.mag.visible = false; if (!R.F) return; const m = this._m ??= new THREE.Matrix4(), z = this._z ??= V3(), x = this._x ??= V3(), y = this._y ??= V3(); z.copy(R.U).multiplyScalar(-.9).addScaledVector(R.R, .42).normalize(); y.copy(R.F).negate(); x.crossVectors(y, z).normalize(); y.crossVectors(z, x); r.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z)); r.position.copy(N).addScaledVector(R.F, -.27).addScaledVector(R.U, -.2);
  },
  /* каждые полсекунды: собрать тех, кто воюет с одной целью рядом друг с другом */
  tick(dt, G) {
    if (Net.live && !Net.host) return; this.tm += dt; if ((this.t -= dt) > 0) return; this.t = .45; const S = new Map();
    for (const b of G.actors) if (b instanceof Bot && !b.dead && !b.ko && b.state === 'fight' && b.tgt && !b.tgt.dead && b.kind !== 'dummy' && !(b.conc > 0)) { const k = (b.tgt.nid ?? 'p') + (G.mode === 'waves' ? '' : b.kind); (S.get(k) || S.set(k, []).get(k)).push(b); }
    for (const L of S.values()) { while (L.length) { const a = L.shift(), g = [a]; for (let i = L.length - 1; i >= 0; i--) if (L[i].pos.distanceTo(a.pos) < 45) g.push(L.splice(i, 1)[0]); this.squad(g, G); } }
  },
  squad(g, G) {
    const k = this.k(), lead = g.reduce((a, b) => b.seenT < a.seenT ? b : a), T = lead.last, age = lead.seenT, tm = this.tm; g.sort((a, b) => a.pos.distanceTo(T) - b.pos.distanceTo(T));
    /* кто видит цель, подсказывает остальным, где она */ if (age < 1.5) for (const b of g) if (b !== lead && b.seenT > 2.2) { b.last.set(T.x + rnd(-1.2, 1.2), T.y, T.z + rnd(-1.2, 1.2)); b.seenT = 2; }
    const mov = g.filter(b => b.fk > 0), base = g.filter(b => !(b.fk > 0)); for (const b of base) b.cov = mov.length ? 1.2 : 0; if (Math.random() > k) return;
    const fit = b => !b.th && !b.rt && !b.rl && b.hp.total() > b.hp.totalMax() * .5 && !b.hp.frac.lleg && !b.hp.frac.rleg;
    if (this.rocket(g, T, age, G)) return; if (this.throwAt(g, T, age, G, fit)) return;
    /* обход: пока остальные держат цель, один или двое заходят сбоку */
    const max = g.length > 4 ? 2 : g.length > 1 ? 1 : age > 3 && g[0].kind === 'pmc' ? 1 : 0; if (mov.length >= max || tm < (this.fl || 0)) return; const c = base.filter(b => fit(b) && (b.skill > .35 || b.siege) && b.pos.distanceTo(T) < 70 && b.pos.distanceTo(T) > 9); if (!c.length) return;
    const b = c.find(b => !b.seen) || c[c.length - 1], w = this.way(b, T, G); this.fl = tm + (w ? 5 : 1.5); if (!w) return; const sm = w.open > .34 && this.screen(g, b, T, w, G); b.fk = 16; b.path = null; b.wp = w.P; b.go2 = sm ? 2.6 : 0; b.coverT = 9; b.lnT = 0;
  },
  /* путь во фланг: точка сбоку от цели, лучше закрытая, и дорога, которую цель меньше видит */
  way(b, T, G) {
    const W = G.W, dx = b.pos.x - T.x, dz = b.pos.z - T.z, a0 = Math.atan2(dz, dx), d = Math.hypot(dx, dz), e = V3(T.x, T.y + 1.5, T.z), p = V3(), C = []; this.side = -this.side;
    for (let i = 0; i < 12; i++) { const s = i % 4 === 3 ? -this.side : this.side, a = a0 + s * rnd(.85, 1.8), r = clamp(d * rnd(.5, .85), 8, 26), x = T.x + Math.cos(a) * r, z = T.z + Math.sin(a) * r; if (!W.free(x, z)) continue; p.set(x, W.h(x, z) + 1.1, z); C.push([W.los(e, p) ? 1 : 0, x, z, a0 + s * .45, s]); }
    C.sort((a, b) => a[0] - b[0]); let best = null; for (const [vis, x, z, am] of C.slice(0, 2)) {
      const r = d * 1.08, mx = T.x + Math.cos(am) * r, mz = T.z + Math.sin(am) * r, m = W.free(mx, mz); let P = m && W.path(b.pos.x, b.pos.z, mx, mz); if (P) { const Q = W.path(mx, mz, x, z); if (!Q) continue; P = P.concat(Q); } else P = W.path(b.pos.x, b.pos.z, x, z); if (!P) continue;
      let l = 0, n = 0, o = 0, q = [b.pos.x, b.pos.z], mid = null; for (const c of P) { const h = Math.hypot(c[0] - q[0], c[1] - q[1]), N = Math.min(8, Math.ceil(h / 3)); for (let i = 1; i <= N; i++) { const u = i / N; p.set(lerp(q[0], c[0], u), 0, lerp(q[1], c[1], u)); p.y = W.h(p.x, p.z) + 1.2; n++; if (W.los(e, p)) { o++; mid ??= [p.x, p.z]; } } l += h; q = c; }
      if (l > d * 3.2 + 12 || l > 110) continue; const c = l + o * 5 + vis * 12; if (!best || c < best.c) best = { c, P, open: n ? o / n : 0, mid }; } return best;
  },
  /* дым между целью и тем, кто побежит */
  screen(g, b, T, w, G) {
    if (this.tm < (this.sm || 0) || !w.mid) return false; const n = V3(lerp(T.x, w.mid[0], .55), 0, lerp(T.z, w.mid[1], .55)); n.y = G.W.h(n.x, n.z); if (Smoke.list.some(c => c.o.distanceTo(n) < 9 && c.t < 20)) return true; const h = g.find(a => a.smk && a !== b && this.lob(a, 'smk', n)) || (b.smk && this.lob(b, 'smk', n) ? b : null); if (!h) return false; this.sm = this.tm + 14; return true;
  },
  throwAt(g, T, age, G, fit) {
    /* раненый на открытом месте прикрывается дымом */ const h = g.find(b => b.smk && b.seen && b.hp.total() < b.hp.totalMax() * .5 && b.pos.distanceTo(T) > 13); if (h && this.tm > (this.sm || 0)) { const d = V3().subVectors(T, h.pos).setY(0).normalize().multiplyScalar(6).add(h.pos); d.y = G.W.h(d.x, d.z); if (this.lob(h, 'smk', d)) { this.sm = this.tm + 14; h.coverT = 0; return true; } }
    if (age < 1.8 || age > 8 || this.tm < (this.nd || 0) || g.some(b => b.pos.distanceTo(T) < 6)) return false;
    /* цель засела: ослепить и сразу зайти, а если светошумовой нет, выкурить осколочной */
    const f = g.find(b => b.fls && b.pos.distanceTo(T) < 27 && b.pos.distanceTo(T) > 6 && this.lob(b, 'fls', T)); if (f) { this.nd = this.tm + 9; const R = g.filter(b => fit(b) && b.pos.distanceTo(T) < 32 && !(b.fk > 0)).slice(0, 2); for (const b of g) b.shy = 5; for (const b of R) { if (b === f && R.length > 1) continue; b.fk = 9; b.go2 = 3.4; b.path = null; const q = G.W.randFree(T.x, T.z, 2.2); b.wp = G.W.path(b.pos.x, b.pos.z, q[0], q[1]); b.coverT = 7; } return true; }
    const n = g.find(b => b.nade && b.pos.distanceTo(T) > 9 && b.pos.distanceTo(T) < 31 && this.lob(b, 'f1', T)); if (n) { this.nd = this.tm + 8; return true; } return false;
  },
  /* бросок навесом в точку: перебираем углы, пока дуга не пройдёт мимо стен. Попасть в окно или дверь тоже можно */
  lob(b, k, T) {
    if (b.th || b.rt || b.rl || b.prone || b.conc > 0) return false; const W = b.G.W, p = V3(b.pos.x, b.pos.y + 1.75, b.pos.z), dx = T.x - p.x, dz = T.z - p.z, l = Math.hypot(dx, dz) * (k === 'smk' ? .97 : .93), dy = T.y + .1 - p.y; if (l < 4 || l > 32) return false; const q = V3(), o = V3(), d = V3();
    for (const a of [.72, .5, .95, .28, .12]) { const c = Math.cos(a), t2 = l * Math.tan(a) - dy; if (t2 <= 0) continue; const v = Math.sqrt(4.905 * l * l / (c * c * t2)); if (v > 19) continue; const vh = v * c, vy = v * Math.sin(a), tt = l / vh; let ok = true; o.copy(p); for (let i = 1; i <= 8 && ok; i++) { const t = tt * i / 8 * .93, s = vh * t / Math.hypot(dx, dz); q.set(p.x + dx * s, p.y + vy * t - 4.905 * t * t, p.z + dz * s); d.subVectors(q, o); const m = d.length(); if (W.ray(o, d.divideScalar(m), m)) ok = false; o.copy(q); } if (!ok) continue;
      const e = 1 + rnd(-.05, .05), L = Math.hypot(dx, dz), w = rnd(-.04, .04); b.th = { t: 0, k, y: Math.atan2(-dx, -dz), v: V3((dx / L - dz / L * w) * vh * e, vy * e, (dz / L + dx / L * w) * vh * e) }; b[k === 'smk' ? 'smk' : k === 'fls' ? 'fls' : 'nade']--; return true; }
    return false;
  },
  /* гранатомёт: по укрытию, за которым сидит цель */
  rocket(g, T, age, G) {
    const tv = G.actors.some(a => a.veh && !a.dead && a.pos.distanceTo(T) < 5); if (this.tm < (this.rp || 0) - (tv ? 8 : 0)) return false; for (const b of g) {
      const d = b.pos.distanceTo(T); if (!b.rk || b.th || b.rl || b.prone || b.fk > 0 || d < 15 || d > (tv ? 130 : 90) || age > 10 || age < (tv ? 0 : d > 40 ? .6 : 1.4)) continue; if (g.some(a => a !== b && a.pos.distanceTo(T) < 8)) continue; const W = G.W, e = V3(b.pos.x, b.pos.y + 1.55, b.pos.z), a = V3(T.x, T.y + 1, T.z), v = V3().subVectors(a, e).normalize(), h = W.ray(e, v, d + 1); if (h && h.t < d - 4 && !h.box?.veh) continue;
      const bk = v.clone().negate(), wl = W.ray(e, bk, 2.4); if (wl) continue; if (G.actors.some(q => q !== b && !q.dead && b.ally(q) && V3().subVectors(q.pos, b.pos).setY(0).length() < 5 && V3().subVectors(q.pos, b.pos).normalize().dot(bk) > .8)) continue;
      b.rt = { t: 0, p: a.addScaledVector(V3(rnd(-1, 1), rnd(-.3, .5), rnd(-1, 1)), b.D.err * .45), d: lerp(1.5, 2.1, 1 - b.skill) * (b.D.react > 1.5 ? 1.15 : 1) }; b.path = null; b.run = false; b.crT = 0; b.lnT = 0; this.rp = this.tm + rnd(14, 24); return true; } return false;
  },
};
Object.assign(Bot.prototype, {
  /* взять трубу в руки или убрать за спину */
  shoulder(on) { if (!!this.rp === on) return; this.rp = on; Tactics.tube(this); const R = this.rpgM; if (on) { this.gun0 = this.body.gun; this.gun0.root.visible = false; this.body.gun = R; R.mag.visible = this.rpi = true; R.mag.position.z = -.211; SND.click('cloth', this.pos); } else { this.body.gun = this.gun0; this.gun0.root.visible = true; this.rpi = false; } },
  /* бросок и выстрел идут по времени; true — бот занят этим */
  tacAct(dt) {
    if (this.shy > 0) this.shy -= dt; if (this.cov > 0) this.cov -= dt;
    if (this.fk > 0) { this.fk -= dt; if (this.go2 > 0) { if ((this.go2 -= dt) <= 0) this.go2 = 0; } if (!this.go2 && this.wp) { this.path = this.wp; this.pi = 0; this.run = true; this.wp = null; this.crT = 0; } else if (!this.wp && !this.path) { this.fk = 0; this.coverT = rnd(.4, 1.2); } if (this.fk <= 0) { this.wp = null; this.go2 = 0; } }
    const h = this.th; if (h) { if (this.conc > 0) this.th = null; else { h.t += dt; if (!h.p && h.t > .12) { h.p = 1; SND.click('pin', this.head()); } if (!h.o && h.t >= ACTS.nade.rel) { h.o = 1; const s = V3(this.pos.x, this.pos.y + 1.75, this.pos.z); Nades.throw(s, h.v, this, this.G, h.k); } if (h.t >= ACTS.nade.d) this.th = null; } }
    const r = this.rt; if (r) { if (this.conc > 0 || this.rl) { this.rt = null; this.shoulder(false); return false; } r.t += dt; this.shoulder(true); this.path = null; if (!r.o && r.t >= r.d) { r.o = 1; this.rk--; this.rpi = false; this.rpgM.mag.visible = false; const m = V3(0, .02, -RPG.len - .12).applyQuaternion(this.rig.gunQ).add(this.rig.gp), dx = r.p.x - m.x, dz = r.p.z - m.z, D = Math.hypot(dx, dz), a = Math.atan2(r.p.y - m.y, D) + boomElev('pg7', Math.max(10, Math.round(D / 5) * 5)) + rnd(-.008, .008) * this.D.err, y = Math.atan2(dx, dz) + rnd(-.012, .012) * this.D.err; Shells.fire('pg7', m, V3(Math.sin(y) * Math.cos(a), Math.sin(a), Math.cos(y) * Math.cos(a)), this, this.G); } if (r.t > r.d + .9) { this.rt = null; this.shoulder(false); this.coverT = 0; } }
    return !!(this.th || this.rt);
  },
});
