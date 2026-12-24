'use strict';
/* РПГ-7 на плече, подствольные гранатомёты, установка заряда и выбор ручных гранат. Сами снаряды и взрывы — в boom.js.
   Система оружия та же, что у остальных: ствол вдоль -Z, f — вперёд. */
const RPG = { hip: [.15, -.1, -.42], axis: .0815, eyeX: -.0257, eyeF: -.33, len: .56, d: 4.7, rng: [50, 100, 200, 300] }, GL_RNG = [50, 100, 150, 200, 250, 300, 350];
/* угол ствола к линии прицела, чтобы попасть на дальность D; прицел выше ствола на h. Тот же расчёт полёта, что у снаряда */
const _elev = {};
function boomElev(k, D, h = 0) {
  return _elev[k + D + '_' + h] ??= (() => {
    const B = BOOM[k], fly = a => { let x = 0, y = 0, vx = B.v * Math.cos(a), vy = B.v * Math.sin(a), t = 0; const dt = .012; while (x < D && t < 14) { t += dt; let v = Math.hypot(vx, vy); if (B.boost && t > .1 && t < .6) { const q = 1 + B.boost * dt / v; vx *= q; vy *= q; } const q = 1 - B.drag * Math.hypot(vx, vy) * dt; vx *= q; vy = vy * q - 9.81 * dt * (k === 'pg7' && t < 1.4 ? .55 : 1); x += vx * dt; y += vy * dt; } return x < D ? -1e3 : y; };
    let a = -.05, b = .7; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (fly(m) < h) a = m; else b = m; } return (a + b) / 2;
  })();
}
const holdAt = (side, c, fore, thumb, gp) => { const q = handQ(fore, thumb), p = V3(...gp); p.x *= side; return { q, p: V3(c[0], c[1], -c[2]).sub(p.applyQuaternion(q)) }; };

function buildRpg() {
  const root = new THREE.Group(), P = new Parts(), g = { root, rpg: 1, build: { w: 'rpg', mods: {} }, anchors: {} }, mag = new THREE.Group(), bolt = new THREE.Group(), trig = new THREE.Group();
  if (ASSETS.ok) part(P, 'rpg_body', MAT.tRpg); else { P.add(Geo.cyl(.028, .5, 0, 0, 0), MAT.gMetal); P.add(Geo.cyl(.036, .5, 0, 0, -.35), MAT.gWood); P.add(Geo.box(.025, .1, .035, 0, -.09, .01), MAT.gWood); } P.build(root);
  const r = boomMesh('pg7'); r.castShadow = true; mag.add(r); mag.position.z = -.211; root.add(mag, bolt, trig);
  Object.assign(g, { mag, bolt, trig, axis: RPG.axis, eyeF: RPG.eyeF, gripC: [0, -.114, .006], gripTilt: -.04, leftC: [-.037, -.1, -.137], leftVert: true, hgR: .03, railY: .05, len: RPG.len, butt: .3, boltTravel: 0, magPos: [0, 0, .211], tacPos: null, cases: { x: 0, f: 0 } }); return g;
}
/* дорожки заряжания: труба опускается с плеча, левая рука достаёт гранату, вставляет её в дуло и доворачивает */
const RPG_G = [[0, 0, 0, 0, 0, 0, 0], [.55, -.05, -.13, .07, .42, .08, -.08], [1, -.075, -.16, .11, .56, .1, -.1], [2.9, -.075, -.165, .11, .58, .1, -.1], [3.2, -.07, -.15, .1, .55, .1, -.16], [3.7, -.04, -.1, .06, .32, .05, -.06], [4.7, 0, 0, 0, 0, 0, 0]],
  RPG_M = [[.62, -.42, -.62, .16, .7, -.9], [1.2, -.12, -.2, -.42, .24, -.7], [1.58, 0, 0, -.475, 0, -.6], [1.8, 0, 0, -.44, 0, -.6], [2.95, 0, 0, -.012, 0, -.6], [3.05, 0, 0, 0, 0, -.55], [3.22, 0, 0, 0, 0, 0]];
class RpgTube {
  constructor() {
    const m = this.m = buildRpg(), root = this.root = m.root; root.traverse(o => { o.layers.set(1); o.castShadow = false; o.frustumCulled = false; }); this.on = false; this.in = 1; this.ld = null; this.ri = 1; this.fp = 0; const R = this.handR = new Arm(1), L = this.handL = new Arm(-1); root.add(R.g, L.g);
    const t = m.gripTilt, H = this.hold = { R: holdAt(1, [0, m.gripC[1] + .018, m.gripC[2] + .004], [.22, -.2, 1], [0, Math.cos(t), Math.sin(t)], [.036, -.03, .012]), L: holdAt(-1, m.leftC, [-.4, -.42, .82], [.05, 1, .1], [.033, -.028, .004]), M: holdAt(-1, [0, -.002, .03], [-.5, -.62, .6], [.1, .35, -.93], [.052, -.036, .004]) }; R.g.position.copy(H.R.p); R.g.quaternion.copy(H.R.q); R.pose(HG.pistol); this.po = {}; this.pose(0); this.show();
  }
  pose(h) { this.handL.pose(mixPose(HG.vert, HG.wrap, h, this.po)); this.hh = h; }
  show() { this.m.mag.visible = !!(this.in || this.ld && this.ld.t > .5); }
  get range() { return RPG.rng[this.ri]; }
  dispose() { this.root.traverse(o => { if (o.isMesh && !Object.values(ASSETS.geo || {}).includes(o.geometry)) o.geometry.dispose(); }); }
}

/* ---- подствольник на модели: M203 под AR, ГП-25 под АК ---- */
function underGL(g, fg, root, { bY, sX, tY, hgF0, muzzleF }) {
  const m2 = fg.gl === 'm406', oy = bY - (m2 ? .0364 : .0415), of = m2 ? .29 : .33, P = new Parts(), B = new Parts(), brl = new THREE.Group(), O = (X, Y, F) => [X, Y + oy, F + of], me = MAT.gMetal, an = MAT.gAnod; let end = of + (m2 ? .184 : .158);
  if (m2) { /* с коротким стволом и труба короче */ const q = clamp((muzzleF - .02 - of) / .184, .55, 1); end = of + .184 * q; part(P, 'm203', MAT.tM203, O); part(P, 'm203_trg', MAT.tM203, O); part(B, 'm203_brl', MAT.tM203, (X, Y, F) => [X, Y + oy, (F > 0 ? F * q : F) + of]); }
  else {
    part(P, 'gp_body', me, O); part(P, 'gp_grip', MAT.gPoly, O); part(P, 'gp_trg', MAT.gSteel, O); const r = (a, b, c) => [[a, b], [a, c]];
    B.add(Geo.lathe([[.012, -.046], [.0245, -.046], ...r(.0262, -.043, -.03), ...r(.0278, -.028, -.012), ...r(.0252, -.01, .024), ...r(.0274, .026, .04), ...r(.0252, .042, .092), ...r(.0274, .094, .106), ...r(.0252, .108, .14), ...r(.028, .142, .156), [.0268, .1583], [.0212, .1583]], 0, oy, of, 40), an); B.add(Geo.lathe([[.0212, .1583], [.0203, .15], [.0203, .02], [0, .02]], 0, oy, of, 32), MAT.gInner);
  }
  P.build(root); B.build(brl); root.add(brl); const rd = boomMesh(fg.gl), rg = new THREE.Group(); rg.add(rd); root.add(rg); const home = V3(0, oy, m2 ? -of + .034 : -end + .021); rg.position.copy(home);
  /* прицел гранатомёта слева от цевья: кольцо, мушка и сектор дальности; поворачивается на угол возвышения */
  const sf = hgF0 + .055, sx = -(sX + .021), sy = tY + .006, S = new THREE.Group(), Q = new Parts(); Q.add(Geo.box(.004, .005, .078, 0, -.0155, 0, 0, .001), an); Q.add(Geo.torus(.0082, .0013, 0, 0, -.03), an); Q.add(Geo.box(.0034, .0075, .004, 0, -.0118, -.03), an); Q.add(Geo.torus(.0095, .0012, 0, 0, .034), an); Q.add(Geo.box(.0034, .006, .004, 0, -.0124, .034), an); Q.add(Geo.cylY(.0008, .0096, 0, -.0047, .034, .0011), an); Q.add(Geo.cylX(.0135, .003, .005, -.0165, 0), me);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.00105, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb070 })); dot.position.set(0, .0003, -.034); S.add(dot); Q.build(S); S.position.set(sx, sy, -sf); root.add(S); const K = new Parts(); K.add(Geo.box(.018, .009, .016, sx + .0155, sy - .0165, sf, 0, .002), an); K.build(root);
  g.gl = { k: fg.gl, y: oy, end, brl, rd: rg, home, sight: S, s: V3(sx, sy, -sf), of, m2 };
  return { leftC: [0, 0, m2 ? of + .045 : of + .035], leftB: -(oy - (m2 ? .0245 : .028)) - (g.hgR0 || 0) };
}
/* руки на подствольнике: G — на его спуске, B — на трубе, N — с гранатой */
function glHolds(m) {
  const g = m.gl, y = g.y, G = g.m2 ? holdAt(-1, [0, y - .05, g.of - .16], [-.42, -.45, .8], [0, 1, .12], [.034, -.034, .004]) : holdAt(-1, [0, y - .016, g.of - .066], [-.4, -.5, .78], [.05, 1, .1], [.033, -.03, .004]); G.h = g.m2 ? HG.mag : HG.vert;
  return { G, B: { q: handQ([-.62, -.42, .66], [-.28, .16, -.92]), p: V3(-.006, y - .046, -g.of - .05) }, N: holdAt(-1, [0, 0, -.004], [-.55, -.55, .62], [.15, .3, -.94], [.04, -.05, .006]) };
}
/* гранаты: смещение от места в стволе. M203 заряжается сзади в открытую трубу, ГП-25 — с дула до щелчка */
const GLT = {
  g2: [[0, 0, 0, 0, 0, 0, 0], [.1, .12, .28, -.3, .06, .04, -.07], [.2, .18, .52, -.55, .11, .07, -.14], [.5, .17, .55, -.6, .11, .075, -.14], [.72, .2, .52, -.55, .11, .075, -.14], [.88, .1, .28, -.28, .05, .04, -.07], [1, 0, 0, 0, 0, 0, 0]],
  gp: [[0, 0, 0, 0, 0, 0, 0], [.14, .1, .3, -.25, .07, .03, -.03], [.3, .14, .62, -.45, .15, .07, -.08], [.72, .13, .6, -.45, .15, .07, -.08], [.8, .1, .45, -.33, .11, .05, -.05], [1, 0, 0, 0, 0, 0, 0]],
  r2: [[.4, -.26, -.5, .2, .3], [.55, -.03, -.1, .034, .1], [.62, 0, -.004, .012, 0], [.71, 0, 0, -.105, 0]],
  rp: [[.3, -.24, -.55, -.02, .5], [.5, -.02, -.03, -.19, .1], [.58, 0, 0, -.15, 0], [.76, 0, 0, 0, 0]],
};

Object.assign(Player.prototype, {
  /* взрывчатка по выбранному набору; duel — по одной штуке */
  giveKit(o = {}) {
    const K = BKITS[Armory.kit] || BKITS.asl, L = this.pocket, no = o.duel && !Duel.rule.x, q = no ? {} : o.duel ? K.d2 : K.p; for (const k in BKIT_N) L[k] = o.all ? 20 : q[k] || 0; this.nk = 'f1'; this.nadeFix();
    if (this.rpg) { this.root.remove(this.rpg.root); this.rpg.dispose(); this.rpg = null; } if ((K.rpg || o.all) && !no) { this.rpg = new RpgTube(); if (!o.all) L.rk = Math.max(0, L.rk - 1); }
    for (const g of this.guns) if (g.m.gl) { g.glIn = no ? 0 : 1; g.m.gl.rd.visible = !!g.glIn; L.gl = no ? 0 : o.all ? 20 : o.duel ? 1 : 5; } else if (!L.gl || !this.guns.some(g => g.m.gl)) L.gl = 0;
  },
  /* пополнить запас из ящика до полного набора */
  refit() {
    const K = BKITS[Armory.kit] || BKITS.asl, L = this.pocket; for (const k in K.p) L[k] = Math.max(L[k] || 0, K.p[k] - (k === 'rk' && this.rpg?.in ? 1 : 0)); if (this.guns.some(g => g.m.gl)) L.gl = Math.max(L.gl, 5); this.nadeFix();
  },

  /* ---- ручные гранаты: какая следующая ---- */
  nadeFix() { if (!this.pocket[NADES[this.nk]]) this.nk = Object.keys(NADES).find(k => this.pocket[NADES[k]]) || this.nk; },
  nadeNext() { const L = Object.keys(NADES).filter(k => this.pocket[NADES[k]]); if (this.thr) return; if (!L.length) return this.G.ui.toast('Гранат нет'); this.nk = L[(L.indexOf(this.nk) + 1) % L.length]; SND.click('cloth'); this.G.ui.toast('Граната: ' + BOOM[this.nk].n); this.G.ui.pocket(); },

  /* ---- заряды ---- */
  startChg() {
    const ui = this.G.ui; if (this.use || this.rl || this.thr || this.rpg?.ld || this.dead || this.vault || this.swNext !== undefined) return; if (!this.pocket.chg) return ui.toast('Зарядов нет'); if (Charges.own(this).length >= CHG_MAX) return ui.toast('Сначала подорвите установленные: 0');
    /* сначала выбор места, второе нажатие ставит */ if (this.plc) return this.chgPut(); this.plc = { r: 0, s: null }; this.G.aim = this.G.fire = this.G.fireHit = false; SND.click('cloth');
  },
  chgPut() {
    const s = this.plc?.s; if (!s) return this.G.ui.toast('Наведите на поверхность поближе'); this.plc = null; this.unrest(); this.use = { kind: 'chg', n: 'Ставим заряд', d: ACTS.chg.d, t: 0, at: this.pos.clone(), s, sd: clamp(s.d - .565, -.2, .5) };
  },
  startDet() { const ui = this.G.ui; if (this.use || this.rl || this.thr || this.rpg?.ld || this.dead || this.vault || this.swNext !== undefined) return; if (!Charges.own(this).length) return ui.toast('Установленных зарядов нет'); this.use = { kind: 'det', n: 'Подрыв', d: ACTS.det.d, t: 0 }; },
  chgDone() { const s = this.use?.s; if (!s || !Charges.firm(s.p, s.n, this.G)) return this.G.ui.toast('Поверхности больше нет: заряд не поставлен'); this.pocket.chg--; Charges.put(s.p, s.n, s.up, this, this.G); this.G.ui.toast('Заряд стоит. Отойдите и нажмите 0'); },

  /* ---- подствольник ---- */
  glToggle() { const g = this.gun; if (this.alt || this.rl || this.use || this.thr || this.swNext !== undefined) return; if (!g.m.gl) return this.G.ui.toast('Подствольник не установлен'); this.unrest(); g.glOn = !g.glOn; SND.click('mode'); this.G.ui.ammo(); this.G.ui.toast(g.glOn ? `Подствольник, ${GL_RNG[g.glR ??= 1]} м` : 'Основное оружие'); },
  /* место оружия, когда глаз смотрит через прицел гранатомёта */
  glPose(g, o) { const S = g.m.gl, th = boomElev(S.k, GL_RNG[g.glR ??= 1], .1), q = _rq.setFromEuler(_re.set(th, 0, 0)), pv = this._gv ??= V3(); pv.set(0, -.05, .1); o.copy(S.s).applyQuaternion(q).negate(); o.z -= .33; o.sub(pv).applyQuaternion(q.invert()).add(pv); this.glTh = th; return o; },
  glFire(e) {
    const g = this.gun, S = g.m.gl, G = this.G, ui = G.ui; if (!g.glIn) { SND.click('dry'); if (!this.pocket.gl) ui.toast('Гранаты кончились'); else ui.toast('R — зарядить подствольник'); return; } if (g.cool > 0) return; g.glIn = 0; S.rd.visible = false; g.cool = .5; this.cam.updateMatrixWorld(true); const o = g.m.root;
    const from = V3(0, S.y, -S.end - .03).applyMatrix4(o.matrixWorld), r = .0035 * (1 + e.sp * .5), d = V3(rnd(-r, r), rnd(-r, r), -1).normalize().transformDirection(o.matrixWorld), w = G.W.ray(this.eye, V3().subVectors(from, this.eye).normalize(), from.distanceTo(this.eye)); if (w) from.copy(this.eye).addScaledVector(d, .1); Shells.fire(S.k, from, d, this, G);
    const k = lerp(1.2, .9, this.ads); this.pitch += .03 * k; this.camR.p.v += 1.1 * k; this.camR.r.v += rnd(-.5, .5); this.rec.p.v += 2.1 * k; this.rec.z.v += 1.7; this.rec.r.v += rnd(-1, 1); this.shake = Math.max(this.shake, .3); ui.ammo(true); ui.pocket();
  },
  glReload() { const g = this.gun; if (g.glIn || this.rl || this.use || this.thr || g.cyc || this.swNext !== undefined) return; if (!this.pocket.gl) return this.G.ui.toast('Гранаты к подствольнику кончились'); this.rl = { gl: 1, tube: 2, t: 0, d: g.m.gl.m2 ? 3.3 : 2.5 }; },
  glLoad(dt, L, g) {
    const S = g.m.gl, m2 = S.m2, u = L.t / L.d, H = g.glH ??= glHolds(g.m), Q = this._gq ??= { m: [0, 0, 0, 0, 0], hm: [0, 0, 0, 0, 0], pat: 0, bk: 0, b: 0, hp: V3(), hq: new THREE.Quaternion() }, ev = (n, T, f) => { if (!L[n] && u > T) { L[n] = 1; f(); } }, h0 = m2 ? H.B : H.G; L.r = 1; Q.old = true; Q.b = 0; Q.g = trk(m2 ? GLT.g2 : GLT.gp, u, Q.g ??= []); Q.h = smooth(0, .08, u) * (1 - smooth(.92, 1, u));
    const op = m2 ? smooth(.13, .24, u) * (1 - smooth(.8, .88, u)) : 0, T = m2 ? GLT.r2 : GLT.rp, D = trk(T, u, this._gd ??= []), t0 = T[0][0], t1 = T[T.length - 1][0]; S.brl.position.z = -.105 * op; const rd = S.rd; rd.visible = u > t0; rd.position.copy(S.home); rd.position.x += D[0]; rd.position.y += D[1]; rd.position.z += D[2]; rd.rotation.set(D[3], 0, 0); if (m2 && u > t1) rd.position.z = S.home.z - .105 * op;
    /* рука: труба → подсумок → граната в ствол → труба */ const n = (this._gn ??= V3()).copy(H.N.p).applyQuaternion(rd.quaternion).add(rd.position), nq = (this._gm ??= new THREE.Quaternion()).copy(H.N.q).premultiply(rd.quaternion), out = smooth(m2 ? .25 : .06, m2 ? .37 : .28, u) * (1 - smooth(t1 + .01, t1 + (m2 ? .08 : .14), u)); Q.hp.copy(h0.p); if (m2) Q.hp.z -= .105 * op; Q.hq.copy(h0.q); Q.hp.lerp(n, out); Q.hq.slerp(nq, out);
    if (m2) { ev('a', .14, () => { SND.click('pumpb'); this.rec.z.v += .2; }); ev('b', .3, () => SND.click('cloth')); ev('c', .66, () => { SND.click('rl4'); this.rec.p.v += .3; }); ev('d', .86, () => { SND.click('pumpf'); this.rec.z.v -= .3; this.camR.p.v += .1; }); } else { ev('b', .2, () => SND.click('cloth')); ev('c', .56, () => SND.click('rl1')); ev('d', .74, () => { SND.click('rl4'); this.rec.p.v += .5; this.camR.p.v += .12; }); }
    ev('in', t1, () => { g.glIn = 1; this.pocket.gl--; this.G.ui.pocket(); }); if (u >= 1) { this.rl = null; S.brl.position.z = 0; rd.position.copy(S.home); rd.rotation.set(0, 0, 0); this.G.ui.ammo(); } return Q;
  },
  /* перезарядку прервали: труба и граната встают на место */
  glStop(g) { const S = g?.m.gl; if (!S) return; S.brl.position.z = 0; S.rd.position.copy(S.home); S.rd.rotation.set(0, 0, 0); S.rd.visible = !!g.glIn; },

  /* ---- РПГ-7 ---- */
  rpgReload() { const R = this.rpg; if (R.in || R.ld || this.use || this.thr || this.swNext !== undefined || this.swp > .3) return; if (!this.pocket.rk) return this.G.ui.toast('Выстрелы к РПГ кончились'); R.ld = { t: 0 }; },
  rpgFire(e) {
    const R = this.rpg, G = this.G, o = R.root; if (!R.in) { SND.click('dry'); G.ui.toast(this.pocket.rk ? 'R — зарядить РПГ' : 'Выстрелы к РПГ кончились'); return; } R.in = 0; R.show(); this.cam.updateMatrixWorld(true); const th = boomElev('pg7', R.range, .08), r = .003 * lerp(3, 1, this.ads) * (1 + e.sp * .4);
    const from = V3(0, 0, -.3).applyMatrix4(o.matrixWorld), d = V3(rnd(-r, r), Math.sin(th) + rnd(-r, r), -Math.cos(th)).normalize().transformDirection(o.matrixWorld), w = G.W.ray(this.eye, V3().subVectors(from, this.eye).normalize(), from.distanceTo(this.eye) + .1); if (w) from.copy(this.eye).addScaledVector(d, .05); this.shake = Math.max(this.shake, 1); this.camR.p.v += .7; this.camR.r.v += rnd(-1, 1); this.rec.p.v += 1.3; this.rec.z.v -= .5; this.kickT = 1; Shells.fire('pg7', from, d, this, G); G.ui.ammo(true); G.ui.pocket();
  },
  rpgUpdate(dt, e) {
    const R = this.rpg, m = R.m, G = this.G, W = G.W, C = G.cfg, L = R.ld, o = R.root, can = !this.sprint && !L && !this.use && this.wall < .5 && !this.vault && this.swNext === undefined && this.swp < .4 && !this.thr; this.adsT = G.aim && can; if (this.adsT !== this._pa) { SND.click('ads'); this._pa = this.adsT; } this.ads = clamp(this.ads + (this.adsT ? dt / .5 : -dt / .4), 0, 1); const a = ease(this.ads);
    const f = this._f ??= V3(); f.set(0, 0, -1).applyQuaternion(this.cam.quaternion); const need = lerp(.75, .6, a), hw = L ? null : W.ray(this.eye, f, need + .05); this.wall = damp(this.wall, hw && !hw.box?.tree ? smooth(0, .32, need - hw.t) : 0, 12, dt); const wl = ease(this.wall);
    const S = this.sway, k = lerp(1.3, .6, a); S.y.v += clamp(e.mx, -.12, .12) * 24 * k; S.x.v += clamp(e.my, -.12, .12) * 20 * k; S.r.v += e.mx * 14; const sx = S.x.up(dt), sy = S.y.up(dt), sr = S.r.up(dt), T = this.t, tired = 1.5 + (1 - this.arm / 100) * 1.4 + e.arms * 1.5 + this.supp * 1.2 + (this.conc > 0 ? 2.5 : 0), br = tired * lerp(1.4, .85, a) * lerp(1, .6, this.crouch), bx = (Math.sin(T * 1.25) * .0027 + e.n(.9) * .0024) * br, by = (Math.sin(T * .62 + 1) * .0024 + e.n(.7) * .003) * br;
    const wb = e.bk * lerp(1, .6, a), wx = Math.sin(this.bob) * .009 * wb, wy = Math.abs(Math.cos(this.bob)) * .01 * wb, Q = this.rec, rp = Q.p.up(dt), ry = Q.y.up(dt), rz = Q.z.up(dt), rr = Q.r.up(dt), sprP = ease(this.spr) * (1 - a), H = RPG.hip, p = this._p ??= V3(), q = this._q ??= new THREE.Quaternion(), E = this._e ??= new THREE.Euler(0, 0, 0, 'YXZ');
    p.set(lerp(H[0], -RPG.eyeX, a), lerp(H[1], -m.axis, a), lerp(H[2], RPG.eyeF, a)); p.y -= Math.sin(a * Math.PI) * .015; let rx = bx + sx + rp + wy * .5 + .02 * (1 - a), rY = by + sy + ry + wx * .5 + .05 * (1 - a), r2 = sr * .5 + rr - e.lat * .008 * (1 - a); p.x += wx * (1 - a * .6) - e.lat * .0022 * (1 - a); p.y += -wy * .6 + this.land.x * .035; p.z += rz - e.fw * .0016 * (1 - a);
    if (sprP > .001) { p.x += Math.sin(this.bob) * .02 * sprP - .02 * sprP; p.y += Math.abs(Math.cos(this.bob)) * .022 * sprP - .07 * sprP; rx += .34 * sprP; rY += .3 * sprP; r2 += .12 * sprP; } if (wl > .001) { rx += .8 * wl; p.y -= .06 * wl; p.z += .12 * wl; }
    const sw = Math.max(ease(this.swp), ease(this.swOut || 0), this.actK()); this.low = damp(this.low || 0, sw, 14, dt); p.y -= .34 * this.low; rx -= .6 * this.low; if (this.vault) { p.y -= .24; rx -= .5; }
    let h = 0; const M = m.mag; if (L) { L.t += dt; const t = L.t, g = trk(RPG_G, t, L.g ??= []), ev = (n, t0, fn) => { if (!L[n] && t > t0) { L[n] = 1; fn(); } }; p.x += g[0]; p.y += g[1]; p.z += g[2]; rx += g[3]; rY += g[4]; r2 += g[5]; const v = trk(RPG_M, t, L.v ??= []); M.position.set(v[0], v[1], -.211 + v[2]); M.rotation.set(v[3], 0, v[4]); h = smooth(.1, .62, t) * (1 - smooth(3.26, 3.85, t));
      ev('a', .3, () => SND.click('cloth')); ev('b', 1.56, () => SND.click('rl1')); ev('c', 1.74, () => { SND.click('rl3'); this.rec.p.v -= .3; }); ev('d', 3.08, () => { SND.click('rl4'); this.rec.r.v += .5; }); ev('e', 3.24, () => { R.in = 1; this.pocket.rk--; G.ui.pocket(); G.ui.ammo(); }); ev('f', 3.55, () => SND.click('rl2')); if (t >= RPG.d) { R.ld = null; M.position.set(0, 0, -.211); M.rotation.set(0, 0, 0); } } R.show();
    E.set(rx, rY, r2); q.setFromEuler(E); const pv = this._pv ??= V3(); pv.set(.12, -.1, .1); p.sub(pv).applyQuaternion(q).add(pv); o.position.copy(p); o.quaternion.copy(q);
    const hl = R.handL, hr = R.handR, hq = this._hq ??= new THREE.Quaternion(), hp = this._h ??= V3(); hp.copy(R.hold.M.p).applyQuaternion(M.quaternion).add(M.position); hq.copy(R.hold.M.q).premultiply(M.quaternion); hl.g.position.lerpVectors(R.hold.L.p, hp, h); hl.g.quaternion.slerpQuaternions(R.hold.L.q, hq, h); if (h !== R.hh) R.pose(h); o.visible = !((this.use || this.thr) && this.low > .8);
    R.fp = damp(R.fp, L ? 0 : G.fire ? 1.1 : this.adsT ? .85 : 0, 16, dt); if (hr.b.length) { const [A, B] = TRIG.ak74, z = i => A[i] + (B[i] - A[i]) * R.fp; hr.b[4].rotation.set(z(3), 0, z(0)); hr.b[5].rotation.z = z(1); hr.b[6].rotation.z = z(2); }
    o.updateMatrix(); const iM = this._im ??= new THREE.Matrix4(); iM.copy(o.matrix).invert(); hr.aim(_hw.set(.3, -.46 + a * .07, .1).applyMatrix4(iM)); hl.aim(_hw.set(-.24, -.46 + a * .07, .06).applyMatrix4(iM));
    const fv = lerp(C.fov, C.fov * .84, a); if (Math.abs(this.cam.fov - fv) > .01) { this.cam.fov = fv; this.cam.updateProjectionMatrix(); } this.flash.visible = false; this.torch.intensity = 0; if (G.fireHit && can && this.wall < .6) this.rpgFire(e); G.fireHit = false;
  },
});
