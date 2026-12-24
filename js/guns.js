'use strict';
/* Сборка моделей оружия из модулей. Система координат: ствол вдоль -Z, ось канала y=0, f = -z (вперёд). */
class Parts {
  constructor(scale = 14) { this.m = new Map(); this.s = scale; }
  add(g, mat, col) {
    if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), s = this.s;
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v; if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); } else if (ay >= az) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); } uv[i * 2] = u * s; uv[i * 2 + 1] = v * s; }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', p); o.setAttribute('normal', n); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (mat.vertexColors) { const c = new THREE.Color(col ?? 0xffffff), a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } o.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(o); return this;
  }
  raw(g, mat) { if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this; } // со своей развёрткой
  build(parent = new THREE.Group()) { for (const [mat, gs] of this.m) { const me = new THREE.Mesh(mergeGeometries(gs), mat); me.castShadow = me.receiveShadow = true; parent.add(me); } return parent; }
}
const Geo = {
  box(w, h, l, x, y, f, rx = 0, r = .0012) { const g = Math.min(w, h, l) > r * 2.5 ? new RoundedBoxGeometry(w, h, l, 1, r) : new THREE.BoxGeometry(w, h, l); if (rx) g.rotateX(rx); g.translate(x, y, -f); return g; },
  cyl(r, l, x, y, f, r2 = r, seg = 20) { const g = new THREE.CylinderGeometry(r2, r, l, seg); g.rotateX(-Math.PI / 2); g.translate(x, y, -f); return g; }, // f — центр; r — сзади, r2 — спереди
  cylX(r, l, x, y, f, seg = 14) { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, -f); return g; },
  cylY(r, l, x, y, f, r2 = r, seg = 14) { const g = new THREE.CylinderGeometry(r2, r, l, seg); g.translate(x, y, -f); return g; },
  /* профиль сбоку: точки [f, y] */
  prof(pts, w, x = 0, bevel = .0015, holes) { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); if (holes) for (const h of holes) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))); const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.0005, w - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(Math.PI / 2); g.translate(x, 0, 0); return g; },
  /* тело вращения вдоль ствола: точки [r, f] */
  lathe(pts, x = 0, y = 0, f = 0, seg = 28) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); g.rotateX(-Math.PI / 2); g.translate(x, y, -f); return g; },
  torus(R, r, x, y, f, arc = 6.2832) { const g = new THREE.TorusGeometry(R, r, 8, 28, arc); g.translate(x, y, -f); return g; },
};
function rail(P, mat, f0, f1, y, x = 0, ang = 0) { // планка Пикатинни
  const mk = (w, h, l, yy, f) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(0, yy, 0); if (ang) g.rotateZ(ang); g.translate(x, y, -f); return g; };
  P.add(mk(.0155, .006, f1 - f0, -.001, (f0 + f1) / 2), mat); for (let f = f0 + .004; f < f1 - .002; f += .01) P.add(mk(.0212, .0042, .0052, .0035, f), mat);
}
const curveMag = (f, y, w, len, curve, lean = 0) => { const a = [], b = [], n = 10; for (let i = 0; i <= n; i++) { const t = i / n, c = curve * t * t + lean * t, yy = y - len * t; const sl = (2 * curve * t + lean) / len; a.push([f + w / 2 + c, yy + sl * w / 2]); b.push([f - w / 2 + c, yy - sl * w / 2]); } return [...a, ...b.reverse()]; };

/* Готовая деталь из assets/guns.bin. mat — своя текстура или обычный материал, fn(x, y, f) -> [x, y, f] двигает вершины */
const rot = fn => { fn.rot = 1; return fn; }; // деталь поворачивается: нормали тоже
function part(P, name, mat, fn, keep) {
  const s = ASSETS.geo[name], g = s.toNonIndexed(); if (keep) { /* только часть треугольников: keep(y середины) */ const y = g.attributes.position.array, T = []; for (let i = 0; i < y.length; i += 9) if (keep((y[i + 1] + y[i + 4] + y[i + 7]) / 3)) T.push(i / 9); for (const k in g.attributes) { const q = g.attributes[k], n = q.itemSize * 3, o = new q.array.constructor(T.length * n); T.forEach((t, i) => o.set(q.array.subarray(t * n, t * n + n), i * n)); g.setAttribute(k, new THREE.BufferAttribute(o, q.itemSize, q.normalized)); } } const p = g.attributes.position; g.userData = {};
  if (fn?.rot) { const n = g.attributes.normal, e = 1e-4; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), f = -p.getZ(i), a = fn(x, y, f), b = fn(x + n.getX(i) * e, y + n.getY(i) * e, f - n.getZ(i) * e), u = b[0] - a[0], v = b[1] - a[1], w = a[2] - b[2], l = Math.hypot(u, v, w) || 1; n.setXYZ(i, u / l, v / l, w / l); } }
  if (fn) for (let i = 0; i < p.count; i++) { const q = fn(p.getX(i), p.getY(i), -p.getZ(i)); p.setXYZ(i, q[0], q[1], -q[2]); }
  if (mat.vertexColors || !/^t[A-Z]/.test(mat.name)) P.add(g, mat); else P.raw(g, mat); return P;
}
/* Цевьё или приклад из furn.bin: материалы записаны в деталях, tan — песочная окраска */
function kit(P, name, fn, tan) { for (const k of ASSETS.parts[name] || [name]) { const m = ASSETS.geo[k].userData.mat; part(P, k, tan && m === 'gAnod' ? MAT.gTan : MAT[m] || MAT.gPoly, fn); } }
/* Изогнутый магазин: дуга с центром (cf, cy) и радиусом R. q — во сколько раз длиннее, c — доля изгиба, kx и kf — ширина и глубина.
   Горловина (до угла a0) и пятка (после a1) не растягиваются */
const MGA = { mg_pm: { cf: .4905, cy: -.0543, R: .4892, a0: .06, a1: .3 }, mg_74: { cf: .5172, cy: .0053, R: .3745, a0: .1, a1: .54 } };
function arcMag(P, name, [, my, mf], { q = 1, c = 1, kx = 1, kf = 1, f0 = 0 } = {}) {
  const m = MGA[name.replace('60', '')], { cf, cy, R, a0, a1 } = m, R2 = R / c;
  kit(P, name, rot((x, y, f) => { const df = cf - f, dy = cy - y, t = (Math.hypot(df, dy) - R) * kf, a = Math.atan2(dy, df), b = (a < a0 ? a : a < a1 ? a0 + (a - a0) * q : a + (a1 - a0) * (q - 1)) * c; return [x * kx, cy - (R2 + t) * Math.sin(b) - my, cf - R + R2 - (R2 + t) * Math.cos(b) + f0 - mf]; }));
}
/* Цевьё ставится по переднему срезу; лишняя длина уходит в ресивер, нехватка растягивается */
const HGL = { hg_kac: [.0202, .1967], hg_dds: [.0169, .2636], hg_dd: [.0169, .3428], hg_url: [.0563, .4036] };
function slide(P, name, f0, f1, tan) { const [a, b] = HGL[name], q = Math.max(1, (f1 - f0) / (b - a)); kit(P, name, (x, y, f) => [x, y, Math.max(f0, f1 - (b - f) * q)], tan); P.add(Geo.lathe([[.009, f0 - .008], [.0205, f0 - .008], [.0215, f0 - .004], [.0215, f0 + .012], [.009, f0 + .012]]), MAT.gMetal); /* ствольная гайка */ }
/* Модуль без текстур: материалы по названиям из набора */
function modul(P, name, fn) { const T = { Black: MAT.gPoly, Black_Lighter: MAT.gAnod, Grey_Darker: MAT.gAnod, Grey_Dark: MAT.gMetal, White: MAT.gGlass }; for (let i = 0; i < 5; i++) { const g = ASSETS.geo[name + '_' + i]; if (g && T[g.userData.mat]) part(P, name + '_' + i, T[g.userData.mat] || MAT.gPoly, fn); } }

/* ---------- шейдер линз ---------- */
const RDS_T = .035;
const LENS_VS = `varying vec3 vP; varying vec3 vE; uniform mat4 invM; void main(){ vP=position; vE=(invM*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const RDS_FS = `varying vec3 vP; varying vec3 vE; uniform sampler2D ret; uniform float T; uniform vec3 tint;
void main(){ vec3 d=vP-vE; if(d.z>-1e-4) discard; vec2 a=d.xy/-d.z; vec2 uv=a/(2.*T)+.5; vec4 r=vec4(0.); if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) r=texture2D(ret,uv); r.a=min(1.,r.a*1.7); float al=.07; vec3 c=tint*al*(1.-r.a)+r.rgb*r.a*1.0; gl_FragColor=vec4(c, max(al,r.a)); }`;
const SCOPE_FS = `varying vec3 vP; varying vec3 vE; uniform sampler2D pic; uniform sampler2D ret; uniform float T; uniform float R; uniform float on;
#include <common>
void main(){ vec3 d=vP-vE; vec2 a=d.xy/max(1e-3,-d.z); vec2 uv=a/(2.*T)+.5; float rr=length(vP.xy)/R;
 vec2 q=vP.xy/R + vE.xy/R*3.2; float eye=clamp((length(vE)-.13)*9.,0.,1.); float sh=1.-smoothstep(.93-eye*.6,1.02-eye*.3,length(q)); float fld=1.-smoothstep(.965,.995,length(a)/T); float vis=sh*fld*(1.-smoothstep(.95,.99,rr))*on;
 vec2 ca=(uv-.5)*.004*dot(uv-.5,uv-.5)*4.; vec3 c=vec3(texture2D(pic,uv+ca).r,texture2D(pic,uv).g,texture2D(pic,uv-ca).b);
 gl_FragColor=vec4(c*vec3(.96,1.,.97),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 vec4 r=texture2D(ret,uv); vec3 o=mix(gl_FragColor.rgb,r.rgb,r.a)*vis; vec3 rf=normalize(vec3(vP.xy/R*.6,1.)); o+=vec3(.05,.07,.09)*(1.-on)*(.4+rf.y); gl_FragColor=vec4(o,1.); }`;

/* Рисует сетку: T — тангенс полуполя холста, M — кратность, bdc — [ [дист, мрад] ] */
function drawReticle(c, o) {
  const g = c.getContext('2d'), S = c.width, h = S / 2, px = h / (o.T / o.M * 1000), z = o.size; g.clearRect(0, 0, S, S); g.save(); g.translate(h, h);
  const rgb = parseInt(o.col.slice(1), 16), lit = o.col !== '#000000', k = o.br, mixc = v => Math.min(255, v * k + (k > .75 ? (k - .75) * 260 : 0)) | 0; const C = lit ? `rgb(${mixc(rgb >> 16)},${mixc(rgb >> 8 & 255)},${mixc(rgb & 255)})` : '#000', B = '#050505';
  const sc = o.scope, u = S / 512; const line = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w * u; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }, dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, ring = (r, w, col) => { g.strokeStyle = col; g.lineWidth = w * u; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
  const q = (sc ? 1 : 2.2) * z * u, chev = (x, y, s, w, col) => { g.strokeStyle = col; g.lineWidth = w * u; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(x - s, y + s * 1.5); g.lineTo(x, y); g.lineTo(x + s, y + s * 1.5); g.stroke(); };
  g.font = `${11 * u}px "Sofia Sans Extra Condensed",Arial Narrow,sans-serif`; g.textBaseline = 'middle';
  const post = (r0, w) => { line(-h, 0, -r0, 0, w, B); line(r0, 0, h, 0, w, B); line(0, r0, 0, h, w, B); };
  const W = sc ? 1 : 3.3;
  switch (o.type) {
    case 'dot': dot(0, 0, (sc ? 4.2 : 6) * q, C); break;
    case 'circledot': ring(30 * q, 3 * W, C); dot(0, 0, 3 * q, C); for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); line(30 * q, 0, 38 * q, 0, 3 * W, C); g.restore(); } if (sc) { post(150 * u, 4); line(-150 * u, 0, -46 * q, 0, 1.2, B); line(46 * q, 0, 150 * u, 0, 1.2, B); line(0, 46 * q, 0, 150 * u, 1.2, B); } break;
    case 'kobra': line(-24 * q, 0, -7 * q, 0, 3 * W, C); line(7 * q, 0, 24 * q, 0, 3 * W, C); line(0, 7 * q, 0, 26 * q, 3 * W, C); dot(0, 0, 2.6 * q, C); break;
    case 'cross': line(-24 * q, 0, 24 * q, 0, 2.4 * W, C); line(0, -24 * q, 0, 24 * q, 2.4 * W, C); break;
    case 'chevron': chev(0, 0, 11 * q, 3 * W, C); if (sc) { post(140 * u, 4); } break;
    case 'acog': chev(0, 0, 11 * q, 3.4, C); line(0, 24 * q, 0, h * .72, 1.4, B); line(-h, 0, -h * .55, 0, 3, B); line(h * .55, 0, h, 0, 3, B); g.fillStyle = B; for (const [d, m] of o.bdc) { const y = m * px; if (y > h * .7 || y < 20 * q) continue; const w = .5 * 1000 / d * px * .5; line(-w, y, w, y, 1.8, B); g.fillText(d / 100, w + 6 * u, y); } break;
    case 'mil': case 'tree': { line(-h, 0, h, 0, 1.15, B); line(0, -h, 0, h, 1.15, B); const stp = px < 5 * u ? 5 : 1, max = Math.min(60, h / px); for (let i = stp; i < max; i += stp) { const L = (i % 5 === 0 ? 9 : 5) * u; for (const s of [-1, 1]) { line(s * i * px, -L, s * i * px, L, 1.2, B); line(-L, s * i * px, L, s * i * px, 1.2, B); } if (i % (px > 24 * u ? 2 : 10) === 0) { g.fillStyle = B; g.fillText(i, L + 4 * u, i * px); } if (o.type === 'tree' && i > 1) for (let j = 1; j <= i * .6 + 1; j++) for (const s of [-1, 1]) dot(s * j * px, i * px, 1.3 * u, B); } if (px > 14 * u) for (let i = .5; i < max; i++) for (const s of [-1, 1]) { line(s * i * px, -3 * u, s * i * px, 3 * u, 1, B); line(-3 * u, s * i * px, 3 * u, s * i * px, 1, B); } line(-h, 0, -h * .72, 0, 4.5, B); line(h * .72, 0, h, 0, 4.5, B); line(0, h * .72, 0, h, 4.5, B); if (lit) { line(-16 * q, 0, 16 * q, 0, 1.8, C); line(0, -16 * q, 0, 16 * q, 1.8, C); } dot(0, 0, 1.8 * q, C); break; }
    case 'german': post(70 * u, 5.5); line(-70 * u, 0, 70 * u, 0, 1.2, B); line(0, -70 * u, 0, 70 * u, 1.2, B); dot(0, 0, 3 * q, C); break;
    case 'pso': chev(0, 0, 8 * q, 2.4, C); for (let i = 1; i < 4; i++) { const b = o.bdc[i + 3]; if (b) chev(0, b[1] * px, 6 * q, 2, C); } for (let i = 1; i <= 10; i++) for (const s of [-1, 1]) { const x = s * i * px; line(x, 6 * u, x, (i % 5 ? 13 : 20) * u, 1.3, C); } g.beginPath(); g.strokeStyle = B; g.lineWidth = 1.4 * u; for (let d = 200; d <= 1000; d += 20) { const x = -h * .62 + (d - 200) / 800 * h * .42, y = h * .52 - 1700 / d * px; d === 200 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); line(-h * .62, h * .52, -h * .18, h * .52, 1.4, B); g.fillStyle = B; for (const d of [2, 4, 6, 8, 10]) { const x = -h * .62 + (d - 2) / 8 * h * .42; g.fillText(d, x - 2 * u, h * .52 - 17 / d * px - 9 * u); } break;
  }
  g.restore();
}

/* ---------- прицелы ---------- */
/* Готовые модели: l, c — длина и центр крепления, lz — где стоит линза, ob, obf — радиус и место переднего стекла, mnt — на кольцах, side — своё боковое крепление */
const OPM = {
  op_t1: { l: .036, lz: .012 }, op_eo: { l: .09, lz: -.0187 }, op_okp: { l: .1, lz: .07 }, op_rmr: { l: .034, lz: .008 },
  op_acog: { l: .062, lz: -.0779, ob: .015, obf: .066 }, op_elcan: { l: .08, lz: -.065, ob: .019, obf: .064 }, op_pso: { side: 1, lz: -.165, ob: .016, obf: .17 },
  op_hi: { l: .1, mnt: 1, lz: -.161, ob: .0235, obf: .155 }, op_lpvo: { g: 'op_hi', mt: 'tNfT', l: .1, mnt: 1, lz: -.126, ob: .0145, obf: .124, fn: (x, y, f) => { const r = Math.hypot(x, y), k = f > .055 && r > .0165 ? .0165 / r : 1; return [x * k, y * k, f * .78]; } },
};
/* Возвращает { group, lens, axis (y оси), rearF } ; f0 — центр прицела на планке */
function buildOptic(m, opt, railY, f0, lod) {
  const grp = new THREE.Group(), P = new Parts(), a = MAT.gAnod, h = (opt.pistol && ASSETS.ok ? .0137 : m.h) + opt.riser * .008, y = railY + h, L = m.len, R = m.R; let lz = 0;
  const base = (w, l, top) => { P.add(Geo.box(w, .012, l, 0, railY + .005, f0), a); const hh = top - railY - .011; if (hh > .003) P.add(Geo.box(w * .55, hh, l * .7, 0, railY + .011 + hh / 2, f0), a); P.add(Geo.cylX(.005, w + .012, w * .15, railY + .006, f0), MAT.gMetal); };
  const tube = pts => P.add(Geo.lathe(pts, 0, y, f0, 56), a);
  if (ASSETS.ok) { // готовые модели: низ крепления на планке, под подъёмом — проставка
    const D = OPM[m.id], pis = opt.pistol, md = (n, fn, mt) => { for (const k of ASSETS.parts[n] || [n]) part(P, k, mt || MAT[ASSETS.geo[k].userData.mat] || a, (X, Y, F) => { const q = fn ? fn(X, Y, F) : [X, Y, F]; return [q[0], q[1] + y, q[2] + f0]; }); };
    if (D.mnt) md('mnt'); if (m.id === 'op_rmr' && !pis) md('rmr_mnt'); md(D.g || m.id, D.fn, D.mt && MAT[D.mt]); const gap = opt.riser * .008; if (gap && !D.side) { P.add(Geo.box(.0215, gap + .004, D.l, 0, railY + .001 + gap / 2, f0 + (D.c || 0), 0, .0012), a); for (const q of [-1, 1]) P.add(Geo.cylX(.0042, .004, .0118, railY + .001 + gap / 2, f0 + (D.c || 0) + q * D.l * .3), MAT.gMetal); } lz = D.lz; if (D.ob) { const og = new THREE.CircleGeometry(D.ob, 28); og.rotateY(Math.PI); og.translate(0, y, -(f0 + D.obf)); grp.add(new THREE.Mesh(og, MAT.gGlass)); }
  }
  else if (m.st === 'micro') { base(.03, .038, y - R); const o = R + .0035; tube([[R, -L / 2], [o, -L / 2], [o + .001, -L / 2 + .006], [o, -L / 2 + .009], [o, L / 2 - .009], [o + .001, L / 2 - .006], [o, L / 2], [R, L / 2], [R, -L / 2]]); P.add(Geo.cylX(.0085, .014, o + .005, y + .002, f0), a); P.add(Geo.cylX(.0065, .004, o + .013, y + .002, f0), MAT.gMetal); P.add(Geo.cylY(.006, .009, 0, y + o + .003, f0 + .004), a); }
  else if (m.st === 'holo') { base(.033, .085, railY + .014); P.add(Geo.box(.036, .018, .09, 0, railY + .02, f0), a); P.add(Geo.box(.034, .009, .03, 0, railY + .032, f0 - .028), a); const w = .043, hh = .037, fr = [[-w / 2, -.019], [-w / 2, hh / 2], [-w / 2 + .007, hh / 2 + .006], [w / 2 - .007, hh / 2 + .006], [w / 2, hh / 2], [w / 2, -.019]], inn = [[-w / 2 + .005, -.016], [w / 2 - .005, -.016], [w / 2 - .005, hh / 2 - .001], [w / 2 - .01, hh / 2 + .002], [-w / 2 + .01, hh / 2 + .002], [-w / 2 + .005, hh / 2 - .001]]; const sh = new THREE.Shape(fr.map(p => new THREE.Vector2(...p))); sh.holes.push(new THREE.Path(inn.map(p => new THREE.Vector2(...p)))); const g = new THREE.ExtrudeGeometry(sh, { depth: .036, bevelEnabled: true, bevelSize: .001, bevelThickness: .001, bevelSegments: 1 }); g.translate(0, y, -f0 - .036); P.add(g, a); for (const dx of [-.008, .008]) P.add(Geo.cyl(.004, .004, dx, railY + .03, f0 - .046), MAT.gPoly); lz = .012; }
  else if (m.st === 'open') { base(.03, .055, y - R - .002); P.add(Geo.box(.032, .02, .058, 0, y - R - .008, f0), a); P.add(Geo.torus(R + .0015, .0022, 0, y, f0 + .02), a); P.add(Geo.box(.004, .012, .02, R + .003, y - .013, f0 + .012), a); P.add(Geo.box(.004, .012, .02, -R - .003, y - .013, f0 + .012), a); lz = .02; }
  else if (m.st === 'rmr') { P.add(Geo.box(.027, .009, .045, 0, railY + .0045, f0), a); const w = .029, sh = new THREE.Shape(); sh.moveTo(-w / 2, -.013); sh.lineTo(-w / 2, .008); sh.lineTo(-.009, .0145); sh.lineTo(.009, .0145); sh.lineTo(w / 2, .008); sh.lineTo(w / 2, -.013); const ho = new THREE.Path(); ho.moveTo(-.0115, -.0095); ho.lineTo(.0115, -.0095); ho.lineTo(.0115, .006); ho.lineTo(.0075, .0115); ho.lineTo(-.0075, .0115); ho.lineTo(-.0115, .006); sh.holes.push(ho); const g = new THREE.ExtrudeGeometry(sh, { depth: .009, bevelEnabled: true, bevelSize: .0008, bevelThickness: .0008, bevelSegments: 1 }); g.translate(0, y, -f0 - .016); P.add(g, a); lz = .011; }
  else { // оптика: труба по профилю
    const o = R + .004, e = -L / 2, F = L / 2;
    if (m.st === 'tube') { const ob = m.obj + .003; base(.03, L * .42, y - .0135); for (const d of [-1, 1]) P.add(Geo.lathe([[.0135, -.009], [.0185, -.009], [.0185, .009], [.0135, .009]], 0, y, f0 + d * L * .17), a); tube([[R, e + .012], [R, e], [o, e], [o, e + .035], [o - .001, e + .038], [o + .001, e + .044], [o + .001, e + .058], [.0135, e + .072], [.0135, F - .075], [ob, F - .035], [ob, F], [ob - .003, F], [ob - .003, F - .012]]); for (let i = 0; i < 12; i++) { const t = i / 12 * 6.283; const g = new THREE.BoxGeometry(.002, .002, .012); g.translate(0, o + .0018, 0); g.rotateZ(t); g.translate(0, y, -(f0 + e + .051)); P.add(g, a); } P.add(Geo.box(.004, .011, .006, o * .7, y + o * .7, f0 + e + .051, 0), a); }
    else if (m.st === 'acog') { base(.026, .075, y - R - .004); tube([[R, e + .012], [R, e], [o, e], [o + .001, e + .02], [.0155, e + .045], [.0155, F - .06], [.0225, F - .035], [.0225, F], [.019, F], [.019, F - .012]]); P.add(Geo.box(.024, .02, .07, 0, y - .012, f0 - .004), a); P.add(Geo.cyl(.0032, .065, 0, y + .019, f0 + .012), MAT.laser); }
    else { base(.034, .1, y - R - .002); tube([[R, e + .012], [R, e], [o, e], [o + .001, e + .024], [.018, e + .04], [.018, F - .05], [.0245, F - .03], [.0245, F], [.021, F], [.021, F - .012]]); P.add(Geo.box(.036, .034, .06, 0, y - .002, f0 - .005), a); P.add(Geo.box(.05, .006, .012, 0, y - .012, f0 + .012), MAT.gMetal); }
    P.add(Geo.cylY(.0095, .016, 0, y + .021, f0 + .002), a); P.add(Geo.cylY(.011, .008, 0, y + .032, f0 + .002), a); P.add(Geo.cylX(.0095, .018, .022, y, f0 + .002), a); P.add(Geo.cylX(.011, .007, .034, y, f0 + .002), a); if (m.id === 'op_hi') P.add(Geo.cylX(.012, .016, -.022, y, f0 + .002), a);
    const og = new THREE.CircleGeometry((m.st === 'tube' ? m.obj : .019), 28); og.rotateY(Math.PI); og.translate(0, y, -(f0 + F - .01)); const om = new THREE.Mesh(og, MAT.gGlass); grp.add(om); lz = e + .004;
  }
  P.build(grp); let lens = null;
  if (!lod) {
    const cv = document.createElement('canvas'); cv.width = cv.height = m.kind === 'scope' ? 1024 : 512; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = 4;
    let geo; if (m.st === 'holo') { geo = ASSETS.ok ? new THREE.PlaneGeometry(.0405, .0312) : new THREE.PlaneGeometry(.035, .036); } else if (m.st === 'rmr') { geo = new THREE.PlaneGeometry(.024, .0215); geo.translate(0, .0008, 0); } else geo = new THREE.CircleGeometry(R + .0004, 40);
    const U = { invM: { value: new THREE.Matrix4() }, ret: { value: tx }, T: { value: m.kind === 'scope' ? m.T : RDS_T }, R: { value: R }, on: { value: 0 }, pic: { value: null }, tint: { value: new THREE.Color(m.st === 'open' ? 0x6a5a90 : 0x406a80) } };
    const mt = m.kind === 'scope' ? new THREE.ShaderMaterial({ vertexShader: LENS_VS, fragmentShader: SCOPE_FS, uniforms: U }) : new THREE.ShaderMaterial({ vertexShader: LENS_VS, fragmentShader: RDS_FS, uniforms: U, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false, side: THREE.DoubleSide });
    lens = new THREE.Mesh(geo, mt); lens.position.set(0, y, -(f0 + lz)); lens.renderOrder = 5; lens.onBeforeRender = () => { U.invM.value.copy(lens.matrixWorld).invert(); mt.uniformsNeedUpdate = true; }; lens.userData = { canvas: cv, tex: tx }; grp.add(lens);
  }
  return { group: grp, lens, axis: y, rearF: f0 - L / 2 };
}

/* ---------- оружие целиком ---------- */
const LAMP = .026;
const MZM = { mz_sup: [.163, .0115], mz_supk: [.125, .0115], mz_brake: [.09, .0105], mz_ak: [.068, .0105], mz_comp: [.057, .0105] }; // длина и радиус посадки
/* Дробовик, СВ-98 и ПКП: цельные модели из lguns.bin, подвижные части отдельно. Размеры в метрах от канала ствола */
const HEAVY = {
  pump({ g, root, P, PB, PM, PT, iron, ok }) {
    const t = MAT.tR870, F = g.fore = new THREE.Group(), PF = new Parts(), me = MAT.gMetal, po = MAT.gPoly, an = MAT.gAnod; root.add(F); g.tube = 1; g.magPos = [0, -.05, .15]; g.boltTravel = .078; g.foreTravel = .098;
    if (ok) { part(P, 'r8_body', t); part(PB, 'r8_bolt', t); part(PF, 'r8_fore', t); part(PT, 'r8_trig', t); part(PM, 'shell', MAT.tShell); }
    else { P.add(Geo.box(.032, .058, .2, 0, -.013, .14, 0, .006), me); P.add(Geo.cyl(.0115, .46, 0, 0, .468), me); P.add(Geo.cyl(.0125, .45, 0, -.03, .45), me); P.add(Geo.prof([[.04, .01], [-.25, -.045], [-.28, -.16], [-.24, -.16], [.0, -.055], [.04, -.045]], .036, 0, .006), po); P.add(Geo.prof([[.05, -.05], [.01, -.05], [-.01, -.15], [.025, -.155]], .03, 0, .005), po); PF.add(Geo.box(.04, .044, .17, 0, -.03, .425, 0, .01), po); PM.add(Geo.cyl(.0105, .06, 0, 0, 0), MAT.gBrass); }
    PF.build(F); if (!iron) rail(P, an, .1, .232, .0232); g.surf = [.0135, -.03, -.045, .012]; g.ej = { x: .02, f: .19 };
    return { railY: .0262, muzzleF: .698, optF: .15, axis: .0252, eyeF: -.1, hgF0: .34, hgF1: .6, hgR: .054, gripC: [0, -.088, .022], gripTilt: -.3, leftC: [0, 0, .43] };
  },
  bolt({ g, P, PB, PM, PT, ok }) {
    const t = MAT.tSv98, me = MAT.gMetal, po = MAT.gPoly; g.magPos = [0, -.06, .16]; g.boltTravel = .092; g.knob = [.03, -.034, .068]; const mv = (x, y, f) => [x, y - g.magPos[1], f - g.magPos[2]];
    if (ok) { part(P, 'sv_body', t); part(PB, 'sv_bolt', t); part(PT, 'sv_trig', t); part(PM, 'sv_mag', t, mv); }
    else { P.add(Geo.prof([[.5, -.01], [.5, -.055], [.12, -.065], [.0, -.06], [-.01, -.14], [-.05, -.14], [-.07, -.08], [-.28, -.12], [-.29, -.02], [-.02, -.02]], .034, 0, .005), po); P.add(Geo.cyl(.0095, .64, 0, 0, .56), me); PB.add(Geo.cyl(.008, .11, 0, 0, .11), me); PB.add(Geo.cylX(.005, .034, .018, -.02, .068), me); PM.add(Geo.box(.022, .07, .1, 0, -.02, 0), me); }
    rail(P, MAT.gAnod, .035, .255, .0142); g.surf = [.0175, -.03, -.0595, .01]; g.ej = { x: .02, f: .15 };
    return { railY: .0172, muzzleF: .882, optF: .15, axis: .055, eyeF: -.075, hgF0: .25, hgF1: .5, hgR: .056, gripC: [0, -.098, .02], gripTilt: -.18, leftC: [0, 0, .36] };
  },
  pk({ g, root, P, PM, PT, iron, ok }) {
    const t = MAT.tPkp, me = MAT.gMetal, po = MAT.gPoly; if (t) t.side = THREE.DoubleSide; /* изнанка открытой крышки */ const C = g.cover = new THREE.Group(), B = g.bip = new THREE.Group(), PC = new Parts(), PL = new Parts(), bp = [-.014, .78]; root.add(C, B); g.magPos = [0, -.07, .224]; g.boltTravel = 0; g.coverP = [.014, .278]; const mv = (x, y, f) => [x, y - g.magPos[1], f - g.magPos[2]], lg = (x, y, f) => [x, y - bp[0], f - bp[1]];
    if (ok) { part(P, 'pk_body', t); part(PC, 'pk_cover', t); part(PT, 'pk_trig', t); part(PM, 'pk_mag', t, mv); part(PL, 'pk_bip', t, lg); }
    else { P.add(Geo.box(.042, .062, .35, 0, -.015, .14, 0, .004), me); PC.add(Geo.box(.04, .03, .28, 0, .032, .14, 0, .004), me); P.add(Geo.cyl(.0145, .52, 0, 0, .57), me); P.add(Geo.cyl(.0135, .28, 0, -.03, .46), me); P.add(Geo.prof([[-.03, .01], [-.31, .01], [-.31, -.11], [-.14, -.1], [-.09, -.045], [-.03, -.045]], .034, 0, .005), po); P.add(Geo.prof([[.04, -.045], [.005, -.045], [-.02, -.145], [.012, -.148]], .03, 0, .005), po); PM.add(Geo.box(.2, .12, .08, 0, -.06, 0, 0, .005), MAT.gTan); for (const s of [-1, 1]) PL.add(Geo.cylY(.006, .24, s * .05, -.12, 0), me); }
    B.position.set(0, bp[0], -bp[1]); g.bipA = -1.5; PL.build(B); if (!iron) rail(PC, MAT.gAnod, .12, .262, .0535); PC.build(C); g.surf = [.0165, 0, -.043, .016]; g.ej = { x: -.03, f: .17, s: -1 };
    return { railY: .0565, muzzleF: .806, optF: .185, axis: .0585, eyeF: -.075, hgF0: .34, hgF1: .57, hgR: .032, gripC: [0, -.083, .012], gripTilt: -.3, leftC: [0, 0, .42] };
  },
};
/* крышка пулемёта открывается вперёд вокруг оси у ствола: k от 0 до 1 */
function setCover(g, k) { const C = g.cover; if (!C || C.k === k) return; C.k = k; const a = -1 * k, [y, f] = g.coverP; C.rotation.x = a; C.position.set(0, y - (y * Math.cos(a) + f * Math.sin(a)), -f - (y * Math.sin(a) - f * Math.cos(a))); }
/* ручная перезарядка: k — ход помпы или затвора, up — подъём рукоятки, h — рука на рукоятке */
function cycPose(u, pump, o) { if (pump) { o.k = smooth(.2, .44, u) * (1 - smooth(.52, .76, u)); o.up = o.h = 0; } else { o.up = smooth(.15, .27, u) * (1 - smooth(.72, .82, u)); o.k = smooth(.28, .45, u) * (1 - smooth(.53, .71, u)); o.h = smooth(0, .14, u) * (1 - smooth(.84, 1, u)); } return o; }
/* поставить подвижные части; возвращает место рукоятки затвора в системе оружия */
function setCyc(g, C, kn) { if (g.fore) { g.fore.position.z = C.k * g.foreTravel; g.bolt.position.z = C.k * g.boltTravel; } else if (g.knob) { g.bolt.position.z = C.k * g.boltTravel; g.bolt.rotation.z = C.up * 1.05; if (kn) { const [x, y, f] = g.knob, c = Math.cos(C.up * 1.05), s = Math.sin(C.up * 1.05); kn.set(x * c - y * s, x * s + y * c, -f + C.k * g.boltTravel); } } return kn; }
function buildGun(b, lod = false) {
  const w = WEAPONS[b.w], md = b.mods, root = new THREE.Group(), P = new Parts(), g = { root, build: b, anchors: {} };
  const me = MAT.gMetal, an = MAT.gAnod, po = MAT.gPoly, st = MAT.gSteel;
  const bolt = new THREE.Group(), mag = new THREE.Group(), trig = new THREE.Group(); root.add(bolt, mag, trig); const PB = new Parts(), PM = new Parts(), PT = new Parts();
  const mm = M[md.mag], op = M[md.optic], bl = M[md.barrel], mz = M[md.muzzle], ta = M[md.tactical], fg = md.foregrip && M[md.foregrip], hg = md.handguard && M[md.handguard]; const iron = op.kind === 'iron';
  let railY, muzzleF, optF, axis, eyeF, hgF0, hgF1, hgR, gripC, gripTilt, leftC;
  const pgrip = (f, y, top = y) => { const s = md.grip && M[md.grip], mt = s && s.tan ? MAT.gTan : po; if (ASSETS.ok && s?.st) { part(P, 'gr_rk3', s.tan ? MAT.tRk3T : MAT.tRk3, rot((X, Y, F) => { /* выемки под пальцы вперёд, верх по ресиверу */ const q = .009 - F, h = Y - .109; return [-X, h * .971 - q * .239 + Math.max(top, y) + .006, q * .971 + h * .239 + f + .003]; })); gripC = [0, y - .046, f - .014]; gripTilt = -.3; return; } P.add(Geo.prof([...(top > y ? [[f + .015, top], [f - .012, top]] : [[f + .024, y], [f - .014, y]]), [f - .026, y - .012], [f - .03, y - .03], [f - .046, y - .092], [f - .042, y - .098], [f - .008, y - .102], [f - .003, y - .097], [f + .008, y - .05], [f + .017, y - .03]], .029, 0, .006), mt); if (s && s.st) for (let i = 0; i < 6; i++) P.add(Geo.box(.0305, .004, .026, 0, y - .034 - i * .01, f - .012 - i * .0052, -.25), mt); gripC = [0, y - .043, f - .012]; gripTilt = -.27; };

  if (w.plat === 'ar') {
    const k = w.big ? 1.08 : 1, len = w.smg ? .165 : .19 * k; railY = .031; hgF0 = len;
    const as = ASSETS.ok && !w.smg, tm = MAT.tM4, kz = as ? (x, y, f) => [x * k, y, f * k] : null;
    if (as) {
      part(P, 'm4_recv', tm, kz); part(P, 'm4_ch', tm, kz); part(PB, 'm4_bolt', tm, kz); g.boltTravel = .05; part(PT, 'm4_trig', tm, kz);
      if (md.grip === 'gr_std') { part(P, 'm4_grip', tm); gripC = [0, -.096, .0]; gripTilt = -.42; } else pgrip(.03, -.05);
    } else {
    P.add(Geo.prof([[-.002, -.018], [-.002, .012], [.006, .024], [len, .024], [len, -.018]], .032 * k, 0, .003), an);
    P.add(Geo.box(.012, .02, .05, .017, .0, .035, 0, .003), an); P.add(Geo.cylX(.0065, .02, .018, .002, .03), an); // выступ и досылатель
    P.add(Geo.prof([[-.004, -.018], [len - .004, -.018], [len - .004, -.03], [len - .018, -.066 * k], [.105, -.062 * k], [.1, -.045], [.036, -.045], [.0, -.036]], .029 * k, 0, .0025), an);
    P.add(Geo.box(.011, .003, .064, 0, -.071, .073), an); P.add(Geo.box(.011, .026, .003, 0, -.058, .042, .2), an);
    P.add(Geo.box(.0015, .017, .056, .0163 * k, .001, .125), MAT.gInner); P.add(Geo.box(.003, .003, .06, .0165 * k, -.011, .125), me); // окно
    PB.add(Geo.box(.003, .013, .054, .0168 * k, .001, .125), st); PB.add(Geo.box(.036, .006, .016, 0, .0195, -.007), an); g.boltTravel = .05;
    P.add(Geo.cylX(.004, .004, .0165 * k, -.03, .118), me); P.add(Geo.cylX(.0055, .006, -.0165, -.03, .042), me); P.add(Geo.box(.004, .004, .016, -.018, -.03, .047), me); P.add(Geo.box(.004, .018, .009, -.0165, -.022, .112), me);
    for (const f of [.016, len - .02]) P.add(Geo.cylX(.004, .031 * k, 0, -.027, f), me);
    rail(P, an, .004, len, railY - .003);
    PT.add(Geo.prof([[.074, -.046], [.066, -.046], [.066, -.056], [.071, -.067], [.074, -.066], [.071, -.056]], .006, 0, .001), me);
    pgrip(.03, -.042);
    }
    // приклад
    const s = M[md.stock]; P.add(Geo.cyl(as ? .0125 : .0145, .175, 0, as ? .001 : -.003, -.088), an); P.add(Geo.cyl(.0175, .006, 0, -.003, -.004), me);
    stockAR(P, s, po);
    // ствол и цевьё
    muzzleF = len - .012 + bl.len; const ris = as && !w.big && hg.st === 'quad', maxHg = ris ? .207 : hg.st === 'dd' && !w.smg ? (bl.len < .3 ? .235 : .326) : w.smg ? Math.min(.2, bl.len + .0) : w.big ? .33 : hg.st === 'poly' ? .185 : bl.len < .3 ? .21 : .29; hgF1 = Math.min(len + maxHg, muzzleF - .012);
    if (as && !w.big) { const e = .59, c0 = muzzleF > .49 ? .45 : .34; part(P, 'm4_barrel', tm, (x, y, f) => [x, y, f > c0 ? c0 + (f - c0) * (muzzleF - c0) / (e - c0) : f]); }
    else P.add(Geo.cyl(w.big ? .0115 : .0098, bl.len + .012, 0, 0, len - .012 + bl.len / 2, w.big ? .0095 : .0078), me);
    P.add(Geo.cylX(.0045, .001, 0, 0, len), me); if (ris) { hgF1 = .395; slide(P, 'hg_kac', .212, hgF1); P.add(Geo.lathe([[.016, .19], [.0235, .19], [.0255, .194], [.0255, .204], [.0225, .213], [.016, .213]]), an); }
    else if (ASSETS.ok && hg.st !== 'poly') { const L = hgF1 - hgF0; if (hg.st === 'mlok') { slide(P, 'hg_url', hgF0, hgF1, hg.tan); rail(P, hg.tan ? MAT.gTan : an, hgF0 + .002, hgF1 - .006, railY - .003); } else slide(P, L < .18 ? 'hg_kac' : L < .26 ? 'hg_dds' : 'hg_dd', hgF0, hgF1, hg.tan); }
    else handguard(P, hg, hgF0, hgF1, railY);
    if (hg.st === 'poly') { P.add(Geo.box(.022, .03, .024, 0, .008, hgF1 + .02), me); }
    const mw = w.smg ? .036 : w.big ? .076 : .062, mth = w.smg ? .02 : .0235 * k, mf = w.smg ? .128 : as ? (w.big ? .149 : .138) : .133; g.magPos = [0, -.05, mf];
    if (as && !w.big) { if (mm.st === 'pmag') arcMag(PM, 'mg_pm', g.magPos, { q: mm.cap > 30 ? 1.38 : 1, kf: .92, f0: mf }); else { const ky = mm.cap === 60 ? 1.12 : .72; part(PM, mm.cap === 60 ? 'mg_60' : 'm4_mag', tm, (x, y, f) => [x, .036 + (y + .014) * ky, f - mf]); } }
    else if (ASSETS.ok && w.big && mm.st === 'steel') part(PM, 'm4_mag', MAT.tM4, (x, y, f) => { const d = Math.max(0, -.1 - y); return [x * 1.22, .03 + (y - 3.1 * d * (f - .138) + .014) * .62, (f - .138 - 2.6 * d * d) * 1.13]; });
    else if (ASSETS.ok) arcMag(PM, 'mg_pm', g.magPos, w.big ? { q: .72, c: .12, kx: 1.13, kf: 1.02, f0: mf } : { q: mm.cap > 30 ? 1.42 : 1, c: .7, kx: .86, kf: .5, f0: mf });
    else {
    PM.add(Geo.prof(curveMag(0, .02, mw, mm.len + .02, w.big ? .002 : mm.cap <= 20 ? .002 : w.smg ? .02 : mm.len * .19, w.smg ? .012 : 0), mth * (mm.wide || 1), 0, .003), mm.st === 'steel' ? MAT.gAnod : po);
    if (!lod && mm.st !== 'steel') for (let i = 0; i < 5; i++) { const t = .45 + i * .11, cv = (w.big ? .002 : w.smg ? .02 : mm.len * .19) * t * t + (w.smg ? .012 * t : 0); PM.add(Geo.box(mth + .002, .004, mw * .85, 0, .02 - (mm.len + .02) * t, cv, w.big ? 0 : t * .3), po); }
    }
    PM.add(Geo.box(.009, .008, .04, 0, .026, 0), MAT.gBrass);
    optF = .1; axis = railY + .036; eyeF = -.075; leftC = [0, 0, lerp(hgF0, hgF1, w.smg ? .55 : .62)]; g.anchors.stock = [0, -.02, -.17];
  } else if (w.plat === 'ak') {
    const wd = md.stock === 'st_akw' ? MAT.gWood : po; railY = ASSETS.ok ? .038 : .046;
    const as = ASSETS.ok, tk = MAT.tAK, s = M[md.stock];
    if (as) {
      part(P, 'ak_recv', tk); part(PB, 'ak_bolt', tk); g.boltTravel = .075; part(PT, 'ak_trig', tk);
      if (md.grip === 'gr_std') { part(P, 'ak_grip', w.cal === '7.62x39' ? tk : po); gripC = [0, -.09, .004]; gripTilt = -.36; } else pgrip(.026, -.046, -.036);
      if (s.st === 'akw') part(P, 'ak_stock', tk); else if (s.st === 'akp') kit(P, 'st_74m', (x, y, f) => [x, y, -.026 + (f + .197) * .92]); else if (s.st === 'pt1') kit(P, 'st_pt1', (x, y, f) => [x, y, f - .02]);
      else { P.add(Geo.cyl(.0135, .175, 0, -.018, -.112), an); P.add(Geo.box(.024, .036, .016, 0, -.022, -.032), an); stockAR(P, s, po, -.015, -.022); }
      hgF0 = .229; hgF1 = .392; muzzleF = .195 + bl.len; const d = muzzleF - .61; part(P, 'ak_front', tk, (x, y, f) => [x, y, f > .53 ? f + d : f]);
      if (hg.st === 'quad') kit(P, 'hg_b10', (x, y, f) => [x, y, (y > .0135 ? .1651 - (.1651 - f) * 1.2 : f) + .228]); else if (hg.st === 'wood') { part(P, 'hg_aks', MAT.tAwd, (x, y, f) => [x, y, .2294 + (f - .2294) * 1.03]); P.add(Geo.box(.034, .03, .008, 0, -.005, .391, 0, .003), me); } else kit(P, 'hg_74m', (x, y, f) => [x, y, f + .152]);
      P.add(Geo.cyl(.0085, .2, 0, 0, .3), me); P.add(Geo.cyl(.0088, .155, 0, .0255, .322), me); /* ствол и газовая трубка под цевьём */
      part(P, 'ak_rear', tk);
    } else {
    P.add(Geo.prof([[-.012, -.044], [-.012, -.008], [.21, -.008], [.21, -.036], [.17, -.047], [.02, -.047]], .031, 0, .0015), me);
    P.add(Geo.prof([[-.01, -.01], [-.008, .012], [.0, .021], [.165, .021], [.168, -.01]], .029, 0, .008), me); // крышка
    for (const f of [.03, .05, .07, .09]) P.add(Geo.box(.0302, .024, .0045, 0, .005, f, 0, .006), me);
    P.add(Geo.prof([[.165, -.02], [.165, .016], [.195, .026], [.235, .024], [.24, -.02]], .025, 0, .002), me); // колодка прицела
    P.add(Geo.box(.0015, .015, .068, .0152, .003, .115), MAT.gInner); PB.add(Geo.box(.003, .012, .066, .0155, .003, .115), st); PB.add(Geo.cylX(.0045, .028, .028, .003, .138), st); PB.add(Geo.box(.008, .008, .012, .018, .003, .136), st); g.boltTravel = .075;
    P.add(Geo.prof([[.0, -.018], [.006, -.012], [.1, -.017], [.14, -.022], [.14, -.026], [.1, -.024], [.0, -.027]], .002, .0165, .0005), me); P.add(Geo.cylX(.006, .003, .0165, -.02, .004), me);
    for (const f of [.012, .05, .165, .185]) P.add(Geo.cylX(.003, .0325, 0, -.035, f, 8), me);
    P.add(Geo.box(.012, .003, .068, 0, -.077, .073), me); P.add(Geo.box(.012, .032, .003, 0, -.062, .107), me); P.add(Geo.box(.012, .03, .003, 0, -.062, .04, .25), me);
    PT.add(Geo.prof([[.076, -.047], [.068, -.047], [.067, -.058], [.073, -.071], [.077, -.069], [.073, -.058]], .006, 0, .001), me);
    pgrip(.026, -.044);
    if (s.st === 'akp' || s.st === 'akw') { const mt = s.st === 'akw' ? MAT.gWood : po; P.add(Geo.prof([[-.008, -.01], [-.03, -.008], [-.215, -.032], [-.218, -.14], [-.205, -.143], [-.03, -.052], [-.008, -.046]], .031, 0, .006), mt); P.add(Geo.prof([[-.214, -.03], [-.222, -.031], [-.224, -.141], [-.216, -.143]], .032, 0, .002), me); if (s.st === 'akp') P.add(Geo.box(.033, .016, .1, 0, -.05, -.125, -.18), po); }
    else { P.add(Geo.cyl(.0145, .175, 0, -.018, -.1), an); P.add(Geo.box(.024, .034, .014, 0, -.022, -.016), an); const Q = new Parts(); stockAR(Q, s, po); for (const [mt, gs] of Q.m) for (const x of gs) { x.translate(0, -.015, .012); P.add(x, mt); } }
    hgF0 = .205; hgF1 = .345; muzzleF = .17 + bl.len; const fs = muzzleF - .045;
    P.add(Geo.cyl(.0092, bl.len, 0, 0, .17 + bl.len / 2, .0075), me); P.add(Geo.cyl(.0085, Math.max(.05, (bl.len < .4 ? .365 : .41) - .24), 0, .021, (.24 + (bl.len < .4 ? .365 : .41)) / 2), me); // газовая трубка
    const gb = bl.len < .4 ? .375 : .415; P.add(Geo.prof([[gb - .022, -.012], [gb + .02, -.012], [gb + .02, .008], [gb + .008, .03], [gb - .022, .031]], .02, 0, .002), me);
    P.add(Geo.cyl(.0025, Math.max(.02, fs - gb), 0, -.017, (gb + fs) / 2), st);
    handguard(P, hg, hgF0, hgF1, railY, true);
    P.add(Geo.prof([[fs - .02, -.012], [fs + .016, -.012], [fs + .016, .008], [fs + .007, .026], [fs - .007, .026], [fs - .02, .01]], .019, 0, .002), me);
    if (bl.len < .4 || fs > 0) { P.add(Geo.cylY(.0011, .02, 0, .036, fs), me); for (const x of [-1, 1]) P.add(Geo.box(.0022, .026, .012, x * .0095, .036, fs), me); }
    P.add(Geo.box(.017, .005, .055, 0, .029, .205, .06), me); // планка прицельная
    if (iron) { for (const x of [-1, 1]) P.add(Geo.box(.0078, .01, .003, x * .0055, .041, .18), me); P.add(Geo.box(.0188, .005, .003, 0, .0345, .18), me); }
    }
    if (!iron && op.id === 'op_pso' && as) P.add(Geo.box(.006, .02, .085, -.0168, -.014, .075), an); // боковая планка
    else if (!iron) { P.add(Geo.box(.006, .024, .075, -.0168, -.014, .06), an); P.add(Geo.prof([[.03, -.02], [.1, -.02], [.115, railY - .016], [.115, railY - .006], [.015, railY - .006], [.015, railY - .016]], .005, -.0185, .001), an); P.add(Geo.box(.024, .006, .13, -.008, railY - .0075, .07), an); rail(P, an, .005, .135, railY - .003); }
    const c = w.cal === '7.62x39' ? .062 : .04; g.magPos = [0, -.035, as ? .145 : .138]; const L = mm.len;
    if (as && w.cal === '7.62x39') { const ky = { 20: .72, 30: 1, 45: 1.3 }[mm.cap] || 1; part(PM, 'ak_mag', tk, (x, y, f) => { const u = f - .145; return [x, .013 + (y + .022) * ky, u * (ky > 1 ? 1 + (ky - 1) * clamp((u - .02) / .08) : 1)]; }); }
    else if (as) arcMag(PM, mm.cap === 60 ? 'mg_7460' : 'mg_74', g.magPos, { q: { 20: .62, 45: 1.42 }[mm.cap] || 1 });
    else {
    PM.add(Geo.prof(curveMag(0, .012, .064, L + .01, c * (L / .2) ** 2, .004), .0245, 0, .002), w.cal === '7.62x39' ? me : po); if (!lod) for (const dx of [-.012, .012]) PM.add(Geo.prof(curveMag(.0, -.03, .018, L - .045, c * (L / .2) ** 2 * .9, .006), .004, dx, .0012), w.cal === '7.62x39' ? me : po); }
    optF = .072; axis = as ? .0507 : .0445; eyeF = iron ? -.07 : -.075; leftC = [0, 0, as ? .315 : .275]; g.anchors.stock = [0, -.05, -.15];
  } else if (HEAVY[w.plat]) { // дробовик, винтовка с затвором, пулемёт
    ({ railY, muzzleF, optF, axis, eyeF, hgF0, hgF1, hgR, gripC, gripTilt, leftC } = HEAVY[w.plat]({ g, root, P, PB, PM, PT, iron, ok: ASSETS.ok && !!ASSETS.geo.r8_body }));
  } else { // пистолет
    railY = .0145; muzzleF = .075 + bl.len; hgR = .02;
    PB.add(Geo.prof([[0, -.012], [0, .012], [.002, .015], [.18, .015], [.185, .009], [.185, -.012]], .0255, 0, .0018), me); for (let i = 0; i < 6; i++) PB.add(Geo.box(.0262, .018, .0016, 0, .002, .008 + i * .005, 0, .0003), an);
    PB.add(Geo.box(.0125, .002, .03, .005, .0148, .09), st);
    for (const x of [-1, 1]) PB.add(Geo.box(.0062, .0065, .005, x * .0053, .018, .008), an); PB.add(Geo.box(.0032, .0062, .004, 0, .0178, .176), an); if (!lod) { for (const x of [-.0053, .0053]) PB.add(Geo.box(.0016, .0016, .0004, x, .0185, .0052, 0, 0), new THREE.MeshBasicMaterial({ color: 0xd8ffe0 })); PB.add(Geo.box(.0016, .0016, .0004, 0, .0188, .1738, 0, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })); }
    P.add(Geo.prof([[.004, -.012], [.182, -.012], [.182, -.025], [.12, -.028], [.055, -.03], [.03, -.03], [.006, -.022]], .025, 0, .002), po); P.add(Geo.prof([[.056, -.024], [.008, -.018], [-.006, -.022], [-.012, -.03], [-.022, -.1], [-.028, -.118], [.022, -.122], [.028, -.1], [.044, -.045]], .0285, 0, .005), po);
    P.add(Geo.box(.01, .003, .048, 0, -.062, .083), po); P.add(Geo.box(.01, .036, .0035, 0, -.044, .108, -.15), po); PT.add(Geo.prof([[.082, -.028], [.074, -.028], [.072, -.04], [.076, -.053], [.08, -.052], [.077, -.04]], .006, 0, .001), po);
    P.add(Geo.cyl(.0068, bl.len, 0, 0, .075 + bl.len / 2), st); rail(P, po, .125, .178, -.0265, 0, Math.PI);
    PM.add(Geo.prof(curveMag(0, 0, .034, mm.len, -.022, 0), .019, 0, .002), po); PM.add(Geo.box(.026, .01, .05, 0, -mm.len, -.024, -.2), po); g.magPos = [0, -.02, .021];
    g.boltTravel = .038; gripC = [0, -.066, .006]; gripTilt = -.2; leftC = [0, -.07, .012]; optF = .03; axis = .0207; eyeF = -.42; g.pistol = 1; hgF0 = .12; hgF1 = .18; hgR = .015; g.anchors.stock = [0, 0, 0];
  }
  // дульное
  const mr = w.big ? .0135 : w.plat === 'pistol' ? .0085 : .0115;
  const addMz = () => { const f = muzzleF; if (mz.id === 'mz_pk') return .84; if (mz.id === 'mz_r8') return f; if (mz.id === 'mz_r8c') { P.add(Geo.lathe([[.0095, -.012], [.0126, -.012], [.0126, .016], [.0115, .018], [.0095, .018]], 0, 0, f), st); return f + .018; } if (mz.id === 'mz_sv') { if (ASSETS.ok) part(P, 'sv_mz', MAT.tSv98); return .976; } if (ASSETS.ok && MZM[mz.id]) { const [L, r0] = MZM[mz.id], q = w.big && mz.sup ? 1.12 : 1, qr = mz.sup ? q : Math.max(q, mr / r0); part(P, mz.id, MAT[ASSETS.geo[mz.id].userData.mat] || me, (X, Y, F) => [X * qr, Y * qr, F * q + f - .008]); return f - .008 + L * q; } if (mz.sup) { const L = (mz.short ? .125 : .17) * (w.big ? 1.15 : 1), r = w.smg || w.side ? .0185 : .0205; P.add(Geo.lathe([[.007, -.004], [r - .004, 0], [r, .006], [r, L - .006], [r - .003, L], [.0055, L], [.0045, L - .02]], 0, 0, f), mz.short ? me : an); for (let i = 0; i < 5; i++) P.add(Geo.torus(r, .0009, 0, 0, f + .012 + i * .005), me); return f + L; }
    if (mz.id === 'mz_none') { P.add(Geo.cyl(mr * .82, .012, 0, 0, f - .004), st); return f; }
    if (mz.id === 'mz_bird' && ASSETS.ok) { const q = mr / .0098; part(P, 'm4_fh', MAT.tM4, (x, y, z) => [x * q, y * q, f + (z - .59)]); return f + .034; }
    const L = mz.id === 'mz_ak' ? .075 : mz.id === 'mz_brake' ? .07 : .046; P.add(Geo.lathe([[mr * .8, -.004], [mr, 0], [mr, L - .003], [mr - .002, L], [.0045, L], [.004, L - .015]], 0, 0, f), me); const n = mz.id === 'mz_bird' ? 1 : mz.id === 'mz_comp' ? 3 : 2; for (let i = 0; i < n; i++) { const ff = f + L * (n === 1 ? .6 : .35 + i * .5 / n); for (const s of [-1, 1]) P.add(Geo.box(.0015, mr * .9, n === 1 ? .024 : .008, s * mr * .99, 0, ff, 0, .0002), MAT.gInner); if (n === 1) P.add(Geo.box(mr * .5, .0015, .024, 0, mr * .99, ff, 0, .0002), MAT.gInner); } return f + L; };
  const mzEnd = addMz(); g.muzzleF = mzEnd;
  g.cases0 = w.plat === 'ak' && ASSETS.ok ? .17 : .125;
  if (hg) hgR = ASSETS.ok ? { quad: w.plat === 'ak' ? .027 : .028, dd: .027, mlok: .0245, poly: w.plat === 'ak' ? .0215 : .025, wood: .023 }[hg.st] : hg.st === 'quad' ? .026 : hg.st === 'mlok' ? .021 : .025;
  // поверхности цевья, на которые садятся модули: бок (x, y), низ, верх
  const ak = w.plat === 'ak', q4 = hg?.st === 'quad', re = ASSETS.ok && hg?.st !== 'poly';
  const [sX, sY, bY, tY] = g.surf || (ak ? (ASSETS.ok ? (q4 ? [.0195, 0, -.0265, .0449] : hg?.st === 'wood' ? [.0212, -.008, -.0228, .0432] : [.0193, -.008, -.0205, .0452]) : q4 ? [.0246, -.01, -.0352, .0394] : [.0203, -.013, -.034, .031]) : re ? (hg?.st === 'mlok' ? [.0248, 0, -.0243, .0334] : q4 && !w.big ? [.0266, 0, -.0276, .0298] : [.0258, 0, -.0266, .0298]) : q4 ? [.0248, 0, -.0248, .0334] : hg?.st === 'mlok' ? [.0198, 0, -.0198, .0334] : [.024, 0, -.0238, .024]);
  // передняя рукоять
  g.leftVert = false;
  if (fg && fg.st) { const f = leftC[2] + .01, y = bY - .001; if (ASSETS.ok) { const md = (n, fn, Q = P, keep) => { for (const k of ASSETS.parts[n] || [n]) part(Q, k, MAT[ASSETS.geo[k].userData.mat] || po, fn, keep); }, y0 = bY - .0005;
    if (fg.st === 'vert' || fg.st === 'stub') { const q = fg.st === 'stub' ? .66 : 1; md('fg_vert', (X, Y, F) => [X, y0 + (Y > -.012 ? Y : -.012 + (Y + .012) * q), F + f]); g.leftVert = true; leftC = [0, y0 - (q < 1 ? .032 : .042), f]; }
    else if (fg.st === 'afg') { md('fg_afg', (X, Y, F) => [X, y0 + Y - .002, F + f]); g.leftB = (g.leftB || 0) + .014; }
    else if (fg.st === 'gl') { g.hgR0 = hgR; const q = underGL(g, fg, root, { bY, sX, tY, hgF0, muzzleF }); leftC = q.leftC; g.leftB = q.leftB; }
    else { const bf = hgF1 - .035, yh = -.012; const PL = new Parts(), B = g.bip = new THREE.Group(); /* ножки отдельно: раскладываются вокруг оси */ md('fg_bip', (X, Y, F) => [X, y0 - .02 + Y, F + bf], P, y => y >= yh); md('fg_bip', (X, Y, F) => [X, Y - yh, F], PL, y => y < yh); B.position.set(0, y0 - .02 + yh, -bf); PL.build(B); root.add(B); g.bipA = 1.5708; } }
    else if (fg.st === 'vert') { P.add(Geo.box(.024, .01, .04, 0, y - .003, f), po); P.add(Geo.cylY(.0125, .085, 0, y - .048, f, .0145), po); for (let i = 0; i < 6; i++) P.add(Geo.cylY(.0152, .003, 0, y - .025 - i * .011, f), po); g.leftVert = true; leftC = [0, y - .045, f]; } else if (fg.st === 'stub') { P.add(Geo.box(.022, .008, .045, 0, y - .002, f), po); P.add(Geo.prof([[f + .014, y], [f - .016, y], [f - .02, y - .045], [f - .015, y - .05], [f + .004, y - .05], [f + .008, y - .045]], .022, 0, .004), po); g.leftVert = true; leftC = [0, y - .028, f - .004]; } else if (fg.st === 'afg') { P.add(Geo.prof([[f + .06, y], [f - .05, y], [f - .052, y - .012], [f - .03, y - .034], [f - .018, y - .034], [f + .05, y - .008]], .024, 0, .004), po); } else if (fg.st === 'bipod') { const bf = hgF1 - .03; const PL = new Parts(), B = g.bip = new THREE.Group(); P.add(Geo.box(.03, .014, .03, 0, y - .004, bf), me); for (const s of [-1, 1]) { PL.add(Geo.cylY(.005, .13, s * .017, -.07, 0), me); PL.add(Geo.cylY(.0035, .06, s * .017, -.15, 0), st); PL.add(Geo.cylY(.007, .012, s * .017, -.182, 0), po); } B.position.set(0, y - .014, -bf); PL.build(B); root.add(B); g.bipA = 1.5708; } }
  // тактический блок
  g.tacPos = null;
  if (ta.light || ta.laser) { if (g.pistol) { P.add(Geo.box(.024, .02, .042, 0, -.04, .15), po); if (ta.light) { P.add(Geo.cyl(.011, .022, 0, -.041, .18, .0125), an); P.add(Geo.cyl(.0105, .001, 0, -.041, .1915), MAT.gGlass); } g.tacPos = [0, -.041, .192]; }
    else { const x = -(sX + (ta.light ? .012 : .0095)), f = hgF1 - .045; if (ta.id === 'tc_peq' && ak && iron) { const F0 = hgF1 + .055, bx = .012; P.add(Geo.box(.016, .014, .034, .007, 0, F0), an); if (ASSETS.ok) part(P, 'tc_peq', MAT.tPeq, rot((X, Y, F) => [bx + .003 + Y, -X, F + F0])); else P.add(Geo.box(.02, .044, .078, bx + .01, 0, F0), po); g.tacPos = [bx + .011, .012, F0 + .046]; }
      else if (ASSETS.ok && ta.id === 'tc_peq' && (g.surf || iron && w.plat === 'ar')) { /* сбоку, чтобы не закрывал мушку */ part(P, 'tc_peq', MAT.tPeq, rot((X, Y, F) => [sX + .0035 + Y, sY - X, F + f])); g.tacPos = [sX + .016, sY, f + .062]; if (!g.leftVert && !g.surf) leftC = [leftC[0], leftC[1], Math.max(hgF0 + .05, leftC[2] - .04)]; }
      else if (ASSETS.ok && ta.id === 'tc_peq') { const pY = Math.max(tY, .0305); if (tY < pY) P.add(Geo.box(.02, pY - tY + .008, .06, 0, (pY + tY - .006) / 2, f), an); part(P, 'tc_peq', MAT.tPeq, (X, Y, F) => [X, pY + .0035 + Y, F + f]); g.tacPos = [-.012, pY + .016, f + .062]; }
      else if (ASSETS.ok && ta.light) { part(P, 'tc_light', MAT.tLamp, rot((X, Y, F) => [-sX - LAMP - Y, sY + X, F + f])); g.tacPos = [-sX - LAMP, sY, f + .072]; }
      else if (ASSETS.ok) { part(P, 'tc_peq', MAT.tPeqB, rot((X, Y, F) => [-sX - .003 - Y * .72, sY + X * .72, F * .72 + f])); g.tacPos = [-sX - .014, sY + .006, f + .045]; }
      else if (ta.id === 'tc_peq') { P.add(Geo.box(.044, .02, .078, 0, tY + .009, f + .0), po); P.add(Geo.cyl(.0095, .016, -.011, tY + .01, f + .044), an); P.add(Geo.cyl(.0065, .016, .012, tY + .01, f + .044), an); P.add(Geo.cyl(.0085, .001, -.011, tY + .01, f + .0525), MAT.gGlass); g.tacPos = [-.011, tY + .01, f + .053]; } else if (ta.light) { P.add(Geo.box(.012, .014, .03, x + .008, sY, f), an); P.add(Geo.lathe([[.009, -.06], [.0105, -.058], [.0105, .01], [.014, .02], [.014, .038], [.012, .038], [.012, .034]], x - .004, sY, f, 18), an); P.add(Geo.cyl(.012, .001, x - .004, sY, f + .034), MAT.gGlass); g.tacPos = [x - .004, sY, f + .036]; } else { P.add(Geo.box(.022, .022, .052, x, sY, f), po); P.add(Geo.cyl(.005, .004, x, sY, f + .027), st); g.tacPos = [x, sY, f + .03]; } } }
  // прицел
  const sh = (b.opt.shift || 0) * .01;
  if (!iron) { const onHg = 0; const f0 = (g.pistol ? optF : (op.kind === 'scope' ? Math.max(optF, op.len / 2 - .035) : optF + .01)) + (g.pistol ? 0 : sh); const o = buildOptic(op, g.pistol ? { ...b.opt, pistol: 1, riser: 0 } : b.opt, railY, f0, lod); (g.pistol ? bolt : g.cover || root).add(o.group); g.optic = o; axis = o.axis; eyeF = op.kind === 'scope' ? o.rearF - (.072 + (op.len > .28 ? .004 : 0)) : g.pistol ? -.36 : Math.min(-.06, o.rearF - .11); }
  else if (w.plat === 'ar' && ASSETS.ok && !w.smg) { // складной целик и мушка на своём газоблоке, а с длинным цевьём — на планке
    const fsp = !w.big && hgF1 < .4, ff = hgF1 - .018; axis = .0623; part(P, 'm4_rear', MAT.tM4, (x, y, f) => { const dy = y - .0573, r = Math.hypot(x, dy), q = r < .0068 && f > .0165 && f < .0235 ? (r < .0036 ? .0044 / Math.max(r, .001) : 1.22) : 1; return [x * q, .0623 + dy * q, f]; });
    if (fsp) { const d = Math.min(0, muzzleF - .003 - .443); part(P, 'm4_fsp', MAT.tM4, (x, y, f) => [x, y, f + d]); }
    else { P.add(Geo.box(.022, .009, .024, 0, railY + .006, ff), an); for (const q of [-1, 1]) P.add(Geo.box(.0025, .03, .013, q * .0095, railY + .022, ff), an); P.add(Geo.cylY(.0014, axis - railY - .008, 0, (axis + railY + .008) / 2, ff, .0009), me); }
  }
  else if (w.plat === 'ar') { const y = railY; P.add(Geo.box(.022, .009, .03, 0, y + .006, .024), an); P.add(Geo.box(.012, .022, .004, 0, y + .02, .02), an); P.add(Geo.torus(.0062, .0017, 0, axis, .02), an); const ff = hgF1 - .018, fy = railY; P.add(Geo.box(.022, .009, .024, 0, fy + .006, ff), an); for (const s of [-1, 1]) P.add(Geo.box(.0025, .034, .013, s * .0095, fy + .024, ff), an); P.add(Geo.cylY(.0014, axis - fy - .008, 0, (axis + fy + .008) / 2 - .0, ff, .0009), me); }
  P.build(root); PB.build(bolt); PM.build(mag); PT.build(trig); mag.position.set(g.magPos[0], g.magPos[1], -g.magPos[2]); trig.children.forEach(c => c.castShadow = false);
  Object.assign(g, { bolt, mag, trig, axis, eyeF, gripC, gripTilt, leftC, hgR, railY, len: mzEnd });
  Object.assign(g.anchors, { muzzle: [0, 0, muzzleF + .02], barrel: [0, 0, muzzleF - .04], handguard: [0, -.01, lerp(hgF0, hgF1, .3)], foregrip: [0, -.05, leftC[2]], tactical: g.tacPos || [0, 0, hgF1 - .02], optic: [0, axis, optF], mag: [0, g.magPos[1] - .09, g.magPos[2] + .01], grip: [0, -.09, .01], ammo: g.pistol ? [0, 0, .09] : [.0, .0, g.magPos[2] - .01] });
  if (g.surf) Object.assign(g.anchors, { stock: [0, -.06, -.17], mag: [0, g.tube ? -.05 : g.magPos[1] - .06, g.magPos[2]], handguard: undefined }); if (g.tube) mag.visible = false;
  if (g.bip) g.bip.rotation.x = g.bipA; g.cases = g.ej || { x: .02, f: g.pistol ? .09 : g.cases0 }; return g;
}
function stockAR(P, s, po, dy = 0, df = 0) {
  if (ASSETS.ok) { if (s.st === 'ctr' || s.st === 'moe') kit(P, 'st_url', (x, y, f) => [x, y + dy + .001, f + df + .198], s.st === 'moe'); else if (s.st === 'prs') part(P, 'st_snp', MAT.tSnp, (x, y, f) => [x, y + dy + .001, Math.min(-.006, f + df)]); return; }
  if (s.st === 'ctr' || s.st === 'moe' || s.st === 'pt1') { const mt = s.st === 'moe' ? MAT.gTan : po; P.add(Geo.prof([[-.075, .013], [-.205, .017], [-.222, .012], [-.228, -.1], [-.21, -.106], [-.196, -.09], [-.165, -.036], [-.08, -.03]], .036, 0, .006, [[[-.135, -.028], [-.17, -.028], [-.2, -.075], [-.2, -.03]]]), mt); P.add(Geo.box(.039, .02, .11, 0, .004, -.145, 0, .008), mt); P.add(Geo.prof([[-.224, .012], [-.234, .01], [-.24, -.1], [-.226, -.104]], .034, 0, .003), MAT.gPoly); }
  if (s.st === 'prs') { P.add(Geo.prof([[-.05, .012], [-.23, .02], [-.236, -.1], [-.2, -.108], [-.17, -.05], [-.06, -.032]], .038, 0, .006, [[[-.14, -.03], [-.19, -.03], [-.2, -.075], [-.17, -.045]]]), MAT.gTan); P.add(Geo.box(.032, .022, .1, 0, .022, -.15, 0, .006), MAT.gTan); P.add(Geo.box(.034, .128, .022, 0, -.042, -.243, 0, .005), po); P.add(Geo.cylX(.011, .042, 0, .008, -.215), MAT.gMetal); }
}
function handguard(P, hg, f0, f1, railY, ak) {
  const L = f1 - f0, c = (f0 + f1) / 2, an = hg.tan ? MAT.gTan : MAT.gAnod;
  if (ak) {
    const mt = hg.st === 'wood' ? MAT.gWood : MAT.gPoly;
    if (hg.st === 'quad') { P.add(Geo.box(.036, .034, L, 0, -.012, c, 0, .004), an); P.add(Geo.box(.03, .022, L - .01, 0, .021, c, 0, .005), an); P.add(Geo.box(.024, .014, L - .006, 0, .0075, c), an); rail(P, an, f0 + .004, f1 - .004, -.03, 0, Math.PI); for (const s of [-1, 1]) rail(P, an, f0 + .004, f1 - .004, -.01, s * .019, -s * Math.PI / 2); rail(P, an, f0 + .01, f1 - .01, .034); return; }
    P.add(Geo.prof([[f0, .002], [f0, -.03], [f0 + .03, -.036], [f1 - .02, -.034], [f1, -.026], [f1, .002]], .041, 0, .009), mt); P.add(Geo.prof([[f0 + .035, .012], [f0 + .035, .032], [f1 - .008, .031], [f1, .014]], .029, 0, .008), mt);
    if (hg.st === 'poly') for (const s of [-1, 1]) for (const y of [-.01, -.02]) P.add(Geo.box(.002, .003, L * .7, s * .0205, y, c, 0, .0006), mt); P.add(Geo.box(.026, .03, .008, 0, -.013, f1 + .003), MAT.gMetal); return;
  }
  if (hg.st === 'poly') { P.add(Geo.lathe([[.012, 0], [.0275, .003], [.0265, L * .5], [.0235, L - .004], [.012, L]], 0, 0, f0, 24), MAT.gPoly); for (let i = 1; i < 9; i++) P.add(Geo.torus(.0268 - i * .00035, .0014, 0, 0, f0 + L * i / 9), MAT.gPoly); return; }
  if (hg.st === 'quad') { P.add(Geo.box(.036, .036, L, 0, 0, c, 0, .005), an); P.add(Geo.box(.022, .012, L, 0, .021, c), an); rail(P, an, f0 + .002, f1 - .002, railY - .003); rail(P, an, f0 + .004, f1 - .002, -.0195, 0, Math.PI); for (const s of [-1, 1]) rail(P, an, f0 + .004, f1 - .002, 0, s * .0195, -s * Math.PI / 2); return; }
  // M-LOK: гранёная труба с пазами
  const g = new THREE.CylinderGeometry(.0215, .0215, L, 8, 1); g.rotateY(Math.PI / 8); g.rotateX(-Math.PI / 2); g.translate(0, 0, -c); P.add(g.toNonIndexed(), an); P.add(Geo.box(.02, .012, L, 0, .0215, c), an); rail(P, an, f0 + .002, f1 - .002, railY - .003);
  for (let f = f0 + .03; f < f1 - .02; f += .04) { for (const s of [-1, 1]) P.add(Geo.box(.001, .007, .03, s * .0199, 0, f, 0, .0002), MAT.gInner); P.add(Geo.box(.007, .001, .03, 0, -.0199, f, 0, .0002), MAT.gInner); for (const s of [-1, 1]) { const q = Geo.box(.001, .006, .03, .0199, 0, 0, 0, .0002); q.rotateZ(s > 0 ? -Math.PI / 4 : -Math.PI * 3 / 4); q.translate(0, 0, -f); P.add(q, MAT.gInner); } }
}
