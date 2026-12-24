'use strict';
/* Действия бойца со стороны: лечение, перезарядка, граната, нож, перелезание.
   Движения те же, что видит сам игрок: дорожки ACTS, KANIM и reloadPose ставятся к плечам модели, а запястья и повороты кистей передаются скелету. */
const TPA = ['', 'reload', 'medkit', 'bandage', 'splint', 'pills', 'nade', 'vault', 'l1', 'l2', 'h', 'draw', 'insp', 'reloadE', 'cyc', 'chg', 'det', 'glr', 'rpgl'], TPK = new Set(['l1', 'l2', 'h', 'draw', 'insp']);
/* что сейчас делает игрок: [номер, доля 0..1000, высота препятствия в см] */
function tpPack(P) {
  const o = (n, u, x = 0) => [TPA.indexOf(n), Math.round(clamp(u) * 1000), Math.round(x * 100)], K = P.knife, a = K.anim;
  if (P.vault) return o('vault', P.vault.t, P.vault.b.y); if (P.use) return o(P.use.kind, P.use.t / P.use.d); if (P.thr) return o('nade', P.thr.t / P.thr.d, Object.keys(NADES).indexOf(P.thr.k) / 100); if (P.rl?.gl) return o('glr', P.rl.t / P.rl.d); if (P.rpg?.ld) return o('rpgl', P.rpg.ld.t / RPG.d); if (P.rl) return P.rl.tube ? o('reload', P.rl.end ? 1 : P.rl.u) : o(P.rl.empty ? 'reloadE' : 'reload', P.rl.t / P.rl.d); if (P.kOn && a) return o(K.an, K.t / a.d); if (!P.alt && P.gun.cyc) return o('cyc', P.gun.cyc.t / P.gun.w.cyc); return [0, 0, 0];
}
class Tp {
  constructor(body) {
    this.b = body; this.H = this.K = null; this.fH = new THREE.Group(); this.fK = new THREE.Group(); body.g.add(this.fH, this.fK); this.w = this.kw = this.rw = this.hd = this.tw = this.t = 0; this.last = ''; this.on = false; this.hq = [new THREE.Quaternion(), new THREE.Quaternion()]; this.pL = V3(); this.pR = V3(); this.ev = 0; this.L = {}; this.v = null;
  }
  /* сами кисти от первого лица не нужны, остаются только предметы в них */
  bare(g) { g.traverse(o => { if (o.isMesh && [MAT.tGlove, MAT.glove, MAT.sleeve].includes(o.material)) o.visible = false; else if (o.isMesh) o.castShadow = true; }); }
  reset() { this.w = this.wl = this.kw = 0; this.last = ''; this.on = false; this.hd = this.tw = 0; this.fH.visible = this.fK.visible = false; this.v = null; this.gunBack(); }
  gunBack() { const g = this.b.gun, o = this.rg || g; this.rg = null; this.rl = null; if (g) g.root.scale.setScalar(1); if (o?.mb) { o.mag.position.copy(o.mb); o.mag.rotation.set(0, 0, 0); o.mag.visible = true; o.bolt.position.z = 0; } if (o) { setCover(o, 0); if (o.tube) o.mag.visible = false; if (o.fore || o.knob) setCyc(o, { k: 0, up: 0 }); } }
  set(dt, n, u, x, knId, snd) {
    const a = TPA[n | 0] || '', A = ACTS[a], at = this.b.j[J.neck], near = snd && at.distanceTo(G.cam.position) < 22, C = k => near && SND.click(k, at); u = clamp(u);
    if (A) { if (this.last !== a || u * A.d < this.t - .3) this.ev = 0; this.last = a; this.t = u * A.d; while (A.ev && this.ev < A.ev.length && this.t >= A.ev[this.ev][0]) C(A.ev[this.ev++][1]); }
    this.wl = clamp((this.wl || 0) + (A ? dt : -dt) / .26); this.w = ease(this.wl); if (!this.wl && !A) this.last = '';
    if (this.last) { if (!this.H) { this.H = new Hands(0); this.bare(this.H.root); this.fH.add(this.H.root); } this.H.root.visible = true; if (a === 'nade') this.H.nk = Object.keys(NADES)[Math.round(x * 100)] || 'f1'; this.H.apply(this.last, Math.min(this.t, ACTS[this.last].d)); /* рукав модели толще, чем у рук от первого лица */ const P = this.H.p; P.wrap.scale.x *= 1.24; P.wrap.scale.z *= 1.24; P.board.scale.set(1.2, 1, 1.2); } this.fH.visible = this.w > .12;
    this.hd = this.w * (this.last === 'pills' ? lerp(-.45, .3, smooth(1.2, 1.5, this.t)) : this.last === 'nade' ? 0 : -.5);
    /* перезарядка */
    const rl = !!this.b.gun && (a === 'reload' || a === 'reloadE'); if (rl) { if (!this.rl || u < this.rl.u - .3) this.rl = { s: 0, w: this.rl ? this.rl.w : 0 }; const r = this.rl, E = a === 'reloadE'; r.u = u; r.E = E; r.w = Math.min(1, r.w + dt * 6); for (const [i, t, k] of [[1, this.b.gun.tube ? 9 : .17, 'out'], [2, this.b.gun.tube ? .6 : E ? .56 : .65, this.b.gun.tube ? 'shell' : 'in'], [4, E ? .73 : 9, 'bolt']]) if (u > t && !(r.s & i)) { r.s |= i; C(k); } } else if (this.rl) this.gunBack(); 
    /* подствольник и РПГ: ствол вверх, левая рука ходит за гранатой */ const ld = !!this.b.gun && (a === 'glr' || a === 'rpgl'); if (ld) { const q = this.ld ??= { w: 0, s: 0 }; if (u < (q.u || 0) - .3) q.s = 0; q.u = u; q.r = a === 'rpgl'; q.w = Math.min(1, q.w + dt * 5); for (const [i, t, k] of q.r ? [[1, .4, 'rl1'], [2, .43, 'rl3'], [4, .65, 'rl4']] : [[1, .14, 'pumpb'], [2, .66, 'rl4'], [4, .86, 'pumpf']]) if (u > t && !(q.s & i)) { q.s |= i; C(k); } } else if (this.ld && (this.ld.w -= dt * 5) <= 0) this.ld = null;
    const cy = !!this.b.gun && a === 'cyc'; if (cy) { const p = this.b.gun.tube, c = this.cy ??= { s: 0 }; c.u = u; for (const [i, t, k] of [[1, .18, p ? 'pumpb' : 'boltb'], [2, .53, p ? 'pumpf' : 'boltf']]) if (u > t && !(c.s & i)) { c.s |= i; C(k); } } else if (this.cy) { this.cy = null; this.gunBack(); }
    /* нож */
    this.kw = damp(this.kw, knId ? 1 : 0, 16, dt); if (knId) {
      const K = this.K ??= (() => { const k = new Knife(knId, 0); this.bare(k.root); this.fK.add(k.root); return k; })(), s = TPK.has(a) && a, d = s && KANIM[K.id][s].d; if (s) { if (K.an !== s || u * d < K.t - .12) K.play(s); K.t = u * d; } else if (K.an) K.play(null); K.ft = Math.min(1, (K.ft ?? 1) + dt / .09);
      const r = smooth(3.4, 5, this.b.sp), p = Math.sin(this.b.phase); K.apply({ x: 0, y: -.1 * r - (this.ky = damp(this.ky ?? .13, s && d ? .07 : .13, 9, dt)), z: p * .09 * r, rx: 0, ry: .2 * r, rz: 0 }); this.tw = s && s !== 'draw' && s !== 'insp' ? clamp((K.bp.x - K.sp[0]) * -1.1, -.7, .7) : damp(this.tw, 0, 10, dt);
    } else { this.tw = damp(this.tw, 0, 10, dt); } this.fK.visible = !!knId && this.w < .5;
    /* перелезание: точка опоры запоминается в начале */
    if (a !== 'vault') this.v = null; else { this.v ??= { p: null }; this.v.u = u; this.v.y = x; } return this.v;
  }
  /* оружие: на ремне во время лечения, движется при перезарядке, в сторону при перелезании */
  gun(R, s, vt) {
    const N = R.j[J.neck], g = R.gun, q = Tp.q ??= new THREE.Quaternion(), e = Tp.e ??= new THREE.Euler(0, 0, 0, 'YXZ'), p = Tp.p ??= V3(), to = (r, u, f) => p.copy(N).addScaledVector(R.R, r).addScaledVector(R.U, u).addScaledVector(R.F, f), pr = s.prone || 0; if (!g) return;
    if (this.w > 0) { e.set(lerp(-1.3, 0, pr), s.yaw + lerp(.35, .1, pr), pr * 1.4); q.setFromEuler(e); to(.13, lerp(-.36, 0, pr), lerp(.2, .15, pr)); if (pr) { p.addScaledVector(R.R, pr * .25); p.y = lerp(p.y, s.pos.y + .06, pr); } R.gp.lerp(p, this.w); R.gunQ.slerp(q, this.w); } g.root.scale.setScalar(g.pistol && this.w > .5 ? 1e-4 : 1);
    if (this.rl) {
      const W = WEAPONS[g.build.w], Q = this.Q = reloadPose({ empty: this.rl.E, d: 2.5 }, this.rl.u, rlKind(W), W.side, this.Q || {}), k = (W.side ? .7 : 1) * (g.tube ? this.rl.w : 1); Q.h *= g.tube ? this.rl.w : 1; setCover(g, Q.cov || 0); this.rg = g; g.mb ??= g.mag.position.clone(); const bz = V3(0, 0, W.side ? 0 : g.butt || .24), b0 = bz.clone().applyQuaternion(R.gunQ).add(R.gp);
      e.set(Q.g[0] * k, Q.g[1] * k, Q.g[2] * k); q.setFromEuler(e); R.gunQ.multiply(q); R.gp.copy(b0).sub(bz.applyQuaternion(R.gunQ)).addScaledVector(R.U, -.05 * Q.h); g.mag.position.set(g.mb.x + Q.m[0], g.mb.y + Q.m[1], g.mb.z + Q.m[2]); g.mag.rotation.set(Q.m[3], 0, Q.m[4]); g.mag.visible = Q.old || Q.neu; g.bolt.position.z = Q.b * g.boltTravel;
    }
    if (this.ld) { const w = ease(clamp(this.ld.w)), r = this.ld.r; e.set((r ? .62 : .3) * w, (r ? .25 : .1) * w, (r ? -.1 : -.45) * w); q.setFromEuler(e); R.gunQ.multiply(q); R.gp.addScaledVector(R.U, (r ? -.3 : -.03) * w).addScaledVector(R.F, (r ? .12 : 0) * w).addScaledVector(R.R, (r ? -.06 : 0) * w); if (g.rpg) { const m = g.mag, k = smooth(.43, .65, this.ld.u); m.position.z = -.211 - .47 * (1 - k); m.visible = this.ld.u > .4; } }
    if (this.cy) setCyc(g, cycPose(this.cy.u, g.tube, this.cq ??= {}), this.kn ??= V3());
    if (vt > 0) { e.set(.45, s.yaw + .5, -.2); q.setFromEuler(e); R.gp.lerp(to(.24, -.26, .12), vt); R.gunQ.slerp(q, vt); }
  }
  /* запястье модели: хват ладони (82 мм к пальцам, 43 мм от ладони) встаёт туда, где предмет c в кисти от первого лица */
  wrist(h, T, q, c) { h.g.updateWorldMatrix(true, false); T.set(c[0] * h.s - .036 * h.s, c[1] + .076, c[2]).applyMatrix4(h.g.matrixWorld); return h.g.getWorldQuaternion(q); }
  arms(R, s, vt) {
    const j = R.j, N = j[J.neck], q = Tp.q, T = Tp.p ??= V3(), e = Tp.e, L = j[J.hL], Rr = j[J.hR]; this.on = this.w > 0 || this.kw > .01 || !!this.rl || !!this.cy || !!this.ld || vt > 0; if (!this.on) return;
    const base = HOLD.left(R.gun); if (this.ld && R.gun) { /* рука: к подсумку на поясе и обратно к стволу */ const g = R.gun, u = this.ld.u, w = ease(clamp(this.ld.w)), dn = smooth(.08, .24, u) * (1 - smooth(.27, .41, u)), f = g.rpg ? .27 + .44 * (1 - smooth(.43, .65, u)) : g.gl ? g.gl.end - .02 : .4, k = w * smooth(.04, .14, u) * (1 - smooth(.72, .92, u)); T.set(-.05, (g.gl ? g.gl.y : 0) - .06, -f).applyQuaternion(R.gunQ).add(R.gp); L.lerp(T, k); T.copy(N).addScaledVector(R.R, -.2).addScaledVector(R.U, -.52).addScaledVector(R.F, .16); L.lerp(T, dn * w); } this.hq[0].copy(R.gunQ).multiply(base.q); this.hq[1].copy(R.gunQ).multiply((R.gun?.holdR || HOLD.r).q); this.pR.copy(R.R).multiplyScalar(.7).addScaledVector(R.U, -1); this.pL.copy(R.R).multiplyScalar(-.4).addScaledVector(R.U, -1);
    const put = (i, w, t, r) => { (i ? Rr : L).lerp(t, w); this.hq[i].slerp(r, w); }, frame = (f, p) => { e.set(p, s.yaw, 0); f.quaternion.setFromEuler(e); f.position.copy(N).addScaledVector(R.U, .175).addScaledVector(R.F, .08); f.updateMatrixWorld(true); };
    if (this.cy && this.cq) { const g = R.gun, c = this.cq; if (g.fore) L.add(T.set(0, 0, g.fore.position.z).applyQuaternion(R.gunQ)); else if (c.h > 0) { const B = (g.hB ??= gunHolds(g, WEAPONS[g.build.w]).B), r = B.q.clone(), p = this.kn.clone().add(B.p).add(Tp.wr().applyQuaternion(r)).applyQuaternion(R.gunQ).add(R.gp); put(1, c.h, p, HOLD.from(1, r.premultiply(R.gunQ))); } }
    if (this.rl) { /* левая рука ведёт магазин */
      const g = R.gun, Q = this.Q, W = WEAPONS[g.build.w], M = (g.hM ??= gunHolds(g, W).M), ak = W.plat === 'ak', q3 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Q.hm[3], 0, Q.hm[4])), p = M.p.clone().sub(g.mb).applyQuaternion(q3).add(g.mb).add(V3(Q.hm[0], Q.hm[1] + Q.pat, Q.hm[2])), r = q3.multiply(M.q);
      if (Q.bk > 0) { const B = Q.B || (ak ? RLB.ak : W.side ? RLB.gl : RLB.ar); p.lerp(V3(B.p[0] + Q.push * B.in, B.p[1], B.p[2] + (ak || W.side ? Q.b * g.boltTravel : 0)), Q.bk); r.slerp(B.q ??= handQ(B.f, B.t), Q.bk); }
      p.add(Tp.wr().applyQuaternion(r)).applyQuaternion(R.gunQ).add(R.gp); r.premultiply(R.gunQ); put(0, Q.h, p, HOLD.from(-1, r));
    }
    if (this.kw > .01 && this.K) { const K = this.K; frame(this.fK, clamp(s.pitch, lerp(-1, -.2, s.prone || 0), 1)); const r = this.wrist(K.hand, T, new THREE.Quaternion(), [K.gp.x, K.gp.y, K.gp.z]); put(1, this.kw, T, HOLD.from(1, r)); (this.kt ??= V3()).copy(T); this.pR.lerp(V3(K.sp[9], K.sp[10], K.sp[11]).applyQuaternion(this.fK.quaternion), this.kw);
      /* свободная рука прикрывает корпус, на бегу работает в такт */ const rn = smooth(3.4, 5, R.sp); T.set(-.15, -.33 - rn * .06, -.27 - Math.sin(R.phase) * .1 * rn).applyMatrix4(this.fK.matrixWorld); r.copy(this.fK.quaternion).multiply(Tp.gq ??= handQ([-.45, -.6, .65], [.35, .75, .1])); put(0, this.kw, T, HOLD.from(-1, r)); }
    if (this.w > 0 && this.H) { const H = this.H, A = ACTS[this.last], nd = this.last === 'nade'; H.root.position.y -= nd ? 0 : .13; frame(this.fH, nd ? clamp(s.pitch, -.4, .8) : 0); for (const [i, h] of [[0, H.L], [1, H.R]]) { const r = this.wrist(h, T, new THREE.Quaternion(), i ? [.05, -.05, .016] : [.042, -.03, .01]); put(i, this.w, T, HOLD.from(i ? 1 : -1, r)); } if (A.PLO) this.pL.lerp(V3(...A.PLO).applyQuaternion(this.fH.quaternion), this.w); }
    if (vt > 0 && this.v) { /* ладонь на край препятствия */ const v = this.v; if (!v.p) v.p = V3().copy(s.pos).addScaledVector(R.F, .55).addScaledVector(R.R, -.17).setY(v.y + .03); const k = smooth(.02, .2, v.u) * (1 - smooth(.62, .85, v.u)); e.set(0, s.yaw, 0); q.setFromEuler(e); const r = q.clone().multiply(Tp.vq ??= handQ([-.15, .75, .65], [1, .1, -.2])); put(0, k, v.p, HOLD.from(-1, r)); }
  }
  /* бинт на предплечье поворачивается вслед за настоящим локтем */
  after(R) { if (this.kw > .5 && this.K && !(this.w > .5)) this.fK.position.add(R.j[J.hR]).sub(this.kt); /* рука могла не дотянуться: нож остаётся в ладони */ if (this.w > 0 && this.H) { const h = this.H.L, e = (this._e ??= V3()).copy(R.j[J.eL]); this.H.root.worldToLocal(e); h.aim(e); } }
  static wr() { const g = ASSETS.ok && ASSETS.geo.hand_l; return g ? V3(...g.userData.meta.b[2]) : V3(0, .075, 0); }
  dispose() { for (const o of [this.H?.root, this.K?.root]) o?.traverse(m => { if (m.isMesh && !Object.values(ASSETS.geo || {}).includes(m.geometry)) m.geometry.dispose(); }); }
}
/* act возвращает данные перелезания для Rig.pose */
Body.prototype.act = function (dt, n, u, x, knId, snd) { if (!this.tp) { if (!n && !knId) return null; this.tp = new Tp(this); } return this.tp.set(dt, n, u, x, knId, snd); };
