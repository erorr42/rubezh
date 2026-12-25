'use strict';
/* Тело: 15 суставов. Одна и та же система для анимации, хитбоксов и рэгдолла. */
const J = { pel: 0, neck: 1, head: 2, sL: 3, sR: 4, eL: 5, eR: 6, hL: 7, hR: 8, pL: 9, pR: 10, kL: 11, kR: 12, fL: 13, fR: 14 };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

class Health {
  constructor(k = 1) { this.k = k; this.hp = {}; for (const p in PART_HP) this.hp[p] = PART_HP[p] * k; this.bleed = {}; this.frac = {}; this.pain = 0; this.pk = 0; this.dead = false; this.ko = 0; this.kn = 0; this.nok = false; }
  max(p) { return PART_HP[p] * this.k; } total() { let s = 0; for (const p in this.hp) s += this.hp[p]; return s; } totalMax() { return 440 * this.k; }
  /* потеря сознания: небольшой запас здоровья, чтобы было время очнуться или дождаться помощи */
  knock(t) { this.ko = t; const h = this.hp, up = (p, v) => h[p] = Math.max(h[p], v * this.k); up('thorax', 24); up('head', 12); up('stomach', 6); }
  help() { this.bleed = {}; this.hp.thorax = Math.min(this.max('thorax'), this.hp.thorax + 20); this.ko = Math.min(this.ko, 1.2); }
  damage(p, d, bl) { // урон с переливом из «выбитой» конечности; bl — от кровопотери
    if (this.dead) return; const was = this.hp[p]; this.hp[p] = Math.max(0, was - d); let over = d - was; if (over > 0 && p !== 'head' && p !== 'thorax') { over *= p === 'stomach' ? 1.1 : .7; const o = Object.keys(this.hp).filter(q => q !== p && this.hp[q] > 0); for (const q of o) this.hp[q] = Math.max(0, this.hp[q] - over / o.length); } if (this.hp.head <= 0 || this.hp.thorax <= 0 || this.total() <= 0) { if (this.nok || this.ko > 0 || this.kn > 1 || this.hp.head <= 0 || (p === 'thorax' && over > 95) || (this.k < 1 && Math.random() < .35)) this.dead = true; else { this.kn++; this.knock(rnd(15, 22)); } }
    else if (!bl && !this.nok && this.ko <= 0 && ((p === 'head' && d > 16) || (p === 'thorax' && d > 52)) && Math.random() < .3) this.knock(rnd(6, 10));
  }
  tick(dt) { if (this.dead) return; const q = this.ko > 0 ? .55 : 1; this.ko = Math.max(0, this.ko - dt); this.pk = Math.max(0, this.pk - dt); this.pain = Math.max(0, this.pain - dt); for (const p in this.bleed) if (this.bleed[p] > 0) this.damage(this.hp[p] > 0 ? p : 'thorax', this.bleed[p] * dt * q, true); }
  /* раненые конечности для хромоты и дрожи рук; обезболивающее снимает хромоту на время */
  wounds() { const w = p => this.frac[p] || this.hp[p] < this.max(p) * .55 || this.bleed[p] > .5 ? 1 : 0; return this.pk > 0 ? 0 : w('lleg') | w('rleg') << 1 | w('larm') << 2 | w('rarm') << 3; }
  bleeding() { let s = 0; for (const p in this.bleed) s += this.bleed[p] || 0; return s; }
}

const _a = V3(), _b = V3(), _c = V3(), _d = V3(), _m = null;
/* двухзвенная IK: возвращает колено/локоть */
function ik(A, B, l1, l2, pole, out) { _a.subVectors(B, A); let d = _a.length(); const mx = (l1 + l2) * .999; if (d > mx) { B.copy(A).addScaledVector(_a, mx / d); d = mx; } _a.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize(); return out.copy(A).addScaledVector(_a, x).addScaledVector(_b, h); }

/* затыльник приклада: насколько он позади рукоятки */
function buttZ(g) { let z = .1; g.root.updateMatrixWorld(true); const I = g.root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), b = new THREE.Box3(); g.root.traverse(o => { if (!o.isMesh) return; o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(I, o.matrixWorld)); z = Math.max(z, b.max.z); }); return Math.min(z, .36); }

/* Реакция на пулю: каждая ось — пружина. Плечо отбрасывает назад и разворачивает корпус, живот сгибает, нога подламывается, голова дёргается. */
const HP_PARTS = ['head', 'thorax', 'stomach', 'larm', 'rarm', 'lleg', 'rleg'];
const HP_JOINT = { head: 2, thorax: 1, stomach: 0, larm: 5, rarm: 6, lleg: 11, rleg: 12 };
const Pain = {
  mk: () => ({ p: { x: 0, v: 0 }, r: { x: 0, v: 0 }, y: { x: 0, v: 0 }, h: { x: 0, v: 0 }, a: { x: 0, v: 0 }, l: { x: 0, v: 0 }, k: { x: 0, v: 0 } }),
  /* f, r — куда летела пуля относительно бойца: вперёд и вправо */
  add(q, part, f, r, k) { const s = part === 'larm' ? -1 : part === 'rarm' ? 1 : 0; if (part === 'head') { q.h.v += f * 7.5 * k; q.r.v += r * 2.6 * k; q.p.v += f * 1.6 * k; } else if (part === 'thorax') { q.p.v += (f * 5.6 + .5) * k; q.r.v += r * 3 * k; q.y.v += rnd(-2.2, 2.2) * k; q.h.v -= f * 3 * k; } else if (part === 'stomach') { q.p.v += 4.6 * k; q.r.v += r * 1.6 * k; q.h.v += 2.4 * k; q.l.v += .8 * k; q.k.v += .8 * k; } else if (s) { q.y.v += s * f * -5.5 * k; q.r.v += (r * 1.6 + s * .8) * k; q.a.v += 5.5 * k; q.p.v += 1.2 * k; } else { q[part === 'lleg' ? 'l' : 'k'].v += 5.2 * k; q.p.v += 2.2 * k; q.r.v += (part === 'lleg' ? -1.8 : 1.8) * k; } },
  step(q, dt) { let m = 0; for (const n in q) { const s = q[n], h = dt / 2, w = n === 'l' || n === 'k' ? 8.5 : 11, z = n === 'l' || n === 'k' ? .8 : .62; for (let i = 0; i < 2; i++) { s.v += (-w * w * s.x - 2 * z * w * s.v) * h; s.x += s.v * h; } s.x = clamp(s.x, -.5, .5); m = Math.max(m, Math.abs(s.x) + Math.abs(s.v) * .05); } return m > .002; },
};
class Rig {
  constructor() { this.j = Array.from({ length: 15 }, () => V3()); this.phase = 0; this.sp = 0; this.gunQ = new THREE.Quaternion(); this.headQ = new THREE.Quaternion(); this.fA = 0; }
  /* пуля попала: d — направление полёта, k — сила */
  jolt(part, d, k = 1) { const F = this.F, R = this.R; if (!F || this.rag) return; const f = d ? d.x * F.x + d.z * F.z : -.7, r = d ? d.x * R.x + d.z * R.z : 0, l = Math.hypot(f, r) || 1; Pain.add(this.pn ??= Pain.mk(), part, f / l, r / l, k); this.pnOn = true; }
  /* s: {pos,yaw,pitch,crouch 0..1,prone 0..1,lean,vx,vz,aim 0..1 оружие поднято, ads 0..1 щека на прикладе, air, vlt {u, y}, flinch} */
  pose(s, dt) {
    const j = this.j, sp = Math.hypot(s.vx, s.vz); this.sp = damp(this.sp, sp, 10, dt); this.phase += dt * (this.sp > .15 ? 2.6 + this.sp * 1.75 : 0); const k = clamp(this.sp / 2), run = smooth(3.4, 5, this.sp);
    /* раны: wd — биты [левая нога, правая нога, левая рука, правая рука]; на раненую ногу боец припадает и быстро с неё уходит */
    const wd = s.wd || 0, on = b => wd & b ? 1 : 0, lL = this.lL = damp(this.lL || 0, on(1), 3, dt), lR = this.lR = damp(this.lR || 0, on(2), 3, dt), lm = Math.max(lL, lR) * (1 - run * .5), aL = this.aL = damp(this.aL || 0, on(4), 3, dt), aR = this.aR = damp(this.aR || 0, on(8), 3, dt), am2 = Math.max(aL, aR * .8), PN = this.pnOn && this.pn; if (PN) this.pnOn = Pain.step(PN, dt); const px = n => PN ? PN[n].x : 0;
    const lsd = lL > lR ? 1 : -1, lph = -Math.cos(this.phase) * lsd, pg = 1 - (s.prone || 0); if (lm > .01) this.phase += dt * this.sp * 1.1 * lm * lph; const dip = Math.max(0, lph) * lm * k * pg, stand = lm * (1 - k) * pg;
    const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), R = this.R ??= V3(), F = this.F ??= V3(); R.set(cy, 0, -sy); F.set(-sy, 0, -cy); const up = this.U ??= V3(0, 1, 0);
    this.yw = s.yaw; this.gy = s.pos.y; this.pr = s.prone || 0; const cr = s.crouch, pr = s.prone || 0, hip = lerp(lerp(.93, .52, cr), .105, pr) - run * .05 + Math.abs(Math.sin(this.phase)) * .035 * k * (1 - pr), P = j[J.pel];
    /* вниз и вверх смотрит весь корпус, а не одна шея; перелезание: корпус вперёд, ноги поджаты */
    const up1 = s.kn ? .7 : s.aim, dn = smooth(.25, 1.3, -s.pitch) * up1 * (1 - pr), hi = smooth(.3, 1.3, s.pitch) * up1 * (1 - pr), vt = s.vlt ? smooth(.05, .32, s.vlt.u) * (1 - smooth(.72, 1, s.vlt.u)) : 0, air = this.air = damp(this.air || 0, s.air ? 1 : 0, 9, dt), pv = clamp(s.pitch, lerp(-1.12, -.3, pr), 1.15);
    P.copy(s.pos).addScaledVector(up, hip - vt * .24 - dn * .03 - (dip * .085 + stand * .035 + (Math.max(0, px('l')) + Math.max(0, px('k'))) * .42 + Math.max(0, px('p')) * .06) * pg).addScaledVector(R, s.lean * .1 + (dip * .05 + stand * .055) * lsd + (px('k') - px('l')) * .1).addScaledVector(F, -cr * .06 - dn * .13 + hi * .04);
    const fw = clamp(lerp(.07 + run * .16 + cr * .12 + dn * .5 - hi * .2 + vt * .42 + air * .08 + dip * .13 + stand * .05 + px('p'), .97, pr), -.4, .985), sd = s.lean * .32 + (px('r') + (dip * .1 + stand * .05) * lsd) * pg, N = j[J.neck]; const td = _c.copy(up).multiplyScalar(Math.sqrt(1 - fw * fw)).addScaledVector(F, fw).addScaledVector(R, sd).normalize(); N.copy(P).addScaledVector(td, .53); const br = Math.sin((this.br = (this.br || Math.random() * 6) + dt * 1.6)) * .006; N.y += br;
    /* вкладка: голова подаётся вперёд и ложится щекой на приклад, при наклоне ствола идёт за прицелом */
    const g = this.gun, pis = !g || g.pistol, ad = s.ads ?? 1, am = s.kn ? 0 : s.aim * ad, ha = (pv + dn * .5 - hi * .2) * lerp(.25, .5, am) - px('h'), hf = .045 + pr * .06 + am * (pis ? .03 : .07), hu = .165 - am * (pis ? .02 : .05), hc = Math.cos(ha), hs = Math.sin(ha);
    j[J.head].copy(N).addScaledVector(up, hu * hc + hf * hs).addScaledVector(F, hf * hc - hu * hs).addScaledVector(R, s.lean * .045 + am * (pis ? .01 : .045)).addScaledVector(F, dn * .035);
    const tw = s.aim * .35 + (this.tp?.tw || 0) + px('y') * 2.2, tf = lerp(.11, pis ? .16 : .3, s.kn ? 1 : s.aim); for (const [n, q] of [[J.sL, -1], [J.sR, 1]]) j[n].copy(N).addScaledVector(td, -.075).addScaledVector(R, q * .195 * (1 - tw * .15)).addScaledVector(F, -q * tw * tf);
    // ноги
    const mv = this.mv ??= V3(); if (sp > .1) mv.set(s.vx / sp, 0, s.vz / sp); const str = (.14 + this.sp * .115) * k;
    for (const [ph, hp, kn, ft, q] of [[0, J.pL, J.kL, J.fL, -1], [Math.PI, J.pR, J.kR, J.fR, 1]]) { const H = j[hp].copy(P).addScaledVector(R, q * .095); const t = this.phase + ph, f = j[ft], bad = q < 0 ? lL : lR, good = q < 0 ? lR : lL; const st = (1 - k) * .1 * q; f.copy(s.pos).addScaledVector(R, q * (.12 + cr * .05)).addScaledVector(mv, Math.sin(t) * str * (1 - bad * .45 - good * .1)).addScaledVector(F, -st - cr * q * .2 * (1 - k)); f.y += .09 + Math.max(0, Math.cos(t)) * (.1 + run * .16) * k * (1 - bad * .72); if (pr > 0) { _d.copy(P).addScaledVector(F, -.82 + Math.sin(t) * .15 * k).addScaledVector(R, q * .22); _d.y = s.pos.y + .08; f.lerp(_d, pr); } if (air > .01 || vt > 0) { /* в воздухе ноги поджаты, при перелезании левая идёт первой */ const a = air * .55 * (1 - pr), w = Math.max(a, vt); _d.copy(P).addScaledVector(up, vt > a ? -.5 : -.66).addScaledVector(F, vt > a ? (q < 0 ? .34 : -.12) : q * -.14).addScaledVector(R, q * .13 - vt * .1); f.lerp(_d, w); } const pole = _d.copy(F).addScaledVector(R, q * .22); if (pr > .5) pole.set(R.x * q, .3, R.z * q); ik(H, f, .43, .43, pole, j[kn]); }
    // руки держат оружие
    const sh = this.shT = (this.shT || 0) + dt, tr = am2 * s.aim, pi = lerp(-.62 - run * .2, pv, s.aim) - am2 * (.1 + .05 * s.aim) + (Math.sin(sh * 23) * .010 + Math.sin(sh * 13.7) * .016 + Math.sin(sh * 1.9) * .03) * tr - Math.abs(px('a')) * .9 + px('h') * .1, yw = lerp(.55 + run * .35, 0, s.aim) + (Math.sin(sh * 17.3) * .010 + Math.sin(sh * 1.4) * .035) * tr + px('a') * .5 - px('y') * .8; this.gunQ.setFromEuler(this._e ??= new THREE.Euler(0, 0, 0, 'YXZ')); this._e.set(pi, s.yaw + yw, -s.lean * .2); this.gunQ.setFromEuler(this._e);
    const gp = this.gp ??= V3(); const gf = _c.set(0, 0, -1).applyQuaternion(this.gunQ).clone(); gp.copy(N).addScaledVector(R, lerp(.12, .125, s.aim)).addScaledVector(up, lerp(-.22, .06, s.aim)).addScaledVector(F, lerp(.18, .16, s.aim)).addScaledVector(gf, .02); if (s.aim > 0 && !s.kn) { /* приклад упирается в плечо: оружие стоит от затыльника, а не от рукоятки; пистолет на вытянутых руках */
      const A = this.ga ??= V3(); A.copy(N); if (pis) A.addScaledVector(R, lerp(.07, .035, ad)).addScaledVector(up, lerp(-.03, .115, ad)).addScaledVector(F, dn * .1).addScaledVector(gf, lerp(.34, .43, ad)); else if (g.rpg) A.addScaledVector(R, .178).addScaledVector(up, lerp(.05, .098, ad) - dn * .03).addScaledVector(F, dn * .13 - pr * .05).addScaledVector(gf, g.butt); /* труба лежит на плече рядом с головой */ else { g.butt ??= buttZ(g); A.addScaledVector(R, .112).addScaledVector(up, lerp(-.075, .03, ad) - dn * .03).addScaledVector(F, -pr * .05 + dn * .13).addScaledVector(gf, g.butt); } gp.lerp(A, s.aim); }
    if (am2 > .01 || PN) gp.addScaledVector(up, -am2 * .03 * s.aim - Math.abs(px('a')) * .22 - Math.max(0, px('p')) * .05);
    this.gf = gf; const tp = this.tp; tp?.gun(this, s, vt);
    if (ASSETS.ok) { const L = HOLD.left(this.gun); j[J.hR].copy((this.gun?.holdR || HOLD.r).w).applyQuaternion(this.gunQ).add(gp); j[J.hL].copy(L.w).applyQuaternion(this.gunQ).add(gp); } else { j[J.hR].copy(gp).addScaledVector(_d.set(0, -.07, .0).applyQuaternion(this.gunQ), 1); j[J.hL].copy(gp).addScaledVector(gf, .3).addScaledVector(up, -.035); } tp?.arms(this, s, vt); const k3 = tp?.on ? 1.12 : 1; ik(j[J.sR], j[J.hR], .28 * k3, .27 * k3, tp?.on ? tp.pR : _d.set(R.x * .7, -1, R.z * .7), j[J.eR]); ik(j[J.sL], j[J.hL], .28 * k3, .27 * k3, tp?.on ? tp.pL : _d.set(-R.x * .4, -1, -R.z * .4), j[J.eL]); tp?.after(this);
    this._e.set(clamp(s.pitch, -1.25, 1.05) * .85 * (1 - (tp?.w || 0) * .6) + (tp?.hd || 0) - px('h') * 1.2 - px('p') * .5, s.yaw + yw * .2, -s.lean * .15 - am * (pis ? .03 : .2) + px('r') * .8 * pg); this.headQ.setFromEuler(this._e);
    /* подъём с земли: из того положения, в котором лежал */
    const w = this.wk; if (w) { w.t += dt / 1.3; const e = ease(clamp(w.t)); j.forEach((p, i) => p.lerpVectors(w.j[i], p, e)); if (w.t >= 1) this.wk = null; }
    if (s.sit) Veh.sitPose(this, s.sit);
  }
  /* хитбоксы: луч -> ближайшее попадание */
  hit(o, d, max) {
    const j = this.j, T = (a, b, r, part) => { const t = rayCap(o, d, a, b, r); if (t !== null && t < best) { best = t; res = part; } }; let best = max, res = null; const mid = _c.lerpVectors(j[0], j[1], .45); const c = this._c1 ??= V3(), n = this._c2 ??= V3(), m = this._c3 ??= V3(); m.copy(mid); n.lerpVectors(j[0], j[1], .86); c.copy(j[2]);
    T(c, c, .118, 'head'); T(n, c, .06, 'head'); T(m, n, .178, 'thorax'); T(j[0], m, .163, 'stomach'); T(j[3], j[5], .06, 'larm'); T(j[5], j[7], .05, 'larm'); T(j[4], j[6], .06, 'rarm'); T(j[6], j[8], .05, 'rarm'); T(j[9], j[11], .085, 'lleg'); T(j[11], j[13], .062, 'lleg'); T(j[10], j[12], .085, 'rleg'); T(j[12], j[14], .062, 'rleg'); return res ? { t: best, part: res } : null;
  }
}
const _r1 = V3(), _r2 = V3();
function rayCap(o, d, a, b, r) { // луч против капсулы
  const ba = _r1.subVectors(b, a), oa = _r2.subVectors(o, a), bb = ba.dot(ba), bd = ba.dot(d), bo = ba.dot(oa), rd = d.dot(oa), oo = oa.dot(oa); let A = bb - bd * bd, B = bb * rd - bo * bd, C = bb * oo - bo * bo - r * r * bb, h = B * B - A * C; if (bb > 1e-8 && h >= 0 && A > 1e-9) { const t = (-B - Math.sqrt(h)) / A, y = bo + t * bd; if (y > 0 && y < bb && t > 0) return t; } let best = null; for (const p of [a, b]) { _r2.subVectors(o, p); const B2 = d.dot(_r2), C2 = _r2.dot(_r2) - r * r, h2 = B2 * B2 - C2; if (h2 > 0) { const t = -B2 - Math.sqrt(h2); if (t > 0 && (best === null || t < best)) best = t; } } return best;
}

/* ---------- внешность ---------- */
const OUTFITS = {
  scav: [{ t: [1.35, 1.02, .72], j: 0x4a4438, p: 0x3a4048, v: 0x3b3a30, h: 'beanie', hc: 0x2c2c2c, vest: 'rig' }, { t: [.72, .74, .82], j: 0x5a3f33, p: 0x44443a, v: 0x4a4a36, h: 'bala', hc: 0x24282a, vest: 'rig' }, { t: [1.5, 1.25, .92], j: 0x3d4a3a, p: 0x4e4638, v: 0x4f4636, h: 'beanie', hc: 0x584a32, vest: 0, pack: 1 }],
  pmc: [{ t: [1, 1, 1], j: 0x6b6a4e, p: 0x6b6a4e, v: 0x4b4d38, h: 'helm', hc: 0x55573f, vest: 'plate', pack: 1 }, { t: [.5, .54, .6], j: 0x4c5054, p: 0x3e4246, v: 0x23262a, h: 'helm', hc: 0x26292c, vest: 'plate' }],
  dummy: [{ t: [1.7, 1.65, 1.5], j: 0x8c8a78, p: 0x7c7a68, v: 0x4b4d38, h: 'bala', hc: 0x8a8874, vest: 0 }, { t: [1.7, 1.65, 1.5], j: 0x8c8a78, p: 0x7c7a68, v: 0x4b4d38, h: 'bala', hc: 0x8a8874, vest: 'rig' }, { t: [1.7, 1.65, 1.5], j: 0x8c8a78, p: 0x7c7a68, v: 0x4b4d38, h: 'helm', hc: 0x55573f, vest: 'plate' }],
};
const _bodyGeo = {};
function bodyGeos(kind, i) {
  const key = kind + i; if (_bodyGeo[key]) return _bodyGeo[key]; const o = OUTFITS[kind][i], F = MAT.fabric, out = {}; const mk = f => { const P = new Parts(3); f(P); return mergeGeometries([...P.m.values()].flat()); };
  const lim = (pts, col, sx = 1, sz = 1) => P => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 14); g.scale(sx, 1, sz); P.add(g, F, col); }; const bx = (P, w, h, d, x, y, z, c, r = .02, rx = 0) => { const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)); if (rx) g.rotateX(rx); g.translate(x, y, z); P.add(g, F, c); }; const sph = (P, r, x, y, z, sx, sy, sz, c, th) => { const g = new THREE.SphereGeometry(r, 18, 14, 0, 6.2832, 0, th || Math.PI); g.scale(sx, sy, sz); g.translate(x, y, z); P.add(g, F, c); };
  const dk = new THREE.Color(o.v).multiplyScalar(.72).getHex(), skin = 0xb98d70, bk = 0x1c1c1b;
  out.torso = mk(P => { lim([[.001, -.12], [.16, -.1], [.178, 0], [.174, .1], [.183, .22], [.196, .36], [.18, .46], [.1, .52], [.062, .545], [.001, .55]], o.j, 1.05, .74)(P); bx(P, .33, .05, .235, 0, .02, 0, bk, .02); for (const s of [-1, 1]) sph(P, .078, s * .185, .45, 0, 1, 1, .95, o.j);
    if (o.vest) { const pl = o.vest === 'plate'; bx(P, .3, .34, .07, 0, .31, -.125, o.v, .03); bx(P, .31, .36, .07, 0, .31, .122, o.v, .03); if (pl) { for (const s of [-1, 1]) { bx(P, .05, .17, .2, s * .172, .22, 0, o.v, .02); bx(P, .06, .03, .22, s * .115, .485, 0, dk, .012); } bx(P, .12, .06, .012, 0, .44, -.163, dk, .004); } for (let k = -1; k < 2; k++) { bx(P, .078, .13, .045, k * .088, .2, -.172, dk, .012); bx(P, .068, .05, .03, k * .088, .27, -.17, bk, .008); } bx(P, .08, .12, .055, .165, .22, -.1, dk, .015); bx(P, .07, .11, .05, -.17, .26, -.09, dk, .015); if (pl) { bx(P, .045, .1, .035, -.1, .4, -.17, bk, .008); const a = new THREE.CylinderGeometry(.004, .004, .24, 6); a.translate(-.1, .54, -.17); P.add(a, F, bk); } }
    if (o.pack) { bx(P, .3, .4, .17, 0, .3, .235, dk, .05); bx(P, .24, .15, .08, 0, .2, .34, dk, .03); } for (const s of [-1, 1]) bx(P, .05, .03, .24, s * .1, .49, 0, dk, .01); });
  out.head = mk(P => { const mask = o.h === 'bala' || o.h === 'helm'; sph(P, .1, 0, .01, 0, .86, 1.15, 1.0, mask ? o.hc === 0x55573f ? 0x3c3d30 : 0x232527 : skin); sph(P, .062, 0, -.055, -.028, 1, 1, 1.05, mask ? 0x2b2c28 : skin); const n = new THREE.CylinderGeometry(.052, .06, .12, 12); n.translate(0, -.12, .012); P.add(n, F, mask ? 0x2b2c28 : skin); bx(P, .125, .034, .02, 0, .018, -.088, skin, .009); for (const s of [-1, 1]) bx(P, .02, .009, .006, s * .031, .02, -.099, 0x15110e, .002); bx(P, .02, .045, .024, 0, -.008, -.1, mask ? 0x2b2c28 : skin, .008);
    if (o.h === 'beanie') { sph(P, .106, 0, .028, .004, .9, 1.12, 1.03, o.hc, 1.65); const t = new THREE.TorusGeometry(.094, .014, 8, 20); t.rotateX(Math.PI / 2); t.scale(.96, 1.4, 1.1); t.translate(0, .034, .004); P.add(t, F, o.hc); bx(P, .1, .045, .03, 0, -.075, -.062, 0x3a2c22, .015); }
    if (o.h === 'helm') { sph(P, .128, 0, .03, .012, .95, 1.02, 1.1, o.hc, 1.72); for (const s of [-1, 1]) { bx(P, .035, .07, .075, s * .108, -.005, .02, o.hc, .02); bx(P, .032, .062, .05, s * .118, -.012, .018, bk, .015); bx(P, .01, .016, .1, s * .122, .062, 0, bk, .003); } bx(P, .04, .038, .02, 0, .096, -.118, bk, .006); bx(P, .15, .045, .035, 0, .045, -.115, 0x101214, .014); bx(P, .07, .05, .03, 0, .07, .148, dk, .01); } });
  out.uarm = mk(lim([[.001, -.05], [.062, -.035], [.077, .03], [.07, .16], [.06, .29], [.001, .31]], o.j)); out.farm = mk(P => { lim([[.001, -.03], [.058, -.02], [.061, .05], [.051, .17], [.043, .225], [.001, .23]], o.j)(P); bx(P, .058, .09, .075, 0, .255, .0, 0x23241f, .024); bx(P, .05, .06, .05, 0, .3, .015, 0x23241f, .02); });
  out.thigh = mk(P => { lim([[.001, -.08], [.085, -.05], [.093, .04], [.082, .22], [.066, .42], [.001, .45]], o.p)(P); }); out.shin = mk(P => { lim([[.001, -.04], [.064, -.02], [.067, .08], [.055, .24], [.052, .33]], o.p)(P); bx(P, .1, .12, .05, 0, 0, .045, o.vest === 'plate' ? 0x2a2b26 : o.p, .02); lim([[.054, .28], [.058, .3], [.056, .42], [.001, .43]], 0x2a231c)(P); bx(P, .092, .085, .27, 0, .44, .055, 0x2a231c, .035); bx(P, .096, .025, .28, 0, .483, .055, 0x121110, .01); });
  return _bodyGeo[key] = out;
}
const _x = V3(), _y = V3(), _z = V3();
const SKIN = `#include <map_fragment>
  { float q = smoothstep(1.3, 1.65, diffuseColor.r / max(diffuseColor.g, .004)); diffuseColor.rgb *= mix(tint, vec3(1.), q); }`;
/* форма разных сторон: перекраска ткани, лицо не трогаем */
function soldierMat(kind, i) {
  const o = OUTFITS[kind][i], key = 'sol' + kind + i; if (MAT[key]) return MAT[key];
  const m = MAT[key] = new THREE.MeshStandardMaterial({ map: ASSETS.tex.soldier_c, normalMap: ASSETS.tex.soldier_n, roughness: .88, envMapIntensity: 1.7 }), t = { value: new THREE.Color().setRGB(...(o.t || [1, 1, 1])) };
  m.onBeforeCompile = s => { s.uniforms.tint = t; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 tint;').replace('#include <map_fragment>', SKIN); }; m.customProgramCacheKey = () => 'soldier'; return m;
}
/* хват: w — запястье, q — поворот кисти относительно исходной позы, в осях оружия */
const HOLD = (() => {
  const B = (d, n, s) => { d = V3(...d).normalize(); n = V3(...n); n.addScaledVector(d, -n.dot(d)).normalize(); return { d, n, m: new THREE.Matrix4().makeBasis(d, n, V3().crossVectors(d, n).multiplyScalar(s)) }; }, inv = b => b.m.clone().invert();
  const L = B([-.35, -.92, -.1], [.6, -.11, -.79], 1), R = B([.35, -.92, -.1], [-.6, -.11, -.79], 1), mk = (b0, d, n, c, r) => { const b = B(d, n, 1); return { w: V3(...c).addScaledVector(b.d, -.082).addScaledVector(b.n, -r), q: new THREE.Quaternion().setFromRotationMatrix(b.m.multiply(inv(b0))) }; };
  /* левая рука: на вертикальной рукоятке ладонь слева и пальцы вперёд, на цевье ладонь снизу и пальцы поперёк ствола */
  const pip = mk(L, [.35, 0, -.95], [1, 0, .35], [0, -.09, -.01], .06), left = g => !g ? base : g.pistol ? pip : g.rpg ? g.holdL ??= (g.holdR = mk(R, [-.15, .12, -1], [-1, 0, .15], [0, -.112, -.005], .043), mk(L, [.3, .22, -.93], [1, 0, .3], [-.034, -.1, .13], .042)) : g.holdL ??= g.leftVert ? mk(L, [.3, .22, -.93], [1, 0, .3], [.004, g.leftC[1], -Math.min(g.leftC[2], .36) - .008], .042) : mk(L, [.95, .2, -.2], [-.2, 1, 0], [.004, -g.hgR - (g.leftB || 0) + .024, -Math.min(g.leftC[2], .3)], .049), base = mk(L, [.95, .2, -.2], [-.2, 1, 0], [.004, -.002, -.31], .049);
  return { /* поворот кисти модели по кисти от первого лица: ось Y — предплечье, X — тыльная сторона или ладонь */ from: (s, q) => { const y = V3(0, -1, 0).applyQuaternion(q), x = V3(s, 0, 0).applyQuaternion(q); return new THREE.Quaternion().setFromRotationMatrix(B([y.x, y.y, y.z], [x.x, x.y, x.z], 1).m.multiply(inv(s > 0 ? R : L))); }, left, r: mk(R, [-.15, .12, -1], [-1, 0, .15], [0, -.085, -.005], .043) };
})();
/* суставы в исходной позе модели; сегменты: торс, плечи, предплечья, бёдра, голени, голова, кисти, стопы */
const BIND = { pel: [0, .93, 0], neck: [0, 1.46, -.013], sL: [-.187, 1.4, -.005], sR: [.19, 1.4, -.005], eL: [-.364, 1.193, .018], eR: [.374, 1.189, .016], hL: [-.522, 1.007, -.074], hR: [.529, 1.007, -.079], pL: [-.1, .93, -.004], pR: [.1, .93, -.004], kL: [-.153, .5, -.036], kR: [.153, .5, -.036], fL: [-.177, .1, .03], fR: [.177, .1, .03], head: [0, 1.66, -.03] };
const SEGS = [['pel', 'neck'], ['sL', 'eL'], ['sR', 'eR'], ['eL', 'hL'], ['eR', 'hR'], ['pL', 'kL'], ['pR', 'kR'], ['kL', 'fL'], ['kR', 'fR']];
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _bm = new THREE.Matrix4(), _sv = V3(), _I = new THREE.Quaternion();
function segFrame(X, y, out) { _z.crossVectors(X, y); if (_z.lengthSq() < .01) _z.set(0, 1, .3).cross(y); _z.normalize(); _x.crossVectors(y, _z); return out.setFromRotationMatrix(_bm.makeBasis(_x, y, _z)); }
const SEGB = SEGS.map(([a, b]) => { const A = V3(...BIND[a]), d = V3(...BIND[b]).sub(A), l = d.length(); d.divideScalar(l); return { a: J[a], b: J[b], A, d, l, q: segFrame(V3(1, 0, 0), d, new THREE.Quaternion()).invert() }; });
/* Боец без шлема: срезаем шлем с ремешком и надеваем балаклаву. Профиль: высота, полуширина, вперёд, назад */
const HOOD = [[1.47, .078, .06, .104], [1.515, .078, .08, .104], [1.535, .076, .1, .104], [1.56, .08, .109, .104], [1.6, .086, .117, .104], [1.618, .088, .125, .101], [1.645, .09, .113, .104], [1.69, .092, .107, .107], [1.73, .086, .095, .101], [1.762, .064, .068, .076], [1.782, .03, .032, .036], [1.788, .001, .001, .001]], HOODZ = -.04;
function hoodAt(y) { let i = 0; while (i < HOOD.length - 2 && HOOD[i + 1][0] < y) i++; const a = HOOD[i], b = HOOD[i + 1], t = clamp((y - a[0]) / (b[0] - a[0])); return [1, 2, 3].map(k => lerp(a[k], b[k], t)); }
function bareGeos() {
  if (ASSETS.bare) return ASSETS.bare; const g0 = ASSETS.geo.soldier, p = g0.attributes.position, ix = g0.index.array, o = [], out = i => { const y = p.getY(i); if (y > 1.788) return true; const h = hoodAt(y), z = p.getZ(i) - HOODZ; return Math.hypot(p.getX(i) / h[0], z / (z < 0 ? h[1] : h[2])) > .97; };
  for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (!(t.every(v => p.getY(v) > 1.535) && t.some(out))) o.push(...t); } const body = g0.clone(); body.setIndex(o);
  const N = 40, ys = []; for (let y = 1.47; y < 1.7881; y += .006) ys.push(y); ys.push(1.788); const P = [], U = [], I = [], S = [], W = []; ys.forEach((y, r) => { const h = hoodAt(y); for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2, c = -Math.cos(a), w = 1 + .008 * Math.sin(y * 210 + Math.sin(a * 3)); P.push(Math.sin(a) * h[0] * w, y, HOODZ + c * (c < 0 ? h[1] : h[2]) * w); U.push(k / N * 5, y * 9); const t = clamp((1.545 - y) / .07); S.push(9, 0, 0, 0); W.push(1 - t, t, 0, 0); } });
  for (let r = 0; r < ys.length - 1; r++) for (let k = 0; k < N; k++) { const a = r * (N + 1) + k, y = ys[r] + .003, x = Math.sin((k + .5) / N * Math.PI * 2) * hoodAt(y)[0], fr = Math.cos((k + .5) / N * Math.PI * 2) > 0; if (fr && y > 1.638 && y < 1.676 && Math.abs(x) < .06) continue; I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  const hood = new THREE.BufferGeometry(); hood.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); hood.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); hood.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(S, 4)); hood.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); hood.setIndex(I); hood.computeVertexNormals(); return ASSETS.bare = { body, hood };
}
class SoldierSkin {
  constructor(kind, i, lk) {
    this.sk = new THREE.Skeleton(Array.from({ length: 14 }, () => new THREE.Bone())); this.sk.update = function () { if (this.boneTexture) this.boneTexture.needsUpdate = true; };
    const o = OUTFITS[kind][i], bare = o.h !== 'helm' && bareGeos(), add = (g, mt) => { const m = new THREE.SkinnedMesh(g, mt); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.bind(this.sk, new THREE.Matrix4()); m.boundingSphere = this.bs; return m; }; this.bs = new THREE.Sphere(V3(), 1.35); this.mesh = new THREE.Group(); this.kind = kind; this.oi = i; this.mk = add; this.lk = lk; if (lk) dressSkin(this, lk, i); else { this.helm = o.h === 'helm'; this.mesh.add(this.base = add(bare ? bare.body : ASSETS.geo.soldier, soldierMat(kind, i))); }
    if (bare && !lk) this.mesh.add(add(bare.hood, MAT['hood' + o.hc] ??= new THREE.MeshStandardMaterial({ map: TEX.fabric.map, normalMap: TEX.fabric.normalMap, color: new THREE.Color(o.hc).multiplyScalar(1.5), roughness: .95, side: THREE.DoubleSide, envMapIntensity: 1.7 })));
    this.q = Array.from({ length: 14 }, () => new THREE.Quaternion());
  }
  /* шлем снят или надет: вместо головы в шлеме — голова в балаклаве */
  setHelm(on) { const M = this.mesh; if (!on && !this.off && this.offM) { this.off = this.offM(); M.add(...this.off); } if (!on && !this.off) { const g = bareGeos(), hc = OUTFITS[this.kind][this.oi].hc; this.off = [this.mk(g.body, soldierMat(this.kind, this.oi)), this.mk(g.hood, MAT['hood' + hc] ??= new THREE.MeshStandardMaterial({ map: TEX.fabric.map, normalMap: TEX.fabric.normalMap, color: new THREE.Color(hc).multiplyScalar(1.5), roughness: .95, side: THREE.DoubleSide, envMapIntensity: 1.7 }))]; M.add(...this.off); } if (this.off) { this.base.visible = on; this.hx?.forEach(m => m.visible = on); this.off.forEach(m => m.visible = !on); } }
  put(k, q, pb, pc, d, s = 1) { // поворот вокруг сустава pb с переносом в pc и растяжением вдоль d
    const M = _bm.makeRotationFromQuaternion(q), e = M.elements, D = _sv.set(0, 0, 0); if (d && s !== 1) { const h = s - 1, vx = e[0] * d.x + e[4] * d.y + e[8] * d.z, vy = e[1] * d.x + e[5] * d.y + e[9] * d.z, vz = e[2] * d.x + e[6] * d.y + e[10] * d.z; [d.x, d.y, d.z].forEach((c, i) => { e[i * 4] += vx * h * c; e[i * 4 + 1] += vy * h * c; e[i * 4 + 2] += vz * h * c; }); }
    D.copy(pb).applyMatrix4(M); e[12] = pc.x - D.x; e[13] = pc.y - D.y; e[14] = pc.z - D.z; M.toArray(this.sk.boneMatrices, k * 16);
  }
  sync(R, X) {
    const j = R.j, Q = this.q, live = !R.rag; this.bs.center.copy(j[0]);
    SEGB.forEach((g, k) => { _y.subVectors(j[g.b], j[g.a]); const l = _y.length() || 1e-4; _y.divideScalar(l); const q = segFrame(X, _y, Q[k]).multiply(g.q); if (live && (k === 3 || k === 4)) { const h = k === 4 ? HOLD.r : HOLD.left(R.gun); _q1.copy(R.gunQ).multiply(h.q); if (R.tp?.on) _q1.copy(R.tp.hq[k - 3]); Q[k + 7].copy(_q1); _z.copy(g.d).applyQuaternion(_q1); _q2.setFromUnitVectors(_z, _y).multiply(_q1); q.slerp(_q2, .5); } this.put(k, q, g.A, j[g.a], g.d, clamp(l / g.l, .75, 1.3)); });
    _y.subVectors(j[2], j[1]).normalize(); if (live) Q[9].copy(R.headQ); else segFrame(X, _y, Q[9]); this.put(9, Q[9], SoldierSkin.head, j[2]);
    for (const [k, p, f] of [[10, 3, 'hL'], [11, 4, 'hR'], [12, 7, 'fL'], [13, 8, 'fR']]) { let q = Q[k]; if (!live) q = Q[p]; else if (k > 11) { _q1.setFromAxisAngle(_y.set(0, 1, 0), R.yw || 0); const up = clamp((j[J[f]].y - R.gy - .1) * 5, 0, .8); q.copy(_q1).slerp(Q[p], Math.max(up, R.pr || 0)); } this.put(k, q, SoldierSkin[f], j[J[f]]); }
  }
  dispose() { this.sk.dispose(); }
}
for (const k of ['head', 'hL', 'hR', 'fL', 'fR']) SoldierSkin[k] = V3(...BIND[k]);
class Body extends Rig {
  constructor(scene, kind, i, build, lk = null) {
    super(); this.scene = scene; this.kind = kind; this.oi = i; this.lk = lk; this.g = new THREE.Group(); if (ASSETS.ok) { this.skin = new SoldierSkin(kind, i, lk); this.g.add(this.skin.mesh); this.addGun(build); scene.add(this.g); return; } const G = bodyGeos(kind, i); const me = k => { const m = new THREE.Mesh(G[k], MAT.fabric); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; this.g.add(m); return m; };
    this.seg = [[me('torso'), 0, 1], [me('uarm'), 3, 5], [me('uarm'), 4, 6], [me('farm'), 5, 7], [me('farm'), 6, 8], [me('thigh'), 9, 11], [me('thigh'), 10, 12], [me('shin'), 11, 13], [me('shin'), 12, 14]]; this.headM = me('head'); this.addGun(build); scene.add(this.g);
  }
  setHelm(on, d) { const s = this.skin; if (s && !s.helm) return; if (!on && !this.noH) Helms.spawn(this.scene, this.j[J.head], this.yw || 0, d, this.kind, this.oi, this.lk); this.noH = !on; s?.setHelm(on); }
  addGun(build) { if (!build) return; this.gun = buildGun(build, true); this.gun.root.traverse(o => { if (o.isMesh) o.frustumCulled = true; }); this.g.add(this.gun.root); }
  sync() { const j = this.j; _x.subVectors(j[4], j[3]).normalize(); const X = this.X ??= V3(); X.copy(_x); if (this.skin) { this.skin.sync(this, X); if (!this.rag && this.gun) { this.gun.root.position.copy(this.gp); this.gun.root.quaternion.copy(this.gunQ); } return; } for (const [m, a, b] of this.seg) { _y.subVectors(j[b], j[a]).normalize(); _z.crossVectors(X, _y); if (_z.lengthSq() < .01) _z.set(0, 1, .3).cross(_y); _z.normalize(); _x.crossVectors(_y, _z); m.matrix.makeBasis(_x, _y, _z).setPosition(j[a]); m.matrixWorldNeedsUpdate = true; }
    if (this.rag) { _y.subVectors(j[2], j[1]).normalize(); _z.crossVectors(X, _y).normalize(); _x.crossVectors(_y, _z); this.headM.matrix.makeBasis(_x, _y, _z).setPosition(j[2]); } else { this.headM.matrix.makeRotationFromQuaternion(this.headQ).setPosition(j[2]); if (this.gun) { this.gun.root.position.copy(this.gp); this.gun.root.quaternion.copy(this.gunQ); } } this.headM.matrixWorldNeedsUpdate = true; }
  /* --- рэгдолл (Верле) --- */
  wake() { if (!this.rag) return; this.rag = null; this.gunV = null; this.wk = { t: 0, j: this.j.map(p => p.clone()) }; }
  ragdoll(vel, imp, at) { this.tp?.reset(); if (this.rag) { const R = this.rag; R.sleep = 0; R.t = 0; if (imp) this.j.forEach((p, i) => R.prev[i].addScaledVector(imp, -Math.exp(-p.distanceTo(at) * 3.2) / 60)); return; } this.wk = null; this._e ??= new THREE.Euler(0, 0, 0, 'YXZ'); this.rag = { t: 0, prev: this.j.map(p => p.clone()), sleep: 0 }; const L = this.links = [], j = this.j, D = (a, b, k = 1) => L.push([a, b, j[a].distanceTo(j[b]), k]); [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4], [0, 3], [0, 4], [3, 5], [5, 7], [4, 6], [6, 8], [0, 9], [0, 10], [9, 10], [9, 11], [11, 13], [10, 12], [12, 14], [3, 9], [4, 10], [2, 3], [2, 4], [3, 10], [4, 9]].forEach(p => D(...p)); this.lim = [[0, 2, .55], [9, 13, .35], [10, 14, .35], [3, 7, .22], [4, 8, .22], [11, 12, .14], [13, 14, .15], [7, 0, .2], [8, 0, .2]];
    j.forEach((p, i) => { const pr = this.rag.prev[i]; pr.addScaledVector(vel, -1 / 60); if (imp) { const f = Math.exp(-p.distanceTo(at) * 3.2); pr.addScaledVector(imp, -f / 60); } pr.x += rnd(-.004, .004); pr.z += rnd(-.004, .004); }); if (this.gun) { const g = this.gun.root; this.gunV = V3(vel.x + rnd(-.5, .5), 1, vel.z + rnd(-.5, .5)); this.gunS = rnd(-3, 3); } }
  stepRag(dt, W) { const R = this.rag; if (!R || R.sleep > .8) return; R.t += dt; this.acc = Math.min(.05, (this.acc || 0) + dt); const h = 1 / 60; let mv = 0; while (this.acc >= h) { this.acc -= h; mv = 0; this.j.forEach((p, i) => { const q = R.prev[i], vx = (p.x - q.x) * .985, vy = (p.y - q.y) * .985, vz = (p.z - q.z) * .985; mv = Math.max(mv, vx * vx + vy * vy + vz * vz); q.copy(p); p.x += vx; p.y += vy - 9.81 * h * h; p.z += vz; });
      for (let k = 0; k < 7; k++) { for (const [a, b, l] of this.links) { _a.subVectors(this.j[b], this.j[a]); const d = _a.length() || 1e-4; _a.multiplyScalar((d - l) / d * .5); this.j[a].add(_a); this.j[b].sub(_a); } for (const [a, b, l] of this.lim) { _a.subVectors(this.j[b], this.j[a]); const d = _a.length() || 1e-4; if (d < l) { _a.multiplyScalar((d - l) / d * .5); this.j[a].add(_a); this.j[b].sub(_a); } }
        this.j.forEach((p, i) => { const r = i === 0 || i === 2 ? .11 : i < 5 ? .1 : .06, y = W.h(p.x, p.z) + r, q = R.prev[i]; if (p.y < y) { p.y = y; q.x += (p.x - q.x) * .35; q.z += (p.z - q.z) * .35; } for (const b of W.near(p.x, p.z, r, this._n ??= [])) { const dx = p.x - b.x, dz = p.z - b.z, dy = p.y - b.y, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ox = b.hx + r - Math.abs(lx), oy = b.hy + r - Math.abs(dy), oz = b.hz + r - Math.abs(lz); if (ox <= 0 || oy <= 0 || oz <= 0) continue; if (oy < ox && oy < oz || (dy > 0 && q.y > b.y + b.hy)) { p.y += oy * Math.sign(dy); q.x += (p.x - q.x) * .35; q.z += (p.z - q.z) * .35; } else if (ox < oz) { const s = ox * Math.sign(lx); p.x += s * b.c; p.z -= s * b.s; } else { const s = oz * Math.sign(lz); p.x += s * b.s; p.z += s * b.c; } } }); }
      if (this.gunV) { const g = this.gun.root, f = W.floor(g.position.x, g.position.z, g.position.y, .05, .3).y + .04; this.gunV.y -= 9.81 * h; g.position.addScaledVector(this.gunV, h); g.rotateY(this.gunS * h); if (g.position.y < f) { g.position.y = f; this.gunV = null; this._e.setFromQuaternion(g.quaternion); this._e.set(0, this._e.y, 1.45); g.quaternion.setFromEuler(this._e); } } }
    R.sleep = mv < 2e-6 && R.t > 1.5 || R.t > 9 ? R.sleep + dt : 0; this.sync(); }
  dispose() { this.scene.remove(this.g); this.tp?.dispose(); this.skin?.dispose(); this.gun?.root.traverse(o => o.isMesh && o.geometry.dispose()); }
}
