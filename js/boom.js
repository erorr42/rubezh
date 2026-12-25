'use strict';
/* Взрывчатка: ручные гранаты, выстрелы РПГ и подствольников, заряды на стену, дым и вспышка.
   Где и когда рвануло, решает компьютер того, кто бросил или выстрелил: остальные получают готовую точку (сообщение B),
   поэтому дым, пролом и урон у всех одинаковые. Чужой снаряд до этого момента только летит на экране. */

/* модель предмета: геометрия, материал */
function boomMesh(k) {
  const [g, m] = { f1: ['nade', 'tNade'], smk: ['smk', 'tSmk'], fls: ['m84', 'tM84'], vog: ['vog', 'tVog'], m406: ['m406', 'tM406'], pg7: ['pg7', 'tRpg'], chg: ['chg', 'tChg'] }[k] || [];
  if (ASSETS.ok && ASSETS.geo[g] && MAT[m]) return new THREE.Mesh(ASSETS.geo[g], MAT[m]);
  const q = { smk: [.03, .14], fls: [.022, .13], vog: [.02, .1], m406: [.02, .09], pg7: [.035, .7], chg: [.06, .2] }[k] || [.034, .08], c = new THREE.CylinderGeometry(q[0], q[0], q[1], 14); if (k === 'pg7' || k === 'vog' || k === 'm406') c.rotateX(Math.PI / 2); c.userData.own = 1; return new THREE.Mesh(c, MAT.gTan);
}
const boomDrop = m => { m.parent?.remove(m); if (m.geometry.userData.own) m.geometry.dispose(); };

const Boom = {
  /* взрыв вида k в точке p. own: считает этот компьютер, он же рассылает точку остальным. d — куда бьёт струя */
  at(k, p, owner, G, n = 0, d = null) {
    const own = owner ? !owner.puppet : !Net.live || Net.host; if (own && Net.live) Net.ev({ t: 'B', id: owner === G.player ? 'p' + Net.id : owner?.nid, k, n, p: arr(p), d: d ? arr(d) : 0 }); if (own) p = V3(...arr(p));
    if (k === 'smk') { Smoke.add(p, G.W); SND.smoke(p); return; } if (k === 'fls') return this.flash(p, owner, G);
    const B = BOOM[k]; SND.blast(p, k); FX.blast(p, B, d); G.noise(p, 130 + (B.ruin > 1.1 ? 40 : 0), null); this.hurt(k, p, owner, G, d); if (own) { G.W.ruin.who = owner; G.W.ruin.wt = 6; G.W.ruin.blast(p, B.ruin); Veh.blast(k, p, owner); }
  },
  /* сколько взрыва дойдёт от o до q. Стена, которую этот же взрыв проламывает, не спасает: в пролом летят и удар, и обломки */
  pass(p, o, q, F, G) {
    const d = V3().subVectors(q, o), s = o.clone(); let l = d.length() - .05, f = 1; if (l < .05) return 1; d.normalize();
    for (let n = 0; n < 5 && l > 0; n++) { const h = G.W.ray(s, d, l, true); if (!h) return f; const b = h.box; if (!b || h.ground) return 0; const e = s.clone().addScaledVector(d, h.t).distanceTo(p);
      if (b.pl && b.rt) { const R = b.rt.T.r * F * (1.12 - b.rt.th * .5); if (e < R * 1.15) f *= .8; else if (e < R * 1.7) f *= .4; else return 0; } else if (b.furn) f *= .7; else return 0; s.addScaledVector(d, h.t2 + .01); l -= h.t2 + .01; }
    return l > 0 ? 0 : f;
  },
  /* осколки и удар: каждый компьютер считает только своих бойцов */
  hurt(k, p, owner, G, d) {
    const B = BOOM[k], o = p.clone(), R = B.r; if (d) o.addScaledVector(d, -.12); o.y += .2; { const w = G.W.ray(p, V3(0, 1, 0), .25); if (w) o.y = p.y + Math.max(0, w.t - .04); }
    for (const a of G.actors) {
      if (a.dead || a.puppet || a.veh?.K.closed || Duel.mate(owner?.nid, a.nid)) continue; const c = a.rig.j[1], ds = c.distanceTo(p); if (ds > R) continue; /* открытая машина своих не закрывает */ G.W.ign = a.veh || null; let n = 0, top = 'thorax', tk = 0, air = 0; const was = a.hp.total();
      const hit = (pt, f) => { const pr = pt === 'thorax' && a.armor?.body ? .35 : pt === 'head' && a.armor?.helm ? .4 : 1; f *= pr; a.hp.damage(pt, f); if (Math.random() < .5) a.hp.bleed[pt] = 1; if (f > tk) { tk = f; top = pt; } if (!n++) Struck(a, 'thorax', V3().subVectors(c, p).normalize(), 1.6); };
      for (const [j, pt] of [[2, 'head'], [1, 'thorax'], [0, 'stomach'], [11, 'lleg'], [12, 'rleg'], [6, 'rarm'], [5, 'larm']]) { if (a.hp.dead) break; const q = a.rig.j[j];
        /* струя кумулятивного заряда идёт сквозь стену */ if (d && B.jet && (pt === 'thorax' || pt === 'head' || pt === 'stomach')) { const v = V3().subVectors(q, p), t = v.dot(d); if (t > -.4 && t < B.jet && v.addScaledVector(d, -t).length() < .34 + t * .05) { hit(pt, 190); continue; } }
        const ps = this.pass(p, o, q, B.ruin, G); if (pt === 'thorax') air = ps; if (!ps || Math.random() > clamp(1.25 - ds / (R * .79))) continue; hit(pt, ps * B.dmg * Math.pow(1 - ds / (R + 1), 1.7) * rnd(.6, 1.2)); }
      /* ударная волна вблизи: броня от неё не спасает */ if (B.wave && !a.hp.dead && air && ds < B.wave) { const f = air * B.blow * Math.pow(1 - ds / B.wave, .8); const nk = a.hp.nok; /* в упор — насмерть, без нокаута */ if (f > 100) a.hp.nok = true; a.hp.damage('thorax', f); a.hp.nok = nk; if (f > tk) { tk = f; top = 'thorax'; } n++; }
      if (n) a.onHit({ part: a.hp.dead ? 'thorax' : top, dmg: tk, boom: 1, bk: k, owner, dist: owner?.pos ? owner.pos.distanceTo(p) : ds, ammo: { n: B.s }, pen: true, p: p.clone(), o: p.clone(), lost: Math.max(0, was - (a.hp.dead ? 0 : a.hp.total())) }, V3().subVectors(c, o).normalize().multiplyScalar(4), G);
      if (a === G.player && !a.dead) { a.shake = Math.max(a.shake, (1.4 - ds / 11) * Math.min(1.3, B.ruin + .2)); if (ds < 9) SND.ring(); if (ds < 6 && B.ruin > 1.1 && this.pass(p, o, a.eye, B.ruin, G)) { a.conc = Math.max(a.conc || 0, 3.2 - ds * .4); SND.deaf(3); } }
      G.W.ign = null;
    }
  },
  /* светошумовая: сила зависит от расстояния, взгляда и преград */
  flash(p, owner, G) {
    SND.blast(p, 'fls'); FX.bang(p); G.noise(p, 90, null); const o = p.clone(); o.y += .12;
    for (const a of G.actors) {
      if (a.dead || a.puppet || a.ko || a.veh?.K.closed || a.kind === 'dummy') continue; const e = a === G.player ? a.eye : a.rig.j[2], ds = e.distanceTo(p); if (ds > 26) continue; const see = G.W.los(o, e) ? 1 - Smoke.cover(o, e) : 0, near = clamp(1.25 - ds / 17), D = V3().subVectors(p, e).normalize(), f = -(Math.sin(a.yaw) * D.x + Math.cos(a.yaw) * D.z) * Math.cos(a.pitch || 0) + Math.sin(a.pitch || 0) * D.y, k = near * see * lerp(.3, 1, smooth(-.35, .55, f));
      if (ds < 1.6 && !Duel.mate(owner?.nid, a.nid) && see) { a.hp.damage('thorax', 6); a.hp.pain = Math.max(a.hp.pain, 20); }
      if (a === G.player) { const loud = Math.max(near * (see ? 1 : .35), 0); if (loud > .12) SND.deaf(1 + loud * 6); if (loud > .3) { a.shake = Math.max(a.shake, loud * .8); } if (k > .06) this.blind(k, G); }
      else { /* свои предупреждены и отворачиваются */ const q = a.shy > 0 ? k * .2 : k; if (q > .15) a.stunned?.(q, p); }
    }
  },
  /* слепота игрока: белое пятно и застывший кадр, который медленно гаснет */
  B: 0, T: 1, blind(k, G) { this.T = 1.2 + k * 4.2; this.B = Math.max(this.B, clamp(k * 1.25)); this.t = 0; this.k = this.B; this.snap = 1; G.player.adsT = false; },
  /* сразу после отрисовки кадра, пока он ещё в памяти */
  shot() { if (!this.snap) return; this.snap = 0; const c = $('fimg'), s = GFX.r.domElement, w = c.width = 480, h = c.height = Math.round(480 * s.height / Math.max(1, s.width)); try { c.getContext('2d').drawImage(s, 0, 0, w, h); } catch { } },
  tick(dt) { if (!this.k) return; this.t += dt; const u = this.t / this.T, P = G.player; if (u >= 1 || !P || P.dead) { this.k = this.B = 0; $('fls').style.opacity = $('fimg').style.opacity = 0; return; } const hold = this.k * .24; this.B = this.k * (u < hold ? 1 : Math.pow(1 - (u - hold) / (1 - hold), 1.7)); $('fls').style.opacity = this.B.toFixed(3); $('fimg').style.opacity = (Math.min(1, this.k * 1.1) * Math.pow(1 - u, .8)).toFixed(3); },
  clear() { this.k = this.B = 0; for (const i of ['fls', 'fimg']) if ($(i)) $(i).style.opacity = 0; },
  reset(G) { for (const L of [Nades.list, Shells.list, Charges.list]) for (const n of L) boomDrop(n.m); for (const s of Shells.list) s.w?.stop(); Nades.reset(); Shells.reset(); Charges.reset(); Smoke.reset(); this.clear(); },
  /* сообщение B: чужой снаряд сработал */
  late: false, recv(d, o) { if (!Object.hasOwn(BOOM, d.k)) return; const p = vec(d.p), n = d.n | 0, dir = d.d ? vec(d.d).normalize() : null; for (const L of [Nades.list, Shells.list, Charges.list]) { const i = L.findIndex(q => q.owner === o && q.n === n && q.k === d.k); if (i < 0) continue; const q = L[i]; if (d.k === 'smk') { q.p.copy(p); q.v.set(0, 0, 0); q.done = 1; q.t = 0; break; } q.w?.stop(); q.p.copy(p); if (L === Charges.list) Charges.drop(q); else { boomDrop(q.m); L.splice(i, 1); } break; } /* пока мир загружался, взрывы уже отгремели, остаётся только дым */ if (this.late && d.k !== 'smk') return; this.at(d.k, p, o, G, n, dir); },
};

/* ---- ручные гранаты ---- */
const Nades = {
  list: [], n: 0, reset() { this.list = []; },
  throw(p, v, owner, G, k = 'f1', n = 0) {
    const own = !owner.puppet; if (own) { n = this.n = this.n % 9999 + 1; if (Net.live) Net.nade(owner, p, v, k, n); } const m = boomMesh(k); m.castShadow = true; m.rotation.set(rnd(3), rnd(6.28), 0); G.W.scene.add(m); this.list.push({ m, k, n, p: p.clone(), v: v.clone(), t: BOOM[k].fuse, owner, r: k === 'f1' ? .05 : .035, ry: rnd(6.28) });
  },
  update(dt, G) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const n = this.list[i]; n.t -= dt; if (!n.still) { n.v.y -= 9.81 * dt; const l = n.v.length() * dt; if (l > 1e-4) { const d = n.v.clone().normalize(), h = G.W.ray(n.p, d, l + .05); if (h) { n.p.addScaledVector(d, Math.max(0, h.t - .05)); const vn = n.v.dot(h.n); if (Math.abs(vn) > 1) SND.click(n.k === 'f1' ? 'mode' : 'can', n.p); n.v.addScaledVector(h.n, -vn * 1.35).multiplyScalar(.62); n.fl = h.n.y > .6; if (n.fl && n.v.length() < .35) { n.v.set(0, 0, 0); if (n.k !== 'f1') n.still = n.done || n.t < 0; } } else n.p.addScaledVector(n.v, dt); } }
      n.m.position.copy(n.p); if (n.fl && n.k !== 'f1') { /* баллон ложится на бок и катится */ n.m.position.y -= .05 - n.r; const L = this._e ??= new THREE.Euler(0, 0, 0, 'YXZ'), q = this._q ??= new THREE.Quaternion(); L.set(0, n.ry, Math.PI / 2); q.setFromEuler(L); n.m.quaternion.slerp(q, 1 - Math.exp(-dt * 14)); } else n.m.rotateX(n.v.length() * dt * 4);
      if (n.dud) { if (n.t <= 0) { boomDrop(n.m); this.list.splice(i, 1); } continue; }
      if (n.done) { /* дымит */ if (n.t < -BOOM.smk.life) { boomDrop(n.m); this.list.splice(i, 1); } continue; }
      const own = !n.owner.puppet, go = n.k === 'smk' ? n.t <= 0 && (n.v.lengthSq() < 1 || n.t < -2.5) : n.t <= 0; if (!go || (!own && n.t > -1.6 && !n.owner.left)) continue; const p = n.p.clone();
      if (n.k === 'smk') { n.done = 1; n.t = 0; } else { boomDrop(n.m); this.list.splice(i, 1); } Boom.at(n.k, p, n.owner, G, n.n);
    }
  },
};

/* ---- снаряды: ВОГ, 40 мм и граната РПГ ---- */
const Shells = {
  list: [], n: 0, reset() { this.list = []; },
  fire(k, p, dir, owner, G, n = 0) {
    const B = BOOM[k], own = !owner.puppet; if (own) { n = this.n = this.n % 9999 + 1; if (Net.live) Net.ev({ t: 'q', id: owner === G.player ? 'p' + Net.id : owner.nid, k, n, p: arr(p), v: arr(dir, 1e5) }); }
    const m = boomMesh(k); G.W.scene.add(m); m.castShadow = true; const s = { m, k, n, p: p.clone(), v: dir.clone().multiplyScalar(B.v), t: 0, dist: 0, owner, o: p.clone(), w: null }; this.list.push(s); SND.launch(k, p, owner === G.player); G.noise(p, k === 'pg7' ? 150 : 70, owner, true);
    if (k === 'pg7') { FX.back(p, dir); this.back(p, dir, owner, G); s.w = SND.loop('rkt', p, 1.5, 9); } else FX.smoke(p, dir, 1.6); m.position.copy(p); this.turn(s); return s;
  },
  turn(s) { const d = this._d ??= V3(); d.copy(s.v).add(s.p); s.m.up.set(0, 1, 0); s.m.lookAt(d); s.m.rotateY(Math.PI); s.m.rotateZ(s.t * (s.k === 'pg7' ? 9 : 40)); },
  /* струя назад при пуске РПГ: опасна сзади, а у стены достаётся и самому */
  back(p, dir, owner, G) {
    const e = p.clone().addScaledVector(dir, -1), wl = G.W.ray(e, dir.clone().negate(), 2.2); for (const a of G.actors) { if (a.dead || a.puppet || Duel.mate(owner.nid, a.nid)) continue; let f = 0; const c = a.rig.j[1]; if (a === owner) { if (wl && wl.t < 1.5) f = lerp(26, 8, wl.t / 1.5); } else { const v = V3().subVectors(c, e), l = v.length(); if (l < 4 && -v.dot(dir) / (l || 1) > .86 && G.W.los(e, c)) f = lerp(70, 12, l / 4); }
      if (f) { a.hp.damage('thorax', f * (a.armor?.body ? .6 : 1)); a.onHit({ part: 'thorax', dmg: f, boom: 1, bk: 'pg7', back: 1, owner, dist: a === owner ? 0 : c.distanceTo(p), ammo: { n: 'Струя РПГ' }, pen: true, p: e.clone(), o: e.clone(), lost: f }, V3().subVectors(c, e).normalize(), G); if (a === G.player) { a.conc = Math.max(a.conc || 0, 1.5); SND.ring(); } } }
  },
  update(dt, G) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i], B = BOOM[s.k], own = !s.owner.puppet; let out = null; s.t += dt;
      if (s.wait) { if ((s.wait -= dt) > 0) continue; out = [s.p, s.d]; }
      for (let left = dt; left > 1e-5 && !out;) { const h = Math.min(left, .012); left -= h; const v = s.v; if (B.boost && s.t > .1 && s.t < .6) v.multiplyScalar(1 + B.boost * h / v.length()); v.multiplyScalar(1 - B.drag * v.length() * h); v.y -= 9.81 * h * (s.k === 'pg7' && s.t < 1.4 ? .55 : 1); const l = v.length() * h, d = this._v ??= V3(); d.copy(v).normalize(); const w = G.W.ray(s.p, d, l); let t = w ? w.t : l, act = null;
        for (const a of G.actors) { if (a === s.owner && s.dist < 3 || a.dead) continue; const c = a.rig.j[0]; if (Math.abs(c.x - s.p.x) + Math.abs(c.z - s.p.z) > l + 3) continue; const q = a.rig.hit(s.p, d, t + .03); if (q) { t = Math.max(0, Math.min(t, q.t)); act = a; } }
        s.p.addScaledVector(d, t); s.dist += t; if (w && w.t <= t || act) { if (s.dist < B.arm) { this.dud(s, act, w, d, G, own); this.list.splice(i, 1); s.w?.stop(); out = 0; break; } s.p.addScaledVector(d, -.04); out = [s.p.clone(), d.clone()]; } else if (s.t > B.life || s.p.y < -40) out = [s.p.clone(), d.clone()]; }
      if (out === 0) continue; s.m.position.copy(s.p); this.turn(s); s.w?.move(s.p, s.t);
      if (s.k === 'pg7' && !out) for (let q = 0; q < 2; q++) FX.part(s.p.x - s.v.x * dt * q * .5, s.p.y - s.v.y * dt * q * .5, s.p.z - s.v.z * dt * q * .5, rnd(-.3, .3), rnd(-.1, .4), rnd(-.3, .3), rnd(.8, 1.9), .12, rnd(.7, 1.3), 0xb9b7b2, .34, { d: 1.5, g: -.15 }), s.t < .6 && FX.part(s.p.x, s.p.y, s.p.z, 0, 0, 0, .06, .3, .12, 0xffb060, 1, { add: 1 });
      if (!out) continue; if (!own && !s.wait && !s.owner.left) { s.wait = 1.2; s.d = out[1]; s.p.copy(out[0]); s.m.visible = false; s.w?.stop(); s.w = null; continue; }
      s.w?.stop(); boomDrop(s.m); this.list.splice(i, 1); Boom.at(s.k, out[0], s.owner, G, s.n, out[1]);
    }
  },
  /* не успел взвестись: бьёт как болванка и отскакивает */
  dud(s, a, w, d, G, own) {
    if (a && !a.puppet && !Duel.mate(s.owner.nid, a.nid)) { const f = s.k === 'pg7' ? 160 : 55; a.hp.damage('thorax', f); a.onHit({ part: 'thorax', dmg: f, boom: 1, bk: s.k, dud: 1, owner: s.owner, dist: s.dist, ammo: { n: BOOM[s.k].s }, pen: true, p: s.p.clone(), o: s.o.clone(), lost: f }, d.clone(), G); }
    const n = w && !a ? w.n : d.clone().negate(), v = s.v.clone(); v.addScaledVector(n, -1.4 * v.dot(n)).multiplyScalar(.09); v.y += 1; SND.click('can', s.p); if (own && s.owner === G.player) G.ui.toast('Граната не успела взвестись'); s.p.addScaledVector(n, .06); this._n = 0; s.m.position.copy(s.p); Nades.list.push({ m: s.m, k: s.k, n: 0, p: s.p, v, t: 9, owner: s.owner, r: .03, ry: rnd(6.28), dud: 1 });
  },
};

/* ---- заряды на стену ---- */
const CHG_MAX = 3;
const CHG_REACH = 2.6;
const Charges = {
  list: [], n: 0, reset() { this.list = []; },
  /* шашки, приёмник с антенной и лампочкой */
  model() {
    const m = new THREE.Group(), b = boomMesh('chg'); m.add(b); m.geometry = b.geometry; b.castShadow = b.receiveShadow = true;
    const K = this.kit ??= (() => { const P = new Parts(14); P.add(Geo.box(.062, .022, .046, 0, .062, -.03, 0, .004), MAT.gTan); P.add(Geo.box(.05, .003, .03, 0, .0745, -.03, 0, .001), MAT.gPoly); P.add(new THREE.CylinderGeometry(.0016, .0012, .12, 6).rotateX(.5).translate(.024, .125, .02), MAT.gPoly); P.add(new THREE.CylinderGeometry(.003, .003, .012, 8).translate(.024, .078, -.006), MAT.gSteel); const g = P.build(); g.traverse(o => { if (o.geometry) o.geometry.userData.keep = 1; }); return g; })(); m.add(K.clone());
    const led = new THREE.Mesh(this.lg ??= new THREE.SphereGeometry(.0042, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a18, toneMapped: false })); led.position.set(-.018, .077, .03); m.add(led); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.flash, color: 0xff3018, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); gl.position.copy(led.position).y += .006; gl.scale.setScalar(.07); m.add(gl); return { m, led, gl };
  },
  /* куда ляжет заряд: любая поверхность под прицелом, до которой можно дотянуться или докинуть; r — поворот */
  spot(P, G, r = 0) { const f = V3(0, 0, -1).applyQuaternion(P.cam.quaternion), h = G.W.ray(P.eye, f, CHG_REACH); if (!h || h.box?.target) return null; const p = P.eye.clone().addScaledVector(f, h.t); if (h.n.y > .8) p.y += .002; return { p, d: h.t * .982, n: h.n.clone(), up: V3(0, 1, 0).applyQuaternion(P.cam.quaternion).applyAxisAngle(h.n, r) }; },
  /* держится ли ещё поверхность под точкой */
  firm(p, n, G) { return !!G.W.ray(p.clone().addScaledVector(n, .08), n.clone().negate(), .2); },
  /* прозрачный образец показывает, где и как встанет заряд */
  aim(G) {
    const P = G.player, q = P.plc; if (q && (P.dead || P.ko || P.use || P.thr || P.rl || P.vault || P.swNext !== undefined || P.rpg?.ld || !P.pocket.chg || Duel.frozen)) P.plc = null; if (!P.plc) { if (this.gh) this.gh.m.visible = false; return; }
    if (!this.gh) { const { m, led, gl } = this.model(), M = this.gm ??= new THREE.MeshBasicMaterial({ color: 0x7fe08c, transparent: true, opacity: .68, depthWrite: false }); m.remove(gl); m.remove(led); gl.material.dispose(); led.material.dispose(); m.traverse(o => { if (o.isMesh) { o.material = M; o.castShadow = o.receiveShadow = false; } }); this.gh = { m }; }
    if (this.gh.m.parent !== G.W.scene) G.W.scene.add(this.gh.m); const s = q.s = this.spot(P, G, q.r); this.gh.m.visible = !!s; if (s) this.set({ m: this.gh.m, p: s.p, q: s.n, up: s.up });
  },
  put(p, n, up, owner, G, id = 0) {
    const own = !owner.puppet; if (own) { id = this.n = this.n % 9999 + 1; if (Net.live) Net.ev({ t: 'P', id: owner === G.player ? 'p' + Net.id : owner.nid, n: id, p: arr(p), q: arr(n), r: arr(up) }); } const { m, led, gl } = this.model();
    G.W.scene.add(m); const c = { m, k: 'chg', n: id, p: p.clone(), q: n.clone(), up: up.clone(), owner, t: rnd(1), led, gl, v: V3() }; this.set(c); /* далеко от рук: последний метр летит */ if (own && owner === G.player) { const e = owner.eye, l = e.distanceTo(p); if (l > 1.15) { c.fly = 0; c.from = e.clone().lerp(p, 1.0 / l); c.m.position.copy(c.from); } } this.list.push(c); return c;
  },
  set(c) { const y = c.q, z = (this._z ??= V3()).copy(c.up).addScaledVector(y, -c.up.dot(y)); if (z.lengthSq() < .01) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize().negate(); const x = (this._x ??= V3()).crossVectors(y, z); c.m.quaternion.setFromRotationMatrix((this._m ??= new THREE.Matrix4()).makeBasis(x, y, z)); c.m.position.copy(c.p); },
  own(P) { return this.list.filter(c => c.owner === P); },
  /* подрыв: сразу все свои */
  fire(P, G) { for (const c of this.own(P)) { this.drop(c); Boom.at('chg', c.p.clone().addScaledVector(c.q, .05), P, G, c.n, c.q.clone().negate()); } },
  drop(c) { const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1); boomDrop(c.m); c.led.material.dispose(); c.gl.material.dispose(); },
  /* снял: свой возвращается в подсумок, чужой тоже */
  take(c, G) { if (Net.live) Net.ev({ t: 'A', o: c.owner === G.player ? 'p' + Net.id : c.owner.nid, n: c.n }); this.drop(c); G.player.pocket.chg++; G.ui.pocket(); },
  gone(o, n) { const c = this.list.find(c => c.owner === o && c.n === n); if (c) this.drop(c); },
  update(dt, G) {
    this.aim(G); for (const c of this.list) { c.t += dt; if (c.fly !== undefined) { c.fly += dt / .22; if (c.fly >= 1) { c.fly = undefined; c.m.position.copy(c.p); SND.click('can', c.p); } else c.m.position.lerpVectors(c.from, c.p, c.fly); } const on = c.t % 1.1 < .12; c.led.visible = c.gl.visible = on;
      /* стену под зарядом выбили: он падает */ if (c.fall) { c.v.y -= 9.81 * dt; c.p.addScaledVector(c.v, dt); const f = G.W.floor(c.p.x, c.p.z, c.p.y + .1, .05, .1).y; if (c.p.y <= f) { c.p.y = f; c.fall = false; SND.click('can', c.p); } this.set(c); } else if ((c.ck = (c.ck || 0) - dt) < 0) { c.ck = .4; const d = (this._r ??= V3()).copy(c.q).negate(), o = (this._o ??= V3()).copy(c.p).addScaledVector(c.q, .08); if (!G.W.ray(o, d, .2)) { c.p.addScaledVector(c.q, .1); c.up.copy(Math.abs(c.q.y) > .5 ? c.up : c.q); c.q.set(0, 1, 0); c.v.set(0, 0, 0); c.fall = true; } } }
  },
};

/* ---- дым ----
   Облако заливает пространство от точки вылета: ячейки не проходят сквозь стены, поэтому комната заполняется, а на улице растёт купол.
   Точка у всех одна, значит и облако одинаковое. */
const SMK = { n: 105, s: 1.08, R: 1.75, grow: 7.5 };
const Smoke = {
  list: [], max: 420, reset() { for (const c of this.list) c.snd?.stop(); this.list = []; if (this.mesh) { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; } if (this.eye) this.fogOff(this.lw); this.eye = 0; this.lw = null; },
  add(p, W) {
    const c = { p: p.clone(), t: 0, L: [], life: BOOM.smk.life }, s = SMK.s, seen = new Set(['0,0,0']), Q = [{ d: 0, x: 0, y: 0, z: 0, from: -1 }], o = p.clone(); o.y += .45; { const u = W.ray(p, V3(0, 1, 0), .6); if (u) o.y = p.y + u.t * .5; } c.o = o;
    /* соседние ячейки по возрастанию пути: вверх дым идёт тяжелее, чем в стороны */
    const D = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, 1, 0]], P = q => V3(o.x + q.x * s + Math.sin(q.x * 7.1 + q.z * 3.3 + q.y) * .2, o.y + q.y * s * .92, o.z + q.z * s + Math.sin(q.z * 5.7 + q.x * 2.9 + q.y * 2) * .2), d = V3();
    while (Q.length && c.L.length < SMK.n) { let b = 0; for (let i = 1; i < Q.length; i++) if (Q[i].d < Q[b].d) b = i; const q = Q.splice(b, 1)[0], a = q.p ?? P(q), F = q.from < 0 ? o : c.L[q.from].p; if (q.from >= 0) { d.subVectors(a, F); const l = d.length(); d.divideScalar(l); const h = W.ray(F, d, l + .12, true); if (h) { /* у стены ячейка поджимается к ней, если есть место */ if (h.t < .5) continue; a.copy(F).addScaledVector(d, h.t - .2); q.end = 1; } }
      const gy = W.h(a.x, a.z); if (a.y < gy + .25) { if (q.y < 0) continue; a.y = gy + .35; } const id = c.L.length, B = [], r = SMK.R; for (const [x, y, z] of [[-1, 0, 0], [0, -1, 0], [0, 0, -1], [1, 0, 0], [0, 1, 0], [0, 0, 1]]) { d.set(x, y, z); const h = W.ray(a, d, r, true), t = h ? h.t : r + 1; B.push(x ? a.x + x * t : y ? a.y + y * t : a.z + z * t); } const up = W.ray(a, d.set(0, 1, 0), 9);
      c.L.push({ p: a, f: F.clone(), d: q.d, B, l: (up && !up.box?.tree ? .5 : 1) * lerp(.62, 1.08, clamp((a.y - o.y) / 3)), sd: (Math.sin(id * 12.9898) * 43758.5453 % 1 + 1) % 1, a: 0 }); if (q.end) continue;
      for (const [x, y, z] of D) { const n = { x: q.x + x, y: q.y + y, z: q.z + z, from: id }, k = n.x + ',' + n.y + ',' + n.z; if (seen.has(k) || n.y > 4) continue; seen.add(k); n.d = Math.max(q.d + .12, Math.hypot(n.x, n.y * (n.y > 0 ? 1.4 : .8), n.z) + Math.abs(Math.sin(n.x * 3.7 + n.z * 5.1 + n.y * 2.3)) * .7); Q.push(n); } }
    c.L.forEach((q, i) => { q.t0 = .15 + Math.pow(i / c.L.length, 1.25) * SMK.grow; }); this.list.push(c); while (this.list.length > 4) this.list.shift(); c.snd = SND.loop('smkh', p, .5, 3); return c;
  },
  /* плотность ячейки сейчас */
  den(c, q) { const u = (c.t - q.t0) / 1.6; return u <= 0 ? 0 : Math.min(1, u) * (1 - smooth(c.life - 9 + q.sd * 4, c.life - 1.5 + q.sd * 1.5, c.t)); },
  /* сколько дыма на отрезке: 0 — чисто, 1 — ничего не видно */
  cover(a, b) { if (!this.list.length) return 0; const d = this._c ??= V3(), v = this._e ??= V3(); d.subVectors(b, a); const l = d.length() || 1; d.divideScalar(l); let s = 0; for (const c of this.list) { v.subVectors(c.o, a); const t = clamp(v.dot(d), 0, l); if (v.addScaledVector(d, -t).lengthSq() > 90) continue; for (const q of c.L) { if (q.a < .05) continue; v.subVectors(q.p, a); const t = clamp(v.dot(d), 0, l), r = v.addScaledVector(d, -t).lengthSq() / 1.35; if (r < 1) s += q.a * (1 - r) * .42; if (s > 1) return 1; } } return s; },
  init(scene) {
    const n = this.max, g = new THREE.InstancedBufferGeometry(), at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = { c: at('ic', 4), lo: at('lo', 4), hi: at('hi', 4), r: at('ir', 1) };
    const m = this.mat ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: this.tex() }, fog: { value: new THREE.Color() }, fd: { value: 0 }, sun: { value: V3(0, 1, 0) }, cs: { value: new THREE.Color() }, ca: { value: new THREE.Color() }, fl: { value: new THREE.Vector4() } },
      vertexShader: `attribute vec4 ic,lo,hi; attribute float ir; varying vec2 u,q; varying vec3 w,L,H; varying float a,k,fz; varying vec3 sv; uniform vec3 sun;
void main(){ q=position.xy; float s=sin(ir),c=cos(ir); u=mat2(c,-s,s,c)*q*.5+.5; vec4 m=viewMatrix*vec4(ic.xyz,1.); m.xy+=q*ic.w; w=(inverse(viewMatrix)*m).xyz; L=lo.xyz; H=hi.xyz; a=lo.w; k=hi.w; fz=-m.z; sv=(viewMatrix*vec4(sun,0.)).xyz; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform sampler2D t; uniform vec3 fog,cs,ca; uniform float fd; uniform vec4 fl; varying vec2 u,q; varying vec3 w,L,H,sv; varying float a,k,fz;
#include <common>
void main(){ vec4 x=texture2D(t,u); vec3 A=smoothstep(vec3(0.),vec3(.5),w-L),B=smoothstep(vec3(0.),vec3(.5),H-w); float e=A.x*A.y*A.z*B.x*B.y*B.z, o=x.a*a*e*smoothstep(.25,1.1,fz); if(o<.004) discard;
 float r=dot(q,q); vec3 n=normalize(vec3(q+(x.rg-.5)*1.5,sqrt(max(.05,1.-r))+.25)); float d=.5+.5*dot(n,normalize(sv)); vec3 c=ca*(.78+.3*n.y+.25*(x.b-.5))+cs*k*d*d*(.75+.6*(x.b-.5)); c+=vec3(1.,.72,.42)*fl.w/(1.+dot(w-fl.xyz,w-fl.xyz)*1.4);
 gl_FragColor=vec4(mix(c,fog,1.-exp(-fd*fd*fz*fz)),o);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; g.instanceCount = 0; scene.add(this.mesh);
  },
  /* клуб дыма: плотность в прозрачности, наклон поверхности в красном и зелёном, пестрота в синем */
  tex() { if (this.tx) return this.tx; const N = 256, H = new Float32Array(N * N), d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; H[y * N + x] = fbm(u, v, 5, 5, 911); } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, r = Math.hypot(x - N / 2 + .5, y - N / 2 + .5) / (N / 2), h = H[i], gx = H[y * N + Math.min(N - 1, x + 2)] - H[y * N + Math.max(0, x - 2)], gy = H[Math.min(N - 1, y + 2) * N + x] - H[Math.max(0, y - 2) * N + x], a = clamp((1 - r) * 1.75 + (h - .5) * 1.5 * (.35 + r)) * smooth(1, .82, r); d[i * 4] = clamp(.5 - gx * 3.2) * 255; d[i * 4 + 1] = clamp(.5 - gy * 3.2) * 255; d[i * 4 + 2] = clamp(h) * 255; d[i * 4 + 3] = a * a * (3 - 2 * a) * 255; } const t = this.tx = new THREE.DataTexture(d, N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; },
  update(dt, G) {
    if (!this.list.length) { if (this.mesh) this.mesh.visible = false; if (this.eye) { this.eye = 0; this.fogOff(G.W); } return; } const W = G.W; if (!this.mesh) this.init(W.scene); this.mesh.visible = true;
    for (let i = this.list.length - 1; i >= 0; i--) { const c = this.list[i]; c.t += dt; if (c.t > 26 && c.snd) { c.snd.stop(1.5); c.snd = null; } if (c.t > c.life + .5) { c.snd?.stop(); this.list.splice(i, 1); continue; } /* баллон шипит и выпускает струю */ if (c.t < 24 && Math.random() < dt * 26) FX.part(c.p.x, c.p.y + .04, c.p.z, rnd(-.7, .7), rnd(.6, 1.9), rnd(-.7, .7), rnd(.7, 1.3), .08, rnd(.6, 1.1), this.pc || 0xc9c9c4, .5, { d: 2, g: -.2 }); for (const q of c.L) q.a = this.den(c, q); }
  },
  fogOff(W) { if (W?.scene.fog && W.fd0 !== undefined) { W.scene.fog.density = FX.pn.material.uniforms.fd.value = W.fd0; W.scene.fog.color.copy(W.fc0); } },
  /* перед кадром: порядок от дальних к ближним, свет, дым вокруг глаз */
  draw(W, cam) {
    if (!this.mesh || !this.list.length) return; const e = cam.position, L = this._L ??= []; L.length = 0; let dn = 0; const f = V3(0, 0, -1).applyQuaternion(cam.quaternion); for (const c of this.list) for (const q of c.L) { if (q.a < .01) continue; const x = q.p.x - e.x, y = q.p.y - e.y, z = q.p.z - e.z, l = x * x + y * y + z * z; if (l < 1.7) dn += q.a * (1 - l / 1.7); q.z = x * f.x + y * f.y + z * f.z; if (q.z < -1.9) continue; q.c = c; L.push(q); }
    L.sort((a, b) => b.z - a.z); const n = Math.min(L.length, this.max), o = L.length - n, { c: C, lo, hi, r } = this.A; for (let i = 0; i < n; i++) { const q = L[o + i], c = q.c, k = Math.min(1, (c.t - q.t0) / 2.4), g = 1 - (1 - k) ** 3, s = SMK.R * lerp(.42, 1, g) * (1 + .1 * Math.sin(c.t * .35 + q.sd * 9)), B = q.B, m = .06 * Math.sin(c.t * .5 + q.sd * 20); C.setXYZW(i, lerp(q.f.x, q.p.x, g) + m, lerp(q.f.y, q.p.y, g) + m * .6, lerp(q.f.z, q.p.z, g) - m, s); lo.setXYZW(i, B[0], B[1], B[2], q.a * .74); hi.setXYZW(i, B[3], B[4], B[5], q.l); r.setX(i, q.sd * 6.28 + (q.sd - .5) * c.t * .12); }
    for (const a of [C, lo, hi, r]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } this.mesh.geometry.instanceCount = n; const U = this.mat.uniforms, T = W.tod; if (this.lw !== W) { this.lw = W; W.fd0 = W.scene.fog.density; W.fc0 = W.scene.fog.color.clone(); const S = new THREE.Color(T.sc), fc = W.fc0; U.cs.value.copy(S).multiplyScalar(T.si * .18); U.ca.value.copy(fc).lerp(new THREE.Color().setScalar((fc.r + fc.g + fc.b) / 3), .4).multiplyScalar(T === TOD.over ? .95 : T === TOD.night ? .9 : .54); U.sun.value.copy(W.sunDir); this.pc = U.ca.value.clone().addScaledVector?.(U.cs.value, .4) ?? U.ca.value.clone(); }
    U.fog.value.copy(W.fc0); U.fd.value = W.fd0; U.fl.value.set(FX.lt.position.x, FX.lt.position.y, FX.lt.position.z, FX.lt.intensity * .02);
    /* глаза в дыму: всё дальше вытянутой руки тонет */ const k = this.eye = damp(this.eye || 0, clamp(dn * .8), 7, .016); if (k > .01) { W.scene.fog.density = FX.pn.material.uniforms.fd.value = lerp(W.fd0, .78, k * k); const q = W.scene.fog.color, a = U.ca.value, b = U.cs.value; q.setRGB(lerp(W.fc0.r, a.r + b.r * .3, k), lerp(W.fc0.g, a.g + b.g * .3, k), lerp(W.fc0.b, a.b + b.b * .3, k)); } else this.fogOff(W);
  },
};
