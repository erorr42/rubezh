'use strict';
/* Ножи: модели с шарнирами, хват, анимации и удары. Анимации свои, движения заданы ключами в KANIM.
   Нож в своей системе: рукоять в нуле, клинок вдоль -Z, лезвие вниз (-Y), плоскость клинка перпендикулярна X. */
const KNIVES = {
  kar: { n: 'Керамбит', sub: 'обратный хват, палец в кольце', rev: 1, ring: [0, -.018, .053], light: 40, heavy: 78, pen: 46, sp: 1.08 },
  tal: { n: 'Коготь', sub: 'обратный хват, палец в кольце', rev: 1, ring: [0, -.024, .062], light: 42, heavy: 80, pen: 46, sp: 1.02 },
  sti: { n: 'Стилет', sub: 'итальянский выкидной', light: 36, heavy: 84, pen: 54, sp: 1.05 },
  bal: { n: 'Бабочка', sub: 'балисонг', light: 38, heavy: 74, pen: 46, sp: 1.15 },
  m9: { n: 'M9', sub: 'штык-нож', light: 44, heavy: 86, pen: 50, sp: .92 },
};
const KAM = (id, heavy, back) => { const k = KNIVES[id] || KNIVES.m9; return { id: heavy ? 'heavy' : 'light', n: k.n, dmg: (heavy ? k.heavy : k.light) * (back ? 1.7 : 1), pen: back ? 60 : heavy ? k.pen : k.pen * .75, ad: .2, k: 0, v: 1 }; };
const STI_OPEN = 2.2096, BP1 = [0, -.0062, -.0785], BP2 = [0, .0062, -.0785];

function buildKnife(id) {
  const root = new THREE.Group(), A = ASSETS, me = n => { const g = A.geo[n], m = new THREE.Mesh(g, MAT[g.userData.mat]); m.castShadow = m.receiveShadow = true; return m; }, k = { root, id, set() { } };
  if (!A.ok) { const P = new Parts(), s = new THREE.Shape(); s.moveTo(.06, -.012); s.lineTo(.18, -.01); s.lineTo(.215, .006); s.lineTo(.06, .012); const b = new THREE.ExtrudeGeometry(s, { depth: .003, bevelEnabled: false }); b.translate(0, 0, -.0015); b.rotateY(Math.PI / 2); P.add(b, MAT.gSteel); P.add(Geo.box(.018, .026, .12, 0, 0, 0, 0, .006), MAT.gPoly); P.build(root); return k; }
  const hinge = (p, ...ms) => { const g = new THREE.Group(); g.position.set(...p); for (const m of ms) { m.position.x -= p[0]; m.position.y -= p[1]; m.position.z -= p[2]; g.add(m); } return g; };
  if (id === 'sti') { const b = hinge([0, 0, -.0568], me('sti_b')); root.add(me('sti_h'), b); k.set = a => { b.rotation.x = STI_OPEN - a * 3.02; }; k.set(0); }
  else if (id === 'bal') { const h2 = hinge(BP2, me('bal_2')), b = hinge(BP1, me('bal_b'), h2); root.add(me('bal_1'), b); k.set = (a, c = -a) => { b.rotation.x = -a * Math.PI; h2.rotation.x = -c * Math.PI; }; k.set(0); }
  else root.add(me(id));
  return k;
}

/* ---- позы и ключи ---- */
const HPK = {
  grip: { i: [1.02, 1.3, .7], m: [1.1, 1.32, .72], r: [1.16, 1.34, .74], p: [1.2, 1.36, .76], t: [.55, .3, 0, .35, .45] },
  ring: { i: [1.12, .95, .6], m: [1.12, 1.3, .7], r: [1.16, 1.34, .74], p: [1.2, 1.36, .76], t: [.55, .3, 0, .35, .5] },
  spin: { i: [1.3, .28, .2], m: [.5, .7, .4], r: [.55, .8, .45], p: [.6, .9, .5], t: [-.35, -.1, 0, .15, .1] },
  loose: { i: [.62, .75, .45], m: [.62, .72, .4], r: [.7, .8, .4], p: [.78, .9, .5], t: [.1, .05, 0, .2, .2] },
};
const kf = (t, ...k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const a = k[i - 1], b = k[i], u = (t - a[0]) / (b[0] - a[0]), m = b[2]; return a[1] + (b[1] - a[1]) * (m === 1 ? u : m === 2 ? 1 - (1 - u) * (1 - u) : m === 3 ? u * u : ease(u)); } return k[k.length - 1][1]; };
const TAU = Math.PI * 2;
/* o: x y z, rx ry rz — сдвиг и поворот кисти; sp — оборот ножа вокруг кольца или рукояти; a, c — шарниры; op — раскрытие пальцев; kx ky kz — нож отдельно от кисти, el — подъём локтя */
const rise = (t, o, d = .3) => { o.y += kf(t, [0, -.3], [d, 0, 2]); o.z += kf(t, [0, .1], [d, 0, 2]); o.rx += kf(t, [0, -.9], [d, 0, 2]); };
/* Удар: рука целиком от плеча, кисть прямая. Строка: [время, ладонь xyz, большой палец xyz (клинок у прямого хвата вдоль него, у обратного против), плечо xyz, локоть xyz, наклон ножа в кулаке]. Первая и последняя строки — стойка. */
const SW0 = [.2, -.22, .16, .75, -1, .25, 0];
const SWING = {
  kar: {
    l1: [[.09, .27, -.01, -.27, .25, .9, .3, .25, -.2, .19, 1, -.45, .3, 0], [.155, .13, -.02, -.44, -.35, .85, -.2, .17, -.19, .06, 1, -.25, .1, 0], [.215, -.08, -.07, -.44, -.75, .55, -.4, .1, -.2, .02, 1, -.2, .1, 0], [.28, -.15, -.1, -.39, -.85, .4, -.4, .1, -.21, .04, 1, -.4, .1, 0]],
    l2: [[.1, -.13, -.03, -.3, -.8, .55, .1, .1, -.21, .06, 1, -.45, .1, 0], [.165, .02, -.02, -.44, -.85, .5, -.1, .14, -.2, .04, 1, -.4, .1, 0], [.23, .17, -.04, -.44, -.6, .8, .05, .2, -.2, .06, .9, -.7, .2, 0], [.3, .2, -.08, -.38, -.2, .95, .1, .24, -.21, .16, .8, -.9, .25, 0]],
    h: [[.19, .2, .1, -.27, .15, .5, .85, .22, -.14, .16, 1, -.6, .1, 0], [.27, .1, .03, -.44, .1, .75, .6, .17, -.14, .02, 1, -.3, .1, 0], [.33, .04, -.14, -.46, 0, .95, .3, .14, -.18, -.02, 1, -.1, .1, 0], [.48, .03, -.17, -.43, 0, .95, .3, .14, -.19, 0, 1, -.2, .1, 0]],
  },
  m9: {
    l1: [[.095, .24, .03, -.29, .1, .95, .1, .25, -.18, .17, 1, -.6, .3, 0], [.16, .13, .02, -.44, -.2, .85, -.5, .18, -.18, .05, 1, -.3, .1, -.2], [.225, -.03, -.055, -.47, -.5, .75, -.5, .11, -.18, -.02, 1, -.2, .1, -.35], [.3, -.14, -.115, -.4, -.65, .68, -.35, .1, -.2, .02, 1, -.4, .1, -.25]],
    l2: [[.11, -.12, -.05, -.31, -.75, .65, -.1, .1, -.21, .04, 1, -.5, .1, 0], [.18, .0, -.04, -.45, -.6, .7, -.4, .14, -.2, .01, 1, -.4, .1, -.2], [.245, .15, -.05, -.45, -.35, .8, -.5, .19, -.2, .05, .9, -.7, .2, -.35], [.32, .2, -.08, -.38, -.15, .9, -.35, .22, -.21, .12, .8, -.9, .25, -.2]],
    h: [[.17, .17, -.1, -.23, -.25, .75, -.6, .25, -.1, .22, 1, .3, .3, -.6], [.225, .12, -.09, -.39, -.2, .75, -.6, .2, -.06, .07, 1, .5, .1, -1.0], [.28, .045, -.085, -.53, -.15, .75, -.6, .13, -.04, -.07, 1, .6, 0, -1.15], [.42, .045, -.09, -.51, -.15, .75, -.6, .14, -.05, -.05, 1, .5, 0, -1.1]],
  },
};
const KANIM = {
  kar: {
    draw: { d: .95, ev: [[.08, 'spin'], [.3, 'spin']], f(t, o) { rise(t, o, .26); o.sp = kf(t, [.06, -TAU * 2], [.72, 0, 2]); o.op = kf(t, [0, 1], [.6, 1], [.8, 0]); o.rz += kf(t, [0, .5], [.75, 0]); o.x -= kf(t, [.1, 0], [.35, .035], [.8, 0]); } },
    insp: { d: 3.7, ev: [[.62, 'spin'], [.95, 'spin'], [2.72, 'spin']], f(t, o) { o.x -= kf(t, [0, 0], [.45, .075], [3.2, .075], [3.7, 0]); o.y += kf(t, [0, 0], [.45, .045], [3.2, .045], [3.7, 0]); o.z += kf(t, [0, 0], [.45, .03], [3.2, .03], [3.7, 0]); o.sp = kf(t, [.55, 0], [1.3, -TAU * 3, 2], [2.62, -TAU * 3], [3.15, -TAU * 4, 2]); o.op = kf(t, [.38, 0], [.55, 1], [1.2, 1], [1.4, 0], [2.42, 0], [2.6, 1], [3.05, 1], [3.25, 0]); o.ry += kf(t, [1.35, 0], [1.75, .95], [2.05, .95], [2.5, 0]); o.rz += kf(t, [.2, 0], [.6, .3], [1.35, .2], [1.75, -.5], [2.05, -.5], [2.5, .3], [3.2, .3], [3.7, 0]); o.rx += kf(t, [1.35, 0], [1.75, .35], [2.1, .25], [2.5, 0]); } },
    l1: { d: .5, hit: .16, sw: SWING.kar.l1 },
    l2: { d: .52, hit: .175, sw: SWING.kar.l2 },
    h: { d: .95, hit: .3, sw: SWING.kar.h },
  },
  m9: {
    draw: { d: .8, ev: [[.05, 'draw']], f(t, o) { rise(t, o, .3); o.ry += kf(t, [0, -.9], [.4, .12], [.7, 0]); o.rz += kf(t, [0, .8], [.45, -.1], [.75, 0]); } },
    insp: { d: 3.6, ev: [[.62, 'spin'], [1.3, 'catch']], f(t, o) { o.x -= kf(t, [0, 0], [.45, .09], [3.1, .09], [3.6, 0]); o.y += kf(t, [0, 0], [.45, .035], [.62, .01], [.8, .05], [1.3, .03], [3.1, .04], [3.6, 0]); o.op = kf(t, [.5, 0], [.68, 1], [1.18, 1], [1.34, 0]); o.sp = kf(t, [.62, 0], [1.28, -TAU, 1]); o.ky = kf(t, [.62, 0], [.95, .16, 2], [1.28, 0, 3]); o.kx = kf(t, [.62, 0], [.95, -.02], [1.28, 0]); o.tw = kf(t, [1.4, 0], [1.9, -.95], [2.3, -.85], [2.75, .75], [3.1, .65], [3.6, 0]); o.rz += kf(t, [0, 0], [.45, .15], [1.9, -.25], [2.3, -.25], [2.75, .35], [3.6, 0]); o.rx += kf(t, [1.4, 0], [1.85, .12], [2.8, -.1], [3.6, 0]); } },
    l1: { d: .52, hit: .175, sw: SWING.m9.l1 },
    l2: { d: .54, hit: .19, sw: SWING.m9.l2 },
    h: { d: .95, hit: .27, sw: SWING.m9.h },
  },
};
KANIM.tal = { ...KANIM.kar,
  draw: { d: 1.0, ev: [[.06, 'draw'], [.32, 'spin']], f(t, o) { rise(t, o, .28); o.sp = kf(t, [.18, TAU], [.76, 0, 2]); o.op = kf(t, [0, .4], [.2, 1], [.66, 1], [.86, 0]); o.ry += kf(t, [0, .7], [.5, -.1], [.9, 0]); } },
  insp: { d: 3.9, ev: [[.5, 'spin'], [2.5, 'spin'], [2.8, 'spin']], f(t, o) { o.x -= kf(t, [0, 0], [.45, .08], [3.4, .08], [3.9, 0]); o.y += kf(t, [0, 0], [.45, .05], [3.4, .05], [3.9, 0]); o.sp = kf(t, [.45, 0], [.95, TAU, 2], [2.4, TAU], [3.2, TAU * 3, 2]); o.op = kf(t, [.3, 0], [.45, 1], [.9, 1], [1.1, 0], [2.2, 0], [2.38, 1], [3.1, 1], [3.35, 0]); o.ry += kf(t, [1.0, 0], [1.45, .35], [1.85, .95], [2.3, 0]); o.rz += kf(t, [.1, 0], [.5, .35], [1.1, .25], [1.45, .5], [1.85, -.4], [2.3, .3], [3.4, .3], [3.9, 0]); } } };
KANIM.sti = { ...KANIM.m9,
  draw: { d: .85, ev: [[.33, 'snap']], f(t, o) { rise(t, o, .28); o.a = kf(t, [.33, 1], [.41, -.02, 3], [.47, 0]); o.rx += kf(t, [.33, 0], [.42, -.16, 2], [.62, 0]); o.ry += kf(t, [0, .5], [.34, .4], [.7, 0]); o.rz += kf(t, [0, .3], [.34, .25], [.7, 0]); o.th = kf(t, [.2, 0], [.32, 1], [.42, 0]); } },
  insp: { d: 3.9, ev: [[.85, 'fold'], [1.75, 'snap']], f(t, o) { o.x -= kf(t, [0, 0], [.45, .09], [3.4, .09], [3.9, 0]); o.y += kf(t, [0, 0], [.45, .045], [3.4, .045], [3.9, 0]); o.a = kf(t, [.55, 0], [.9, 1, 3], [1.75, 1], [1.83, -.02, 3], [1.9, 0]); o.rx += kf(t, [.45, 0], [.62, .3], [.92, -.15], [1.75, 0], [1.84, -.18, 2], [2.1, 0]); o.tw = kf(t, [.9, 0], [1.3, -.7], [1.7, -.3], [2.1, -.2], [2.55, -1], [2.85, -.9], [3.25, .6], [3.45, .5], [3.85, 0]); o.rz += kf(t, [0, 0], [.45, .15], [2.1, .1], [2.55, -.25], [2.85, -.2], [3.25, .3], [3.85, 0]); o.th = kf(t, [1.55, 0], [1.72, 1], [1.85, 0]); } } };
KANIM.bal = { ...KANIM.m9,
  draw: { d: 1.05, ev: [[.2, 'flip'], [.42, 'flip'], [.64, 'flip'], [.78, 'catch']], f(t, o) { rise(t, o, .26); o.a = kf(t, [.14, 1], [.34, 0, 1], [.5, .72], [.7, 0]); o.c = kf(t, [.14, -1], [.24, -1.15], [.36, -.25], [.5, -1.1], [.64, -.45], [.78, 0]); o.op = kf(t, [0, .3], [.15, .75], [.68, .75], [.82, 0]); o.rx += kf(t, [.14, 0], [.24, .4], [.38, -.3], [.52, .35], [.7, -.2], [.95, 0]); o.rz += kf(t, [.1, 0], [.3, -.35], [.52, .25], [.9, 0]); } },
  insp: { d: 4.1, ev: [[.55, 'flip'], [.8, 'flip'], [1.05, 'flip'], [1.3, 'flip'], [1.55, 'flip'], [1.8, 'catch'], [3.05, 'flip'], [3.4, 'catch']], f(t, o) { o.x -= kf(t, [0, 0], [.4, .085], [3.6, .085], [4.1, 0]); o.y += kf(t, [0, 0], [.4, .045], [3.6, .045], [4.1, 0]); o.a = kf(t, [.45, 0], [.7, 1], [.95, 0], [1.2, 1], [1.45, .1], [1.6, .55], [1.78, 0], [2.85, 0], [3.1, 1], [3.36, 0]); o.c = kf(t, [.45, 0], [.6, -.25], [.75, -1.08], [.88, -1], [1.02, -.1], [1.25, -1.1], [1.42, -.55], [1.6, -.8], [1.8, 0], [2.85, 0], [3.0, -.3], [3.14, -1.06], [3.4, 0]); o.op = kf(t, [.3, 0], [.45, .75], [1.72, .75], [1.88, 0], [2.7, 0], [2.85, .75], [3.32, .75], [3.5, 0]); o.rx += kf(t, [.4, 0], [.58, .45], [.84, -.35], [1.08, .4], [1.35, -.3], [1.6, .3], [1.85, 0], [2.85, 0], [3.0, .4], [3.25, -.3], [3.5, 0]); o.tw = kf(t, [.4, 0], [.6, -.35], [1.8, -.35], [2.2, -1], [2.5, -.9], [2.85, .5], [3.3, .5], [3.8, 0]); o.rz += kf(t, [.4, 0], [.7, -.35], [.95, .35], [1.2, -.35], [1.5, .3], [1.85, .1], [2.25, -.25], [2.6, -.1], [2.9, 0]); } } };

/* Нож в руках игрока */
class Knife {
  constructor(id, layer = 1) {
    this.id = KNIVES[id] ? id : 'kar'; this.k = KNIVES[this.id]; this.root = new THREE.Group(); this.hand = new Arm(1); this.m = buildKnife(this.id); this.root.add(this.hand.g, this.m.root); this.root.traverse(o => { o.layers.set(layer); o.castShadow = false; o.frustumCulled = false; }); this.on = false; this.an = null; this.t = 0; this.cmb = 0; this.cool = 0; this.o = {}; this.po = {}; this.pt = {};
    const rev = this.k.rev; this.bq = rev ? handQ([.52, -.42, .72], [.55, .75, .22]) : handQ([.45, -.5, .7], [-.5, .64, -.5]); this.bp = rev ? V3(.118, -.088, -.32) : V3(.128, -.118, -.33);
    this.gp = V3(...(rev ? [.031, -.021, -.021] : [.031, -.026, .004])); this.gq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rev ? 0 : Math.PI, 0)); this.pv = V3(...(this.k.ring || [0, 0, 0]));
  }
  get anim() { return this.an && KANIM[this.id][this.an]; }
  play(n) { this.from = this.sp?.slice(); this.ft = 0; this.an = n; this.t = 0; this.ei = 0; this.done = false; }
  /* поза на момент t; e — покачивание { x, y, z, rx, ry, rz }: вся рука качается вокруг плеча */
  apply(e) {
    const o = this.o, A = this.anim, h = this.hand, g = h.g, E = this._e ??= new THREE.Euler(0, 0, 0, 'YXZ'), q = this._q ??= new THREE.Quaternion(), P = HPK, q0 = this._q0 ??= new THREE.Quaternion(); o.x = o.y = o.z = o.rx = o.ry = o.rz = o.sp = o.a = o.op = o.kx = o.ky = o.kz = o.th = o.tw = 0; o.c = undefined; A?.f?.(this.t, o);
    const S = (this._sh ??= V3()).set(.2, -.22, .16), rt = this.root; E.set(e.rx * .75, e.ry * .75, e.rz * .75); rt.quaternion.setFromEuler(E); rt.position.copy(S).applyQuaternion(rt.quaternion).negate().add(S); rt.position.x += e.x; rt.position.y += e.y; rt.position.z += e.z;
    E.set(o.rx, o.ry, o.rz); q0.setFromEuler(E).multiply(this.bq); if (o.tw) q0.multiply(q.setFromAxisAngle(this._az ??= V3(0, 0, 1), o.tw));
    const z = (this._th ??= V3()).set(0, 0, 1).applyQuaternion(q0), y = (this._y ??= V3()).set(0, 1, 0).applyQuaternion(q0), b = this.bp; let v = [b.x + o.x, b.y + o.y, b.z + o.z, z.x, z.y, z.z, ...SW0, y.x, y.y, y.z, .12];
    if (A?.sw) { const K = A.K ??= {}, T = K[this.id] ??= [[0, ...v.slice(0, 13)], ...A.sw, [A.d, ...v.slice(0, 13)]]; trk(T, this.t, v); v[16] = .12 * (1 - smooth(0, .06, this.t) * (1 - smooth(A.d - .12, A.d, this.t))); }
    if (this.from && this.ft < 1) { const u = ease(this.ft); v = v.map((x, i) => lerp(this.from[i], x, u)); } this.sp = v;
    const ps = mixPose(this.k.rev ? P.ring : P.grip, this.k.rev ? P.spin : P.loose, o.op, this.po); if (o.th) { ps.t[0] += -.25 * o.th; ps.t[3] += .3 * o.th; } h.pose(ps);
    h.solve((this._t ??= V3()).set(v[0], v[1], v[2]), handQ(v.slice(13, 16), v.slice(3, 6)), S.set(v[6], v[7], v[8]), (this._pl ??= V3()).set(v[9], v[10], v[11]), v[16]);
    /* нож: от кисти, с оборотом вокруг кольца или центра рукояти */
    const r = this.m.root, w = this._v ??= V3(); q.setFromAxisAngle(this._ax ??= V3(1, 0, 0), o.sp + v[12]); r.quaternion.copy(this.gq).multiply(q); w.copy(this.pv).applyQuaternion(q).negate().add(this.pv).applyQuaternion(this.gq).add(this.gp); r.position.copy(w).applyQuaternion(g.quaternion).add(g.position); r.quaternion.premultiply(g.quaternion); r.position.x += o.kx; r.position.y += o.ky; r.position.z += o.kz; this.m.set(o.a, o.c);
  }
  /* кадр в игре: P — игрок, e — данные движения */
  update(dt, P, e, sw) {
    const G = P.G, a = this.anim; this.cool -= dt; this.ft = Math.min(1, (this.ft ?? 1) + dt / .09); if (a) { const q = a.d; this.t += dt * (this.an === 'insp' ? 1 : this.k.sp); while (a.ev && this.ei < a.ev.length && this.t >= a.ev[this.ei][0]) SND.knife(a.ev[this.ei++][1]); if (a.hit && !this.done && this.t >= a.hit) { this.done = true; this.strike(P, this.an === 'h'); } if (this.t >= q) this.an = null; }
    const free = !P.use && !P.thr && !P.vault && P.swNext === undefined && !(this.an === 'draw' && this.t < .5) && this.cool <= 0; if (free && (G.fireHit || G.fire || G.aim)) { const hv = G.aim && !G.fire; if (P.sta > 4) { this.play(hv ? 'h' : this.cmb++ % 2 ? 'l2' : 'l1'); this.cool = (hv ? 1.05 : .5) / this.k.sp; P.sta -= hv ? 9 : 4; SND.knife('swing', hv ? 1.3 : 1); const w = this._w ??= {}; G.noise(P.pos, 5, P); if (Net.live) Net.ev({ t: 'c', id: P.nid, h: hv ? 1 : 0 }); } } G.fireHit = false;
    const s = this._s ??= {}, b = e.bk; s.x = Math.sin(P.bob) * .009 * b - e.lat * .002; s.y = -Math.abs(Math.cos(P.bob)) * .009 * b + P.land.x * .035 - sw * .3; s.z = P.rec.z.up(dt) - e.fw * .0016; const sp = ease(P.spr); s.x += Math.sin(P.bob) * .03 * sp; s.y += (Math.abs(Math.cos(P.bob)) * .03 - .02) * sp; s.rx = e.sx + P.rec.p.up(dt) - sw * .7 + .12 * sp + Math.sin(P.t * 1.2) * .006; s.ry = e.sy + .3 * sp; s.rz = e.sr * .6 - e.lat * .01; this.apply(s);
  }
  strike(P, heavy) {
    const G = P.G, f = V3(0, 0, -1).applyQuaternion(P.cam.quaternion), rt = V3(1, 0, 0).applyQuaternion(P.cam.quaternion), R = heavy ? 1.7 : 1.55; P.cam.updateMatrixWorld(true); let best = null; const o = P.eye;
    for (const k of heavy ? [0, .1, -.1] : [0, .14, -.14, .28, -.28]) { const d = f.clone().addScaledVector(rt, k).normalize(), w = G.W.ray(o, d, R); let t = w ? w.t : R; for (const a of G.actors) { if (a === P || a.dead || a.pend) continue; const h = a.rig.hit(o, d, t); if (h) { t = h.t; best = { a, part: h.part, t, d }; } } if (best) break; }
    P.camR.r.v += heavy ? .25 : .12; if (best) { const { a, d } = best, F = a.rig.F, back = F && d.x * F.x + d.z * F.z > .45, A = KAM(this.id, heavy, back), p = o.clone().addScaledVector(d, best.t); P.rec.z.v += .5; SND.knife('stab', heavy ? 1.2 : .9); Bullets.flesh({ a: A, dmg: A.dmg, pen: A.pen, v: d.clone(), v0: 1, p, o: o.clone(), owner: P, wid: 'k_' + this.id + (back ? '_b' : '') }, a, best.part, d, G); return; }
    const w = G.W.ray(o, f, R); if (w) { const p = o.clone().addScaledVector(f, w.t), ph = PHYS[w.phys] || PHYS.concrete; SND.hit(p, ph.snd); if (ph.spark) FX.sparks(p, w.n, 5); FX.puff(p, w.n, ph.dust, .2); P.rec.z.v += .7; G.noise(P.pos, 14, P); if (w.box?.target) { w.box.target.v += 2.5; } }
  }
  dispose() { this.root.removeFromParent(); }
}
/* Звуки ножа: записи (взмах, удар, скольжение стали, щелчки), без записи — синтез */
SND.knife = function (k, v = 1, pos = null) {
  if (!this.ctx) return; const { g, t } = this.out(pos, .5 * v, .03, 1.5), p = rnd(.94, 1.06);
  if (this.rec && this.map.c.kswing) {
    if (k === 'swing') this.clip(g, t, 'kswing', .85, { rate: p * (v > 1.1 ? .86 : 1.04) }); else if (k === 'spin') this.clip(g, t, 'kswing', .16, { rate: 1.25 * p, dur: .2 }); else if (k === 'draw') this.clip(g, t, 'kdraw', .6, { rate: p }); else if (k === 'stab') this.clip(g, t, 'kstab', 1.5, { rate: p * (v > 1.1 ? .92 : 1.03) });
    else if (k === 'flip') this.clip(g, t, 'mode', .3, { rate: 1.45 * p, hp: 1200 }); else if (k === 'snap') { this.clip(g, t, 'kdraw', .3, { rate: 1.5, i: 0, dur: .08 }); this.clip(g, t + .055, 'mode', .9, { rate: 1.1 * p }); } else this.clip(g, t, 'mode', .6, { rate: .95 * p });
    return;
  }
  if (k === 'swing') { this.burst(g, t, 'bandpass', 700 * p, 1700 * p, 1.1, .05, .13, .5); this.burst(g, t + .05, 'bandpass', 1900 * p, 500, .9, .02, .14, .32); }
  else if (k === 'spin') { this.burst(g, t, 'bandpass', 1300 * p, 2300, 2.2, .06, .14, .2); this.burst(g, t + .12, 'bandpass', 1600 * p, 2600, 2.2, .05, .12, .16); }
  else if (k === 'draw') { this.burst(g, t, 'highpass', 3200, 6500, 1.2, .05, .2, .2); this.tone(g, t + .06, 'sine', 4100 * p, 4300, .35, .035); }
  else if (k === 'snap') { this.burst(g, t, 'highpass', 2600, 1800, .8, .0006, .03, .8); this.tone(g, t, 'triangle', 1900 * p, 900, .05, .3); this.burst(g, t + .062, 'highpass', 3400, 2400, 1, .0006, .04, .9); this.tone(g, t + .062, 'sine', 3700 * p, 3500, .22, .07); }
  else if (k === 'fold' || k === 'catch') { this.burst(g, t, 'bandpass', 2600 * p, 1600, 1.2, .0008, .035, .8); this.tone(g, t, 'triangle', 1500 * p, 700, .05, .2); }
  else if (k === 'flip') { this.burst(g, t, 'highpass', 3900 * p, 3000, 1.4, .001, .03, .5); this.tone(g, t, 'sine', 5200 * p, 5000, .09, .05); this.burst(g, t + .05, 'highpass', 4400 * p, 3000, 1.4, .001, .025, .3); }
  else if (k === 'stab') { this.burst(g, t, 'lowpass', 900, 160, .8, .002, .12, 1); this.burst(g, t + .01, 'bandpass', 1500, 500, 1, .004, .09, .4); }
};
