'use strict';
/* Облик бойца: форма, головной убор, разгрузка и цвет снаряжения. Выбор хранится у игрока и уходит другим вместе с именем.
   Всё снаряжение строится в исходной позе модели (перед — в сторону -Z) и крепится к её костям. */
/* c — цвета пятен от фона к верхним, k — вид рисунка, m — оттенок ботинок и перчаток, h — цвет балаклавы */
const CAMO = {
  std: { n: 'Обычная', d: 'стандартная', h: 0x33352b },
  mc: { n: 'Мультикам', d: 'светлый лес, степь', k: 'mc', c: [0xa8946f, 0x7d7a55, 0x62663f, 0x68543f, 0xbfb291, 0x40362b], m: [1.1, 1, .85], h: 0x6e6248 },
  flora: { n: 'Флора', d: 'лес, полосами', k: 'fl', c: [0x656f49, 0x40362a, 0x868a62], m: [.9, .9, .8], h: 0x3a4229 },
  emr: { n: 'Цифровая флора', d: 'лес, мелкий пиксель', k: 'px', c: [0x5d6545, 0x3f4b33, 0x483b2f, 0x8d8965], m: [.85, .9, .8], h: 0x343b28 },
  des: { n: 'Пустыня', d: 'песок, стройка', k: 'bl', c: [0xb7a07a, 0x94754f, 0xd0be9b], m: [1.6, 1.35, 1], h: 0x9a8562 },
  urb: { n: 'Город', d: 'серый пиксель', k: 'px', c: [0x6d7275, 0x53585b, 0x42474a, 0x8f9496], m: [.7, .75, .85], h: 0x3b3f42 },
  olv: { n: 'Олива', d: 'без рисунка', k: 'no', c: [0x5c5d42], m: [.9, .9, .8], h: 0x43452f },
  blk: { n: 'Чёрная', d: 'без рисунка', k: 'no', c: [0x26282a], m: [.4, .42, .46], h: 0x18191a },
  win: { n: 'Зимняя', d: 'белая с серым', k: 'bl', c: [0xd3d7d6, 0x8b9294, 0xe8ebea], m: [1.2, 1.25, 1.3], h: 0xc4c9c8 },
};
/* helm — есть шлем, hood — лицо закрыто балаклавой, x — что надето на голову, y — что закреплено на шлеме */
const HEADS = {
  helm: { n: 'Шлем', d: 'открытое лицо', helm: 1 },
  hs: { n: 'Шлем и наушники', d: 'с микрофоном', helm: 1, x: 'hs' },
  gog: { n: 'Шлем и очки', d: 'очки подняты на шлем', helm: 1, y: 'gog' },
  msk: { n: 'Шлем и балаклава', d: 'лицо закрыто, наушники', helm: 1, hood: 1, x: 'hs' },
  cap: { n: 'Кепка и наушники', d: 'без шлема', hood: 1, x: 'cap' },
  boo: { n: 'Панама', d: 'без шлема', hood: 1, x: 'boo' },
  hood: { n: 'Балаклава', d: 'без шлема', hood: 1 },
};
const VESTS = {
  std: { n: 'Плитник', d: 'с подсумками' },
  pack: { n: 'С рюкзаком', d: 'рюкзак на 30 литров', x: 'pack' },
  asl: { n: 'Штурмовая', d: 'ворот, наплечники, кобура', x: 'asl' },
  rad: { n: 'Связист', d: 'рация с антенной', x: 'rad' },
};
const GEARC = { form: { n: 'Как форма' }, olv: { n: 'Олива', c: 0x55583f }, coy: { n: 'Койот', c: 0x8d7450 }, gry: { n: 'Серый', c: 0x5f6468 }, blk: { n: 'Чёрный', c: 0x232527 } };
const LOOK_K = [['c', 'Форма', CAMO, 'std'], ['h', 'Голова', HEADS, 'helm'], ['v', 'Разгрузка', VESTS, 'std'], ['g', 'Цвет снаряжения', GEARC, 'form']];
/* чужие и сохранённые значения — только из списков */
const readLook = q => { const o = {}; for (const [k, , T, d] of LOOK_K) o[k] = typeof q?.[k] === 'string' && Object.hasOwn(T, q[k]) ? q[k] : d; return o; };
const Look = { cur: readLook(STORE.get('look', {})), set(k, v) { this.cur = readLook({ ...this.cur, [k]: v }); STORE.set('look', this.cur); }, get helm() { return !!HEADS[this.cur.h].helm; } };

/* ---------- рисунок ткани ---------- */
function camoTex(id) {
  const C = CAMO[id], key = 'camo_' + id; if (!C.k) return null; if (TEX[key]) return TEX[key]; const L = C.c.map(h => { const c = new THREE.Color(h); return [c.r, c.g, c.b].map(v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); }), N = 256;
  const n1 = (u, v, p, s, o = 3) => fbm(((u % 1) + 1) % 1, ((v % 1) + 1) % 1, p, o, s);
  const f = { no: () => 0,
    /* крупные пятна с рваным краем, мелкие веточки сверху */ mc: (u, v) => { const x = u + (n1(u, v, 12, 611) - .5) * .05, y = v + (n1(u, v, 12, 617) - .5) * .05, a = n1(x, y * 2, 4, 601), b = n1(x, y * 2, 5, 603), c = n1(x, y * 2, 6, 605), t = n1(x, y * 3, 14, 607, 2), w = n1(x, y * 3, 15, 609, 2); return w > .7 ? 5 : t > .69 ? 4 : c > .585 ? 3 : b > .57 ? 2 : a > .5 ? 1 : 0; },
    fl: (u, v) => { const x = u + (n1(u, v, 10, 621) - .5) * .06, y = v + (n1(u, v, 10, 623) - .5) * .035, a = n1(x, y * 4, 3, 625), b = n1(x, y * 4, 4, 627); return a > .565 ? 1 : b > .555 ? 2 : 0; },
    px: (u, v) => { const q = 64, x = Math.floor(u * q) / q, y = Math.floor(v * q) / q, j = (_h(x * q | 0, y * q | 0, 31) - .5) * .16, a = n1(x, y, 6, 631) + j, b = n1(x, y, 7, 633) + j, c = n1(x, y, 9, 635) - j; return c > .62 ? 3 : b > .575 ? 2 : a > .51 ? 1 : 0; },
    bl: (u, v) => { const x = u + (n1(u, v, 9, 641) - .5) * .09, y = v + (n1(u, v, 9, 643) - .5) * .07, a = n1(x, y, 4, 645), b = n1(x, y, 6, 647); return a > .56 ? 1 : b > .59 ? 2 : 0; },
  }[C.k];
  return TEX[key] = genTex(N, (u, v, o) => { const c = L[f(u, v)], m = .94 + (_h(u * N | 0, v * N | 0, 7) - .5) * .1 + (n1(u, v, 5, 651) - .5) * .12; setc(o, ...c, m); o.h = 0; }, 0).map;
}
/* образец рисунка для меню */
function camoSwatch(id) { const t = camoTex(id); if (!t) return ''; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const d = new ImageData(new Uint8ClampedArray(t.image.data), N, N); c.getContext('2d').putImageData(d, 0, 0); return c.toDataURL(); }

/* ---------- материал ---------- */
/* зоны сетки бойца: x — снаряжение, y — шлем, z — перчатки, ботинки, наколенники; остальное — форма */
function lookZones() {
  const g = ASSETS.geo.soldier; if (g.attributes.zn) return; helmGeo(); const p = g.attributes.position, S = g.attributes.skinIndex, W = g.attributes.skinWeight, Z = new Uint8Array(p.count * 4), sum = (i, L) => { let s = 0; for (let k = 0; k < 4; k++) if (L.includes(S.getComponent(i, k))) s += W.getComponent(i, k); return s; };
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), x = Math.abs(p.getX(i)); if (sum(i, [0]) > .5 && y > .975 && y < 1.5 && !(y > 1.45 && x < .085)) Z[i * 4] = 255; if (sum(i, [10, 11, 12, 13]) > .45 || (y < .2 && sum(i, [7, 8]) > .3) || (y > .43 && y < .585 && z < -.085 && sum(i, [5, 6, 7, 8]) > .5)) Z[i * 4 + 2] = 255; } for (const i of ASSETS.helmI) { Z[i * 4] = Z[i * 4 + 2] = 0; Z[i * 4 + 1] = 255; }
  g.setAttribute('zn', new THREE.BufferAttribute(Z, 4, true)); const h = ASSETS.helmG, H = new Uint8Array(h.attributes.position.count * 4); for (let i = 0; i < H.length; i += 4) H[i + 1] = 255; h.setAttribute('zn', new THREE.BufferAttribute(H, 4, true)); { const b = new Float32Array(h.attributes.position.array); for (let i = 0; i < b.length; i += 3) { b[i + 1] += 1.72; b[i + 2] -= .03; } h.setAttribute('bp', new THREE.BufferAttribute(b, 3)); } g.setAttribute('bp', p);
}
const LOOK_F = `
uniform sampler2D camo; uniform vec4 camoK; uniform vec4 gearC; uniform vec3 keepM; uniform vec3 baseT; varying vec3 vBp; varying vec3 vBn; varying vec4 vZn;
vec3 camoAt(){ vec3 n = pow(abs(normalize(vBn)), vec3(10.)); n /= n.x + n.y + n.z; vec3 q = vBp * camoK.y; return texture2D(camo, q.zy).rgb * n.x + texture2D(camo, q.xz).rgb * n.y + texture2D(camo, q.xy + .37).rgb * n.z; }`;
/* запечённая ткань даёт складки и швы, а цвет берётся из рисунка; кожу узнаём по оттенку и не трогаем */
const LOOK_B = `#include <map_fragment>
{ vec3 o = diffuseColor.rgb; float sk = smoothstep(1.3, 1.65, o.r / max(o.g, .004)) * (1. - max(vZn.y, vZn.x) * .9), L = dot(o, vec3(.3, .59, .11)); float dt = clamp(pow(max(L, .002) / .088, .55), .16, 1.55), dg = clamp(pow(max(L, .002) / .088, .8), .14, 1.7);
  vec3 cl = camoK.x > .5 ? camoAt() * dt : o * baseT; vec3 gr = gearC.a > .5 ? gearC.rgb * dg : (camoK.x > .5 ? camoAt() * dg : cl); vec3 kp = camoK.x > .5 ? vec3(L) * vec3(1.04, 1., .84) * keepM : cl;
  float a = smoothstep(.35, .65, vZn.x), b = smoothstep(.35, .65, vZn.y), c = smoothstep(.35, .65, vZn.z); vec3 r = mix(mix(mix(cl, gr, a), cl, b), kp, c); diffuseColor.rgb = mix(r, o, sk); }`;
/* накладное снаряжение: своя ткань, цвет вершины — складки и тени; где вершина помечена зоной z, цвет не меняется */
const LOOK_X = `#include <color_fragment>
{ vec3 o = diffuseColor.rgb; vec3 f = camoK.x > .5 ? camoAt() : vec3(.105, .1, .06) * baseT; vec3 g = gearC.a > .5 ? gearC.rgb : f; diffuseColor.rgb = mix(o * mix(f, g, vZn.x) * 1.5, o, step(.5, vZn.z)); }`;
function lookShader(m, lk, oi, body) {
  const C = CAMO[lk.c], g = GEARC[lk.g].c, U = { camo: { value: camoTex(lk.c) }, camoK: { value: new THREE.Vector4(C.k ? 1 : 0, { px: 2.1, mc: 1.7, fl: 1.8, bl: 1.6 }[C.k] || 1, 0, 0) }, gearC: { value: g === undefined ? new THREE.Vector4(0, 0, 0, 0) : (() => { const c = new THREE.Color(g); return new THREE.Vector4(c.r, c.g, c.b, 1); })() }, keepM: { value: new THREE.Vector3(...(C.m || [1, 1, 1])) }, baseT: { value: new THREE.Vector3(...OUTFITS.mate[oi % OUTFITS.mate.length].t) } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 zn; attribute vec3 bp; varying vec3 vBp; varying vec3 vBn; varying vec4 vZn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBp = bp; vBn = normal; vZn = zn;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + LOOK_F).replace(body ? '#include <map_fragment>' : '#include <color_fragment>', body ? LOOK_B : LOOK_X); }; m.customProgramCacheKey = () => 'look' + (body ? 1 : 0); return m;
}
const lookKey = (lk, oi) => lk.c + '_' + lk.g + (lk.c === 'std' ? oi % OUTFITS.mate.length : '');
function lookMat(lk, oi, side) { lookZones(); const k = 'lk' + lookKey(lk, oi) + (side ? 'd' : ''); return MAT[k] ??= lookShader(new THREE.MeshStandardMaterial({ map: ASSETS.tex.soldier_c, normalMap: ASSETS.tex.soldier_n, roughness: .88, envMapIntensity: 1.7, side: side ? THREE.DoubleSide : THREE.FrontSide }), lk, oi, true); }
function lookSoft(lk, oi) { return MAT['lx' + lookKey(lk, oi)] ??= lookShader(new THREE.MeshStandardMaterial({ map: TEX.fabric.map, normalMap: TEX.fabric.normalMap, vertexColors: true, roughness: .92, envMapIntensity: 1.7, side: THREE.DoubleSide }), lk, oi, false); }
const lookHood = lk => MAT['hood' + CAMO[lk.c].h] ??= new THREE.MeshStandardMaterial({ map: TEX.fabric.map, normalMap: TEX.fabric.normalMap, color: new THREE.Color(CAMO[lk.c].h).multiplyScalar(1.5), roughness: .95, side: THREE.DoubleSide, envMapIntensity: 1.7 });
/* рукава в руках от первого лица: тот же рисунок, что видят другие */
function lookSleeve() {
  const m = MAT.tGlove; if (!m || !ASSETS.ok) return; const C = CAMO[Look.cur.c]; if (!m.userData.lk) { const U = m.userData.lk = { camo: { value: null }, camoK: { value: 0 } }; m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBp; varying vec3 vBn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBp = position; vBn = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D camo; uniform float camoK; varying vec3 vBp; varying vec3 vBn;').replace('#include <map_fragment>', `#include <map_fragment>
    if (camoK > .5) { vec3 n = pow(abs(normalize(vBn)), vec3(10.)); n /= n.x + n.y + n.z; vec3 q = vBp * 2.6; vec3 c = texture2D(camo, q.zy).rgb * n.x + texture2D(camo, q.xz).rgb * n.y + texture2D(camo, q.xy).rgb * n.z; float L = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = mix(diffuseColor.rgb, c * clamp(pow(max(L, .003) / .14, .3), .45, 1.25), smoothstep(.088, .094, vBp.y)); }`); }; m.customProgramCacheKey = () => 'sleeve'; m.needsUpdate = true; }
  m.userData.lk.camo.value = camoTex(Look.cur.c) || TEX.fabric.map; m.userData.lk.camoK.value = C.k ? 1 : 0;
}

/* ---------- снаряжение ---------- */
/* сборщик: мягкие части, пластик и стекло; bone — к какой кости крепится */
class Kit {
  constructor() { this.L = { soft: [], hard: [], lens: [] }; }
  add(g, o = {}) {
    const n = g.attributes.position.count, C = new Float32Array(n * 3), Z = new Uint8Array(n * 4), S = new Uint8Array(n * 4), W = new Uint8Array(n * 4), c = new THREE.Color(o.c ?? 0xffffff), k = o.shade || (() => 1), p = g.attributes.position; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); const uv = g.attributes.uv, N = g.attributes.normal;
    for (let i = 0; i < n; i++) { const s = k(p.getX(i), p.getY(i), p.getZ(i), i); C.set([c.r * s, c.g * s, c.b * s], i * 3); Z[i * 4] = o.c === undefined || o.t ? (o.cloth ? 0 : 255) : 0; Z[i * 4 + 2] = o.c === undefined || o.t ? 0 : 255; S[i * 4] = o.b || 0; W[i * 4] = 255; const x = Math.abs(N.getX(i)), y = Math.abs(N.getY(i)), z = Math.abs(N.getZ(i)); uv.setXY(i, (x > y && x > z ? p.getZ(i) : p.getX(i)) * 6, (y > x && y > z ? p.getZ(i) : p.getY(i)) * 6); }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('zn', new THREE.BufferAttribute(Z, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'zn', 'skinIndex', 'skinWeight'].includes(a)) g.deleteAttribute(a); this.L[o.m || 'soft'].push(g.index ? g.toNonIndexed() : g);
  }
  /* набитый подсумок: сверхэллипсоид, e — насколько он угловат */
  pil(w, h, d, x, y, z, o = {}) {
    const q = o.q || 6, g = new THREE.BoxGeometry(2, 2, 2, q, q, q), p = g.attributes.position, N = g.attributes.normal, e = o.e || 5, R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), v = V3(), n = V3(), sg = Math.sign, ab = Math.abs;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); /* гуще к рёбрам */ for (const k of 'xyz') v[k] = sg(v[k]) * ab(v[k]) ** .7; const s = (ab(v.x) ** e + ab(v.y) ** e + ab(v.z) ** e) ** (-1 / e); v.multiplyScalar(s); n.set(sg(v.x) * ab(v.x) ** (e - 1) / w, sg(v.y) * ab(v.y) ** (e - 1) / h, sg(v.z) * ab(v.z) ** (e - 1) / d).normalize(); v.set(v.x * w, v.y * h, v.z * d); if (o.f) o.f(v, n); v.applyMatrix4(R); n.applyMatrix4(R); p.setXYZ(i, v.x + x, v.y + y, v.z + z); N.setXYZ(i, n.x, n.y, n.z); } this.add(g, o); return this;
  }
  /* лента вдоль линии: стропа, шнур, антенна */
  band(pts, w, t, o = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map(q => V3(...q))), n = o.n || 14, s = o.round || 0, sh = []; if (s) for (let i = 0; i < s; i++) sh.push([Math.cos(i / s * 6.2832) * w, Math.sin(i / s * 6.2832) * w]); else sh.push([-w, -t], [w, -t], [w, t], [-w, t]);
    const P = [], I = [], up = V3(...(o.out || [0, 0, 1])), T = V3(), A = V3(), B = V3(), m = sh.length; for (let i = 0; i <= n; i++) { const q = c.getPoint(i / n); c.getTangent(i / n, T); const u = o.ctr ? B.set(q.x - o.ctr[0], q.y - o.ctr[1], q.z - o.ctr[2]).clone() : up; A.crossVectors(T, u).normalize(); B.crossVectors(A, T).normalize(); const k = o.taper ? 1 - i / n * o.taper : 1; for (const [a, b] of sh) P.push(q.x + (A.x * a + B.x * b) * k, q.y + (A.y * a + B.y * b) * k, q.z + (A.z * a + B.z * b) * k); if (i) for (let j = 0; j < m; j++) { const a = (i - 1) * m + j, b = (i - 1) * m + (j + 1) % m; I.push(a, b, a + m, b, b + m, a + m); } }
    for (const [i, f] of [[0, 1], [n, 0]]) for (let j = 1; j < m - 1; j++) I.push(i * m, i * m + (f ? j + 1 : j), i * m + (f ? j : j + 1)); let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (!s) g = g.toNonIndexed(); g.computeVertexNormals(); this.add(g, o); return this;
  }
  /* поверхность вокруг головы: rows — [высота, прибавка к радиусу], rad(угол, высота) — радиус; угол 0 — вперёд */
  shell(rows, rad, o = {}) {
    const N = o.n || 40, a0 = o.a0 ?? -Math.PI, a1 = o.a1 ?? Math.PI, P = [], I = []; for (const r of rows) for (let k = 0; k <= N; k++) { const a = lerp(a0, a1, k / N), [y, q, dz] = typeof r === 'function' ? r(a) : r, R = rad(a, y) + q; P.push(Math.sin(a) * R, y, HOODZ - Math.cos(a) * R + (dz || 0)); }
    for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < N; k++) { const a = j * (N + 1) + k, b = a + N + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); this.add(g, { b: 9, ...o }); return this;
  }
  /* сдвинуть всё снаряжение дальше zMin к спине */
  back(z, d) { for (const k in this.L) for (const g of this.L[k]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > z) p.setZ(i, p.getZ(i) - d * smooth(z, z + .03, p.getZ(i))); } return this; }
  done() { const o = {}; for (const k in this.L) if (this.L[k].length) { const g = o[k] = mergeGeometries(this.L[k]); g.setAttribute('bp', g.attributes.position); } return o; }
}
const headR = (a, y) => { const h = hoodAt(y), c = Math.cos(a), s = Math.sin(a), f = c > 0 ? h[1] : h[2]; return 1 / Math.hypot(s / h[0], c / f); };
/* радиус шлема по углу: замеры модели через 30° на двух высотах, от центра головы */
const HELR = [[1.72, [.116, .108, .11, .116, .124, .131, .134]], [1.75, [.106, .091, .089, .096, .108, .118, .12]]];
const helmR = (a, y) => { const t = Math.abs(a) / Math.PI * 6, i = Math.min(5, t | 0), f = t - i, at = r => lerp(r[i], r[i + 1], f), k = (y - 1.72) / .03; return lerp(at(HELR[0][1]), at(HELR[1][1]), clamp(k, -.4, 1.3)); };
const BLK = 0x1b1c1c, PLA = 0x2b2d28;
const KITS = {
  /* активные наушники с микрофоном; band — дужка поверх головы */
  hs(K, band) {
    for (const s of [-1, 1]) { K.pil(.021, .039, .031, s * .099, 1.643, -.028, { m: 'hard', c: PLA, e: 3.6, b: 9 }); K.pil(.008, .03, .024, s * .119, 1.645, -.028, { m: 'hard', c: 0x3a3c33, e: 3, b: 9 }); K.pil(.012, .043, .035, s * .086, 1.643, -.028, { c: BLK, e: 3, b: 9 }); K.pil(.004, .011, .004, s * .124, 1.638, -.02, { m: 'hard', c: BLK, e: 4, q: 3, b: 9 }); }
    K.band([[-.108, 1.625, -.05], [-.098, 1.6, -.1], [-.07, 1.588, -.143], [-.03, 1.588, -.166]], .0028, 0, { m: 'hard', c: BLK, round: 6, b: 9 }); K.pil(.012, .008, .008, -.022, 1.588, -.169, { c: BLK, e: 2.4, q: 4, b: 9 }); K.band([[.105, 1.61, -.01], [.1, 1.56, .03], [.085, 1.5, .05], [.075, 1.47, .06]], .0024, 0, { m: 'hard', c: BLK, round: 5, b: 9 });
    if (band) K.band([[-.103, 1.672, -.03], [-.107, 1.735, -.032], [-.079, 1.797, -.035], [0, 1.8175, -.036], [.079, 1.797, -.035], [.107, 1.735, -.032], [.103, 1.672, -.03]], .012, .004, { m: 'hard', c: PLA, ctr: [0, 1.7, -.03], n: 26, b: 9 });
  },
  gog(K) {
    const y = 1.742, W = .98, r = (a, q) => helmR(a, q); /* оправа, стекло, уплотнитель и ремень вокруг шлема */
    const fr = (h, q) => a => { const k = Math.abs(a) / W, e = h * (1 - k ** 4 * .45), n = Math.max(0, 1 - Math.abs(a) / .16) * .006; return [y + e - (h < 0 ? -n : 0), q]; };
    K.shell([fr(-.03, .002), fr(-.032, .02), fr(-.027, .029), fr(.027, .029), fr(.032, .02), fr(.03, .002)], r, { a0: -W, a1: W, n: 28, m: 'hard', c: BLK }); K.shell([fr(-.024, .0285), fr(-.021, .0325), fr(0, .034), fr(.021, .0325), fr(.024, .0285)], r, { a0: -W * .93, a1: W * .93, n: 28, m: 'lens', c: 0xffffff });
    for (const s of [-1, 1]) { const a = s * W, R = helmR(a, y) + .012; K.pil(.012, .021, .014, Math.sin(a) * R, y, HOODZ - Math.cos(a) * R, { m: 'hard', c: BLK, e: 4, q: 4, r: [0, -a, 0], b: 9 }); }
    const st = h => a => { const k = (Math.abs(a) - W) / (Math.PI - W); return [y - k * .022 + h, .0055 - Math.abs(h) * .1]; }; for (const s of [-1, 1]) K.shell([st(-.0125), st(-.004), st(.004), st(.0125)], r, { a0: s > 0 ? W : -Math.PI, a1: s > 0 ? Math.PI : -W, n: 22, c: 0x2c2e26 });
  },
  cap(K) {
    const cr = (a, y) => headR(a, Math.min(y, 1.725)), crown = [[1.7, .0075], [1.715, .0085], [1.735, .0085], [1.755, .005], [1.772, -.003]]; K.shell(crown, cr, { cloth: 1, shade: (x, y) => .8 + smooth(1.7, 1.73, y) * .25 });
    { const R0 = a => cr(a, 1.772) - .003, H = [1, .9, .76, .58, .36, .1, 0], P = H.map((k, i) => a => [1.772 + [0, .012, .022, .0305, .036, .0385, .039][i], R0(a) * k]); K.shell(P, () => 0, { cloth: 1 }); K.pil(.007, .004, .007, 0, 1.812, HOODZ, { e: 2.4, q: 4, cloth: 1, b: 9 }); }
    /* швы, козырёк, околыш */ for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * 6.2832, at = (y, q) => { const R = q; return [Math.sin(a) * R, y, HOODZ - Math.cos(a) * R]; }; K.band([at(1.705, headR(a, 1.705) + .0095), at(1.74, cr(a, 1.74) + .0085), at(1.773, cr(a, 1.772) - .0028), at(1.7945, (cr(a, 1.772) - .003) * .77), at(1.809, (cr(a, 1.772) - .003) * .32)], .0028, .0006, { cloth: 1, ctr: [0, 1.7, HOODZ], shade: () => .8, b: 9 }); }
    const W = 1.02, br = (k, t) => a => { const u = a / W, e = Math.sqrt(Math.max(0, 1 - u * u)); return [1.705 - k * .012 - Math.abs(u) ** 2 * .02 * (.35 + k) + t, .0085 + k * .078 * e]; }; K.shell([br(0, 0), br(.25, .001), br(.5, .001), br(.75, .0005), br(1, 0), br(1, -.004), br(.5, -.004), br(0, -.004)], (a) => headR(a, 1.705), { a0: -W, a1: W, n: 28, cloth: 1, shade: (x, y, z) => z < -.2 ? .85 : 1 }); KITS.hs(K, 1);
  },
  boo(K) {
    const cr = (a, y) => headR(a, Math.min(y, 1.725)), wob = a => Math.sin(a * 3 + 1) * .004 + Math.sin(a * 5) * .0025; K.shell([[1.698, .009], [1.72, .012], [1.745, .012], [1.768, .009], [1.783, .002]], cr, { cloth: 1, shade: (x, y) => .82 + smooth(1.7, 1.74, y) * .2 }); { const R0 = a => cr(a, 1.783) + .002, P = [1, .93, .8, .5, 0].map((k, i) => a => [1.783 + [0, .01, .016, .019, .0195][i], R0(a) * k]); K.shell(P, () => 0, { cloth: 1 }); }
    const br = (k, t) => a => [1.7 - k * (.022 + .012 * Math.sin(a) ** 2) + wob(a) * k * 1.6 + t, .009 + k * .062]; K.shell([br(0, 0), br(.33, .002), br(.66, .002), br(1, 0), br(1, -.0035), br(.5, -.0025), br(0, -.004)], a => headR(a, 1.7), { cloth: 1, n: 56, shade: (x, y, z) => .9 }); K.shell([[1.712, .0115], [1.713, .0135], [1.73, .0138], [1.731, .0118]], cr, { shade: () => .85 }); for (const s of [-1, 1]) K.band([[s * .1, 1.69, -.03], [s * .092, 1.62, -.06], [s * .05, 1.55, -.11], [0, 1.53, -.118]], .0022, 0, { c: 0x2a2b22, round: 5, b: 9 });
  },
  /* рюкзак поверх спинки жилета */
  pack(K) {
    const sh = (x, y, z) => .72 + smooth(.22, .33, z) * .32 - (Math.sin(y * 61) * .5 + .5) * .05, wr = (v, n) => { v.z += Math.sin(v.y * 38 + v.x * 17) * .0035 * n.z; v.x += Math.sin(v.y * 31 + v.z * 23) * .003 * n.x; };
    K.pil(.148, .222, .088, 0, 1.25, .3, { e: 5, q: 12, f: wr, shade: sh }); K.pil(.142, .043, .092, 0, 1.468, .302, { e: 3.6, q: 9, f: wr, shade: () => .96, r: [-.1, 0, 0] }); K.pil(.112, .1, .036, 0, 1.147, .396, { e: 5, q: 9, f: wr, shade: () => 1.04 }); K.pil(.106, .052, .024, 0, 1.342, .391, { e: 4.6, q: 8, f: wr, shade: () => 1.02 }); for (const s of [-1, 1]) { K.pil(.03, .1, .055, s * .164, 1.155, .3, { e: 4, q: 7, f: wr, shade: () => .93 }); K.pil(.032, .012, .057, s * .164, 1.25, .3, { e: 5, q: 5, shade: () => .75 }); }
    /* молнии, стропы, пряжки, ручка */ for (const [y, w, z] of [[1.236, .1, .418], [1.39, .094, .401]]) K.band([[-w, y - .02, z - .008], [-w * .8, y, z], [w * .8, y, z], [w, y - .02, z - .008]], .0026, .0012, { c: BLK }); for (const y of [1.11, 1.145, 1.18]) K.band([[-.1, y, .4335], [0, y, .4345], [.1, y, .4335]], .0105, .0012, { out: [0, 0, 1], shade: () => .82 }); for (const x of [-.07, .07]) { K.band([[x, 1.505, .29], [x, 1.5, .375], [x, 1.42, .404], [x, 1.3, .419], [x, 1.255, .41]], .0105, .0015, { ctr: [x, 1.2, .2], shade: () => .7, n: 18 }); K.pil(.015, .011, .005, x, 1.302, .424, { m: 'hard', c: BLK, e: 6, q: 3 }); K.band([[x, 1.05, .41], [x, 1.02, .37], [x, 1.03, .3]], .0105, .0015, { ctr: [x, 1.2, .3], shade: () => .7 }); }
    K.band([[-.035, 1.5, .225], [-.03, 1.535, .222], [.03, 1.535, .222], [.035, 1.5, .225]], .009, .004, { out: [0, 0, 1], shade: () => .7 }); { const g = new THREE.CylinderGeometry(.047, .047, .29, 18, 1).rotateZ(Math.PI / 2); g.translate(0, 1.0, .3); K.add(g, { cloth: 1, shade: () => .8 }); for (const s of [-1, 1]) { const c = new THREE.TorusGeometry(.048, .0035, 5, 20).rotateY(Math.PI / 2); c.translate(s * .085, 1.0, .3); K.add(c, { c: BLK }); for (const r of [.012, .024, .036]) { const e = new THREE.TorusGeometry(r, .0018, 4, 18).rotateY(Math.PI / 2); e.translate(s * .1455, 1.0, .3); K.add(e, { c: 0x23241d }); } } }
    for (const s of [-1, 1]) { K.band([[s * .115, 1.44, .235], [s * .125, 1.497, .15], [s * .128, 1.512, .04], [s * .127, 1.487, -.05], [s * .126, 1.42, -.106], [s * .13, 1.33, -.128]], .021, .0055, { ctr: [s * .12, 1.3, .06], n: 24, shade: () => .86 }); K.band([[s * .13, 1.335, -.13], [s * .15, 1.24, -.125], [s * .172, 1.16, -.06]], .009, .0015, { ctr: [s * .1, 1.2, .05], shade: () => .6 }); } K.back(.19, .035);
  },
  /* штурмовая: противоосколочный ворот, наплечники, кобура на бедре */
  asl(K) {
    const O = 1.05, N = 30, col = (r, y0, y1, k) => { const P = [], I = [], row = [[r, y0], [r + .013, y0 + .008], [r + .017, (y0 + y1) / 2], [r + .012, y1 - .004], [r + .003, y1], [r - .006, y1 - .008], [r - .004, y0]]; row.forEach(([q, y]) => { for (let i = 0; i <= N; i++) { const a = O + i / N * (6.2832 - 2 * O), lo = 1 - Math.sin((i / N) * Math.PI) ** .6; P.push(Math.sin(a) * q * 1.08, y - lo * .02 * (y > (y0 + y1) / 2 ? 1 : 0) + Math.cos(a) * -.008, .02 - Math.cos(a) * q); } }); for (let j = 0; j < row.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); K.add(g, { shade: (x, y) => .78 + smooth(y0, y1, y) * .25 }); }; col(.1, 1.462, 1.545); for (const s of [-1, 1]) K.pil(.012, .034, .021, s * .098, 1.5, -.035, { e: 4, q: 5, shade: () => .95, r: [0, -s * .5, 0] });
    for (const s of [-1, 1]) { const b = s < 0 ? 1 : 2, d = [s * .65, -.76], n = [s * .76, .65], at = (l, h, z) => [s * .19 + d[0] * l + n[0] * h, 1.4 + d[1] * l + n[1] * h, z], rz = s < 0 ? -.707 : .707, bend = q => (v, m) => { v.x -= s * (v.z * v.z) * q; m.z += s * m.x * v.z * q * 2 * s; m.normalize(); }; const A = at(.03, .072, 0), B = at(.125, .07, 0); K.pil(.014, .062, .074, ...A, { r: [0, 0, rz], e: 5, q: 9, b, f: bend(5.5), shade: () => 1 }); K.pil(.011, .045, .066, ...B, { r: [0, 0, rz], e: 5, q: 8, b, f: bend(6), shade: () => .9 }); for (const l of [.005, .035, .065]) { const c = [-.045, 0, .045].map(z => at(l, .0885 - z * z * 5.6, z)); K.band(c, .0085, .0014, { out: [n[0], n[1], 0], b, shade: () => .76 }); } K.band([-.075, -.05, .05, .075].map(z => at(.13, .083 - z * z * 6.5, z)), .01, .0016, { out: [n[0], n[1], 0], b, shade: () => .62 }); }
    /* кобура с пистолетом: правое бедро, кость 6 */ const r = [0, 0, .1]; K.pil(.012, .1, .05, .212, .755, -.005, { r, e: 6, q: 6, b: 6, shade: () => .9 }); K.pil(.019, .075, .034, .236, .745, -.008, { r, e: 5, q: 6, b: 6, m: 'hard', c: PLA }); K.pil(.0135, .05, .024, .232, .835, .012, { r: [-.32, 0, .1], e: 6, q: 5, b: 6, m: 'hard', c: BLK }); K.pil(.0125, .016, .05, .23, .806, -.012, { r, e: 7, q: 4, b: 6, m: 'hard', c: 0x232425 }); for (const y of [.71, .8]) K.band(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 6.2832, x = .1 + (.93 - y) * .12; return [x + Math.cos(a) * .104, y - Math.cos(a) * .008, .002 + Math.sin(a) * .115]; }), .011, .0018, { ctr: [.12, y, 0], n: 30, b: 6, c: 0x26271f }); K.band([[.19, .97, .005], [.205, .9, .003], [.21, .84, 0]], .016, .002, { out: [1, 0, 0], b: 6, shade: () => .7 });
  },
  /* ранцевая рация, антенна, трубка на плече */
  rad(K) {
    K.pil(.122, .15, .052, 0, 1.262, .268, { e: 6, q: 9, shade: (x, y, z) => .72 + smooth(.22, .3, z) * .3 }); K.pil(.108, .016, .044, 0, 1.42, .268, { e: 8, q: 6, m: 'hard', c: PLA }); for (const [x, z, r] of [[-.07, .265, .012], [-.035, .27, .009], [0, .262, .011]]) { const g = new THREE.CylinderGeometry(r, r * 1.1, .018, 12); g.translate(x, 1.444, z); K.add(g, { m: 'hard', c: BLK }); } K.pil(.024, .003, .014, .04, 1.437, .27, { e: 7, q: 3, m: 'hard', c: 0x4a5540 }); { const g = new THREE.CylinderGeometry(.009, .011, .05, 10); g.translate(.082, 1.455, .268); K.add(g, { m: 'hard', c: BLK }); } K.band([[.082, 1.475, .268], [.083, 1.66, .275], [.086, 1.86, .3], [.092, 2.04, .345]], .0036, 0, { round: 6, taper: .65, n: 18, m: 'hard', c: BLK });
    K.pil(.085, .055, .02, 0, 1.19, .325, { e: 5, q: 7, shade: () => 1.02 }); for (const x of [-.06, .06]) { K.band([[x, 1.42, .235], [x, 1.43, .31], [x, 1.36, .326], [x, 1.2, .3485], [x, 1.115, .3], [x, 1.11, .24]], .011, .0016, { ctr: [x, 1.26, .26], n: 22, shade: () => .66 }); K.pil(.015, .011, .005, x, 1.31, .334, { e: 6, q: 3, m: 'hard', c: BLK }); }
    /* трубка и витой провод на левой лямке */ K.pil(.017, .036, .014, -.128, 1.392, -.125, { r: [.25, .15, .12], e: 5, q: 6, m: 'hard', c: PLA }); K.pil(.011, .011, .003, -.129, 1.405, -.1395, { r: [.25, .15, .12], e: 3, q: 4, m: 'hard', c: BLK }); K.band(Array.from({ length: 90 }, (_, i) => { const t = i / 89, a = i * .9, c = new THREE.CatmullRomCurve3([V3(-.128, 1.42, -.112), V3(-.133, 1.505, -.05), V3(-.13, 1.526, .05), V3(-.115, 1.49, .19), V3(-.07, 1.45, .258)]).getPoint(t); return [c.x + Math.cos(a) * .0045, c.y + Math.sin(a) * .0045, c.z + Math.sin(a) * .003]; }), .0019, 0, { round: 4, n: 240, m: 'hard', c: BLK }); K.back(.19, .024);
  },
};
/* готовые сетки снаряжения: одна на всех */
const _kits = {};
const kitGeo = n => _kits[n] ??= (() => { const K = new Kit(); KITS[n](K); return K.done(); })();
const kitMat = (k, lk, oi) => k === 'soft' ? lookSoft(lk, oi) : k === 'hard' ? MAT.lkHard ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .1, envMapIntensity: 1.4, side: THREE.DoubleSide }) : MAT.lkLens ??= new THREE.MeshStandardMaterial({ color: 0x1a1712, roughness: .06, metalness: .75, envMapIntensity: 2.2, side: THREE.DoubleSide });
/* шлем вместо снятой головы: тело без головы и скорлупа, лицо закрывает балаклава */
function maskGeo() { if (ASSETS.maskG) return ASSETS.maskG; lookZones(); const g = bareGeos().body.clone(), n = g.index.array; g.setIndex([...n, ...ASSETS.helmI]); return ASSETS.maskG = g; }
/* одеть сетку бойца по облику */
function dressSkin(K, lk, oi) {
  lookZones(); const H = HEADS[lk.h], M = K.mesh, mt = lookMat(lk, oi), hood = lookHood(lk), b = bareGeos(); for (const g of [b.body]) if (!g.attributes.zn) { g.setAttribute('zn', ASSETS.geo.soldier.attributes.zn); g.setAttribute('bp', ASSETS.geo.soldier.attributes.bp); }
  K.helm = !!H.helm; K.base = K.mk(!H.helm ? b.body : H.hood ? maskGeo() : ASSETS.geo.soldier, mt); M.add(K.base); if (H.hood) M.add(K.hood = K.mk(b.hood, hood)); K.hx = []; const put = n => { const L = [], g = kitGeo(n); for (const k in g) { const m = K.mk(g[k], kitMat(k, lk, oi)); L.push(m); M.add(m); } return L; };
  if (H.x) put(H.x); if (H.y) K.hx = put(H.y); const v = VESTS[lk.v].x; if (v) put(v); K.offM = () => { const L = [K.mk(b.body, mt)]; if (!H.hood) L.push(K.mk(b.hood, hood)); return L; };
}
/* сбитый шлем уносит с собой очки */
function lookHelmX(m, lk, oi) { const y = HEADS[lk.h].y; if (!y) return; const g = kitGeo(y); for (const k in g) { const q = new THREE.Mesh(g[k], kitMat(k, lk, oi)); q.position.set(0, -1.72, .03); q.castShadow = true; m.add(q); } }

/* ---------- раздел «Боец» в мастерской ---------- */
Object.assign(Armory, {
  showMe() {
    if (this.m) { this.pivot.remove(this.m.root); this.m.root.traverse(o => o.isMesh && o.geometry.dispose()); } this.m = { root: new THREE.Group(), anchors: {} }; this.pivot.add(this.m.root); this.span = 1.9; if (!this.fl) { const f = this.fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), new THREE.MeshStandardMaterial({ map: TEX.concrete.map, normalMap: TEX.concrete.normalMap, color: 0x5b5a50, roughness: .95, envMapIntensity: .5 })); f.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 1.6 : 3.6); }); f.rotation.x = -Math.PI / 2; f.position.set(0, -.95, 1.4); f.receiveShadow = true; this.scene.add(f); } this.meBody(); this.render();
  },
  meBody() { this.me?.dispose(); this.me = null; const b = this.me = new Body(this.scene, 'mate', Net.on ? Net.id : 0, this.builds[this.prim], Look.cur); this.mePose(.3); return b; },
  meOff() { this.spot.intensity = 2.6; this.me?.dispose(); this.me = null; if (this.fl) this.fl.visible = false; this.scene.fog.density = .12; },
  mePose(dt) { const b = this.me; if (!b) return; b.pose({ pos: this._mp ??= V3(0, -.95, .35), yaw: Math.PI + .5 + this.ry * 1.4, pitch: -.02, crouch: 0, prone: 0, lean: 0, vx: 0, vz: 0, aim: 0 }, dt); b.sync(); },
  renderMe() {
    this.tabs(); const L = Look.cur, h = HEADS[L.h]; $('wn').textContent = 'Боец'; $('ws').textContent = `${CAMO[L.c].n}, ${h.n.toLowerCase()}`; $('stats').innerHTML = `<p class="nt">Другие игроки видят вас таким же.</p>` + (h.helm ? '' : '<p class="nt dn">Без шлема попадание в голову всегда убивает.</p>'); this.slots = this.top = this.bot = []; $('chips').innerHTML = $('ln').innerHTML = ''; $('sh').textContent = 'Облик'; $('breset').hidden = true;
    const sw = (k, id, q) => k === 'c' ? `<i style="${CAMO[id].k ? `background-image:url(${(this.sws ??= {})[id] ??= camoSwatch(id)})` : 'background:linear-gradient(135deg,#77765a,#5b5b47 50%,#7d7f63)'}"></i>` : k === 'g' ? `<i style="${q.c === undefined ? (CAMO[L.c].k ? `background-image:url(${this.sws[L.c]})` : 'background:linear-gradient(135deg,#77765a,#5b5b47 50%,#7d7f63)') : `background:#${q.c.toString(16).padStart(6, '0')}`}"></i>` : '', top = $('side').scrollTop;
    $('sl').innerHTML = LOOK_K.map(([k, n, T]) => `<h4>${n}</h4><div class="lk ${k === 'c' || k === 'g' ? 'sq' : ''}" role="group" aria-label="${n}">` + Object.entries(T).map(([id, q]) => `<button data-k="${k}" data-v="${id}" class="${L[k] === id ? 'on' : ''}" aria-pressed="${L[k] === id}">${sw(k, id, q)}<span>${q.n}${q.d && k !== 'g' ? `<small>${q.d}</small>` : ''}</span></button>`).join('') + '</div>').join(''); $('side').scrollTop = top;
    $('sl').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; SND.init(); SND.click('cloth'); Look.set(b.dataset.k, b.dataset.v); this.meBody(); this.render(); $('sl').querySelector(`[data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`)?.focus({ preventScroll: true }); clearTimeout(this.nt); this.nt = setTimeout(() => Net.sendMe(), 300); }; this.foot();
  },
  frameMe(dt) {
    const r = GFX.r, W = innerWidth, H = innerHeight, sw = W < 1100 ? 280 : 340, vw = Math.max(200, W - sw), z = this.zoom, t = clamp((1.05 - z) / .6), d = lerp(1.3, 5.6, clamp((z - .45) / .6)) * Math.max(1, 1 / (W / H * (vw / W) * 1.5)) + Math.max(0, z - 1.05) * 4; this.cam.aspect = W / H; const y = lerp(-.08, .68, t); this.cam.position.set(0, y + .12 + this.rx * .8, d + .35); this.cam.lookAt(0, y, .35); this.cam.setViewOffset(W, H, sw / 2, H * .02 * (1 - t), W, H); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.spot.intensity = .5; this.fl.visible = true; this.scene.fog.density = .035; this.mePose(dt); r.render(this.scene, this.cam);
  },
});
