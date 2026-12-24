'use strict';
/* Карты дуэли. Каждая симметрична: всё ставится парами с поворотом на 180° вокруг центра. x, z — половины размера, h — рельеф внутри. */
const DMAPS = {
  yard: { n: 'Дворик', x: 26, z: 19, d: 'Двор с домом посередине', build: W => buildDuel(W) },
  house: { n: 'Общежитие', x: 20, z: 14, d: 'Тесное здание: комнаты, коридоры, два этажа', build: W => buildHostel(W) },
  site: { n: 'Стройка', x: 26, z: 19, d: 'Недостроенный дом: лестницы, открытые этажи, крыша', build: W => buildSite(W) },
  wood: { n: 'Лес', x: 34, z: 27, d: 'Деревья, овраги, камни и сторожка', build: W => buildWood(W), h: woodH, green: 1 },
};
const duelMap = m => typeof m === 'string' && Object.hasOwn(DMAPS, m) ? m : 'yard';
const twoWay = f => { f(1, 0); f(-1, Math.PI); };

/* перекрытие с проёмами: [x0, x1, z0, z1] */
function slab(s, m, x0, x1, z0, z1, y, th, holes, o) {
  const X = [...new Set([x0, x1, ...holes.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b), Z = [...new Set([z0, z1, ...holes.flatMap(h => [h[2], h[3]])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < X.length; i++) { const cx = (X[i] + X[i + 1]) / 2; let st = null; for (let j = 0; j < Z.length; j++) { const cz = j + 1 < Z.length ? (Z[j] + Z[j + 1]) / 2 : 1e9, open = j + 1 >= Z.length || holes.some(h => cx > h[0] && cx < h[1] && cz > h[2] && cz < h[3]); if (!open) st ??= Z[j]; else if (st !== null) { s.box(m, cx, y, (st + Z[j]) / 2, X[i + 1] - X[i], th, Z[j] - st, o); st = null; } } }
}
const turn = h => [-h[1], -h[0], -h[3], -h[2]];
function logAt(W, x, z, yaw, L = 5, r = .34) { const g = new THREE.CylinderGeometry(r * .9, r * 1.05, L, 12).toNonIndexed(); g.rotateZ(Math.PI / 2); worldUV(g, 0, 0, .8); tint(g, 0xffffff, W.rng); g.rotateY(yaw); const h = W.h(x, z); g.translate(x, h + r * .8, z); W.addGeo('bark', g); W.collider(x, h + r * .75, z, L / 2, r, r * .85, yaw, 'wood'); }

/* ---- Общежитие: коридор через всё здание, комнаты по обе стороны, лестницы в противоположных углах ---- */
function buildHostel(W) {
  const D = DMAPS.house, Q = Math.PI / 2, hw = 13, hd = 7, H = 2.9, F = 3.12, y0 = .15, li = (c, k) => new THREE.Color(c).multiplyScalar(k), out = li(0xd6c6a4, 1.6), wn = { noshadow: 1, far: 40 };
  fence(W, -D.x, -D.z, D.x, -D.z); fence(W, D.x, -D.z, D.x, D.z); fence(W, D.x, D.z, -D.x, D.z); fence(W, -D.x, D.z, -D.x, -D.z);
  const c = new Site(W, 0, 0, 0, 0), st = [-12.84, -11.46, 2.75, 5.82], br = [4.6, 6.3, 3.3, 5];
  c.box('concrete', 0, -.6, 0, hw * 2 + .4, .75, hd * 2 + .4);
  slab(c, 'concrete', -hw + .02, hw - .02, -hd + .02, hd - .02, y0 + H, .22, [st, turn(st), br, turn(br)], { col: 0xd8d4c8 });
  c.box('concrete', 0, y0 + F + H, 0, hw * 2 + .1, .2, hd * 2 + .1);
  for (let f = 0; f < 2; f++) { const y = y0 + f * F, col = f ? [1.02, 1.1, 1.18] : [1.2, 1.12, .98]; const o = { solid: false, col: new THREE.Color(...col) }; if (f) slab(c, 'wood', -hw + .3, hw - .3, -hd + .3, hd - .3, y - .02, .035, [st, turn(st), br, turn(br)], o); else c.box('wood', 0, y - .02, 0, hw * 2 - .5, .04, hd * 2 - .5, o); }
  twoWay((k, r) => {
    const s = new Site(W, 0, 0, r, 0), q = mkRng(k > 0 ? 71 : 72);
    for (let f = 0; f < 2; f++) {
      const y = y0 + f * F, WH = f ? H : F, pl = li(f ? 0xc3cfc8 : 0xdcd2b4, 1.7), lo = li(f ? 0x7d9c94 : 0x93a878, 1.5);
      s.wall('plaster', 'x', hd, -hw, hw, y, WH, .3, [win(-10.4, 1.1, 1.2, 2.2), win(-6.3, 1.7), win(-1.9, 1.5), f ? win(1.4, 1.1) : door(1.5, 1.25), win(5.4, 1.7), win(10.6, 1.5)], { col: out, phys: 'brick' });
      s.wall('plaster', 'z', -hw, -hd + .15, hd - .15, y, WH, .3, [win(-4.2, 1.5), f ? win(0, 1.3) : door(0, 1.4)], { col: out, phys: 'brick' });
      const doors = [{ p: -10.1, w: 1.7, y0: 0, y1: 2.35 }, door(-6.1, 1.2), door(-.8, 1.2), door(f ? 4.0 : 6.9, 1.2), door(10.4, 1.2)];
      s.wall('plaster', 'x', 1.16, -hw + .15, hw - .15, y, H, .12, doors, { col: pl }); /* крашеная панель вдоль коридора */ s.wall('plaster', 'x', 1.085, -hw + .15, hw - .15, y, 1.25, .012, doors.map(d => ({ ...d, y1: 1.25, raw: 1 })), { col: lo, solid: false });
      s.wall('plaster', 'z', -9, 1.22, hd - .15, y, H, .12, [], { col: pl }); s.wall('plaster', 'z', -3.5, 1.22, hd - .15, y, H, .12, f ? [] : [door(5.7, 1.2)], { col: pl }); s.wall('plaster', 'z', 2.5, 1.22, hd - .15, y, H, .12, f ? [door(2.4, 1.2)] : [], { col: pl }); s.wall('plaster', 'z', 8, 1.22, hd - .15, y, H, .12, f ? [door(5.6, 1.2)] : [{ p: 3.6, w: 1.7, y0: 0, y1: 1.95, raw: 1 }], { col: pl });
      // мебель
      const bed = (x, z, a) => s.prop('bed', x, y, z, a, [1, .9, 1], { b: [1.95, .5, .85], fc: 0x8d8a78, phys: 'sand', col: 0xb0a288 }), cab = (x, z, a) => s.prop('cab', x, y, z, a, [1.05, 1.3, 1], { b: [1.26, 1.54, .62], fc: 0x8a6a50 }), junk = (x, z) => { s.prop('bag', x, y, z, q() * 6, .9 + q() * .2, wn); if (q() < .6) s.prop('box', x + .45, y, z + .1, q() * 3, .95, wn); };
      bed(-8.4, 5.6, Q); bed(-4.15, f ? 5.6 : 3.4, Q); cab(-8.55, 2.4, Q); s.prop('chair', -5.9, y, 5.8, 2.4, 1, { col: 0xa8957a }); junk(-4.2, 1.7);
      if (f) { bed(-2.85, 4.6, Q); bed(1.85, 5.2, Q); s.prop('table', -.3, y, 6.2, 0, [.9, 1.09, .85], { col: 0xb09a7c, b: [1.5, .76, .7], fc: 0xa08060 }); s.prop('chair', -.4, y, 5.4, .3, 1, { col: 0xa8957a }); s.prop('tv', 0, y + .77, 6.3, 3.3, .85, wn); }
      else { s.prop('table', -2.0, y, 4.2, Q, [1, 1.09, 1], { col: 0xb09a7c, b: [1.66, .76, .82], fc: 0xa08060 }); s.prop('chair', -1.1, y, 4.5, 1.7, 1, { col: 0xa8957a }); s.prop('chair', -2.9, y, 3.7, -1.4, 1, { col: 0xa8957a }); s.prop('stove', 2.0, y, 3.4, -Q, 1, { b: [.5, .86, .64], fc: 0xdddddd, phys: 'container' }); s.prop('bucket', 2.0, y, 4.1, 1, 1, wn); }
      if (f) { s.prop('rack', 7.6, y, 2.6, -Q, [1.19, .89, 1], { b: [1.3, 1.9, .5], fc: 0x8a6a50, phys: 'sheet' }); s.prop('desk', 3.3, y, 6.3, 0, [1, 1.16, 1], { b: [1.6, .73, .74], fc: 0xa08060, phys: 'container' }); s.prop('chair', 3.4, y, 5.5, .2, 1, { col: 0xa8957a }); } else { /* обломки под проломом */ for (const [x, z, a, w, h] of [[5.3, 4.1, .4, 1.3, .24], [5.9, 3.5, 1.1, .8, .34], [4.8, 4.9, 2, .9, .2], [5.6, 4.6, .9, .6, .45]]) s.box('concrete', x, y, z, w, h, .7, { yaw: a, col: 0xb8b4a8 }); s.prop('rack', 3.0, y, 5.4, Q, [1.19, .89, 1], { b: [1.3, 1.9, .5], fc: 0x8a6a50, phys: 'sheet' }); junk(3.1, 2.2); }
      cab(12.4, f ? 2.4 : 5.7, -Q); bed(9.0, 6.1, 0); s.prop(f ? 'sofa' : 'desk', 11.2, y, f ? 6.3 : 4.0, f ? Math.PI : Q, 1, f ? { b: [1.9, .45, .8], col: 0xa08c70, phys: 'sand' } : { b: [1.4, .63, .74], fc: 0xa08060, phys: 'container' });
      // коридор: опрокинутый стол и ящики, чтобы не простреливался насквозь
      if (f) { crate(W, ...s.at(-4.6, .55), .1 + r, .9, y); s.prop('box', -3.7, y, .7, .4, 1.05, wn); } else { s.box('wood', -3.1, y, .5, .07, .95, 1.1, { col: 0x9a7a55 }); s.box('wood', -2.8, y + .1, .5, .6, .06, .95, { col: 0x86684a, solid: false }); s.prop('mcrate', 7.9, y, .7, .1, 1.3, { b: [1.05, .39, .6] }); s.prop('mcrate', 7.9, y + .39, .7, .2, 1.3, { b: [1.05, .39, .6] }); }
      junk(-7.8, .6); s.box('metal', 2.2, y + .15, .98, 1.2, .55, .1, { col: 0xd8d8d0, solid: false }); s.box('metal', -6.3, y + .2, hd - .24, 1.3, .55, .1, { col: 0xd8d8d0, solid: false });
    }
    stairs(s, -12.15, 1.5, y0, F, 1.3, 3.9); s.box('wood', -11.42, y0 + F, 4.28, .06, .95, 3.06, { col: 0x8a7a66 }); s.box('wood', -12.15, y0 + F, 2.7, 1.38, .95, .06, { col: 0x8a7a66 });
    s.box('plaster', 0, y0 + F + H + .2, hd - .1, hw * 2 + .1, .55, .24, { col: out, phys: 'brick' }); s.box('plaster', -hw + .1, y0 + F + H + .2, 0, .24, .55, hd * 2 - .3, { col: out, phys: 'brick' }); s.box('concrete', -14.1, -.3, 0, 1.9, .38, 2.4); s.box('concrete', 1.5, -.3, 7.9, 1.9, .38, 1.5); s.box('sheet', -14.1, 2.65, 0, 2, .08, 2.6, { col: 0x6a7278 });
    // двор
    const p = (x, z) => [x * k, z * k]; car(W, ...p(-15.6, 10.2), 1.35 + r, k > 0 ? 0x7a2f28 : 0x3f5a6a); sandbags(W, ...p(-17, 3.4), .25 + r, 4); jersey(W, ...p(-16.6, -5.6), 1.4 + r); crate(W, ...p(-4.8, 9.6), .2 + r, 1.2); crate(W, ...p(-3.4, 9.9), .5 + r, 1); barrel(W, ...p(-5.9, 9.3), 0x5a6b40); jersey(W, ...p(6.4, 10.6), Q + .1 + r); barrel(W, ...p(12.2, 8.3), 0x8a3a28); container(W, 7.6 * k, -11.8 * k, Q + r, k > 0 ? 0x2f5a78 : 0x3f6b4a);
    for (let i = 0; i < 2; i++) W.box('sheet', (-18.9 + i * 2) * k, 0, -1.2 * k, 2, 2.2, .06, { yaw: r, col: 0x7a8a78 });
    const g = new Site(W, 0, 0, r); g.prop('can', -9.4, 0, 8.1, 0, 1, { b: [.55, .88, .5], phys: 'sheet', far: 80 }); g.prop('bag', -8.6, 0, 8, 1, 1, { far: 80 }); g.prop('tyre', 3.6, .1, 8.5, 0, 1.05, { rx: -Q, far: 80 }); g.prop('sofa', 8.6, 0, 8.2, .1, 1, { b: [1.85, .45, .78], phys: 'sand', col: 0x9c9484, far: 90 });
  });
  W.spawns = [[-18.4, 12.2], [18.4, -12.2], [-18.4, -12.2], [18.4, 12.2]]; W.exits = []; W.posts = []; W.doc = [];
}

/* ---- Стройка: монолитный каркас без стен, две лестницы на этаж, настил снаружи ---- */
function buildSite(W) {
  const D = DMAPS.site, Q = Math.PI / 2, hw = 8.2, hd = 5.2, F = 3.12, L0 = .15, con = 0xcfcbc0, L1 = L0 + F, L2 = L1 + F;
  /* забор из профлиста */
  const pan = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2.4), a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t); W.box('sheet', x, 0, z, L / n, 2.3, .06, { yaw: a, u: i * 2.4, col: i % 7 === 3 ? 0x8a9aa8 : 0x5f7f9c }); W.box('metal', lerp(x0, x1, i / n), 0, lerp(z0, z1, i / n), .08, 2.4, .1, { yaw: a, col: 0x6a6a66, solid: false }); } };
  pan(-D.x, -D.z, D.x, -D.z); pan(D.x, -D.z, D.x, D.z); pan(D.x, D.z, -D.x, D.z); pan(-D.x, D.z, -D.x, -D.z);
  const s1 = [-7.62, -6.18, -1.65, 1.92], s2 = [-5.62, -4.18, -1.65, 1.92], c = new Site(W, 0, 0, 0, 0);
  c.box('concrete', 0, -.6, 0, hw * 2 + .5, .75, hd * 2 + .5, { col: con }); slab(c, 'concrete', -hw, hw, -hd, hd, L1 - .24, .24, [s1, turn(s1)], { col: con }); slab(c, 'concrete', -hw, hw, -hd, hd, L2 - .24, .24, [s2, turn(s2)], { col: con });
  for (const x of [-7.9, -2.7, 2.7, 7.9]) for (const z of [-4.9, 0, 4.9]) { if (z === 0 && Math.abs(x) > 5) continue; for (const y of [L0, L1]) c.box('concrete', x, y, z, .42, F - .24, .42, { col: con }); for (const [a, b] of [[-.13, -.13], [.13, -.13], [-.13, .13], [.13, .13]]) c.box('rust', x + a, L2, z + b, .022, .75, .022, { solid: false }); }
  twoWay((k, r) => {
    const s = new Site(W, 0, 0, r, 0), p = (x, z) => [x * k, z * k], br = { col: 0xd9b7a2 }, gb = { col: 0xdedcd2 };
    // первый этаж
    s.wall('brick', 'x', 4.95, -7.69, -2.91, L0, F - .24, .25, [door(-5.8, 1.3), win(-3.8, 1.2)], br); s.wall('brick', 'x', 4.95, 2.91, 7.69, L0, 1.15, .25, [], br); s.wall('plaster', 'z', -2.7, .21, 4.69, L0, F - .24, .2, [door(2.6, 1.3)], gb); s.wall('brick', 'z', -7.95, 2.2, 4.69, L0, F - .24, .25, [], br); s.wall('plaster', 'x', 0, -2.49, 0, L0, F - .24, .2, [], gb); for (let i = 0; i < 2; i++) W.box('sheet', (-24.7 + i * 2.1) * k, 0, .4 * k, 2.1, 2.2, .06, { yaw: r, col: 0x5f7f9c });
    // второй этаж
    s.wall('brick', 'x', 4.95, -2.49, 2.49, L1, F - .24, .25, [win(-1, 1.4), win(1.3, 1.2)], br); s.wall('brick', 'x', 4.95, 2.91, 7.69, L1, .95, .25, [], br); s.wall('brick', 'z', -7.95, -4.69, -2.2, L1, F - .24, .25, [win(-3.5, 1.1)], br); s.wall('plaster', 'x', 3.3, 3.0, 6.4, L1, F - .24, .2, [door(4.8, 1.3)], gb); s.wall('plaster', 'z', 2.7, 2.4, 4.69, L1, 1.5, .2, [], gb);
    // крыша: начатая кладка
    s.wall('brick', 'x', 4.95, -8, -3.4, L2, .95, .25, [], br); s.wall('brick', 'x', 4.95, 0, 4.2, L2, .7, .25, [], br); s.wall('brick', 'z', -7.95, -4.8, 1.6, L2, .9, .25, [], br);
    stairs(s, -6.9, -2.4, L0, F, 1.36, 3.9); stairs(s, -4.9, -2.4, L1, F, 1.36, 3.9); for (const [x, y] of [[-6.14, L1], [-4.14, L2]]) { s.box('wood', x, y + .85, .14, .05, .12, 3.6, { col: 0xb8965e, solid: false }); s.box('wood', x, y, .14, .05, .97, 3.6, { vis: false }); for (const z of [-1.6, .14, 1.88]) s.box('wood', x, y, z, .07, .97, .07, { col: 0xb8965e, solid: false }); }
    // настил вдоль фасада: сходни с земли на второй этаж
    for (let i = 0; i < 13; i++) s.box('wood', 7.9 - i * .42, 0, 6.1, .44, (i + 1) * L1 / 13, 1.1, { col: 0xb8965e, vis: false }); { const L = 13 * .42, a = Math.atan2(L1, L), g = new THREE.BoxGeometry(Math.hypot(L, L1) + .3, .07, 1.1).toNonIndexed(); worldUV(g, 0, 0, .5); tint(g, 0xc2a06a, W.rng); g.rotateZ(-a); g.translate(8.1 - L / 2, L1 / 2 + .02, 6.1); g.rotateY(r); W.addGeo('wood', g); for (let i = 1; i < 13; i++) s.box('wood', 8.1 - i * .42, i * L1 / 13 + .02, 6.1, .05, .04, 1.05, { col: 0x8a7048, solid: false }); for (const x of [6.4, 4.8, 3.2]) for (const z of [5.65, 6.6]) s.box('metal', x, 0, z, .06, (8.1 - x) / L * L1, .06, { col: 0x9a8a50, solid: false }); }
    s.box('wood', -.6, L1 - .07, 5.95, 6.4, .07, 1.4, { col: 0xc2a06a }); for (const x of [-3.7, -1.2, 1.3, 2.5]) { s.box('metal', x, 0, 6.6, .06, L1 + 1.1, .06, { col: 0x9a8a50 }); s.box('metal', x, 0, 5.4, .06, L1 - .1, .06, { col: 0x9a8a50, solid: false }); } s.box('metal', -.6, L1 + 1, 6.6, 6.2, .05, .05, { col: 0x9a8a50, solid: false }); s.box('metal', -.6, L1 + .5, 6.6, 6.2, .05, .05, { col: 0x9a8a50, solid: false });
    // материалы внутри и вокруг
    const pal = (x, z, a, n, y = 0) => { const [X, Z] = s.at(x, z), t = new Site(W, X, Z, r + a, y); t.box('wood', 0, 0, 0, 1.2, .14, 1, { col: 0xa88a5c }); t.box('brick', 0, .14, 0, 1.08, .3 * n, .9, { col: 0xe0bfa8 }); };
    pal(-4.4, 2.9, .1, 3, L0); pal(1.3, 1.5, .3, 3, L1); pal(1.2, -2.6, .1, 2, L2); pal(-1.2, 2.2, .2, 3, L2); pal(-12.4, 3.1, .1, 4); pal(-12.5, 4.6, 0, 3); pal(-10.9, -6.2, .7, 4); pal(3.6, 9.4, .2, 4);
    container(W, ...p(-20.6, -8), r + .05, k > 0 ? 0xa07a30 : 0x2f5a78); container(W, ...p(-14, 14.6), Q + r, k > 0 ? 0x70757a : 0x8a3b2a, 0, true); jersey(W, ...p(-17.2, 4.4), .2 + r); jersey(W, ...p(-8.6, 10.6), Q + r); jersey(W, ...p(-5.6, 10.8), Q + .15 + r); sandbags(W, ...p(-19.6, 9.4), Q + r, 5); crate(W, ...p(-15.4, -2.4), .3 + r, 1.3); crate(W, ...p(-15.2, -3.8), .1 + r, 1.1); barrel(W, ...p(-11.2, 7.6), 0x3d5a70); barrel(W, ...p(-10.6, 8.1), 0x8a8a80); car(W, ...p(17.4, 12.6), 1.2 + r, 0x55603f);
    /* бетонные трубы, куча песка, арматура */
    for (const [x, z] of [[-1.5, 12.2], [.2, 12.4]]) { const [X, Z] = p(x, z), g = new THREE.CylinderGeometry(.72, .72, 3, 20, 1, true), g2 = new THREE.CylinderGeometry(.58, .58, 3, 20, 1, true), rg = new THREE.RingGeometry(.58, .72, 20); g2.scale(-1, 1, 1); for (const e of [g, g2]) { const t = e.toNonIndexed(); if (e === g2) t.computeVertexNormals(); t.rotateX(Q); worldUV(t, 0, 0, .4); tint(t, con, W.rng); t.rotateY(.12 + r); t.translate(X, .7, Z); W.addGeo('concrete', t); } for (const q of [0, 1]) { const t = rg.toNonIndexed(); if (q) t.rotateY(Math.PI); t.translate(0, 0, q ? -1.5 : 1.5); worldUV(t, 0, 0, .4); tint(t, con, W.rng); t.rotateY(.12 + r); t.translate(X, .7, Z); W.addGeo('concrete', t); } for (const [dx, y, h] of [[-.65, .3, .8], [.65, .3, .8]]) { const [a, b] = new Site(W, X, Z, .12 + r, 0).at(dx, 0); W.collider(a, .7, b, .07, .5, 1.5, .12 + r, 'concrete'); } W.collider(X, 1.35, Z, .5, .07, 1.5, .12 + r, 'concrete'); }
    { const [X, Z] = p(10.6, 7.2), g = new THREE.ConeGeometry(2.5, 1.45, 22, 5).toNonIndexed(), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), m = 1 + (vnoise(x * 1.3 + 9, z * 1.3 + 9, 64, 7) - .5) * .35; P.setXYZ(i, x * m, y > .6 ? .56 : y, z * m); } g.computeVertexNormals(); worldUV(g, 0, 0, .5); tint(g, 0xd8bd8a, W.rng); g.rotateY(r); g.translate(X, .7, Z); W.addGeo('sand', g); for (const [e, h] of [[2, .3], [1.5, .6], [1, .9], [.55, 1.2]]) W.collider(X, h / 2, Z, e, h / 2, e, .4 + r, 'sand'); }
    for (let i = 0; i < 9; i++) s.box('rust', -9.6 + (i % 5) * .07, .02 + (i / 5 | 0) * .05, 12.8, .035, .035, 5.5, { solid: false, yaw: (i - 4) * .004 }); s.prop('bucket', -3.6, L0, 1.2, 1, 1); s.prop('bucket', 3.4, L1, 3.6, 2, 1); s.prop('wcrate', 5.8, L0, 3.9, .3, 1.1, { b: [.9, .6, .6] }); s.prop('mcrate', -1.2, L1, 3.6, .2, 1.3, { b: [1.05, .39, .6] }); s.prop('tyre', 13.4, .1, 3.4, 0, 1.05, { rx: -Q, far: 90 });
  });
  /* башенный кран за забором */
  { const X = -31, Z = 20, y = W.h(X, Z), m = (x, yy, z, w, h, d, o = {}) => W.box('metal', X + x, y + yy, Z + z, w, h, d, { col: 0xd0a030, solid: false, ...o }); for (const a of [-.8, .8]) for (const b of [-.8, .8]) m(a, 0, b, .14, 27, .14); for (let i = 0; i < 18; i++) { m(0, i * 1.5, .8, 1.6, .07, .07); m(0, i * 1.5, -.8, 1.6, .07, .07); m(.8, i * 1.5, 0, .07, .07, 1.6); m(-.8, i * 1.5, 0, .07, .07, 1.6); } m(9, 26, 0, 32, .12, .12); m(9, 27.2, .5, 32, .1, .1); m(9, 27.2, -.5, 32, .1, .1); for (let i = 0; i < 22; i++) m(-6 + i * 1.45, 26.1, 0, .06, 1.1, .8); m(-5.5, 24.6, 0, 2.2, 1.6, 1.2, { col: 0x9a978c }); m(1.4, 24.4, 0, 1.2, 1.7, 1.2, { col: 0xe0e0d8 }); m(20, 14, 0, .04, 12, .04, { col: 0x222222 }); W.collider(X, y + 4, Z, .9, 4, .9, 0, 'metal'); }
  W.spawns = [[-24, 15.6], [24, -15.6], [-23.6, -16], [23.6, 16]]; W.exits = []; W.posts = []; W.doc = [];
}

/* ---- Лес: овраги, поваленные стволы, сторожка в центре ---- */
const WOOD_D = [[-23, -7, -10, -13], [-10, -13, -3, -9.5], [-17, 9, -7, 15]];
function woodH(x, z) {
  const f = (a, b) => (fbm(a / 270 + .5, b / 270 + .5, 15, 4, 207) - .5), r = Math.hypot(x, z); let y = (f(x, z) + f(-x, -z)) * 5.2 * smooth(4.5, 11, r);
  let d = 1e9; for (const s of WOOD_D) for (const k of [1, -1]) { const ax = s[0] * k, az = s[1] * k, bx = s[2] * k - ax, bz = s[3] * k - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)); d = Math.min(d, Math.hypot(x - ax - bx * t, z - az - bz * t)); }
  return y - 1.15 * smooth(2.3, .6, d) + .22 * smooth(1.8, 2.7, d) * smooth(4.2, 2.7, d);
}
function buildWood(W) {
  const D = DMAPS.wood, Q = Math.PI / 2, R = mkRng(515), T = W.plant = [], used = [];
  W.zones.push({ x: 0, z: 0, w: 3.4, d: 2.8, k: .9 });
  /* сторожка */
  { const s = new Site(W, 0, 0, 0, W.h(0, 0)), hw = 3, hd = 2.4, H = 2.35, y = .14, col = new THREE.Color(0xc09a6a).multiplyScalar(2.1), o = { col }; s.box('concrete', 0, -.5, 0, hw * 2 + .2, .6, hd * 2 + .2); s.box('wood', 0, .1, 0, hw * 2, .04, hd * 2, { col: 0xa88a60, solid: false }); s.wall('wood', 'x', -hd, -hw, hw, y, H, .2, [door(-1.6, 1.1, 2), win(1.2, 1.1, 1, 1.75)], o); s.wall('wood', 'x', hd, -hw, hw, y, H, .2, [win(-1.2, 1.1, 1, 1.75), door(1.6, 1.1, 2)], o); s.wall('wood', 'z', -hw, -hd + .1, hd - .1, y, H, .2, [win(0, 1, 1, 1.75)], o); s.wall('wood', 'z', hw, -hd + .1, hd - .1, y, H, .2, [win(0, 1, 1, 1.75)], o);
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 9; i++) s.box('wood', a * (hw + .12), y + i * .26, b * hd, .24, .22, .22, { col, solid: false });
    const rh = 1.25, L = Math.hypot(hd + .55, rh), a = Math.atan2(rh, hd + .55), ty = y + H; for (const q of [-1, 1]) { const g = new THREE.BoxGeometry(hw * 2 + .9, .07, L).toNonIndexed(); worldUV(g, 0, 0, .5); tint(g, 0x6d6a60, W.rng); g.rotateX(q * a); g.translate(0, s.y + ty + rh / 2, q * (hd + .55) / 2); W.addGeo('sheet', g); const sh = new THREE.Shape([new THREE.Vector2(-hd, 0), new THREE.Vector2(hd, 0), new THREE.Vector2(0, rh * hd / (hd + .55))]), e = new THREE.ExtrudeGeometry(sh, { depth: .16, bevelEnabled: false }).toNonIndexed(); e.deleteAttribute('uv'); e.computeVertexNormals(); worldUV(e, 0, 0, .5); tint(e, col, W.rng); e.rotateY(Q); e.translate(q * (hw - .08) - .08, s.y + ty, 0); W.addGeo('wood', e); }
    s.box('wood', 0, ty, 0, hw * 2 + .2, .1, hd * 2 + .2, { col }); s.box('metal', 0, ty + .45, 0, hw * 1.9, .1, hd, { vis: false }); twoWay((k, r) => { const q = new Site(W, 0, 0, r, s.y); q.prop('bed', -2.4, y, .9, Q, [.95, .9, .9], { b: [1.85, .5, .8], phys: 'sand', col: 0xb0a288 }); q.prop('box', -.3, y, 2.0, .4, .9); }); s.prop('stove', 0, y, 0, .3, .9, { b: [.45, .78, .58], phys: 'container', col: 0x8a8070 }); }
  const keep = (x, z, r) => used.push([x, z, r], [-x, -z, r]), ok = (x, z, r) => !used.some(u => Math.hypot(x - u[0], z - u[1]) < u[2] + r) && Math.hypot(x * 2, z * 2) > r * 2; keep(0, 0, 5); for (const p of [[-31, 22], [31, 22]]) keep(...p, 2.4);
  twoWay((k, r) => {
    const p = (x, z) => [x * k, z * k]; for (const [x, z, q] of [[-13.5, 2.5, 1.9], [-21, 13.5, 1.7], [-5.5, 8.4, 1.4], [-27.5, -14, 2], [-15.5, -20.5, 1.6], [7, 19.5, 1.8], [-24.5, 3.2, 1.2], [-27, 21.6, 1.9], [-27.2, -21.4, 1.9]]) { rock(W, ...p(x, z), q); if (k > 0) keep(x, z, q + .4); }
    rock(W, ...p(-14.6, 3.7), 1.1); rock(W, ...p(-22.4, 14.6), 1);
    for (const [x, z, a, L] of [[-9.2, -4.4, .5, 5.6], [-19, -1.6, 1.35, 4.8], [-12.5, 20, .15, 5.4], [-29, 7.4, 1.7, 5], [2.5, 12.8, .7, 5.2], [-3.5, -21.5, 2.7, 5]]) { logAt(W, ...p(x, z), a + r, L, .36); if (k > 0) for (const t of [-1.8, 0, 1.8]) keep(x + Math.cos(a) * t, z - Math.sin(a) * t, .9); }
    /* штабель брёвен */ { const [X, Z] = p(9.5, -7.6), y = W.h(X, Z), a = .25 + r; if (k > 0) keep(9.5, -7.6, 2.4); for (const [i, j] of [[-1, 0], [0, 0], [1, 0], [-.5, 1], [.5, 1], [0, 2]]) { const g = new THREE.CylinderGeometry(.27, .27, 3.6, 12).toNonIndexed(); g.rotateZ(Q); worldUV(g, i, j, .8); tint(g, 0xffffff, W.rng); g.translate(0, .25 + j * .47, i * .55); g.rotateY(a); g.translate(X, y, Z); W.addGeo('bark', g); } W.collider(X, y + .3, Z, 1.8, .42, .82, a, 'wood'); W.collider(X, y + .95, Z, 1.8, .4, .42, a, 'wood'); }
    sandbags(W, ...p(-27, -3.4), 1.3 + r, 4, 3); if (k > 0) keep(-27, -3.4, 1.8); sandbags(W, ...p(-7.4, 3.6), 1.75 + r, 4, 4); if (k > 0) keep(-7.4, 3.6, 1.6); crate(W, ...p(-4.2, 3.6), .4 + r, .9); if (k > 0) keep(-4.2, 3.6, 1); barrel(W, ...p(-3.9, -3), 0x5a6b40);
    for (const [x, z] of [[-10.5, 7.2], [-16.8, -5.2], [5.4, -13.8], [-25.5, 19]]) { const [X, Z] = p(x, z), g = new THREE.CylinderGeometry(.3, .4, .62, 12).toNonIndexed(), y = W.h(X, Z); worldUV(g, 0, 0, .8); tint(g, 0xffffff, W.rng); g.translate(X, y + .22, Z); W.addGeo('bark', g); W.collider(X, y + .2, Z, .3, .32, .3, 0, 'wood'); if (k > 0) keep(x, z, .7); }
  });
  /* деревья и кусты парами */
  for (let i = 0, n = 0; i < 900 && n < 52; i++) { const x = (R() * 2 - 1) * (D.x + 1), z = R() * (D.z + 1); if (!ok(x, z, 2.1)) continue; let dd = 9; for (const s of WOOD_D) for (const k of [1, -1]) { const ax = s[0] * k, az = s[1] * k, bx = s[2] * k - ax, bz = s[3] * k - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)); dd = Math.min(dd, Math.hypot(x - ax - bx * t, z - az - bz * t)); } if (dd < 1.4) continue; const pn = fbm(x / 270 + .5, z / 270 + .5, 9, 2, 231) > .5, sc = .8 + R() * .55, a = R() * 6.28; T.push([x, z, pn, sc, a], [-x, -z, pn, sc, a + Math.PI]); keep(x, z, 1.1); n++; }
  for (let i = 0, n = 0; i < 900 && n < 34; i++) { const x = (R() * 2 - 1) * D.x, z = R() * D.z; if (!ok(x, z, .5)) continue; const sc = .2 + R() * .1, a = R() * 6.28; T.push([x, z, false, sc, a, 1], [-x, -z, false, sc, a + Math.PI, 1]); keep(x, z, .6); n++; }
  /* граница: столбы с проволокой */
  { const P = [], pts = [], X = D.x + .3, Z = D.z + .3, side = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 4); for (let i = 0; i < n; i++) pts.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n)]); }; side(-X, -Z, X, -Z); side(X, -Z, X, Z); side(X, Z, -X, Z); side(-X, Z, -X, -Z); pts.forEach(([x, z], i) => { const y = W.h(x, z), [a, b] = pts[(i + 1) % pts.length], c = W.h(a, b); W.box('wood', x, y - .3, z, .1, 1.7, .1, { col: 0x8a7458, solid: false }); for (const h of [.4, .8, 1.25]) P.push(x, y + h, z, a, c + h, b); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); W.scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3a3c3e }))); }
  W.spawns = [[-31, 22], [31, -22], [-31, -22], [31, 22]]; W.exits = []; W.posts = []; W.doc = [];
}
