'use strict';
/* Действия руками от первого лица: лечение, граната, перезарядка. Плюс шлем, сбитый с головы.
   Дорожка — строки [время, значения…]; между ними гладкая кривая без остановок и без перелёта. */
function trk(K, t, o = []) {
  const n = K.length - 1, w = K[0].length - 1; if (t <= K[0][0] || t >= K[n][0]) { const r = t <= K[0][0] ? K[0] : K[n]; for (let c = 0; c < w; c++) o[c] = r[c + 1]; return o; }
  let i = 0; while (t >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
  const tan = (j, c) => { if (j <= 0 || j >= n) return 0; const d0 = (K[j][c] - K[j - 1][c]) / (K[j][0] - K[j - 1][0]), d1 = (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]); return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1); };
  for (let c = 1; c <= w; c++) o[c - 1] = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * tan(i, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * tan(i + 1, c);
  return o;
}

/* ---- перезарядка ----
   u — доля времени. Возвращает смещение оружия (g), магазина (m), руки (h: доля хвата за магазин) и затвора (b).
   m: [x, y, z, наклон вперёд, завал]; «вперёд» — низом магазина от стрелка, так вынимают магазин АК. */
const RL = {
  gun: [[0, 0, 0, 0, 0, 0], [.1, .16, .1, -.26, -.02, .03], [.17, .24, .12, -.36, -.03, .045], [.23, .19, .1, -.33, -.03, .035], [.4, .2, .16, -.42, -.035, .04], [.56, .24, .12, -.36, -.03, .05], [.655, .2, .1, -.32, -.028, .045], [.69, .27, .11, -.33, -.028, .065], [.77, .15, .06, -.2, -.02, .03], [1, 0, 0, 0, 0, 0]],
  gunE: [[0, 0, 0, 0, 0, 0], [.08, .2, .12, -.3, -.02, .04], [.14, .12, .16, -.48, -.03, .03], [.34, .18, .16, -.42, -.035, .04], [.48, .24, .12, -.36, -.03, .05], [.565, .2, .1, -.32, -.028, .045], [.6, .27, .11, -.33, -.028, .065], [.7, .14, .1, -.22, -.03, .03], [.86, .1, .06, -.14, -.02, .02], [1, 0, 0, 0, 0, 0]],
  gunK: [[0, 0, 0, 0, 0, 0], [.08, .2, .12, -.3, -.02, .04], [.14, .14, .14, -.4, -.03, .03], [.34, .18, .16, -.42, -.035, .04], [.48, .24, .12, -.36, -.03, .05], [.565, .2, .1, -.32, -.028, .045], [.6, .27, .11, -.3, -.028, .06], [.71, .12, -.04, .38, -.05, .035], [.78, .06, -.05, .42, -.05, .02], [.84, .16, -.03, .3, -.04, .03], [1, 0, 0, 0, 0, 0]],
  out: [[.17, 0, 0, 0, 0, 0], [.22, 0, -.05, .004, -.03, .02], [.29, -.03, -.2, .05, -.25, .12], [.37, -.1, -.5, .16, -.6, .25]],
  outK: [[.15, 0, 0, 0, 0, 0], [.21, 0, -.006, -.004, .34, 0], [.25, -.004, -.05, -.03, .5, .05], [.31, -.04, -.22, .02, .2, .15], [.38, -.1, -.5, .14, -.4, .25]],
  ins: [[0, -.12, -.5, .16, -.5, .3], [.42, -.05, -.24, .06, -.22, .14], [.68, -.006, -.115, .012, -.06, .03], [.8, 0, -.095, .004, 0, 0], [.95, 0, -.004, 0, 0, 0], [1, 0, 0, 0, 0, 0]],
  insK: [[0, -.12, -.5, .14, -.3, .3], [.42, -.05, -.24, .0, .3, .14], [.68, -.004, -.06, -.03, .52, .03], [.8, 0, -.012, -.008, .42, 0], [.95, 0, -.002, 0, .06, 0], [1, 0, 0, 0, 0, 0]],
};
/* где рука касается затвора: кнопка слева у AR, рукоятка справа у АК, кожух у пистолета. f — предплечье, t — большой палец */
const RLB = { ar: { p: [-.062, -.035, -.075], in: .022, f: [-.6, -.5, .62], t: [.1, .85, .3] }, ak: { p: [-.008, .036, -.1], in: 0, f: [-.85, .1, .5], t: [-.3, .25, .9] }, gl: { p: [-.012, .052, .0], in: 0, f: [-.8, .05, .5], t: [.35, .2, .85] } };
function reloadPose(L, u, ak, side, o) {
  const E = L.empty, drop = E && !ak, a = E ? .3 : .42, b = E ? .57 : .66, end = E ? .97 : .95; o.old = u < (drop ? .3 : .38); o.neu = u >= a; o.g = trk(E ? (ak ? RL.gunK : RL.gunE) : RL.gun, u, o.g ??= []);
  if (o.neu) o.m = trk(ak ? RL.insK : RL.ins, (u - a) / (b - a), o.m ??= []); else if (drop) { const t = Math.max(0, (u - .09) * L.d); o.m = trk([[0, 0, 0, 0, 0, 0], [1, -.03, 0, .02, -.5, .3]], t * 2, o.m ??= []); o.m[1] = -4.9 * t * t; } else o.m = trk(ak ? RL.outK : RL.out, u, o.m ??= []);
  if (side) { o.m[2] = -o.m[1] * .3; o.m[3] *= .3; if (Math.abs(o.m[1]) < .1) o.m[0] = o.m[4] = o.m[3] = 0; }
  /* рука: при пустом магазине сразу тянется за новым, иначе вынимает старый */
  o.hm = drop && !o.neu ? trk([[.06, .05, -.1, .1, 0, 0], [.3, -.12, -.5, .16, -.5, .3]], u, o.hm ??= []) : o.m; o.h = smooth(.03, E ? .13 : .14, u) * (1 - smooth(E ? .84 : .76, end, u)); o.pat = E ? 0 : Math.sin(clamp((u - .68) / .09) * Math.PI) * -.045; if (!E && u > .725 && u < .77) o.pat = 0;
  o.bk = E ? smooth(.6, .7, u) * (1 - smooth(.8, .9, u)) : 0; o.b = !E ? 0 : ak ? Math.sin(clamp((u - .715) / .1) * Math.PI) ** .7 : side ? (u < .7 ? 1 : 1.0 - smooth(.76, .785, u)) : u < .74 ? 1 : 1 - smooth(.74, .765, u); o.push = E && !ak ? Math.exp(-(((u - .74) / .018) ** 2)) : 0;
  o.tO = drop ? .08 : ak ? .16 : .18; o.tI = b - .012; o.tB = ak ? .72 : .735; return o;
}

/* ---- руки с предметами ----
   Кисть: [t, x, y, z, предплечье x y z, большой палец x y z] в системе камеры. P — позы пальцев по времени. */
const HA = {
  hold: { i: [.7, .85, .5], m: [.75, .9, .5], r: [.8, .95, .5], p: [.85, 1, .5], t: [.45, .15, 0, .25, .3] },
  pinch: { i: [.85, .95, .45], m: [.9, 1, .5], r: [1, 1.1, .6], p: [1.1, 1.2, .6], t: [.7, .35, .1, .35, .4] },
  flat: { i: [.12, .15, .1], m: [.1, .15, .1], r: [.12, .15, .1], p: [.16, .2, .1], t: [-.1, 0, 0, .1, .1] },
  rest: { i: [.5, .55, .35], m: [.58, .62, .35], r: [.66, .68, .4], p: [.74, .74, .4], t: [.2, .1, 0, .2, .2] },
  ball: { i: [.62, .72, .5], m: [.66, .74, .5], r: [.72, .8, .5], p: [.8, .86, .5], t: [.62, -.05, -.1, .3, .35] },
  hook: { i: [.75, 1.3, .8], m: [1.2, 1.45, .8], r: [1.3, 1.5, .85], p: [1.35, 1.5, .85], t: [.4, .4, .6, .5, .5] },
};
const LFORE = [-.86, -.3, .3], LTH = [.1, .72, .7], LARM = [[0, -.12, -.5, -.3, -.6, -.7, .4, .2, .7, .7], [.42, .085, -.13, -.41, ...LFORE, ...LTH]];
const ACTS = {
  bandage: {
    d: 2.6, arm: 1, wrap: [.72, 2.15, 4], L: [...LARM, [2.25, .085, -.125, -.41, ...LFORE, ...LTH], [2.6, -.1, -.5, -.3, -.6, -.7, .4, .2, .7, .7]], PL: [[0, 'rest'], [.4, 'hook']],
    R: [[0, .22, -.5, -.3, .5, -.7, .5, -.3, .5, .7], [.45, .06, -.05, -.34, .62, -.3, .7, -.4, .8, .3], [.72, 0, 0, 0, .62, -.35, .7, -.4, .8, .3], [2.15, 0, 0, 0, .62, -.35, .7, -.4, .8, .3], [2.32, .1, -.1, -.32, .6, -.5, .6, -.3, .7, .5], [2.6, .24, -.5, -.28, .5, -.7, .5, -.3, .5, .7]], PR: [[0, 'pinch']], ev: [[.3, 'cloth'], [.75, 'cloth'], [1.1, 'cloth'], [1.5, 'cloth'], [1.9, 'cloth'], [2.12, 'med']],
  },
  splint: {
    d: 4, arm: 1, wrap: [1.6, 3.4, 5], L: [...LARM, [3.6, .085, -.125, -.41, ...LFORE, ...LTH], [4, -.1, -.5, -.3, -.6, -.7, .4, .2, .7, .7]], PL: [[0, 'rest'], [.4, 'flat'], [1.3, 'hook']],
    R: [[0, .22, -.5, -.3, .5, -.7, .5, -.3, .5, .7], [.55, .02, -.0, -.32, .62, -.35, .7, -.5, .75, .2], [.95, -.03, -.055, -.33, .62, -.35, .7, -.5, .75, .2], [1.15, -.03, -.055, -.33, .62, -.35, .7, -.5, .75, .2], [1.6, 0, 0, 0, .62, -.35, .7, -.4, .8, .3], [3.4, 0, 0, 0, .62, -.35, .7, -.4, .8, .3], [3.65, .1, -.1, -.32, .6, -.5, .6, -.3, .7, .5], [4, .24, -.5, -.28, .5, -.7, .5, -.3, .5, .7]], PR: [[0, 'hold'], [1.1, 'hold'], [1.4, 'pinch']], ev: [[.4, 'med'], [.95, 'mode'], [1.6, 'cloth'], [2, 'cloth'], [2.4, 'cloth'], [2.8, 'cloth'], [3.2, 'cloth'], [3.38, 'med']],
  },
  medkit: {
    d: 3.2, L: [[0, -.12, -.5, -.3, -.6, -.7, .4, .3, .1, .9], [.45, -.055, -.15, -.38, -.55, -.62, .5, .5, .35, .75], [1.0, -.055, -.15, -.38, -.55, -.62, .5, .5, .35, .75], [1.45, .085, -.15, -.41, ...LFORE, .1, .5, .8], [2.55, .085, -.145, -.41, ...LFORE, .1, .5, .8], [3.2, -.1, -.5, -.3, -.6, -.7, .4, .2, .7, .7]], PL: [[0, 'hold']],
    R: [[0, .22, -.5, -.3, .5, -.7, .5, -.3, .5, .7], [.5, .06, -.09, -.35, .55, -.45, .7, -.45, .7, .4], [.72, .0, -.055, -.37, .55, -.35, .75, -.5, .75, .3], [.85, .0, -.1, -.38, .55, -.3, .75, -.5, .75, .3], [1.15, .12, -.03, -.36, .6, -.5, .6, -.3, .8, .4], [1.5, .03, .03, -.35, .72, -.05, .7, -.35, .9, .1], [1.62, -.02, -.068, -.36, .72, -.0, .7, -.35, .9, .1], [2.35, -.02, -.072, -.36, .72, -.0, .7, -.35, .9, .1], [2.5, .05, .03, -.34, .7, -.2, .65, -.35, .9, .1], [2.8, .2, -.2, -.3, .5, -.7, .5, -.3, .5, .7], [3.2, .24, -.5, -.28, .5, -.7, .5, -.3, .5, .7]], PR: [[0, 'rest'], [.7, 'pinch'], [.9, 'hold']], ev: [[.45, 'cloth'], [.68, 'med'], [.95, 'cloth'], [1.2, 'mode'], [1.6, 'dry'], [2.4, 'mode'], [2.6, 'cloth']],
  },
  pills: {
    d: 1.9, L: [[0, -.12, -.5, -.3, -.6, -.7, .4, .3, .6, .6], [.4, -.045, -.07, -.36, -.6, -.6, .5, .25, .8, .5], [.62, -.045, -.05, -.36, -.6, -.6, .5, .25, .8, .5], [.8, -.0, -.035, -.36, -.75, -.1, .65, .75, .15, .5], [1.05, -.0, -.04, -.36, -.75, -.1, .65, .8, .05, .5], [1.3, -.1, -.2, -.33, -.6, -.7, .4, .3, .6, .6], [1.6, -.12, -.5, -.3, -.6, -.7, .4, .3, .6, .6]], PL: [[0, 'hold']],
    R: [[0, .22, -.5, -.3, .5, -.7, .5, -.3, .5, .7], [.4, .055, -.05, -.35, .6, -.5, .6, -.5, .6, .5], [.58, .055, -.02, -.35, .6, -.5, .6, -.2, .6, .7], [.78, .085, -.13, -.36, .6, -.5, .62, .55, -.1, .8], [1.08, .085, -.13, -.36, .6, -.5, .62, .55, -.1, .8], [1.3, .035, -.075, -.17, .55, -.8, .15, .3, .1, -.9], [1.42, .035, -.07, -.155, .55, -.8, .15, .3, .1, -.9], [1.9, .24, -.5, -.28, .5, -.7, .5, -.3, .5, .7]], PR: [[0, 'pinch'], [.56, 'pinch'], [.76, 'rest'], [1.3, 'hold']], ev: [[.3, 'cloth'], [.52, 'mode'], [.86, 'dry'], [.98, 'dry'], [1.4, 'cloth']],
  },
  nade: {
    d: 1.25, rel: .86, L: [[0, -.14, -.5, -.3, -.6, -.7, .4, .3, .7, .6], [.26, .0, -.1, -.38, -.72, -.45, .5, .2, .8, .5], [.36, .018, -.085, -.385, -.72, -.45, .5, .2, .8, .5], [.44, -.04, -.08, -.36, -.72, -.45, .5, .2, .8, .5], [.6, -.17, -.16, -.32, -.65, -.6, .45, .25, .75, .55], [.9, -.2, -.3, -.3, -.6, -.7, .4, .3, .7, .6], [1.2, -.2, -.5, -.3, -.6, -.7, .4, .3, .7, .6]], PL: [[0, 'rest'], [.28, 'hook'], [.95, 'rest']],
    R: [[0, .2, -.5, -.3, .5, -.75, .4, -.6, .5, .5], [.26, .085, -.12, -.38, .55, -.62, .55, .1, .8, .45], [.44, .1, -.115, -.37, .55, -.62, .55, .15, .8, .4], [.7, .21, .05, -.2, .45, -.88, -.1, -.85, -.2, .3], [.78, .2, .06, -.22, .42, -.9, -.05, -.85, -.2, .3], [.87, .06, .055, -.5, .3, -.55, .78, -.85, .1, .4], [.98, -.03, -.13, -.5, .4, -.3, .85, -.6, .7, .3], [1.25, -.02, -.5, -.32, .5, -.5, .6, -.4, .7, .4]], PR: [[0, 'ball'], [.84, 'ball'], [.89, 'flat'], [1.05, 'rest']], ev: [[.38, 'pin'], [.72, 'cloth'], [.84, 'cloth']],
  },
};
const _hv = Array.from({ length: 6 }, () => new THREE.Vector3());
class Hands {
  constructor(layer = 1) {
    const g = this.root = new THREE.Group(), R = this.R = new Arm(1), L = this.L = new Arm(-1); g.add(R.g, L.g); const p = this.p = {}, mk = (n, par, f) => { const P = new Parts(16), o = p[n] = new THREE.Group(); f(P, o); P.build(o); par.add(o); };
    const std = (k, c, r = .7, o = {}) => MAT[k] ??= new THREE.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: .8, ...o }), cloth = MAT.aGauze ??= new THREE.MeshStandardMaterial({ map: TEX.fabric.map, normalMap: TEX.fabric.normalMap, color: 0xcfc7b2, roughness: 1, envMapIntensity: .7 }), wht = std('aWhite', 0xd9d7cf, .5), red = std('aRed', 0x8c1f1c, .6), org = std('aOrange', 0xb5541a, .35), gray = std('aGray', 0x5c626a, .9);
    mk('roll', R.g, P => { P.add(new THREE.CylinderGeometry(.021, .021, .06, 24).rotateX(Math.PI / 2), cloth); P.add(new THREE.CylinderGeometry(.007, .007, .0615, 12).rotateX(Math.PI / 2), gray); }); p.roll.position.set(.05, -.052, .012);
    mk('strip', g, P => P.add(new THREE.BoxGeometry(.055, 1, .0012), cloth));
    mk('wrap', L.fore, P => { const n = 7, h = .15; for (let i = 0; i < n; i++) { const c = new THREE.CylinderGeometry(.053 + i % 2 * .0012, .0515 + i % 2 * .0012, h / n + .008, 28, 1, true); c.rotateZ(.07 * (i % 2 ? 1 : -1)); c.translate(0, h * (i + .5) / n, 0); P.add(c, cloth); } });
    mk('board', g, P => { P.add(Geo.box(.058, .24, .006, 0, 0, 0, 0, .002), gray); P.add(Geo.box(.0585, .02, .0065, 0, .1, 0), org); });
    mk('pouch', L.g, (P, o) => { P.add(Geo.box(.05, .125, .15, 0, 0, 0, 0, .012), MAT.gTan); P.add(Geo.box(.053, .012, .152, 0, .012, 0), MAT.sleeve); for (const z of [-.045, .045]) P.add(Geo.box(.054, .1, .014, 0, 0, z, 0, .003), MAT.sleeve); P.add(Geo.box(.004, .034, .011, .0265, -.022, 0), red); P.add(Geo.box(.004, .011, .034, .0265, -.022, 0), red); const F = this.flap = new THREE.Group(), Q = new Parts(16); Q.add(Geo.box(.054, .012, .154, .027, .003, 0, 0, .004), MAT.gTan); Q.build(F); F.position.set(-.027, .064, 0); o.add(F); }); p.pouch.position.set(-.06, -.03, .012); p.pouch.rotation.x = Math.PI / 2;
    mk('inj', R.g, P => { P.add(new THREE.CylinderGeometry(.0095, .0095, .1, 18).rotateX(Math.PI / 2), wht); P.add(new THREE.CylinderGeometry(.0105, .0105, .028, 18).rotateX(Math.PI / 2).translate(0, 0, -.045), org); P.add(new THREE.CylinderGeometry(.008, .0095, .016, 18).rotateX(Math.PI / 2).translate(0, 0, .056), gray); P.add(new THREE.CylinderGeometry(.0098, .0098, .022, 18).rotateX(Math.PI / 2).translate(0, 0, .006), red); }); p.inj.position.set(.034, -.03, -.022);
    mk('btl', L.g, P => { P.add(new THREE.CylinderGeometry(.0205, .0205, .058, 24).rotateX(Math.PI / 2), org); P.add(new THREE.CylinderGeometry(.0208, .0208, .034, 24, 1, true).rotateX(Math.PI / 2), wht); P.add(new THREE.CylinderGeometry(.015, .015, .006, 20).rotateX(Math.PI / 2).translate(0, 0, .031), wht); }); p.btl.position.set(-.043, -.032, .008);
    mk('cap', R.g, P => P.add(new THREE.CylinderGeometry(.0215, .0215, .014, 24).rotateX(Math.PI / 2), wht)); p.cap.position.set(.05, -.055, .02);
    mk('pill', R.g, P => { for (const [x, y] of [[0, 0], [.004, .012]]) P.add(new THREE.CylinderGeometry(.0045, .0045, .003, 12).rotateZ(Math.PI / 2).translate(x, y, 0), wht); }); p.pill.position.set(.02, -.022, .002);
    const nd = p.nade = new THREE.Group(), nm = ASSETS.ok ? new THREE.Mesh(ASSETS.geo.nade, MAT.tNade) : new THREE.Mesh(new THREE.SphereGeometry(.034, 14, 12).scale(1, 1.25, 1), MAT.gTan); nm.rotation.x = Math.PI / 2; nd.add(nm); nd.position.set(.05, -.036, .018); R.g.add(nd);
    mk('ring', L.g, P => { P.add(new THREE.TorusGeometry(.0125, .0013, 8, 24), MAT.gSteel); P.add(new THREE.CylinderGeometry(.001, .001, .032, 6).rotateZ(Math.PI / 2).translate(.028, 0, 0), MAT.gSteel); }); p.ring.position.set(-.034, -.058, .02);
    g.traverse(o => { o.layers.set(layer); o.castShadow = false; o.frustumCulled = false; }); g.visible = false; this.k = [[], []]; this.pq = [{}, {}];
  }
  hand(h, K, P, t, i, orb) {
    const v = trk(K, t, this.k[i]); let j = 0; while (j < P.length - 1 && t >= P[j + 1][0]) j++; const a = P[j], b = P[j + 1]; h.pose(b ? mixPose(HA[a[1]], HA[b[1]], smooth(Math.max(a[0], b[0] - .16), b[0], t), this.pq[i]) : HA[a[1]]);
    h.g.position.set(v[0], v[1], v[2]); if (orb) h.g.position.lerp(orb.p, orb.k); h.g.quaternion.copy(handQ(v.slice(3, 6), v.slice(6, 9))); h.aim(h.reach(_hv[0].set(h.s * .2, -.24, .14), _hv[1].set(h.s * .75, -1, .2), .5));
  }
  /* поза в момент t; s — покачивание [x, y] */
  apply(n, t, s = [0, 0]) {
    const A = ACTS[n], p = this.p, L = this.L, R = this.R; this.root.position.set(s[0], s[1] + (n === 'nade' ? .02 : .05), 0); for (const k in p) p[k].visible = false; this.hand(L, A.L, A.PL, t, 0); let orb = null;
    if (A.arm) { /* моток ходит вокруг предплечья и сдвигается к локтю */
      const [a, b, n2] = A.wrap, q = clamp((t - a) / (b - a)), w = L.wr, F = L.fore; L.g.updateMatrixWorld(true); const ax = _hv[2].set(0, 1, 0).applyQuaternion(F.quaternion).applyQuaternion(L.g.quaternion), c = _hv[3].copy(w).applyQuaternion(L.g.quaternion).add(L.g.position), at = .045 + .125 * q; c.addScaledVector(ax, at); const U = _hv[4].set(0, 1, 0).addScaledVector(ax, -ax.y).normalize(), V = _hv[5].crossVectors(ax, U), an = q * n2 * Math.PI * 2, off = V3(.05, -.052, .012), rq = R.g.quaternion;
      const on = smooth(a - .3, a, t) * (1 - smooth(b, b + .2, t)); const P0 = c.clone().addScaledVector(U, Math.cos(an) * .085).addScaledVector(V, -Math.sin(an) * .085); const v = trk(A.R, t, this.k[1]); rq.copy(handQ(v.slice(3, 6), v.slice(6, 9))); orb = { p: P0.clone().sub(off.applyQuaternion(rq)), k: on }; if (t < a - .3) orb.k = 0; if (on < 1) { const K = A.R.filter(r => r[1] || r[2] || r[3]), z = trk(K, t); this._z = z; }
      const v2 = on < 1 ? A.R.map(r => r[1] || r[2] || r[3] ? r : [r[0], orb.p.x, orb.p.y, orb.p.z, ...r.slice(4)]) : A.R; this.hand(R, v2, A.PR, t, 1, orb);
      if (q > 0) { p.wrap.visible = true; p.wrap.position.set(0, .03, 0); { const w = n === 'splint' ? 1.24 : 1; p.wrap.scale.set(w, .25 + .75 * q, w); } } p.roll.visible = n === 'bandage' || t > 1.25; p.roll.scale.setScalar(1 - .35 * q); p.roll.scale.z = 1; if (q > 0 && q < 1) { const e = P0, s0 = c.clone().addScaledVector(U, Math.cos(an - .75) * .054).addScaledVector(V, -Math.sin(an - .75) * .054), d = e.clone().sub(s0), l = d.length(), S = p.strip; S.visible = true; d.divideScalar(l); S.position.copy(s0).addScaledVector(d, l / 2); S.scale.y = l; const X = ax.clone().addScaledVector(d, -ax.dot(d)).normalize(); S.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, d, V3().crossVectors(X, d))); }
      if (n === 'splint' && t < 3.95) { const B = p.board; B.visible = true; const k = smooth(.75, 1, t), pb = V3(...L.wr.toArray()).applyQuaternion(L.g.quaternion).add(L.g.position).addScaledVector(ax, .1), nr = V3(0, .55, .85).addScaledVector(ax, -ax.dot(V3(0, .55, .85))).normalize(); pb.addScaledVector(nr, .049); const hq = V3(.045, -.03, 0).applyQuaternion(R.g.quaternion).add(R.g.position); B.position.lerpVectors(hq, pb, k); B.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3().crossVectors(ax, nr), ax, nr)); }
    } else this.hand(R, A.R, A.PR, t, 1);
    if (n === 'medkit') { p.pouch.visible = true; this.flap.rotation.z = smooth(.6, .8, t) * 2.1; p.inj.visible = t > .86 && t < 2.75; }
    if (n === 'pills') { p.btl.visible = true; p.cap.visible = t > .3 && t < .8; if (t < .52) { p.cap.visible = false; } p.pill.visible = t > .92 && t < 1.38; }
    if (n === 'nade') { p.nade.visible = t < A.rel; p.ring.visible = t > .38 && t < 1; }
  }
}

/* ---- сбитый шлем ---- */
function helmGeo() { // то, что срезает bareGeos(), вокруг центра головы
  if (ASSETS.helmG) return ASSETS.helmG; bareGeos(); const g = ASSETS.geo.soldier.clone(), keep = new Set(), b = ASSETS.bare.body.index.array, ix = ASSETS.geo.soldier.index.array, o = []; for (let i = 0; i < b.length; i += 3) keep.add(b[i] + '_' + b[i + 1] + '_' + b[i + 2]); for (let i = 0; i < ix.length; i += 3) if (!keep.has(ix[i] + '_' + ix[i + 1] + '_' + ix[i + 2])) o.push(ix[i], ix[i + 1], ix[i + 2]);
  const n = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color', 'tangent']) if (g.attributes[k]) n.setAttribute(k, g.attributes[k]); n.setIndex(o); const f = n.toNonIndexed(); f.translate(0, -1.72, .03); f.computeBoundingSphere(); return ASSETS.helmG = f;
}
const Helms = {
  list: [], reset() { for (const h of this.list) h.m.removeFromParent(); this.list = []; },
  spawn(S, p, yaw, d, kind = 'mate', i = 0) {
    let m; if (ASSETS.ok) { const M = (this.mats ??= {})[kind + i] ??= (() => { const q = soldierMat(kind, i).clone(); q.side = THREE.DoubleSide; return q; })(); m = new THREE.Mesh(helmGeo(), M); } else m = new THREE.Mesh(this.g0 ??= new THREE.SphereGeometry(.125, 18, 10, 0, 6.283, 0, 1.7), MAT.gTan);
    m.castShadow = true; m.position.copy(p); m.position.y += .08; m.rotation.set(0, yaw, 0); S.add(m); const v = d ? V3(d.x, 0, d.z).normalize().multiplyScalar(rnd(1.8, 2.8)) : V3(); v.y = rnd(1.6, 2.4); v.x += rnd(-.5, .5); v.z += rnd(-.5, .5); this.list.push({ m, v, w: V3(rnd(-9, 9), rnd(-5, 5), rnd(-9, 9)), t: 0 }); if (this.list.length > 24) this.list.shift().m.removeFromParent();
  },
  update(dt, W) {
    const q = this._q ??= new THREE.Quaternion(), a = this._a ??= V3(); for (const h of this.list) { if (h.t > 90) continue; h.t += dt; const p = h.m.position, l = h.v.length() * dt; h.v.y -= 9.81 * dt; const d = a.copy(h.v).normalize(), c = Math.hypot(h.v.x, h.v.z) > .2 && W.ray(p, d, l + .1); if (c && !c.ground && Math.abs(c.n.y) < .6) h.v.addScaledVector(c.n, -1.4 * h.v.dot(c.n)).multiplyScalar(.6); p.addScaledVector(h.v, dt); const w = h.w.length(); if (w > .01) h.m.quaternion.premultiply(q.setFromAxisAngle(a.copy(h.w).divideScalar(w), w * dt));
      const f = W.floor(p.x, p.z, p.y, .05, .2), y = f.y + .1; if (p.y < y) { p.y = y; if (h.v.y < -.8) SND.hit(p, 'metal'); h.v.set(h.v.x * .55, Math.abs(h.v.y) * .3, h.v.z * .55); h.w.multiplyScalar(.5); if (h.v.length() < .35) { h.t = 99; h.v.set(0, 0, 0); } } }
  },
};
