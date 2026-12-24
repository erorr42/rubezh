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
/* вид перезарядки: АК, ПКП с крышкой, дробовик по одному патрону или обычный магазин */
const rlKind = w => ({ ak: true, pk: 'pk', pump: 'pump' })[w.plat] || false;
const RLT = {
  gunP: [[0, .16, .2, -.5, 0, .02], [1, .16, .2, -.5, 0, .02]], shell: [[0, -.06, -.27, .12, .5, 0], [.36, -.006, -.05, .035, .22, 0], [.5, 0, -.004, .012, .05, 0], [.64, 0, .012, -.045, 0, 0], [.8, -.02, -.07, .03, .2, 0], [1, -.06, -.27, .12, .5, 0]],
  gunM: [[0, 0, 0, 0, 0, 0], [.08, .04, .2, .12, -.02, -.05], [.4, .14, .26, .2, -.02, .0], [.66, .04, .2, .1, -.02, -.05], [.84, .1, .1, -.12, 0, .02], [1, 0, 0, 0, 0, 0]], boxO: [[.24, 0, 0, 0, 0, 0], [.3, -.03, -.05, .01, 0, .12], [.4, -.16, -.4, .16, .1, .4]], boxI: [[0, -.16, -.4, .16, .1, .4], [.6, -.03, -.06, .01, 0, .1], [1, 0, 0, 0, 0, 0]],
};
function heavyPose(L, u, kind, o) {
  o.pat = o.bk = o.b = o.push = 0; o.B = null; if (kind === 'pump') { o.g = trk(RLT.gunP, u, o.g ??= []); o.m = o.hm = trk(RLT.shell, u, o.m ??= []); o.old = u > .06 && u < .655; o.neu = false; o.h = 1; o.tO = o.tB = 9; o.tI = .6; return o; }
  o.g = trk(RLT.gunM, u, o.g ??= []); o.old = u < .4; o.neu = u >= .44; o.m = o.neu ? trk(RLT.boxI, (u - .44) / .18, o.m ??= []) : trk(RLT.boxO, u, o.m ??= []); o.hm = o.m; o.h = smooth(.01, .07, u) * (1 - smooth(.86, .97, u)); o.tO = .25; o.tI = .61; o.tB = .86;
  o.cov = smooth(.1, .17, u) * (1 - smooth(.71, .78, u)); o.bk = smooth(.02, .08, u) * (1 - smooth(.18, .24, u)) + smooth(.64, .69, u); const a = o.cov; o.B = RLB.pk; RLB.pk.p[1] = .014 + .05 * Math.cos(a) + .23 * Math.sin(a); RLB.pk.p[2] = -.278 - .05 * Math.sin(a) + .23 * Math.cos(a); o.evs = RLT.ev; return o;
}
RLB.pk = { p: [-.02, .05, 0], in: 0, f: [-.55, -.25, .8], t: [.35, .85, .3] }; RLT.ev = [[.1, 'cover'], [.52, 'cloth'], [.76, 'coverc']];
function reloadPose(L, u, ak, side, o) {
  if (ak === 'pk' || ak === 'pump') return heavyPose(L, u, ak, o);
  const E = L.empty, drop = E && !ak, a = E ? .3 : .42, b = E ? .57 : .66, end = E ? .97 : .95; o.old = u < (drop ? .3 : .38); o.neu = u >= a; o.g = trk(E ? (ak ? RL.gunK : RL.gunE) : RL.gun, u, o.g ??= []);
  if (o.neu) o.m = trk(ak ? RL.insK : RL.ins, (u - a) / (b - a), o.m ??= []); else if (drop) { const t = Math.max(0, (u - .09) * L.d); o.m = trk([[0, 0, 0, 0, 0, 0], [1, -.03, 0, .02, -.5, .3]], t * 2, o.m ??= []); o.m[1] = -4.9 * t * t; } else o.m = trk(ak ? RL.outK : RL.out, u, o.m ??= []);
  if (side) { o.m[2] = -o.m[1] * .3; o.m[3] *= .3; if (Math.abs(o.m[1]) < .1) o.m[0] = o.m[4] = o.m[3] = 0; }
  /* рука: при пустом магазине сразу тянется за новым, иначе вынимает старый */
  o.hm = drop && !o.neu ? trk([[.06, .05, -.1, .1, 0, 0], [.3, -.12, -.5, .16, -.5, .3]], u, o.hm ??= []) : o.m; o.h = smooth(.03, E ? .13 : .14, u) * (1 - smooth(E ? .84 : .76, end, u)); o.pat = E ? 0 : Math.sin(clamp((u - .68) / .09) * Math.PI) * -.045; if (!E && u > .725 && u < .77) o.pat = 0;
  o.bk = E ? smooth(.6, .7, u) * (1 - smooth(.8, .9, u)) : 0; o.b = !E ? 0 : ak ? Math.sin(clamp((u - .715) / .1) * Math.PI) ** .7 : side ? (u < .7 ? 1 : 1.0 - smooth(.76, .785, u)) : u < .74 ? 1 : 1 - smooth(.74, .765, u); o.push = E && !ak ? Math.exp(-(((u - .74) / .018) ** 2)) : 0;
  o.tO = drop ? .08 : ak ? .16 : .18; o.tI = b - .012; o.tB = ak ? .72 : .735; return o;
}

/* ---- руки с предметами ----
   Рука ведётся целиком от плеча (Arm.solve): кисть продолжает предплечье. SL, PLO — плечо и локоть левой руки, lim — предел изгиба кисти.
   Кисть: [t, x, y, z, предплечье x y z, большой палец x y z] в системе камеры. P — позы пальцев по времени. */
const HA = {
  hold: { i: [.7, .85, .5], m: [.75, .9, .5], r: [.8, .95, .5], p: [.85, 1, .5], t: [.45, .15, 0, .25, .3] },
  pinch: { i: [.85, .95, .45], m: [.9, 1, .5], r: [1, 1.1, .6], p: [1.1, 1.2, .6], t: [.7, .35, .1, .35, .4] },
  flat: { i: [.12, .15, .1], m: [.1, .15, .1], r: [.12, .15, .1], p: [.16, .2, .1], t: [-.1, 0, 0, .1, .1] },
  tray: { i: [.3, .38, .3], m: [.3, .36, .3], r: [.32, .38, .3], p: [.36, .4, .3], t: [-.15, -.1, 0, .25, .25] },
  rest: { i: [.5, .55, .35], m: [.58, .62, .35], r: [.66, .68, .4], p: [.74, .74, .4], t: [.2, .1, 0, .2, .2] },
  ball: { i: [.62, .72, .5], m: [.66, .74, .5], r: [.72, .8, .5], p: [.8, .86, .5], t: [.62, -.05, -.1, .3, .35] },
  dtA: { i: [.55, .75, .5], m: [.6, .8, .5], r: [.66, .84, .5], p: [.74, .9, .5], t: [.5, .1, .05, .1, .1] },
  dtB: { i: [.6, .8, .5], m: [.64, .84, .5], r: [.7, .88, .5], p: [.78, .94, .5], t: [.62, .3, .25, .35, .45] },
  hook: { i: [.75, 1.3, .8], m: [1.2, 1.45, .8], r: [1.3, 1.5, .85], p: [1.35, 1.5, .85], t: [.4, .4, .6, .5, .5] },
};
/* левое предплечье поперёк кадра: на него мотают бинт, кладут шину и ставят укол */
const LOUT = [-.12, -.5, -.24, -.7, -.5, .5, .1, .8, .5], LARM = [.045, -.115, -.335, -.88, -.25, .35, .1, .8, .55], ROUT = [.24, -.5, -.24, .5, -.6, .6, -.4, .6, .6], LARMS = { SL: [-.2, -.25, .08], PLO: [-1, -.3, -.12] };
const ACTS = {
  bandage: {
    d: 2.6, arm: 1, wrap: [.68, 2.08, 3.5], ...LARMS, L: [[0, ...LOUT], [.42, ...LARM], [1.4, .045, -.12, -.335, ...LARM.slice(3)], [2.25, ...LARM], [2.6, ...LOUT]], PL: [[0, 'rest'], [.4, 'hook']],
    R: [[0, ...ROUT], [.42, .12, -.06, -.34, .7, -.4, .6, -.4, .8, .35], [2.12, .12, -.05, -.32, .7, -.4, .6, -.4, .8, .35], [2.3, .16, -.1, -.3, .65, -.45, .6, -.4, .75, .4], [2.6, ...ROUT]], PR: [[0, 'pinch'], [2.06, 'pinch'], [2.2, 'flat'], [2.4, 'rest']], ev: [[.3, 'cloth'], [.7, 'cloth'], [1.1, 'cloth'], [1.5, 'cloth'], [1.85, 'cloth'], [2.1, 'med']],
  },
  splint: {
    d: 4, arm: 1, wrap: [1.65, 3.4, 4.5], put: [.5, .95, 1.3, 1.5], ...LARMS, L: [[0, ...LOUT], [.42, ...LARM], [.92, ...LARM], [1.02, .045, -.128, -.335, ...LARM.slice(3)], [1.2, ...LARM], [3.6, ...LARM], [4, ...LOUT]], PL: [[0, 'rest'], [.4, 'flat'], [1.3, 'hook']],
    R: [[0, ...ROUT], [.5, .13, .0, -.34, .7, -.4, .6, -.35, .5, .75], [1.6, .15, -.03, -.33, .7, -.4, .6, -.4, .8, .35], [3.44, .12, -.05, -.32, .7, -.4, .6, -.4, .8, .35], [3.65, .16, -.1, -.3, .65, -.45, .6, -.4, .75, .4], [4, ...ROUT]], PR: [[0, 'tray'], [1.3, 'tray'], [1.55, 'pinch'], [3.4, 'pinch'], [3.55, 'flat']], ev: [[.4, 'med'], [.95, 'mode'], [1.65, 'cloth'], [2.05, 'cloth'], [2.45, 'cloth'], [2.85, 'cloth'], [3.2, 'cloth'], [3.42, 'med']],
  },
  medkit: {
    d: 3.2, SL: LARMS.SL, PLO: [-1, -.5, 0], L: [[0, -.12, -.5, -.26, -.45, -.5, .7, -.85, .1, -.35], [.4, -.045, -.165, -.36, -.45, -.4, .8, -.85, .05, -.35], [1.08, -.045, -.17, -.36, -.45, -.4, .8, -.85, .05, -.35], [1.34, -.12, -.5, -.28, -.6, -.5, .65, -.6, .5, .1], [1.68, .06, -.17, -.385, ...LARM.slice(3)], [2.6, .06, -.17, -.385, ...LARM.slice(3)], [3.0, ...LOUT], [3.2, ...LOUT]], PL: [[0, 'tray'], [1.3, 'tray'], [1.5, 'hook']],
    R: [[0, ...ROUT], [.34, .1, -.11, -.32, .6, -.5, .65, -.5, .75, .35], [1.08, .1, -.1, -.34, .6, -.5, .65, -.45, .8, .35], [1.4, .13, -.02, -.34, .65, -.5, .6, -.2, .85, .45], [2.72, .15, -.05, -.3, .6, -.5, .6, -.3, .8, .4], [3.1, ...ROUT], [3.2, ...ROUT]], PR: [[0, 'pinch'], [1.0, 'pinch'], [1.35, 'hold'], [2.75, 'hold'], [3, 'rest']], ev: [[.3, 'cloth'], [.52, 'med'], [.98, 'cloth'], [1.3, 'mode'], [1.86, 'dry'], [2.5, 'mode'], [2.7, 'cloth']],
  },
  pills: {
    d: 1.9, SL: [-.2, -.24, .12], PLO: [-1, -.6, .1], L: [[0, -.12, -.5, -.26, -.5, -.6, .6, .2, .75, .6], [.32, -.02, -.1, -.35, -.55, -.5, .65, .2, .85, .45], [.7, -.02, -.09, -.35, -.55, -.5, .65, .2, .85, .45], [.98, .0, -.035, -.36, -.6, -.4, .7, .8, -.45, .1], [1.16, .0, -.045, -.36, -.6, -.4, .7, .85, -.5, .1], [1.5, -.12, -.5, -.28, -.5, -.6, .6, .3, .7, .6], [1.9, -.12, -.5, -.28, -.5, -.6, .6, .3, .7, .6]], PL: [[0, 'hold']],
    R: [[0, ...ROUT], [.3, .09, -.02, -.33, .6, -.5, .6, -.5, .6, .6], [.66, .15, .01, -.33, .6, -.5, .6, -.5, .6, .6], [.8, .15, -.3, -.3, .5, -.6, .65, .5, .3, .2], [.98, .085, -.15, -.35, .45, -.5, .75, .85, .05, -.35], [1.2, .085, -.155, -.35, .45, -.5, .75, .85, .05, -.35], [1.44, .05, -.13, -.17, .5, -.8, .4, .7, .3, -.6], [1.56, .045, -.12, -.15, .5, -.8, .4, .7, .3, -.6], [1.9, ...ROUT]], PR: [[0, 'pinch'], [.68, 'pinch'], [.92, 'tray'], [1.2, 'tray'], [1.42, 'rest']], ev: [[.22, 'cloth'], [.5, 'mode'], [1.02, 'dry'], [1.1, 'dry'], [1.45, 'cloth']],
  },
  nade: {
    d: 1.25, rel: .86, lim: .28, L: [[0, -.14, -.5, -.3, -.6, -.7, .4, .3, .7, .6], [.26, .0, -.1, -.38, -.72, -.45, .5, .2, .8, .5], [.36, .018, -.085, -.385, -.72, -.45, .5, .2, .8, .5], [.44, -.04, -.08, -.36, -.72, -.45, .5, .2, .8, .5], [.6, -.17, -.16, -.32, -.65, -.6, .45, .25, .75, .55], [.9, -.2, -.3, -.3, -.6, -.7, .4, .3, .7, .6], [1.2, -.2, -.5, -.3, -.6, -.7, .4, .3, .7, .6]], PL: [[0, 'rest'], [.28, 'hook'], [.95, 'rest']],
    R: [[0, .2, -.5, -.3, .5, -.75, .4, -.6, .5, .5], [.26, .085, -.12, -.38, .55, -.62, .55, .1, .8, .45], [.44, .1, -.115, -.37, .55, -.62, .55, .15, .8, .4], [.7, .21, .05, -.2, .45, -.88, -.1, -.85, -.2, .3], [.78, .2, .06, -.22, .42, -.9, -.05, -.85, -.2, .3], [.87, .06, .055, -.5, .3, -.55, .78, -.85, .1, .4], [.98, -.03, -.13, -.5, .4, -.3, .85, -.6, .7, .3], [1.25, -.02, -.5, -.32, .5, -.5, .6, -.4, .7, .4]], PR: [[0, 'ball'], [.84, 'ball'], [.89, 'flat'], [1.05, 'rest']], ev: [[.38, 'pin'], [.72, 'cloth'], [.84, 'cloth']],
  },
  /* заряд прижимают к стене двумя руками, потом правая включает приёмник */
  chg: {
    d: 2, lim: .5, L: [[0, -.14, -.5, -.26, -.25, -.85, .45, 1, 0, 0], [.4, -.085, -.17, -.4, -.25, -.85, .45, 1, .1, 0], [.62, -.082, -.13, -.475, -.25, -.85, .45, 1, .1, 0], [1.5, -.082, -.132, -.478, -.25, -.85, .45, 1, .1, 0], [1.75, -.13, -.25, -.4, -.25, -.85, .45, 1, .1, 0], [2, -.16, -.5, -.28, -.25, -.85, .45, 1, 0, 0]], PL: [[0, 'tray'], [.5, 'flat'], [1.6, 'rest']],
    R: [[0, .14, -.5, -.26, .25, -.85, .45, -1, 0, 0], [.4, .085, -.17, -.4, .25, -.85, .45, -1, .1, 0], [.62, .082, -.13, -.475, .25, -.85, .45, -1, .1, 0], [1.02, .082, -.132, -.478, .25, -.85, .45, -1, .1, 0], [1.2, .085, -.12, -.36, .4, -.7, .6, -.5, .75, .4], [1.36, .055, -.115, -.4, .4, -.7, .6, -.5, .75, .4], [1.55, .075, -.13, -.36, .4, -.7, .6, -.5, .75, .4], [2, .17, -.5, -.28, .25, -.85, .45, -.5, .5, .3]], PR: [[0, 'tray'], [.5, 'flat'], [1.2, 'pinch'], [1.6, 'rest']], ev: [[.12, 'cloth'], [.6, 'tape'], [.95, 'tape'], [1.38, 'mode']],
    P: [[0, .0, -.52, -.34, .6], [.4, .0, -.135, -.44, .18], [.62, 0, -.1, -.52, 0], [1.5, 0, -.1, -.52, 0], [2, 0, -.1, -.52, 0]],
  },
  /* пульт: достать, взвести, нажать */
  det: {
    d: 1.3, lim: .4, L: [[0, -.2, -.6, -.2, -.5, -.8, .4, .3, .7, .6], [1.3, -.2, -.6, -.2, -.5, -.8, .4, .3, .7, .6]], PL: [[0, 'rest']],
    R: [[0, .22, -.5, -.26, .55, -.75, .4, -.3, .8, -.2], [.34, .1, -.135, -.37, .62, -.66, .42, -.25, .85, -.35], [.58, .1, -.13, -.37, .62, -.66, .42, -.25, .85, -.35], [.66, .1, -.136, -.368, .62, -.66, .42, -.25, .85, -.35], [.9, .1, -.13, -.37, .62, -.66, .42, -.25, .85, -.35], [1.3, .22, -.5, -.26, .55, -.75, .4, -.3, .8, -.2]], PR: [[0, 'dtA'], [.5, 'dtA'], [.62, 'dtB'], [.85, 'dtA']], ev: [[.14, 'cloth'], [.46, 'mode'], [.62, 'dry']],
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
    mk('board', g, P => { for (const [r, m] of [[.0605, std('aOlive', 0x5b6249, .85)], [.0575, org]]) { const c = new THREE.CylinderGeometry(r, r - .002, r > .06 ? .23 : .236, 30, 1, true, -1.75, 3.5); if (r < .06) { const x = c.index.array; for (let i = 0; i < x.length; i += 3) { const q = x[i]; x[i] = x[i + 1]; x[i + 1] = q; } const n = c.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] *= -1; } P.add(c, m); } for (const s of [-1, 1]) P.add(new THREE.BoxGeometry(.004, .236, .004).translate(s * .0585, 0, -.0105), org); });
    /* аптечка лежит на левой ладони (вверх — это -X кисти), крышка откидывается от игрока */
    mk('pouch', L.g, (P, o) => {
      P.add(Geo.box(.036, .118, .154, 0, 0, 0, 0, .008), MAT.gTan); P.add(Geo.box(.004, .1, .136, -.0165, 0, 0), std('aDark', 0x15171a, .95));
      for (const [y, z, m] of [[-.036, -.04, wht], [-.018, -.04, wht], [0, -.04, org], [.018, -.04, org]]) { P.add(new THREE.CylinderGeometry(.0075, .0075, .05, 14).rotateX(Math.PI / 2).translate(-.018, y, z), m); P.add(new THREE.CylinderGeometry(.0078, .0078, .012, 14).rotateX(Math.PI / 2).translate(-.018, y, z - .024), gray); }
      P.add(new THREE.CylinderGeometry(.015, .015, .042, 22).rotateX(Math.PI / 2).translate(-.01, -.028, .03), cloth); P.add(Geo.box(.012, .04, .05, -.018, .02, .03, 0, .003), cloth); P.add(Geo.box(.0125, .008, .0505, -.018, .02, .03), red);
      const F = this.flap = new THREE.Group(), Q = new Parts(16); Q.add(Geo.box(.012, .12, .156, -.006, .06, 0, 0, .004), MAT.gTan); Q.add(Geo.box(.002, .042, .013, -.0125, .06, 0), red); Q.add(Geo.box(.002, .013, .042, -.0125, .06, 0), red); Q.build(F); F.position.set(-.018, -.06, 0); o.add(F);
    }); p.pouch.position.set(-.042, -.03, .0);
    mk('inj', R.g, P => { P.add(new THREE.CylinderGeometry(.0095, .0095, .1, 18).rotateX(Math.PI / 2), wht); P.add(new THREE.CylinderGeometry(.0105, .0105, .028, 18).rotateX(Math.PI / 2).translate(0, 0, -.045), org); P.add(new THREE.CylinderGeometry(.008, .0095, .016, 18).rotateX(Math.PI / 2).translate(0, 0, .056), gray); P.add(new THREE.CylinderGeometry(.0098, .0098, .022, 18).rotateX(Math.PI / 2).translate(0, 0, .006), red); }); p.inj.position.set(.034, -.03, -.034);
    mk('btl', L.g, P => { P.add(new THREE.CylinderGeometry(.0205, .0205, .058, 24).rotateX(Math.PI / 2), org); P.add(new THREE.CylinderGeometry(.0208, .0208, .034, 24, 1, true).rotateX(Math.PI / 2), wht); P.add(new THREE.CylinderGeometry(.015, .015, .006, 20).rotateX(Math.PI / 2).translate(0, 0, .031), wht); }); p.btl.position.set(-.043, -.032, .03);
    mk('cap0', L.g, P => P.add(new THREE.CylinderGeometry(.0215, .0215, .014, 24).rotateX(Math.PI / 2), wht)); p.cap0.position.set(-.043, -.032, .066);
    mk('cap', R.g, P => P.add(new THREE.CylinderGeometry(.0215, .0215, .014, 24).rotateX(Math.PI / 2), wht)); p.cap.position.set(.05, -.055, .02);
    mk('pill', g, P => { for (const [x, y] of [[0, 0], [.004, .012]]) P.add(new THREE.CylinderGeometry(.0045, .0045, .003, 12).rotateZ(Math.PI / 2).translate(x, y, 0), wht); });
    const nd = p.nade = new THREE.Group(), nm = ASSETS.ok ? new THREE.Mesh(ASSETS.geo.nade, MAT.tNade) : new THREE.Mesh(new THREE.SphereGeometry(.034, 14, 12).scale(1, 1.25, 1), MAT.gTan); nm.rotation.x = Math.PI / 2; nd.add(nm); nd.position.set(.05, -.036, .018); R.g.add(nd); this.nm = nm; this.nk = 'f1'; const ch = p.chg = new THREE.Group(); { const q = Charges.model(); ch.add(q.m); this.led = [q.led, q.gl]; } g.add(ch); const dt = p.det = new THREE.Group(); if (ASSETS.ok && ASSETS.geo.det) dt.add(new THREE.Mesh(ASSETS.geo.det, MAT.tDet)); dt.position.set(.044, -.036, .012); dt.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(1, 0, 0), V3(0, 0, -1))); R.g.add(dt);
    mk('ring', L.g, P => { P.add(new THREE.TorusGeometry(.0125, .0013, 8, 24), MAT.gSteel); P.add(new THREE.CylinderGeometry(.001, .001, .032, 6).rotateZ(Math.PI / 2).translate(.028, 0, 0), MAT.gSteel); }); p.ring.position.set(-.034, -.058, .02);
    g.traverse(o => { o.layers.set(layer); o.castShadow = false; o.frustumCulled = false; }); g.visible = false; this.k = [[], []]; this.pq = [{}, {}];
  }
  /* an — цель кисти: точка off кисти тянется к p с силой k */
  hand(h, K, P, t, i, A, an) {
    const v = trk(K, t, this.k[i]); let j = 0; while (j < P.length - 1 && t >= P[j + 1][0]) j++; const a = P[j], b = P[j + 1]; h.pose(b ? mixPose(HA[a[1]], HA[b[1]], smooth(Math.max(a[0], b[0] - .16), b[0], t), this.pq[i]) : HA[a[1]]);
    const T = (this._T ??= V3()).set(v[0], v[1], v[2]), th = v.slice(6, 9); let off = null; if (an && an.k > 0) { T.lerp(an.p, an.k); off = (this._O ??= V3()).copy(an.off).multiplyScalar(an.k); if (an.th) for (let n = 0; n < 3; n++) th[n] = lerp(th[n], an.th.getComponent(n), an.k); }
    const s = h.s < 0 && A.SL, l = h.s < 0 && A.PLO; h.solve(T, handQ(v.slice(3, 6), th), s ? _hv[0].set(...s) : _hv[0].set(h.s * .2, -.24, .14), l ? _hv[1].set(...l) : _hv[1].set(h.s * .75, -1, .2), A.lim ?? .14, off);
  }
  /* поза в момент t; s — покачивание [x, y] */
  apply(n, t, s = [0, 0]) {
    const A = ACTS[n], p = this.p, L = this.L, R = this.R; this.root.position.set(s[0], s[1] + (n === 'nade' ? .02 : .05), 0); for (const k in p) p[k].visible = false; this.hand(L, A.L, A.PL, t, 0, A);
    const at = (o, g, x, y, z) => { g.updateMatrix(); o.set(x, y, z).applyMatrix4(g.matrix); return o; }, F = L.fore, ax = _hv[2].set(0, 1, 0).applyQuaternion(F.quaternion).applyQuaternion(L.g.quaternion), w0 = at(this._w0 ??= V3(), L.g, L.wr.x, L.wr.y, L.wr.z), nr = (this._nr ??= V3()).set(...(n === 'medkit' ? [.3, 1, .1] : [.1, .8, .6])); nr.addScaledVector(ax, -ax.dot(nr)).normalize(); let an = null;
    if (A.arm) { /* моток ходит вокруг предплечья и сдвигается к локтю */
      const [a, b, n2] = A.wrap, u = clamp((t - a) / (b - a)), q = lerp(u, ease(u), .6), rb = n === 'splint' ? .066 : .054, c = _hv[3].copy(w0).addScaledVector(ax, .045 + .115 * q), U = nr, V = _hv[4].crossVectors(ax, U), an0 = q * n2 * Math.PI * 2, C = Math.cos(an0), D = -Math.sin(an0), e = c.clone().addScaledVector(U, C * (rb + .03)).addScaledVector(V, D * (rb + .03));
      const on = smooth(a - .22, a, t) * (1 - smooth(b, b + .2, t)); an = { p: e, off: p.roll.position, k: on, th: V3(-.4, .8, .35).addScaledVector(U, .35 * C).addScaledVector(V, .35 * D) };
      const pb = c.clone().copy(w0).addScaledVector(ax, .115); if (A.put) { const [p0, p1, p2, p3] = A.put, k = smooth(p0, p1, t) * (1 - smooth(p2, p3, t)); if (t < p3) an = { p: pb.clone().addScaledVector(nr, .062), off: V3(.022, -.03, 0), k, th: V3(-.72, -.2, .55) }; }
      this.hand(R, A.R, A.PR, t, 1, A, an);
      p.roll.visible = (n === 'bandage' || t > 1.5) && t < b + .06; p.roll.scale.setScalar(1 - .35 * q); p.roll.scale.z = 1;
      if (q > 0) { p.wrap.visible = true; p.wrap.position.set(0, .03, 0); const w = rb / .054 * 1.02; p.wrap.scale.set(w, .25 + .75 * q, w); }
      if (q > 0 && q < 1) { const s0 = c.clone().addScaledVector(U, Math.cos(an0 - .75) * rb).addScaledVector(V, -Math.sin(an0 - .75) * rb), d = e.clone().sub(s0), l = d.length(), S = p.strip; S.visible = true; d.divideScalar(l); S.position.copy(s0).addScaledVector(d, l / 2); S.scale.y = l; const X = ax.clone().addScaledVector(d, -ax.dot(d)).normalize(); S.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, d, V3().crossVectors(X, d))); }
      if (A.put) { const B = p.board; B.visible = true; const k = smooth(A.put[0], A.put[1], t); B.position.lerpVectors(at(V3(), R.g, .022, -.03, 0).addScaledVector(nr, -.062), pb, k); B.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3().crossVectors(ax, nr), ax, nr)); }
    } else if (n === 'medkit') { /* открыть крышку, взять шприц, укол в предплечье */
      const B = p.pouch, op = smooth(.5, .78, t) * 1.95; this.flap.rotation.z = op; L.g.updateMatrixWorld(true); this.root.updateMatrixWorld(true); const loc = (o, x, y, z) => this.root.worldToLocal(o.localToWorld(V3(x, y, z)));
      if (t < 1.4) { const k = smooth(.2, .46, t) * (1 - smooth(1.1, 1.36, t)), m = smooth(.7, .96, t); an = { p: loc(this.flap, -.012, .118, .02).lerp(loc(B, -.03, .018, -.035), m), off: V3(.05, -.052, .012), k }; }
      else { const sp = w0.clone().addScaledVector(ax, .055).addScaledVector(nr, .042 + .1 * (1 - smooth(1.76, 1.86, t)) + .1 * smooth(2.48, 2.62, t)); an = { p: sp, off: p.inj.position.clone().add(V3(0, 0, -.06)), k: smooth(1.42, 1.72, t) * (1 - smooth(2.56, 2.85, t)), th: nr }; }
      this.hand(R, A.R, A.PR, t, 1, A, an); B.visible = t < 1.36; p.inj.visible = t > .97 && t < 3;
    } else if (n === 'pills') { /* свинтить крышку, высыпать на ладонь, в рот */
      const cp = at(V3(), L.g, -.043, -.032, .066), z = V3(0, 0, 1).applyQuaternion(L.g.quaternion), tw = smooth(.3, .52, t) * 1.1, th = V3(-.5, .6, .6).addScaledVector(z, 1.2).applyAxisAngle(z, tw); cp.addScaledVector(z, .05 * smooth(.52, .64, t));
      if (t < .8) an = { p: cp, off: p.cap.position, k: smooth(.12, .3, t) * (1 - smooth(.62, .76, t)), th }; this.hand(R, A.R, A.PR, t, 1, A, an); p.btl.visible = true; p.cap0.visible = t <= .5; p.cap.visible = t < .79 && t > .5; 
      const f = clamp((t - 1.0) / .14); p.pill.visible = t > 1.0 && t < 1.52; p.pill.position.lerpVectors(at(V3(), L.g, -.043, -.032, .062), at(V3(), R.g, .024, -.018, .004), f * f); p.pill.quaternion.copy(R.g.quaternion);
    } else this.hand(R, A.R, A.PR, t, 1, A);
    if (n === 'chg') { const v = trk(A.P, t, this._cv ??= []); p.chg.visible = t < 1.5; for (const o of this.led) o.visible = t > 1.38; p.chg.position.set(v[0], v[1], v[2]); p.chg.rotation.set(Math.PI / 2 - v[3], 0, 0); } if (n === 'det') p.det.visible = true;
    if (n === 'nade') { if (this.nk !== this.nkv) { this.nkv = this.nk; const q = boomMesh(this.nk); this.nm.geometry = q.geometry; this.nm.material = q.material; this.nm.position.set(0, 0, this.nk === 'f1' ? 0 : -.008); } p.nade.visible = t < A.rel; p.ring.visible = t > .38 && t < 1; }
  }
}

/* ---- сбитый шлем ---- */
/* только скорлупа с креплениями, вокруг центра головы: без кожи, ушей и ремня. Куски берём по швам развёртки, кожу узнаём по цвету */
function helmGeo() {
  if (ASSETS.helmG) return ASSETS.helmG; const g = ASSETS.geo.soldier, p = g.attributes.position, u = g.attributes.uv, ix = g.index.array, par = Array.from({ length: p.count }, (_, k) => k), f = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let i = 0; i < ix.length; i += 3) { par[f(ix[i])] = f(ix[i + 1]); par[f(ix[i + 2])] = f(ix[i + 1]); }
  const map = soldierMat('pmc', 0).map, S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(map.image, 0, 0, S, S); const D = x.getImageData(0, 0, S, S).data, isl = new Map(), T = [];
  for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (!t.some(v => p.getY(v) > 1.5)) continue; let U = 0, V = 0; for (const v of t) { U += u.getX(v) / 3; V += u.getY(v) / 3; } const red = (a, b) => { a -= Math.floor(a); b -= Math.floor(b); if (map.flipY) b = 1 - b; const k = ((b * (S - 1) | 0) * S + (a * (S - 1) | 0)) * 4; return D[k] > D[k + 1] * 1.17 && D[k] > 60; }, sk = red(U, V) || t.filter(v => red(lerp(u.getX(v), U, .3), lerp(u.getY(v), V, .3))).length > 1, r = f(t[0]), o = isl.get(r) || { n: 0, sk: 0, y: 9 }; o.n++; o.sk += sk; for (const v of t) o.y = Math.min(o.y, p.getY(v) - 1.72); isl.set(r, o); T.push([t, r, sk]); }
  const o = []; for (const [t, r, sk] of T) { const q = isl.get(r); if (sk || q.sk > q.n * .06 || q.y < -.108) continue; if (t.every(v => { const y = p.getY(v) - 1.72; return y < -.012 && Math.hypot(p.getX(v) / .1, (p.getZ(v) + .03) / .124) < 1; })) continue; o.push(...t); }
  ASSETS.helmI = o; const n = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) n.setAttribute(k, g.attributes[k]); n.setIndex(o); const h = n.toNonIndexed(); h.translate(0, -1.72, .03); h.computeBoundingSphere(); return ASSETS.helmG = h;
}
/* изнанка: тёмная подкладка по форме скорлупы, подушки, кант и ремешок */
function helmLin() {
  if (ASSETS.helmL) return ASSETS.helmL; const h = helmGeo(), p = h.attributes.position, N = 40, M = 12, C = V3(0, -.03, 0), ray = new THREE.Ray(C, V3()), A = V3(), B = V3(), E = V3(), hit = V3(), P = [], I = [], K = [], U = [];
  const dist = d => { ray.direction.copy(d); let b = 9; for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); E.fromBufferAttribute(p, i + 2); if (ray.intersectTriangle(A, B, E, false, hit)) b = Math.min(b, hit.distanceTo(C)); } return b; }, dir = (a, e) => V3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), R = [];
  let e0 = []; for (let k = 0; k < N; k++) { let e = .25; const a = k / N * Math.PI * 2; while (e > -1 && dist(dir(a, e - .03)) < .2) e -= .03; e0.push(e); }
  /* край и форма сглажены по соседям, иначе подкладка рваная */ e0 = e0.map((e, k) => Math.max(e, (e0[(k + 1) % N] + e0[(k + N - 1) % N]) / 2)); for (let q = 0; q < 2; q++) e0 = e0.map((e, k) => (e * 2 + e0[(k + 1) % N] + e0[(k + N - 1) % N]) / 4);
  for (let k = 0; k < N; k++) { const L = []; for (let j = 0; j <= M; j++) { const e = lerp(e0[k] + .02, Math.PI / 2, j / M), r = dist(dir(k / N * Math.PI * 2, e)); L.push([e, r < .2 ? r : 0]); } for (let j = M; j >= 0; j--) if (!L[j][1]) L[j][1] = j < M ? L[j + 1][1] : .12; R.push(L); }
  for (let j = 0; j <= M; j++) { const r = R.map(L => L[j][1]); R.forEach((L, k) => { const n = [r[(k + 1) % N], r[(k + N - 1) % N]]; L[j][1] = Math.min(r[k], (r[k] * 2 + n[0] + n[1]) / 4); }); }
  const put = (q, s) => { P.push(C.x + q.x, C.y + q.y, C.z + q.z); K.push(s, s, s); const a = Math.atan2(q.x, q.z), e = Math.PI / 2 - Math.atan2(q.y, Math.hypot(q.x, q.z)); U.push(Math.sin(a) * e * 1.1, Math.cos(a) * e * 1.1); }; /* первый ряд — кант у самого края */
  for (let j = -1; j <= M; j++) for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2, [e, r] = R[k % N][Math.max(j, 0)], pad = j > 0 && j < M - 1 && Math.abs(Math.sin(a * 3)) > .42 && j % 5 ? 1 : 0; put(dir(a, e).multiplyScalar(j < 0 ? r * .995 : r * .955 - pad * .011), j < 0 ? .5 : pad ? 1.15 : .6); }
  for (let j = 0; j <= M; j++) for (let k = 0; k < N; k++) { const a = j * (N + 1) + k, b = a + N + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const strap = (pts, w) => { const c = new THREE.CatmullRomCurve3(pts.map(q => V3(...q))), n = 16, b = P.length / 3; for (let i = 0; i <= n; i++) { const q = c.getPoint(i / n); for (const e of [-1, 1]) { P.push(q.x, q.y + e * w * .35, q.z + e * w); K.push(.95, .95, .85); U.push(i / 8, e * .08); } if (i) { const m = b + i * 2; I.push(m - 2, m, m - 1, m - 1, m, m + 1); } } };
  strap([[-.103, -.06, -.035], [-.075, -.078, -.05], [0, -.088, -.062], [.07, -.08, -.045], [.103, -.06, -.035]], .008); strap([[-.1, -.06, .04], [-.082, -.076, 0], [-.066, -.08, -.05]], .007); strap([[.1, -.06, .04], [.084, -.077, 0], [.066, -.082, -.05]], .007);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return ASSETS.helmL = g;
}
/* точки опоры, чтобы шлем лежал на земле, а не висел над ней */
function helmPts() { if (ASSETS.helmP) return ASSETS.helmP; const p = helmGeo().attributes.position, o = new Map(); for (let i = 0; i < p.count; i++) { const v = V3().fromBufferAttribute(p, i), k = [v.x, v.y, v.z].map(q => Math.round(q / .035)).join(), b = o.get(k); if (!b || v.lengthSq() > b.lengthSq()) o.set(k, v); } return ASSETS.helmP = [...o.values()]; }
const Helms = {
  list: [], reset() { for (const h of this.list) h.m.removeFromParent(); this.list = []; },
  spawn(S, p, yaw, d, kind = 'mate', i = 0, lk = null) {
    let m; if (ASSETS.ok) { if (lk) lookZones(); const M = lk ? lookMat(lk, i, 1) : (this.mats ??= {})[kind + i] ??= (() => { const q = soldierMat(kind, i).clone(); q.side = THREE.DoubleSide; return q; })(); m = new THREE.Mesh(helmGeo(), M); const l = new THREE.Mesh(helmLin(), MAT.helmL ??= new THREE.MeshStandardMaterial({ map: TEX.fabric.map, normalMap: TEX.fabric.normalMap, color: 0x8a887a, vertexColors: true, roughness: .95, side: THREE.DoubleSide })); l.receiveShadow = true; m.add(l); if (lk) lookHelmX(m, lk, i); } else m = new THREE.Mesh(this.g0 ??= new THREE.SphereGeometry(.125, 18, 10, 0, 6.283, 0, 1.7), MAT.gTan);
    m.castShadow = true; m.position.copy(p); m.position.y += .08; m.rotation.set(0, yaw, 0); S.add(m); const v = d ? V3(d.x, 0, d.z).normalize().multiplyScalar(rnd(1.8, 2.8)) : V3(); v.y = rnd(1.6, 2.4); v.x += rnd(-.5, .5); v.z += rnd(-.5, .5); this.list.push({ m, v, w: V3(rnd(-9, 9), rnd(-5, 5), rnd(-9, 9)), t: 0 }); if (this.list.length > 24) this.list.shift().m.removeFromParent();
  },
  update(dt, W) {
    const q = this._q ??= new THREE.Quaternion(), a = this._a ??= V3(); for (const h of this.list) { if (h.t > 90) continue; h.t += dt; const p = h.m.position, l = h.v.length() * dt; h.v.y -= 9.81 * dt; const d = a.copy(h.v).normalize(), c = Math.hypot(h.v.x, h.v.z) > .2 && W.ray(p, d, l + .1); if (c && !c.ground && Math.abs(c.n.y) < .6) h.v.addScaledVector(c.n, -1.4 * h.v.dot(c.n)).multiplyScalar(.6); p.addScaledVector(h.v, dt); const w = h.w.length(); if (w > .01) h.m.quaternion.premultiply(q.setFromAxisAngle(a.copy(h.w).divideScalar(w), w * dt));
      let lo = -.1; if (ASSETS.ok) { lo = 9; for (const v of helmPts()) lo = Math.min(lo, a.copy(v).applyQuaternion(h.m.quaternion).y); }
      const f = W.floor(p.x, p.z, p.y, .05, .2), y = f.y - lo; if (h.gr) { /* уже на земле: качнулся и лёг на край или на макушку */ const u = a.set(0, 1, 0).applyQuaternion(h.m.quaternion), up = u.y > -.15 ? 1 : -1, t = this._t ??= V3(); t.set(u.x, 0, u.z); if (t.lengthSq() < 1e-6) t.set(1, 0, 0); t.normalize().multiplyScalar(up > 0 ? .05 : .3); t.y = up; h.m.quaternion.premultiply(q.setFromUnitVectors(u, t.normalize()).slerp(this._i ??= new THREE.Quaternion(), Math.exp(-7 * dt))); }
      if (p.y < y) { p.y = y; if (h.v.y < -.8) SND.hit(p, 'metal'); h.v.set(h.v.x * .55, Math.abs(h.v.y) * .3, h.v.z * .55); h.w.multiplyScalar(h.gr ? .8 : .5); if (h.v.length() < .5) { h.gr ??= h.t; h.v.multiplyScalar(.7); if (h.t - h.gr > 1.1) h.t = 99; } } }
  },
};
