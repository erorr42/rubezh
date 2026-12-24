'use strict';
/* Мир: рельеф, коллайдеры (OBB), лучи, навигация, карта рейда и полигон. */
// физика материалов: pen — метров на единицу пробития, snd — звук попадания, ric — шанс рикошета
const PHYS = {
  concrete: { pen: .0075, snd: 'stone', ric: .45, dust: 0xa39c90 }, plaster: { pen: .015, snd: 'stone', ric: .1, dust: 0xc4baa5 }, brick: { pen: .0135, snd: 'stone', ric: .3, dust: 0xa06a55 },
  sheet: { pen: .02, snd: 'metal', ric: .2, dust: 0x999999, spark: 1 }, container: { pen: 0, thin: .32, snd: 'metal', ric: .22, dust: 0x888888, spark: 1 }, metal: { pen: .0004, snd: 'metal', ric: .55, dust: 0x777777, spark: 1 }, wood: { pen: .02, snd: 'wood', ric: .02, dust: 0x9a7a55 },
  sand: { pen: .006, snd: 'dirt', ric: 0, dust: 0xb09a70 }, dirt: { pen: 0, snd: 'dirt', ric: .16, dust: 0x6d5a42 }, asphalt: { pen: 0, snd: 'stone', ric: .4, dust: 0x555555 }, steel: { pen: 0, snd: 'gong', ric: .1, dust: 0x777777, spark: 1 }, flesh: { pen: .1, snd: 'flesh', ric: 0, dust: 0x661008 },
};
const PHYS_OF = { rust: 'metal', bark: 'wood', glass: 'sheet', fabric: 'sand', paint: 'plaster', wallp: 'plaster', block: 'plaster', tile: 'concrete', parq: 'wood', pine: 'wood', log: 'wood', ring: 'wood', rug: 'sand', pile: 'sand', pipe: 'metal' };
const US_OF = { wood: .5, sheet: .5, metal: .6, rust: .6, paint: .5, wallp: .94, tile: 1.667, parq: 1, pine: 1, log: 1, block: .8333 }; // повторов текстуры на метр
const tmpM = {};

class World {
  constructor(kind, tod, map) {
    this.kind = kind; this.dm = kind === 'duel' ? DMAPS[duelMap(map)] : null; this.scene = new THREE.Scene(); this.boxes = []; this.cs = 6; this.half = kind === 'range' ? 460 : kind === 'duel' ? 60 : 135; this.gw = Math.ceil(this.half * 2 / this.cs); this.grid = new Array(this.gw * this.gw); this.geo = {}; this.rng = mkRng(1337); this.loot = []; this.targets = []; this.coverPts = []; this.stampId = 0; this.zones = [];
    this.buildHeight(); kind === 'range' ? buildRange(this) : this.dm ? this.dm.build(this) : buildTown(this); this.placeProps(); this.rng = mkRng(4242); this.wet = tod === 'over'; this.finish(); this.ruin = new Ruin(this); setupSky(this, tod); if (this.wet) this.rain();
  }
  /* --- рельеф --- */
  buildHeight() {
    const N = this.N = this.kind === 'range' ? 130 : 180, H = this.half; this.hs = H * 2 / N; this.ht = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = -H + i * this.hs, z = -H + j * this.hs; this.ht[j * (N + 1) + i] = this.rawH(x, z); }
  }
  rawH(x, z) {
    if (this.kind === 'range') { const d = Math.max(0, Math.abs(x) - 26); return Math.min(9, d * .22) + (fbm(x / 200 + 5, z / 200 + 5, 8, 4, 201) - .5) * Math.min(3, d * .2) + (z < -418 ? (-418 - z) * .7 : 0); }
    if (this.kind === 'duel') { const m = this.dm, q = Math.max(Math.abs(x) - m.x - 2, Math.abs(z) - m.z - 2), y = m.h ? m.h(x, z) : 0; return q <= 0 ? y : y * smooth(9, 0, q) + smooth(0, 28, q) * (2 + fbm(x / 270 + .5, z / 270 + .5, 9, 4, 205) * 7); }
    const e = Math.max(Math.abs(x), Math.abs(z)), k = smooth(78, 128, e), n = fbm(x / 270 + .5, z / 270 + .5, 6, 5, 205); const road = Math.min(1, Math.max(smooth(6, 26, Math.abs(z)), 0)); const r2 = z > 0 ? smooth(6, 26, Math.abs(x + 20)) : 1;
    return (k * (n * 13 + 1) + (n - .5) * .9 * smooth(0, 1, k + .25)) * road * r2;
  }
  h(x, z) { // высота по тем же треугольникам, что и меш
    const N = this.N, u = clamp((x + this.half) / this.hs, 0, N - .001), v = clamp((z + this.half) / this.hs, 0, N - .001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, w = N + 1, a = this.ht[j * w + i], b = this.ht[j * w + i + 1], c = this.ht[(j + 1) * w + i], d = this.ht[(j + 1) * w + i + 1];
    return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }
  /* --- геометрия --- */
  addGeo(mat, g) { (this.geo[mat] ??= []).push(g); }
  /* готовый предмет: x, y, z — низ; k — масштаб числом или [x, y, z]; far — с какого расстояния не рисовать. Столкновения ставятся отдельно */
  prop(name, x, y, z, yaw = 0, k = 1, o = {}) { if (ASSETS.pok) { const q = { name, x, y, z, yaw, k: Array.isArray(k) ? k : [k, k, k], ...o }; (this.pr ??= []).push(q); (this.props ??= []).push(q); } return !!ASSETS.pok; }
  placeProps() {
    this.prL = []; const map = {}, cs = 36, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'); for (const p of this.pr || []) (map[p.name + '|' + Math.floor(p.x / cs) + '|' + Math.floor(p.z / cs)] ??= []).push(p);
    for (const key in map) { const L = map[key], [n, i, j] = key.split('|'), g = ASSETS.geo[n], im = new THREE.InstancedMesh(g, MAT[g.userData.mat] || MAT.tCarGlass, L.length); L.forEach((p, q) => { p.im = im; p.ix = q; M.compose(V3(p.x, p.y, p.z), Q.setFromEuler(E.set(p.rx || 0, p.yaw, p.rz || 0)), V3(...p.k)); im.setMatrixAt(q, M); im.setColorAt(q, new THREE.Color(p.col ?? 0xffffff)); }); im.castShadow = !L[0].noshadow; im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'prop_' + n; im.userData.c = [(+i + .5) * cs, (+j + .5) * cs]; im.userData.far = L[0].far || 1e4; this.scene.add(im); this.prL.push(im); }
    this.pr = null;
  }
  /* o: {x,y,z — центр низа, w,h,d, yaw, col, uv смещение, phys, solid, vis} */
  box(mat, x, y, z, w, h, d, o = {}) {
    const yaw = o.yaw || 0; let g = null; if (o.vis !== false) {
      g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); worldUV(g, o.u || 0, o.v ?? y, o.us || (mat === 'brick' && ASSETS.ok ? .6 : US_OF[mat] || .34), mat === 'pine' ? [w, h, d] : null); tint(g, o.col, this.rng, o.ao, o.tk); if (o.grp) g.userData.grp = o.grp; g.rotateY(yaw); g.translate(x, y + h / 2, z); this.addGeo(mat, g);
    }
    if (o.solid !== false) { const b = this.collider(x, y + h / 2, z, w / 2, h / 2, d / 2, yaw, o.phys || PHYS_OF[mat] || mat); if (o.log) b.log = o.log; b.mat = mat; if (g) g.userData.b = b; return b; }
  }
  /* убрать столкновение совсем */
  unbox(b) { b.dead = true; this.cells(b.x - b.ex, b.z - b.ez, b.x + b.ex, b.z + b.ez, i => { const L = this.grid[i], k = L ? L.indexOf(b) : -1; if (k >= 0) L.splice(k, 1); }); const k = this.boxes.lastIndexOf(b); if (k >= 0) this.boxes.splice(k, 1); }
  collider(x, y, z, hx, hy, hz, yaw, phys, extra) {
    const b = { x, y, z, hx, hy, hz, c: Math.cos(yaw), s: Math.sin(yaw), phys, st: 0, ...extra }; const ex = Math.abs(b.c) * hx + Math.abs(b.s) * hz, ez = Math.abs(b.s) * hx + Math.abs(b.c) * hz; b.ex = ex; b.ez = ez; this.boxes.push(b);
    this.cells(x - ex, z - ez, x + ex, z + ez, i => { (this.grid[i] ??= []).push(b); }); return b;
  }
  cells(x0, z0, x1, z1, f) { const c = this.cs, H = this.half, m = this.gw - 1; const a = clamp((x0 + H) / c | 0, 0, m), b = clamp((x1 + H) / c | 0, 0, m), p = clamp((z0 + H) / c | 0, 0, m), q = clamp((z1 + H) / c | 0, 0, m); for (let j = p; j <= q; j++) for (let i = a; i <= b; i++) f(j * this.gw + i); }
  near(x, z, r, out = []) { out.length = 0; const s = ++this.stampId; this.cells(x - r, z - r, x + r, z + r, i => { const L = this.grid[i]; if (L) for (const b of L) if (b.st !== s && !b.dead) { b.st = s; out.push(b); } }); return out; }
  /* Луч: {t, t2 (выход), n, phys, box} | null */
  ray(o, d, max, vis) {
    let best = max, hit = null; const s = ++this.stampId, c = this.cs, H = this.half;
    let ix = Math.floor((o.x + H) / c), iz = Math.floor((o.z + H) / c); const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, idx = 1 / (Math.abs(d.x) < 1e-9 ? 1e-9 : Math.abs(d.x)), idz = 1 / (Math.abs(d.z) < 1e-9 ? 1e-9 : Math.abs(d.z));
    let tx = ((d.x > 0 ? (ix + 1) * c - H - o.x : o.x - (ix * c - H))) * idx, tz = ((d.z > 0 ? (iz + 1) * c - H - o.z : o.z - (iz * c - H))) * idz, t = 0;
    for (let n = 0; n < 400 && t < best; n++) {
      if (ix >= 0 && iz >= 0 && ix < this.gw && iz < this.gw) { const L = this.grid[iz * this.gw + ix]; if (L) for (let q = 0; q < L.length; q++) { const b = L[q]; if (b.st === s || b.dead) continue; b.st = s; if (vis && b.nosee) continue; const r = rayBox(b, o, d, best); if (r) { best = r.t; hit = { t: r.t, t2: r.t2, n: r.n, phys: b.phys, box: b }; } } }
      if (tx < tz) { t = tx; tx += c * idx; ix += sx; } else { t = tz; tz += c * idz; iz += sz; }
    }
    const g = this.rayGround(o, d, best); if (g !== null) { const x = o.x + d.x * g, z = o.z + d.z * g, e = .4; const nn = new THREE.Vector3(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize(); hit = { t: g, t2: 1e9, n: nn, phys: this.surf(x, z) === 'asphalt' ? 'asphalt' : 'dirt', ground: true }; }
    return hit;
  }
  rayGround(o, d, max) { let t = 0, p = o.y - this.h(o.x, o.z); if (p < 0) return null; const st = 1.2; if (d.y > .35 && p > 0) max = Math.min(max, 40); while (t < max) { const q = Math.min(max, t + Math.max(st, p * .6)), y = o.y + d.y * q - this.h(o.x + d.x * q, o.z + d.z * q); if (y < 0) { let a = t, b = q; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (o.y + d.y * m < this.h(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return a; } p = y; t = q; } return null; }
  los(a, b) { const d = tmpM.los ??= new THREE.Vector3(); d.subVectors(b, a); const l = d.length(); if (l < .01) return true; d.multiplyScalar(1 / l); return !this.ray(a, d, l - .05, true); }
  surf(x, z) { if (this.kind === 'range') return z > -3 && Math.abs(x) < 14 ? 'asphalt' : Math.abs(x) < 24 ? 'dirt' : 'grass'; if (this.kind !== 'duel' && (Math.abs(z) < 4 || (z > 0 && Math.abs(x + 20) < 3))) return 'asphalt'; if (this.dm?.road && Math.abs(z) < this.dm.road) return 'asphalt'; return this.splat(x, z)[0] > .5 ? 'dirt' : 'grass'; }
  splat(x, z) { // [грунт, асфальт]
    const n = fbm(x / 270 + .5, z / 270 + .5, 24, 4, 211) - .5; if (this.kind === 'range') return [smooth(28, 22, Math.abs(x) + n * 14) * .85, z > -3 && z < 14 && Math.abs(x) < 14 ? 1 : 0];
    if (this.dm) { let d = this.dm.green ? smooth(.1, .2, n) * .75 : smooth(6, -3, Math.max(Math.abs(x) - this.dm.x, Math.abs(z) - this.dm.z) + n * 22) * .95; if (this.dm.green) for (const q of this.zones) d = Math.max(d, smooth(3, -1, Math.max(Math.abs(x - q.x) - q.w, Math.abs(z - q.z) - q.d) + n * 8) * q.k); return [d, this.dm.road ? smooth(.25, -.25, Math.abs(z) - this.dm.road + n * .5) * smooth(3, 0, Math.abs(x) - this.dm.x) : 0]; }
    let a = smooth(4.4, 3.7, Math.abs(z) + n * 1.4); if (z > 0) a = Math.max(a, smooth(3.5, 2.8, Math.abs(x + 20) + n * 1.4)); let d = smooth(8, 4, Math.abs(z) + n * 9); if (z > 0) d = Math.max(d, smooth(7, 3, Math.abs(x + 20) + n * 8)); for (const q of this.zones) { const e = Math.max(Math.abs(x - q.x) - q.w, Math.abs(z - q.z) - q.d); d = Math.max(d, smooth(5, -2, e + n * 12) * q.k); } return [Math.max(d, smooth(.14, .24, n) * .7), a];
  }
  /* --- столкновения персонажа --- */
  resolve(p, r, hgt, step) {
    const L = this.near(p.x, p.z, r + .2, this._nb ??= []); let hit = false;
    for (let k = 0; k < 3; k++) { let any = false; for (const b of L) { if (b.y + b.hy <= p.y + step || b.y - b.hy >= p.y + hgt) continue; const dx = p.x - b.x, dz = p.z - b.z; let lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; const cx = clamp(lx, -b.hx, b.hx), cz = clamp(lz, -b.hz, b.hz); let ox = lx - cx, oz = lz - cz; const d2 = ox * ox + oz * oz; if (d2 >= r * r) continue; if (d2 > 1e-8) { const d = Math.sqrt(d2), m = (r - d) / d; ox *= m; oz *= m; } else { const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz); if (px < pz) { ox = (px + r) * Math.sign(lx || 1); oz = 0; } else { oz = (pz + r) * Math.sign(lz || 1); ox = 0; } } p.x += ox * b.c + oz * b.s; p.z += -ox * b.s + oz * b.c; any = hit = true; } if (!any) break; }
    const m = this.half - 6; if (this.kind === 'range') { p.x = clamp(p.x, -15, 15); p.z = clamp(p.z, -405, 12); } else if (this.kind === 'duel') { const X = this.dm.x - .5, Z = this.dm.z - .5; p.x = clamp(p.x, -X, X); p.z = clamp(p.z, -Z, Z); } else { p.x = clamp(p.x, -m, m); p.z = clamp(p.z, -m, m); } return hit;
  }
  /* опора под ногами и потолок */
  floor(x, z, y, r = .2, step = .45) { /* потолок считаем почти по центру: край плиты сбоку не должен сажать бойца */ const rc = Math.min(r, .08); let g = this.h(x, z), phys = null, ceil = 1e9; for (const b of this.near(x, z, r, this._nf ??= [])) { const dx = x - b.x, dz = z - b.z, lx = Math.abs(dx * b.c - dz * b.s), lz = Math.abs(dx * b.s + dz * b.c); if (lx > b.hx + r || lz > b.hz + r) continue; const top = b.y + b.hy, bot = b.y - b.hy; if (top <= y + step) { if (top > g) { g = top; phys = b.phys; } } else if (bot > y + .3 && lx < b.hx + rc && lz < b.hz + rc) ceil = Math.min(ceil, bot); } return { y: g, phys: phys || this.surf(x, z), ceil }; }

  finish() {
    this.pieces = {}; for (const k in this.geo) { /* помним, где в общей сетке какой кусок: разрушению это нужно */ const L = []; let at = 0; for (const q of this.geo[k]) { const a = q.attributes.position.array, n = a.length / 3, bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < a.length; i++) { const c = i % 3; if (a[i] < bb[c]) bb[c] = a[i]; if (a[i] > bb[c + 3]) bb[c + 3] = a[i]; } L.push({ s: at, n, bb, b: q.userData.b, grp: q.userData.grp }); at += n; q.userData = {}; } const g = mergeGeometries(this.geo[k]), m = new THREE.Mesh(g, MAT[k]); m.castShadow = m.receiveShadow = true; m.name = 'static_' + k; m.matrixAutoUpdate = false; this.scene.add(m); const st = this.pieces[k] = new RStore(this.scene, k, m, L); for (const q of L) q.st = st; } this.geo = null;
    const N = this.N, w = N + 1, pos = new Float32Array(w * w * 3), uv = new Float32Array(w * w * 2), sp = new Float32Array(w * w * 3), ix = []; const H = this.half;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const k = j * w + i, x = -H + i * this.hs, z = -H + j * this.hs; pos.set([x, this.ht[k], z], k * 3); uv.set([x, z], k * 2); if (i < N && j < N) ix.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    // карта смешивания
    const S = 512, d = new Uint8Array(S * S * 4); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + .5) / S * 2 * H - H, z = (j + .5) / S * 2 * H - H, s = this.splat(x, z), k = (j * S + i) * 4; d[k] = s[0] * 255; d[k + 1] = s[1] * 255; d[k + 2] = fbm(i / S, j / S, 12, 4, 221) * 255; d[k + 3] = 255; }
    const splat = new THREE.DataTexture(d, S, S); splat.magFilter = splat.minFilter = THREE.LinearFilter; splat.wrapS = splat.wrapT = THREE.RepeatWrapping; splat.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ map: TEX.grass.map, normalMap: TEX.grass.normalMap, roughness: .97 });
    const wet = this.wet; this.uT ??= { value: 0 }; m.customProgramCacheKey = () => 'ter' + this.kind + wet; m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT: this.uT, tD: { value: TEX.dirt.map }, tA: { value: TEX.asphalt.map }, tS: { value: splat }, nD: { value: TEX.dirt.normalMap }, nA: { value: TEX.asphalt.normalMap }, tL: { value: ASSETS.ok ? ASSETS.tex.grass2_c : TEX.grass.map } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW; varying float vSl;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvW=uv;vSl=normal.y;vMapUv=uv*.35;vNormalMapUv=uv*.35;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vW; varying float vSl; uniform sampler2D tD,tA,tS,nD,nA,tL; uniform float uT;${wet ? RIPPLE : ''}`).replace('#include <map_fragment>', `vec4 spl=texture2D(tS,vW/${(2 * H).toFixed(1)}+.5); vec3 cG=mix(texture2D(map,vMapUv).rgb,texture2D(tL,vMapUv*.23).rgb,${ASSETS.ok ? '.5' : '.4'}); vec3 cD=mix(texture2D(tD,vMapUv*.9).rgb,texture2D(tD,vMapUv*.21).rgb,.35); vec3 cA=texture2D(tA,vMapUv*.8).rgb*(.75+.5*texture2D(tA,vMapUv*.13).r*3.); float kd=smoothstep(.3,.7,spl.r+(cG.g-${ASSETS.ok ? '.09' : '.12'})*-1.2); vec3 cc=mix(cG,cD,kd); cc=mix(cc,cA,smoothstep(.35,.65,spl.g)); diffuseColor.rgb*=cc*(.72+.56*spl.b);${wet ? PUDDLE : ''}`)
        .replace('#include <normal_fragment_maps>', `vec3 mapN=mix(mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(nD,vNormalMapUv*.9).xyz,kd),texture2D(nA,vNormalMapUv*.8).xyz,spl.g)*2.-1.;${wet ? ' mapN=normalize(mix(mapN,vec3(ripple(vW*2.6)+ripple(vW*3.7+4.3),1.),pd));' : ''} normal=normalize(tbn*mapN);`); if (wet) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=mix(1.,.6,pd);\n#include <opaque_fragment>').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(.8,.5,max(kd,spl.g)),.03,pd);'); };
    const t = new THREE.Mesh(g, m); t.receiveShadow = true; this.scene.add(t); this.vegetation(); if (this.kind !== 'range') this.buildNav();
  }
  /* дождь: штрихи вокруг камеры, под крышами не идут — высоты крыш лежат в текстуре */
  rain() {
    const S = 512, H = Math.min(this.half, 140), d = new Float32Array(S * S).fill(-99), k = S / (2 * H); for (const b of this.boxes) { if (b.tree || b.hx * b.hz < .6) continue; const x0 = Math.max(0, (b.x - b.ex + H) * k | 0), x1 = Math.min(S - 1, Math.ceil((b.x + b.ex + H) * k)), z0 = Math.max(0, (b.z - b.ez + H) * k | 0), z1 = Math.min(S - 1, Math.ceil((b.z + b.ez + H) * k)), top = b.y + b.hy; for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const dx = (i + .5) / k - H - b.x, dz = (j + .5) / k - H - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.hx + .3 && Math.abs(dx * b.s + dz * b.c) < b.hz + .3) d[j * S + i] = Math.max(d[j * S + i], top); } }
    const t = new THREE.DataTexture(d, S, S, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; const n = GFX.q === 'low' ? 1800 : GFX.q === 'med' ? 3600 : 6000, p = new Float32Array(n * 12), e = new Float32Array(n * 8), ix = []; for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; for (let q = 0; q < 4; q++) { p.set(a, i * 12 + q * 3); e.set([q & 1 ? 1 : -1, q >> 1], i * 8 + q * 2); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 2)); g.setIndex(n * 4 > 65535 ? new THREE.BufferAttribute(new Uint32Array(ix), 1) : ix);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: this.uT, tH: { value: t }, H: { value: H }, col: { value: new THREE.Color(0xc4ccd2) } }, vertexShader: `attribute vec2 e; uniform float uT, H; uniform sampler2D tH; varying float a; varying float s;
      void main(){ vec3 B=vec3(26.,15.,26.); float v=8.5+position.x*2.5; vec3 q=position*B; q.y-=uT*v; q.x+=uT*.9; vec3 c=cameraPosition; vec3 w=c+mod(q-c,B)-B*.5; float r=texture2D(tH,(w.xz+H)/(2.*H)).r; vec3 dir=normalize(vec3(.9,-v,0.)); vec3 side=normalize(cross(dir,w-c)); float dist=length(w-c); w+=dir*e.y*(.26+position.z*.2)+side*e.x*(.0011+dist*.00055); a=(w.y+.1<r?0.:1.)*smoothstep(13.,7.,dist)*smoothstep(.5,1.6,dist); s=e.y; gl_Position=a<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `uniform vec3 col; varying float a; varying float s; void main(){ gl_FragColor=vec4(col,a*.3*sin(s*3.14)); }` });
    const o = this.rainM = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; o.name = 'rain'; this.scene.add(o);
  }
  vegetation() {
    this.lod = [];
    const R = this.rng, H = this.half, rg = this.kind === 'range', du = this.kind === 'duel';
    // деревья
    const pines = [], leafs = []; for (const [x, z, pn, s, a, low] of this.plant || []) { const y = this.h(x, z); (pn ? pines : leafs).push([x, y - (low ? .35 : 0), z, s, a]); if (!low) this.collider(x, y + 3, z, .2 * s, 3.2, .2 * s, 0, 'wood', { tree: 1 }); } const want = rg ? 460 : du ? 190 : 620; for (let i = 0; i < want * 5 && pines.length + leafs.length < want; i++) { const x = (R() * 2 - 1) * (H - 3), z = rg ? 30 - R() * 480 : (R() * 2 - 1) * (H - 3); if (du ? Math.abs(x) < this.dm.x + 3 && Math.abs(z) < this.dm.z + 3 : rg ? Math.abs(x) < 31 || Math.abs(x) > 95 : Math.max(Math.abs(x), Math.abs(z)) < 80 && R() > .1) continue; if (!rg && !du && (Math.abs(z) < 9 || (z > 0 && Math.abs(x + 20) < 8))) continue; const c = 3.6; if (this.near(x, z, c).some(b => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.ex), Math.max(0, Math.abs(z - b.z) - b.ez)) < (b.tree ? 1.6 : c))) continue; const y = this.h(x, z), s = .75 + R() * .6, pn = fbm(x / 270 + .5, z / 270 + .5, 9, 2, 231) > .47, an = R() * 6.28, cr = (pn ? 2.6 : 3.3) * s + .5; /* крона не должна входить в дома и контейнеры */ if (this.near(x, z, cr).some(b => !b.tree && b.y + b.hy - y > 2.5 && b.hx + b.hz > .8 && Math.hypot(Math.max(0, Math.abs(x - b.x) - b.ex), Math.max(0, Math.abs(z - b.z) - b.ez)) < cr)) continue; (pn ? pines : leafs).push([x, y, z, s, an]); this.collider(x, y + 3, z, .2 * s, 3.2, .2 * s, 0, 'wood', { tree: 1 }); }
    if (ASSETS.ok) this.realTrees(pines, leafs); else {
    const tk = new THREE.CylinderGeometry(.09, .24, 9, 8, 4); tk.translate(0, 4.2, 0); this.inst(mkGeo(tk, .8), MAT.bark, pines, 1.25);
    const card = (w, h, x, y, z, ry, rx) => { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); g.rotateX(rx); g.translate(0, 0, 0); g.rotateY(ry); g.translate(x, y, z); const n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < n.count; i++) { const v = new THREE.Vector3(p.getX(i) * .7, 1.1 + (p.getY(i) - y) * .1, p.getZ(i) * .7).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
    const pg = []; for (let l = 0; l < 9; l++) { const y = 2.3 + l * .93, L = 2.7 * (1 - l / 10.5), n = l > 6 ? 5 : 6; for (let k = 0; k < n; k++) pg.push(card(L * 1.0, L * 1.08, 0, y, 0, k / n * 6.283 + l * .7, Math.PI / 2 - .12 + (l > 6 ? -.5 : 0) + R() * .22)); } for (let k = 0; k < 3; k++) pg.push(card(1.1, 2.2, 0, 8.8, 0, k * 1.05, 0));
    const fol = t => { const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .42, side: THREE.DoubleSide, roughness: .95 }); this.wind(m, .05); return m; };
    this.inst(mergeGeometries(pg), fol(TEX.pine), pines, 1.25, true);
    const lt = []; const t0 = new THREE.CylinderGeometry(.1, .21, 5, 7, 3); t0.translate(0, 2.4, 0); lt.push(t0.toNonIndexed()); const lg = []; for (let b = 0; b < 13; b++) { const a = b * 2.4, rr = .5 + (b % 4) * .55, y = 3.7 + (b % 5) * .75 + R() * .5, x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (b < 0) { const br = new THREE.CylinderGeometry(.025, .07, rr * 2.2, 5); br.translate(0, rr * 1.1, 0); br.rotateZ(-.75); br.rotateY(-a); br.translate(0, y - 1.4, 0); lt.push(br.toNonIndexed()); } for (let k = 0; k < 3; k++) { const g = card(2.6, 2.6, x, y - 1.1, z, a + k * 1.05, (R() - .5) * .8); lg.push(g); } } this.inst(mkGeo(mergeGeometries(lt), .8), MAT.bark, leafs, 1.1); this.inst(mergeGeometries(lg), fol(TEX.leaf), leafs, 1.1, true); }
    // трава чанками
    const real = ASSETS.ok, g1 = new THREE.PlaneGeometry(.85, .55, 1, 2); g1.translate(0, .24, 0); const g2 = g1.clone(); g2.rotateY(Math.PI / 2); const gg = real ? tuftGeo() : mergeGeometries([g1, g2]); const nn = gg.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
    const gm = new THREE.MeshStandardMaterial({ map: real ? ASSETS.tex.tuft_c : TEX.blade, alphaTest: .4, side: THREE.DoubleSide, roughness: 1 }); this.wind(gm, .22, true); this.grass = []; const cs = 18, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Sc = new THREE.Vector3();
    const zr = rg ? [-430, 20] : [-H, H], xr = rg ? [-60, 60] : [-H, H]; for (let cz = zr[0]; cz < zr[1]; cz += cs) for (let cx = xr[0]; cx < xr[1]; cx += cs) { const L = []; for (let i = 0; i < (real ? 430 : 330); i++) { const x = cx + R() * cs, z = cz + R() * cs; if (Math.abs(x) > H - 1 || Math.abs(z) > H - 1) continue; const s = this.splat(x, z); if (s[1] > .2 || s[0] > .35 + R() * .4) continue; if (rg && Math.abs(x) < 24 && R() > .1) continue; if (this.near(x, z, .1).some(b => Math.abs((x - b.x) * b.c - (z - b.z) * b.s) < b.hx + .1 && Math.abs((x - b.x) * b.s + (z - b.z) * b.c) < b.hz + .1)) continue; L.push([x, z]); } if (!L.length) continue; const im = new THREE.InstancedMesh(gg, gm, L.length); L.forEach(([x, z], i) => { const sc = .55 + R() * .75; M.compose(P.set(x, this.h(x, z) - .03, z), Q.setFromAxisAngle(U, R() * 6.28), Sc.set(1, sc, 1)); im.setMatrixAt(i, M); }); im.receiveShadow = true; im.computeBoundingSphere(); im.userData.c = [cx + cs / 2, cz + cs / 2]; im.frustumCulled = true; this.scene.add(im); this.grass.push(im); }
  }
  /* Ель и лиственное дерево из сканов: вблизи ветки-карточки, вдали два снимка крест-накрест */
  realTrees(pines, leafs) {
    const A = ASSETS, rg = this.rng, fol = t => { const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide, roughness: .9, envMapIntensity: 1.1 }); this.wind(m, .035); return m; };
    for (const [k, list, ks, bark, cy, rad] of [['fir', pines, 1.3, MAT.fir, 0, 2.2], ['leaf', leafs, 1.12, MAT.trunk, 4.6, 2.9]]) {
      const b = A.geo[k + 'B']; if (!b.attributes.color) for (const [g, far] of [[b, 0], [A.geo[k + 'F'], 1]]) { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = far ? -1 : cy ? Math.hypot(x, (y - cy) * 1.1, z) / rad : Math.hypot(x, z) / Math.max(.5, rad * (1 - y / 9.5)); c.fill(r < 0 ? (cy ? 1.1 : .85) : lerp(.45, cy ? .92 : 1.15, smooth(.05, .9, r)), i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      const m = fol(A.tex[k + '_c']); m.vertexColors = true; const near = [...this.inst(b, m, list, ks, true), ...this.inst(A.geo[k + 'T'], bark, list, ks)], far = this.inst(A.geo[k + 'F'], m, list, ks, true); for (const o of far) o.castShadow = false; this.lod.push([near, far]);
    }
  }
  inst(g, m, list, ks, fol) { const all = []; if (!list.length) return all; const cs = ASSETS.ok ? 30 : 45, map = {}; for (const t of list) (map[Math.floor(t[0] / cs) + '_' + Math.floor(t[2] / cs)] ??= []).push(t); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0); for (const k in map) { const L = map[k], im = new THREE.InstancedMesh(g, m, L.length); L.forEach((t, i) => { const s = t[3] * ks; M.compose(new THREE.Vector3(t[0], t[1] - .1, t[2]), Q.setFromAxisAngle(U, t[4]), new THREE.Vector3(s, s, s)); im.setMatrixAt(i, M); if (fol) im.setColorAt(i, new THREE.Color().setHSL(.2 + this.rng() * .06, .15, .72 + this.rng() * .25)); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.userData.c = k.split('_').map(v => (+v + .5) * cs); all.push(im); this.scene.add(im); } return all; }
  wind(m, k, grass) { this.uT ??= { value: 0 }; m.onBeforeCompile = s => { s.uniforms.uT = this.uT; s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `${ASSETS.ok ? '{ vec2 q = vMapUv * vec2(textureSize(map, 0)); float l = .5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q)))); diffuseColor.a *= 1. + max(0., l) * .14; }' : ''}\n#include <alphatest_fragment>`).replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `vec3 transformed=position; vec3 iw=instanceMatrix[3].xyz; float wk=${grass ? 'max(0.,position.y)' : 'position.y*.12'}*${k.toFixed(3)}*${grass ? '1.4' : '1.'}; transformed.x+=sin(uT*1.7+iw.x*.35+position.y*.5+iw.z*.2)*wk; transformed.z+=cos(uT*1.3+iw.z*.4+position.x*.5)*wk*.7;`); }; m.customProgramCacheKey = () => 'w' + k + grass; }
  /* --- навигация: сетка 0.6 м, A* --- */
  buildNav() {
    const c = this.nc = .6, n = this.nn = Math.floor(this.half * 2 / c); this.nav = new Uint8Array(n * n); this.gs = new Float32Array(n * n); this.from = new Int32Array(n * n); this.seen = new Int32Array(n * n); this.run = 0; this.renav();
  }
  /* пересчитать проходимость: всю или в прямоугольнике, где что-то сломали */
  renav(rx0 = -1e9, rz0 = -1e9, rx1 = 1e9, rz1 = 1e9) {
    if (!this.nav) return; const c = this.nc, n = this.nn, B = this.nav, H = this.half, r = .34, I0 = clamp(Math.floor((rx0 + H) / c), 0, n - 1), I1 = clamp(Math.ceil((rx1 + H) / c), 0, n - 1), J0 = clamp(Math.floor((rz0 + H) / c), 0, n - 1), J1 = clamp(Math.ceil((rz1 + H) / c), 0, n - 1); for (let j = J0; j <= J1; j++) B.fill(0, j * n + I0, j * n + I1 + 1);
    for (const b of this.boxes) { if (b.dead) continue; const top = b.y + b.hy, bot = b.y - b.hy; const x0 = Math.max(I0, Math.floor((b.x - b.ex - r + H) / c)), x1 = Math.min(I1, Math.ceil((b.x + b.ex + r + H) / c)), z0 = Math.max(J0, Math.floor((b.z - b.ez - r + H) / c)), z1 = Math.min(J1, Math.ceil((b.z + b.ez + r + H) / c)); for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = (i + .5) * c - H, z = (j + .5) * c - H, g = this.h(x, z) + .05; if (top < g + .45 || bot > g + 1.75) continue; const dx = x - b.x, dz = z - b.z, lx = Math.max(0, Math.abs(dx * b.c - dz * b.s) - b.hx), lz = Math.max(0, Math.abs(dx * b.s + dz * b.c) - b.hz); if (lx * lx + lz * lz < r * r) B[j * n + i] = 1; } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 14; k++) B[k * n + i] = B[(n - 1 - k) * n + i] = B[i * n + k] = B[i * n + n - 1 - k] = 1; this.flood();
  }
  flood() { // отметить достижимые клетки от дороги
    const n = this.nn, B = this.nav, st = [this.cell(10, 0)]; const R = this.reach = new Uint8Array(n * n); R[st[0]] = 1; while (st.length) { const k = st.pop(); for (const d of [1, -1, n, -n]) if (!B[k + d] && !R[k + d]) { R[k + d] = 1; st.push(k + d); } }
  }
  cell(x, z) { const n = this.nn; return clamp((z + this.half) / this.nc | 0, 0, n - 1) * n + clamp((x + this.half) / this.nc | 0, 0, n - 1); }
  cpos(k) { return [(k % this.nn + .5) * this.nc - this.half, ((k / this.nn | 0) + .5) * this.nc - this.half]; }
  free(x, z) { return this.reach[this.cell(x, z)] === 1; }
  snap(x, z) { let k = this.cell(x, z); if (this.reach[k]) return k; const n = this.nn; for (let r = 1; r < 14; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const q = k + j * n + i; if (this.reach[q]) return q; } return -1; }
  path(x0, z0, x1, z1) {
    const n = this.nn, a = this.snap(x0, z0), b = this.snap(x1, z1); if (a < 0 || b < 0) return null; if (a === b) return [[x1, z1]]; const run = ++this.run, gs = this.gs, seen = this.seen, from = this.from, B = this.reach, bx = b % n, bz = b / n | 0; const hf = k => { const dx = Math.abs(k % n - bx), dz = Math.abs((k / n | 0) - bz); return (dx + dz - .586 * Math.min(dx, dz)) * 1.04; };
    const hk = [], hv = []; const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = i - 1 >> 1; if (hv[p] <= v) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; }, pop = () => { const r = hk[0], k = hk.pop(), v = hv.pop(), l = hk.length; if (l) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= l) break; if (c + 1 < l && hv[c + 1] < hv[c]) c++; if (hv[c] >= v) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = v; } return r; };
    gs[a] = 0; seen[a] = run; from[a] = -1; push(a, hf(a)); let it = 0, ok = false; const D = [[1, 1], [-1, 1], [n, 1], [-n, 1], [n + 1, 1.414], [n - 1, 1.414], [-n + 1, 1.414], [-n - 1, 1.414]];
    while (hk.length && it++ < 60000) { const k = pop(); if (k === b) { ok = true; break; } const g = gs[k]; for (const [d, w] of D) { const q = k + d; if (!B[q]) continue; if (w > 1) { const dx = (d + n + 1) % n - 1, dz = d > 0 ? n : -n; if (!B[k + dx] || !B[k + dz]) continue; } const ng = g + w; if (seen[q] !== run || ng < gs[q]) { seen[q] = run; gs[q] = ng; from[q] = k; push(q, ng + hf(q)); } } }
    if (!ok) return null; const P = []; for (let k = b; k !== -1; k = from[k]) P.push(k); P.reverse(); const out = []; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 40); while (j > i + 1 && !this.walk(P[i], P[j])) j = i + ((j - i) >> 1); out.push(this.cpos(P[j])); i = j; } return out;
  }
  walk(a, b) { const n = this.nn; let x0 = a % n, z0 = a / n | 0; const x1 = b % n, z1 = b / n | 0, m = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) * 2; for (let i = 0; i <= m; i++) { const t = i / m; if (!this.reach[Math.round(lerp(z0, z1, t)) * n + Math.round(lerp(x0, x1, t))]) return false; } return true; }
  randFree(x, z, r) { for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (this.free(px, pz)) return [px, pz]; } const k = this.snap(x, z); return k < 0 ? [x, z] : this.cpos(k); }
  update(dt, cam, q) { if (this.uT) this.uT.value += dt; const pf = q === 'low' ? .6 : q === 'med' ? 1 : 1.4; for (const g of this.prL) g.visible = Math.hypot(g.userData.c[0] - cam.x, g.userData.c[1] - cam.z) < g.userData.far * pf + 22; const R = q === 'low' ? 26 : q === 'med' ? 48 : 75; for (const g of this.grass) g.visible = Math.hypot(g.userData.c[0] - cam.x, g.userData.c[1] - cam.z) < R; const F = q === 'low' ? 34 : q === 'med' ? 52 : 74; for (const [n, f] of this.lod) for (const [L, s] of [[n, true], [f, false]]) for (const g of L) g.visible = Math.hypot(g.userData.c[0] - cam.x, g.userData.c[1] - cam.z) < F === s; }
}
/* Мокрая земля: лужи на грунте и дороге, круги от капель */
const RIPPLE = `
vec2 ripple(vec2 p){ vec2 i=floor(p), f=fract(p)-.5; vec3 h=fract(sin(vec3(dot(i,vec2(12.7,31.1)),dot(i,vec2(26.9,18.3)),dot(i,vec2(41.3,28.9))))*4375.85); float t=fract(uT*(.9+h.z*.5)+h.x); vec2 c=f-(h.yz-.5)*.45; float d=length(c)+1e-4, r=t*.4; float w=sin((d-r)*62.)*smoothstep(.07,0.,abs(d-r))*(1.-t); return c/d*w*.22; }`;
const PUDDLE = ` float pw=texture2D(tS,vW*.0113+.37).b*.55+texture2D(tS,vW*.047).b*.45; float pd=smoothstep(.535,.575,pw)*smoothstep(.35,.8,max(kd,spl.g))*smoothstep(.988,.998,vSl); diffuseColor.rgb*=mix(.66,.3,pd);`;
/* Пучок травы: три карточки с разными снимками из атласа 2 на 2 */
function tuftGeo() { const L = []; for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(1.1, .55, 1, 2), u = g.attributes.uv, n = g.attributes.normal; g.translate(0, .265, 0); g.rotateX((k - 1) * .16); g.translate(0, 0, (k - 1) * .16); g.rotateY(k * 1.05); for (let i = 0; i < u.count; i++) { u.setXY(i, (k % 2 + .004 + u.getX(i) * .992) / 2, ((k >> 1 ? 0 : 1) + .004 + u.getY(i) * .992) / 2); n.setXYZ(i, 0, 1, 0); } L.push(g); } return mergeGeometries(L); }
const mkGeo = (g, us) => { g = g.index ? g.toNonIndexed() : g; worldUV(g, 0, 0, us); tint(g, 0xffffff, () => .5); return g; };
/* long — размеры доски: волокна идут вдоль длинной стороны */
function worldUV(g, u0, v0, s, long) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); g.computeBoundingBox(); const b = g.boundingBox; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v; if (ay > ax && ay > az) { u = p.getX(i) + u0; v = p.getZ(i); } else { u = (ax > az ? p.getZ(i) : p.getX(i)) + u0; v = p.getY(i) - b.min.y + v0; } if (long) { const y = ay > ax && ay > az, a = !y && ax > az ? long[2] : long[0], b = y ? long[2] : long[1]; if (a > b) { const t = u; u = v; v = t; } } uv[i * 2] = u * s; uv[i * 2 + 1] = v * s; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
function tint(g, col, R, ao = .82, tk = 0) { if (!g.boundingBox) g.computeBoundingBox(); const c = new THREE.Color(col ?? 0xffffff), p = g.attributes.position, a = new Float32Array(p.count * 3), q = .92 + R() * .14, k = tk || q, b = g.boundingBox; for (let i = 0; i < p.count; i++) { const m = k * (p.getY(i) < b.min.y + .01 ? ao : 1); a[i * 3] = c.r * m; a[i * 3 + 1] = c.g * m; a[i * 3 + 2] = c.b * m; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
function rayBox(b, o, d, max) {
  const px = o.x - b.x, py = o.y - b.y, pz = o.z - b.z, ox = px * b.c - pz * b.s, oz = px * b.s + pz * b.c, dx = d.x * b.c - d.z * b.s, dz = d.x * b.s + d.z * b.c; let t0 = -1e9, t1 = max + 100, ax = 0, sg = 0;
  for (let i = 0; i < 3; i++) { const O = i === 0 ? ox : i === 1 ? py : oz, D = i === 0 ? dx : i === 1 ? d.y : dz, h = i === 0 ? b.hx : i === 1 ? b.hy : b.hz; if (Math.abs(D) < 1e-9) { if (Math.abs(O) > h) return null; continue; } let a = (-h - O) / D, c = (h - O) / D, s = -1; if (a > c) { const t = a; a = c; c = t; s = 1; } if (a > t0) { t0 = a; ax = i; sg = s; } if (c < t1) t1 = c; if (t0 > t1) return null; }
  if (t0 < 0 || t0 >= max) return null; const n = ax === 1 ? new THREE.Vector3(0, sg, 0) : ax === 0 ? new THREE.Vector3(sg * b.c, 0, -sg * b.s) : new THREE.Vector3(sg * b.s, 0, sg * b.c); return { t: t0, t2: t1, n };
}

/* ---------- небо и свет ---------- */
const TOD = {
  day: { n: 'День', sun: [.45, .62, .38], sc: 0xfff0d8, si: 3.6, top: 0x3d6ea8, hor: 0xb9c8d2, fog: 0xaebcc4, fd: .0032, env: .8, exp: 1.12, cloud: .5 },
  dawn: { n: 'Рассвет', sun: [-.75, .2, -.4], sc: 0xffb878, si: 3.2, top: 0x47648c, hor: 0xe0b590, fog: 0xc2a893, fd: .0055, env: .5, exp: 1, cloud: .45 },
  over: { n: 'Пасмурно', sun: [.3, .8, .2], sc: 0xd5dce2, si: 1.1, top: 0x7f8a92, hor: 0xaab1b3, fog: 0x9aa2a4, fd: .0085, env: .85, exp: .95, cloud: 1 },
  night: { n: 'Ночь', sun: [-.4, .55, .5], sc: 0x9db8e8, si: .55, top: 0x0a1122, hor: 0x1a2536, fog: 0x141d29, fd: .009, env: .5, exp: 1.7, cloud: .4 },
};
function skyMesh(t, r) {
  const L = c => new THREE.Color(c); return new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: new THREE.Vector3(...t.sun).normalize() }, top: { value: L(t.top) }, hor: { value: L(t.hor) }, sc: { value: L(t.sc) }, cl: { value: t.cloud }, gi: { value: Math.min(1, t.si / 2) } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun,top,hor,sc; uniform float cl,gi; #include <common>
    float h2(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);} float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){ float a=.5,r=0.; for(int i=0;i<6;i++){ r+=a*n2(p); p=p*2.03+7.; a*=.5;} return r; }
    void main(){ vec3 v=normalize(d); float y=max(0.,v.y); vec3 c=mix(hor,top,pow(y,.55)); float s=max(0.,dot(v,sun)); c+=sc*gi*(pow(s,8.)*.12+pow(s,64.)*.25+smoothstep(.9994,.9998,s)*12.*(1.-cl)); if(v.y>.01){ vec2 p=v.xz/(v.y+.12)*1.5; float f=fb(p+3.); float k=smoothstep(.62-cl*.35,.95-cl*.2,f); float lt=clamp(fb(p+3.+sun.xz*.12)-f+.5,0.,1.); vec3 cc=mix(hor*1.15+sc*gi*.3,hor*.62,lt*.8+cl*.15); c=mix(c,cc,k*smoothstep(.01,.18,v.y)*.9);} if(v.y<0.) c=mix(hor,hor*vec3(.3,.29,.25),smoothstep(0.,-.12,v.y)); gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`.replace(' #include <common>', '\n#include <common>') }));
}
function setupSky(W, tod) {
  const t = W.tod = TOD[tod] || TOD.day, s = W.scene; W.sky = skyMesh(t, 900); W.sky.renderOrder = -10; W.sky.frustumCulled = false; s.add(W.sky); s.fog = new THREE.FogExp2(t.fog, W.kind === 'range' ? t.fd * .4 : t.fd);
  const es = new THREE.Scene(); es.add(skyMesh(t, 50)); const pm = new THREE.PMREMGenerator(GFX.r); const tm = GFX.r.toneMapping; GFX.r.toneMapping = THREE.NoToneMapping; W.envRT = pm.fromScene(es, .02); GFX.r.toneMapping = tm; pm.dispose(); s.environment = W.envRT.texture; s.environmentIntensity = t.env;
  const l = W.sun = new THREE.DirectionalLight(t.sc, t.si); l.castShadow = true; l.shadow.mapSize.set(GFX.q === 'high' ? 4096 : 2048, GFX.q === 'high' ? 4096 : 2048); const e = W.shR = GFX.q === 'high' ? 55 : 42; Object.assign(l.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 260 }); l.shadow.bias = -.0004; l.shadow.normalBias = .035; l.shadow.radius = 2.2; W.sunDir = new THREE.Vector3(...t.sun).normalize(); s.add(l, l.target); l.layers.enable(1);
  W.hemi = new THREE.HemisphereLight(new THREE.Color(t.top).lerp(new THREE.Color(t.hor), .65).multiplyScalar(.8), 0x6b5d48, t.env * .9); W.hemi.layers.enable(1); s.add(W.hemi);
}
