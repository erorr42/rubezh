'use strict';
/* Руки от первого лица: перчатка и рукав одной сеткой со скелетом.
   Своя система руки: начало — середина ладони, пальцы смотрят в -Y, предплечье уходит в +Y, большой палец на стороне +Z,
   ладонь смотрит в +X у правой и в -X у левой. Поза — углы суставов: i, m, r, p — четыре пальца [основание, середина, конец],
   t — большой палец: повороты основания по x, y, z и сгиб двух следующих суставов. */
const HP = {
  open: { i: [.25, .3, .2], m: [.3, .35, .2], r: [.35, .4, .25], p: [.4, .45, .3], t: [0, 0, 0, .15, .1] },
  fist: { i: [1.2, 1.45, .8], m: [1.25, 1.5, .85], r: [1.3, 1.5, .85], p: [1.35, 1.5, .85], t: [.35, .5, .75, .5, .5] },
};
const mixPose = (a, b, t, o = {}) => { for (const k of ['i', 'm', 'r', 'p', 't']) { const x = a[k], y = b[k], z = o[k] ??= []; for (let n = 0; n < x.length; n++) z[n] = x[n] + (y[n] - x[n]) * t; } return o; };
const handQ = (fore, thumb) => { const y = V3(...fore).normalize(), z = V3(...thumb); z.addScaledVector(y, -z.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3().crossVectors(y, z), y, z)); };
class Arm {
  constructor(side) { // 1 правая, -1 левая
    this.s = side; this.g = new THREE.Group(); this.fore = new THREE.Bone(); this.b = []; const ge = ASSETS.ok && ASSETS.geo[side > 0 ? 'hand_r' : 'hand_l'];
    if (ge) {
      const { b: B, p } = ge.userData.meta, v = i => V3(...B[i]), bones = [], inv = []; if (!ge.userData.fix) { ge.userData.fix = 1; /* дальняя половина рукава длиннее, чтобы его край не попадал в кадр */ const a = ge.attributes.position; let mx = 0; for (let i = 0; i < a.count; i++) mx = Math.max(mx, a.getY(i)); const y0 = v(2).y + .09; for (let i = 0; i < a.count; i++) { const y = a.getY(i); if (y > y0) a.setY(i, y + (y - y0) / (mx - y0) * .2); } ge.computeBoundingSphere(); }
      for (let i = 0; i < B.length; i++) { const o = i < 2 ? this.fore : new THREE.Bone(), c = v(i < 2 ? 2 : i); if (i !== 1) o.position.copy(i <= 2 ? c : V3().subVectors(c, v(p[i]))); if (i === 2 || i === 0) this.g.add(o); else if (i > 2) bones[p[i]].add(o); bones.push(o); inv.push(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); }
      this.wr = v(2); const m = this.m = new THREE.SkinnedMesh(ge, MAT.tGlove); this.g.add(m); this.g.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); this.b = bones;
    } else {
      this.wr = V3(0, .075, 0); const P = new Parts(10), a = (r, l, x, y, z, rx = 0, rz = 0) => { const q = new THREE.CapsuleGeometry(r, l, 4, 8); q.rotateX(rx); q.rotateZ(rz); q.translate(x * side, y, z); P.add(q, MAT.glove); };
      const pl = new RoundedBoxGeometry(.032, .09, .08, 2, .014); pl.translate(0, .01, 0); P.add(pl, MAT.glove); for (let i = 0; i < 4; i++) { const z = .03 - i * .02; a(.0095, .03, .012, -.045, z, 0, side * .6); a(.009, .024, .04, -.045, z, 0, side * 1.9); } a(.0105, .035, .022, .012, .045, .5, side * .5); P.build(this.g);
      this.fore.position.copy(this.wr); const f = new Parts(9), c = new THREE.CylinderGeometry(.05, .033, .27, 16); c.translate(0, .13, 0); f.add(c, MAT.sleeve); f.build(this.fore); this.g.add(this.fore);
    }
    this.g.traverse(o => { o.layers.set(1); o.frustumCulled = false; o.castShadow = false; }); this.cur = {};
  }
  pose(q) {
    if (!this.b.length) return; const s = this.s, B = this.b; let n = 4; for (const k of ['i', 'm', 'r', 'p']) { for (let i = 0; i < 3; i++) B[n + i].rotation.set(0, 0, s * q[k][i]); n += 4; }
    const t = q.t; B[20].rotation.set(t[0], s * t[1], s * t[2]); B[21].rotation.set(0, 0, s * t[3]); B[22].rotation.set(0, 0, s * t[4]);
  }
  /* предплечье от запястья к локтю; точка локтя — в системе родителя руки */
  aim(el) { const g = this.g, d = this._d ??= V3(), q = this._q ??= new THREE.Quaternion(); d.copy(el).sub(g.position).applyQuaternion(q.copy(g.quaternion).invert()).sub(this.wr).normalize(); const y = this._y ??= V3(0, 1, 0), a = Math.acos(clamp(d.y, -1, 1)); this.fore.quaternion.setFromUnitVectors(y, d); if (a > .75) this.fore.quaternion.slerp(this._i ??= new THREE.Quaternion(), 1 - (.75 + (a - .75) * .25) / a); }
  /* рука целиком: плечо стоит на месте, локоть считается, кисть не выворачивается дальше lim. Возвращает точку локтя */
  reach(S, pole, lim) {
    const g = this.g, w = this._w ??= V3(), e = this._e ??= V3(), y = this._hy ??= V3(), f = this._hf ??= V3(), q = this._hq ??= new THREE.Quaternion(), c = this._hc ??= V3();
    w.copy(this.wr).applyQuaternion(g.quaternion).add(g.position); c.copy(w).sub(S); const L = c.length(); if (L > .56) { c.multiplyScalar(.56 / L - 1); g.position.add(c); w.add(c); }
    ik(S, c.copy(w), .3, .27, pole, e); y.set(0, 1, 0).applyQuaternion(g.quaternion); f.subVectors(e, w).normalize(); const a = Math.acos(clamp(y.dot(f), -1, 1)), A = lim + (1 - Math.exp(-Math.max(0, a - lim) * 1.2)) * .16;
    if (a > lim) { y.cross(f).normalize(); q.setFromAxisAngle(y, a - A); g.quaternion.premultiply(q); g.position.copy(this.wr).applyQuaternion(g.quaternion).negate().add(w); } return e;
  }
  /* вся рука ведёт кисть: точка off кисти встаёт в T, кисть продолжает предплечье и гнётся не больше lim.
     q0 — желаемый поворот: ось Y — куда уходит предплечье, ось Z — большой палец. S — плечо, pole — куда смотрит локоть. */
  solve(T, q0, S, pole, lim, off) {
    const g = this.g, q = g.quaternion, y0 = (this._y0 ??= V3()).set(0, 1, 0).applyQuaternion(q0), th = (this._th ??= V3()).set(0, 0, 1).applyQuaternion(q0), w = this._w ??= V3(), e = this._e ??= V3(), f = this._hf ??= V3(), c = this._hc ??= V3(), y = this._hy ??= V3(), z = this._hz ??= V3(), M = this._hm ??= new THREE.Matrix4(), wr = (this._wo ??= V3()).copy(this.wr); if (off) wr.sub(off); q.copy(q0);
    for (let i = 0; i < 7; i++) {
      w.copy(wr).applyQuaternion(q).add(T); c.subVectors(w, S); const L = c.length(); if (L > .56) w.addScaledVector(c, .56 / L - 1); ik(S, w, .3, .27, pole, e); f.subVectors(e, w).normalize();
      const a = Math.acos(clamp(y0.dot(f), -1, 1)); if (a <= lim) y.copy(y0); else { const s = Math.sin(a) || 1; y.copy(f).multiplyScalar(Math.sin(a - lim) / s).addScaledVector(y0, Math.sin(lim) / s).normalize(); }
      z.copy(th).addScaledVector(y, -th.dot(y)).normalize(); q.setFromRotationMatrix(M.makeBasis(c.crossVectors(y, z), y, z));
    }
    g.position.copy(this.wr).applyQuaternion(q).negate().add(w); this.aim(e); return e;
  }
  put(m) { m.decompose(this.g.position, this.g.quaternion, this._s ??= V3()); }
}

/* ---- хват оружия ----
   Рукоять, которую держит рука, проходит через точку GP её ладони вдоль оси Z кисти. */
const HG = {
  pistol: { i: [.2, .5, .35], m: [.95, 1.12, .6], r: [1.0, 1.16, .62], p: [1.04, 1.2, .64], t: [.92, .3, 0, .3, .3] },
  vert: { i: [.98, 1.12, .6], m: [1.02, 1.16, .62], r: [1.06, 1.2, .62], p: [1.1, 1.22, .64], t: [.5, .22, 0, .3, .35] },
  under: { i: [.5, .78, .5], m: [.55, .82, .5], r: [.6, .84, .5], p: [.66, .86, .5], t: [.35, -.3, -.4, .15, .1] },
  mag: { i: [.62, .95, .55], m: [.66, .98, .55], r: [.72, 1.0, .55], p: [.8, 1.02, .55], t: [.25, .1, 0, .2, .2] },
  wrap: { i: [.72, .9, .55], m: [.76, .92, .55], r: [.82, .95, .55], p: [.88, .98, .55], t: [.35, -.15, 0, .15, .15] },
};
/* указательный палец [основание, середина, конец, увод вниз]: вдоль корпуса и на спуске */
const TRIG = { m4: [[-.3, 0, 0, .15], [-.4, .4, .28, .45]], ak74: [[-.3, 0, 0, .05], [-.6, .8, .56, .3]], akm: [[-.3, 0, 0, .05], [-.6, .8, .56, .3]], sr25: [[-.3, 0, 0, .15], [-.6, .8, .56, .45]], mpx: [[-.3, 0, 0, .2], [-.6, .9, .63, .45]], glock: [[-.3, 0, 0, .2], [-.5, .6, .42, .45]], r870: [[-.3, 0, 0, .1], [-.6, .8, .56, .35]], sv98: [[-.3, 0, 0, .1], [-.6, .8, .56, .35]], pkp: [[-.3, 0, 0, .05], [-.6, .8, .56, .3]] };
function gunHolds(g, w) {
  const at = (side, c, fore, thumb, gp) => { const q = handQ(fore, thumb), p = V3(...gp); p.x *= side; return { q, p: V3(c[0], c[1], -c[2]).sub(p.applyQuaternion(q)) }; };
  const t = g.gripTilt, up = [0, Math.cos(t), Math.sin(t)], R = at(1, [g.gripC[0], g.gripC[1] + (w.side ? .014 : .018), g.gripC[2] + .004], [.22, -.2 + t * .3, 1], up, [.036, -.03, .012]); R.h = HG.pistol; let L, m;
  if (w.side) { L = at(-1, [g.gripC[0], g.gripC[1] - .004, g.gripC[2] + .012], [-.55, -.35, .8], [.1, 1, -.35], [.052, -.028, .008]); L.h = HG.wrap; }
  else if (g.leftVert) { L = at(-1, g.leftC, [-.4, -.42, .82], [.05, 1, .1], [.033, -.028, .004]); L.h = HG.vert; }
  else { const b = g.hgR + (g.leftB || 0); L = { q: handQ([-.62, -.42, .66], [-.28, .16, -.92]), p: V3(-.006, -b - .02, -g.leftC[2] + .02), h: HG.under }; }
  m = at(-1, [0, g.magPos[1] - (w.side ? .085 : .085), g.magPos[2] + .012], [-.42, -.45, .8], [0, 1, .12], [.034, -.034, .004]); m.h = HG.mag; if (g.tube) { m = at(-1, [0, g.magPos[1] - .004, g.magPos[2] - .012], [-.42, -.7, .58], [.35, .5, -.8], [.05, -.034, .01]); m.h = HG.mag; } else if (w.plat === 'pk') m = { q: handQ([-.62, -.42, .66], [-.28, .16, -.92]), p: V3(-.03, -.215, -.2), h: HG.under };
  let B = null; if (g.knob) { B = at(1, [0, 0, 0], [.55, -.42, .72], [-.35, .85, -.4], [.05, -.034, .006]); B.h = HG.mag; } return { R, L, M: m, B };
}
