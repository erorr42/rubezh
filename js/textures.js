'use strict';
/* Процедурные текстуры: альбедо + нормали из карты высот. Если загружены снимки из assets/, стены и земля берутся из них. */
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const DEG = Math.PI / 180;
function mkRng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const _perm = (() => { const r = mkRng(7), p = new Float32Array(65536); for (let i = 0; i < 65536; i++) p[i] = r(); return p; })();
const _h = (x, y, s) => _perm[(x * 73 + y * 1931 + s * 7919) & 65535];
/* шум с периодом p — текстура бесшовная */
function vnoise(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
  const a = _h(x0, y0, s), b = _h(x1, y0, s), c = _h(x0, y1, s), d = _h(x1, y1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(u, v, p, o, s) { let a = .5, r = 0, n = 0; for (let i = 0; i < o; i++) { r += a * vnoise(u * p, v * p, p, s + i); n += a; a *= .5; p *= 2; } return r / n; }

function genTex(size, fn, nrm = 1) {
  const n = size * size, col = new Uint8Array(n * 4), H = new Float32Array(n), o = { r: 0, g: 0, b: 0, a: 1, h: 0 };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x; o.a = 1; fn(x / size, y / size, o); col[i * 4] = clamp(o.r) * 255; col[i * 4 + 1] = clamp(o.g) * 255; col[i * 4 + 2] = clamp(o.b) * 255; col[i * 4 + 3] = o.a * 255; H[i] = o.h; }
  const nm = new Uint8Array(n * 4), k = size / 512 * nrm * 5;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, xl = y * size + (x + size - 1) % size, xr = y * size + (x + 1) % size, yu = ((y + size - 1) % size) * size + x, yd = ((y + 1) % size) * size + x;
    let dx = (H[xl] - H[xr]) * k, dy = (H[yu] - H[yd]) * k; const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
    nm[i * 4] = (dx * l * .5 + .5) * 255; nm[i * 4 + 1] = (dy * l * .5 + .5) * 255; nm[i * 4 + 2] = (l * .5 + .5) * 255; nm[i * 4 + 3] = 255;
  }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(col, true), normalMap: mk(nm, false) };
}
const TEX = {}, MAT = {};
const setc = (o, r, g, b, m = 1) => { o.r = r * m; o.g = g * m; o.b = b * m; };

/* scale — сколько повторов текстуры на метр */
function buildMaterials(q) {
  const S = q === 'low' ? 256 : 512;
  const std = (t, o) => new THREE.MeshStandardMaterial({ ...t, roughness: .9, metalness: 0, ...o });
  const T = TEX, photo = n => ASSETS.ok && { map: ASSETS.tex[n + '_c'], normalMap: ASSETS.tex[n + '_n'] };
  T.concrete = photo('concrete') || genTex(S, (u, v, o) => { const a = fbm(u, v, 4, 6, 1), b = fbm(u, v, 32, 3, 9), st = smooth(.55, .8, fbm(u, v * .25, 8, 4, 21)); const cr = Math.abs(fbm(u, v, 5, 5, 33) - .5) < .006 ? .45 : 0; const m = .42 + a * .28 + (b - .5) * .16 - st * .13 - cr * .3; setc(o, 1, .975, .93, m); o.h = b * .35 + a * .25 - cr; }, 1.2);
  T.plaster = photo('plaster') || genTex(S, (u, v, o) => { const a = fbm(u, v, 3, 6, 41), d = fbm(u, v, 40, 3, 43), chip = smooth(.6, .625, fbm(u, v, 6, 5, 47)); const m = .62 + a * .22 + (d - .5) * .1; if (chip > .5) { const row = Math.floor(v * 16), bx = (u * 8 + (row % 2) * .5) % 1, by = (v * 16) % 1; const mort = bx < .05 || by < .1; const n = .7 + d * .5; if (mort) setc(o, .5, .47, .43, n); else setc(o, .46, .25, .19, n); o.h = -.8 + (mort ? -.2 : 0) + d * .2; } else { setc(o, 1, .95, .82, m); o.h = d * .2; } }, 1.4);
  T.brick = photo('brick') || genTex(S, (u, v, o) => { const row = Math.floor(v * 16), ux = u * 8 + (row % 2) * .5, bi = Math.floor(ux) % 8, bx = ux % 1, by = (v * 16) % 1, d = fbm(u, v, 32, 4, 5), a = fbm(u, v, 3, 4, 8), e = Math.min(Math.min(bx, 1 - bx) * 2, Math.min(by, 1 - by)); const t = _h(bi, row, 3); if (e < .07 + d * .04) { setc(o, .55, .52, .47, .6 + d * .45); o.h = 0; } else { const m = .62 + t * .38 + (d - .5) * .4 + (a - .5) * .4; setc(o, .56, .3, .225, m); o.h = .6 + d * .4; } }, 1.5);
  T.sheet = photo('sheet') || genTex(256, (u, v, o) => { const w = Math.sin(u * Math.PI * 2 * 5), a = fbm(u, v, 4, 5, 61), r = smooth(.56, .72, fbm(u, v * .5, 6, 5, 67)); const m = .72 + a * .3; setc(o, lerp(1, .5, r), lerp(1, .29, r), lerp(1, .18, r), m); o.h = clamp(w * 1.6, -1, 1) * 1.6 + r * .1; }, 1.7);
  T.wood = photo('wood') || genTex(S, (u, v, o) => { const pl = Math.floor(u * 6), pu = (u * 6) % 1, t = _h(pl, 3, 5), g = fbm(u * 1, v * .08 + t, 48, 4, 71), g2 = fbm(u, v, 5, 4, 73); const gap = pu < .03 || pu > .97; const m = (.62 + t * .35) * (.6 + g * .8) * (.8 + g2 * .4); setc(o, .6, .45, .31, gap ? .15 : m); o.h = gap ? -.9 : g * .5; }, 1.3);
  T.asphalt = photo('asphalt') || genTex(S, (u, v, o) => { const g = fbm(u, v, 90, 2, 81), a = fbm(u, v, 4, 5, 83), c = Math.abs(fbm(u, v, 4, 6, 87) - .5) < .008; const m = .19 + g * .13 + (a - .5) * .1; setc(o, 1, .99, .96, c ? .08 : m); o.h = c ? -.8 : g * .7; }, 1.2);
  T.grass = photo('grass') || genTex(S, (u, v, o) => { const f = fbm(u * 1, v * .35, 80, 3, 91), g = fbm(u, v, 60, 3, 95), a = fbm(u, v, 5, 5, 97); const m = .45 + f * .55 + (g - .5) * .5; setc(o, lerp(.235, .37, a), lerp(.27, .325, a), lerp(.115, .19, a), m * 1.05); o.h = f * .8 + g * .5; }, 1.6);
  T.dirt = photo('dirt') || genTex(S, (u, v, o) => { const a = fbm(u, v, 5, 6, 101), g = fbm(u, v, 60, 3, 103), st = smooth(.68, .74, fbm(u, v, 40, 2, 107)); const m = .55 + a * .5 + (g - .5) * .35 + st * .25; setc(o, .41, .335, .25, m); o.h = g * .6 + st * .8 + a * .4; }, 1.5);
  T.metal = genTex(256, (u, v, o) => { const a = fbm(u, v, 4, 5, 111), g = fbm(u, v, 64, 2, 113), r = smooth(.6, .75, fbm(u, v, 5, 6, 117)); setc(o, lerp(1, .55, r), lerp(1, .33, r), lerp(1, .2, r), .72 + a * .3 + (g - .5) * .1); o.h = g * .2 + r * .4; }, .8);
  T.rust = photo('rust') || genTex(256, (u, v, o) => { const a = fbm(u, v, 5, 6, 121), g = fbm(u, v, 40, 3, 123); setc(o, .43, .24, .14, .5 + a * .7 + (g - .5) * .4); o.h = a + g * .6; }, 1.4);
  T.sand = genTex(256, (u, v, o) => { const w = (Math.sin(u * 402) * Math.sin(v * 402)) * .5 + .5, a = fbm(u, v, 5, 5, 131); setc(o, .55, .48, .35, .6 + a * .5 + w * .12); o.h = w * .4 + a; }, 1.2);
  T.bark = photo('bark') || genTex(256, (u, v, o) => { const g = fbm(u, v * .2, 16, 5, 141), a = fbm(u, v, 5, 4, 143); setc(o, .36, .27, .2, .35 + g * .9 + (a - .5) * .4); o.h = g * 2; }, 1.6);
  T.fabric = genTex(256, (u, v, o) => { const w = Math.sin(u * 640) * .5 + Math.sin(v * 640) * .5, f = fbm(u, v, 6, 4, 151); setc(o, 1, 1, 1, .8 + w * .06 + (f - .5) * .35); o.h = f * 2.2 + w * .15; }, 1.1);
  T.gun = genTex(256, (u, v, o) => { const g = fbm(u, v, 80, 2, 161), a = fbm(u, v, 6, 5, 163), s = smooth(.7, .73, fbm(u, v * .15, 50, 2, 165)); setc(o, 1, 1, 1, .8 + a * .22 + g * .08 + s * .15); o.h = g * .35; }, .7);
  T.gwood = genTex(256, (u, v, o) => { const g = fbm(u * .12, v, 40, 5, 171), a = fbm(u, v, 3, 3, 173); setc(o, .47, .235, .105, .45 + g * .85 + (a - .5) * .3); o.h = g * .3; }, .6);

  const V = { vertexColors: true };
  Object.assign(MAT, {
    concrete: std(T.concrete, V), plaster: std(T.plaster, V), brick: std(T.brick, V), sheet: std(T.sheet, { ...V, metalness: .35, roughness: .62 }), wood: std(T.wood, V),
    asphalt: std(T.asphalt, V), dirt: std(T.dirt, V), metal: std(T.metal, { ...V, metalness: .55, roughness: .55 }), rust: std(T.rust, { ...V, color: ASSETS.ok ? 0x9c7a66 : 0xffffff, metalness: .3, roughness: .85 }), sand: std(T.sand, { ...V, color: ASSETS.ok ? 0xb4b9c0 : 0xffffff }), bark: std(T.bark, V),
    glass: new THREE.MeshStandardMaterial({ color: 0x1a2226, roughness: .08, metalness: .2, envMapIntensity: 1.4 }),
    fabric: std(T.fabric, { ...V, roughness: .95 }),
    skin: std(T.fabric, { ...V, roughness: .65 }),
    // оружие
    gMetal: std(T.gun, { color: 0x4a4c4f, metalness: .8, roughness: .42 }), gSteel: std(T.gun, { color: 0x85888b, metalness: .95, roughness: .3 }), gAnod: std(T.gun, { color: 0x36383a, metalness: .5, roughness: .5 }),
    gPoly: std(T.gun, { color: 0x292a2b, metalness: 0, roughness: .62 }), gTan: std(T.gun, { color: 0x8a7354, metalness: .05, roughness: .7 }), gWood: std(T.gwood, { roughness: .42 }), gBrass: std(T.gun, { color: 0xb98a3c, metalness: .9, roughness: .3 }),
    gGlass: new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: .04, metalness: .9, envMapIntensity: 1.6 }), gInner: new THREE.MeshBasicMaterial({ color: 0x050505 }),
    glove: std(T.fabric, { color: 0x2f3129, roughness: .9 }), sleeve: std(T.fabric, { color: 0x575a45, roughness: .95 }),
    laser: new THREE.MeshBasicMaterial({ color: 0xff2010 }),
  });
  if (ASSETS.ok) { MAT.glove.color.set(0x43443a); }
  if (ASSETS.ok) { MAT.fir = std(photo('bark')); MAT.trunk = std(photo('bark2')); }
  if (ASSETS.ok) for (const [k, n] of [['tM4', 'm4'], ['tAK', 'ak'], ['tNade', 'nade']]) MAT[k] = new THREE.MeshStandardMaterial({ map: ASSETS.tex[n + '_c'], normalMap: ASSETS.tex[n + '_n'], roughnessMap: ASSETS.tex[n + '_r'], metalnessMap: ASSETS.tex[n + '_r'], roughness: 1, metalness: .65 });
  if (ASSETS.ok) { texMats(TEXM); MAT.tAwd.color.setRGB(.8, .62, .58); for (const [k, o, c] of [['tPeqB', 'tPeq', 0x4a4a4a], ['tNfT', 'tNf', 0xd8b98c], ['tRk3T', 'tRk3', 0xffe2b4]]) { MAT[k] = MAT[o].clone(); MAT[k].name = k; MAT[k].color.set(c); if (k !== 'tPeqB') MAT[k].color.multiplyScalar(2.2); } for (const k of ['tNf', 'tAcog', 'tPso', 'tMz', 'tPeq', 'tEo', 'tLamp']) MAT[k].metalness = .7; MAT.tSup.roughness = MAT.tSupk.roughness = .55; MAT.tSup.metalness = MAT.tSupk.metalness = .35; }
  for (const k in MAT) { MAT[k].name = k; if (/^g[A-Z]/.test(k)) MAT[k].normalScale?.setScalar(.3); if (MAT[k].isMeshStandardMaterial && k !== 'glass') MAT[k].envMapIntensity = /^t[A-Z]/.test(k) ? 1.15 : 1.7; }
}

/* Спрайты на canvas */
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function buildSprites() {
  const r = mkRng(5);
  TEX.puff = canvasTex(128, 128, (g) => { for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = r() * 30, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, s = 12 + r() * 20; const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
  TEX.flash = canvasTex(128, 128, (g) => { g.translate(64, 64); for (let i = 0; i < 9; i++) { g.save(); g.rotate(i / 9 * 6.28 + r() * .4); const l = 30 + r() * 32, gr = g.createLinearGradient(0, 0, l, 0); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(.4, 'rgba(255,170,70,.75)'); gr.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -7); g.quadraticCurveTo(l * .5, -6, l, 0); g.quadraticCurveTo(l * .5, 6, 0, 7); g.fill(); g.restore(); } const c = g.createRadialGradient(0, 0, 0, 0, 0, 30); c.addColorStop(0, 'rgba(255,255,240,1)'); c.addColorStop(1, 'rgba(255,180,80,0)'); g.fillStyle = c; g.fillRect(-64, -64, 128, 128); });
  TEX.hole = canvasTex(64, 64, (g) => { const c = g.createRadialGradient(32, 32, 0, 32, 32, 30); c.addColorStop(0, 'rgba(5,5,5,1)'); c.addColorStop(.2, 'rgba(10,10,10,1)'); c.addColorStop(.28, 'rgba(120,115,105,.85)'); c.addColorStop(.55, 'rgba(90,85,78,.4)'); c.addColorStop(1, 'rgba(60,60,60,0)'); g.fillStyle = c; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(20,20,20,.6)'; for (let i = 0; i < 6; i++) { const a = r() * 6.28; g.beginPath(); g.moveTo(32 + Math.cos(a) * 7, 32 + Math.sin(a) * 7); g.lineTo(32 + Math.cos(a + .2) * (14 + r() * 12), 32 + Math.sin(a + .2) * (14 + r() * 12)); g.stroke(); } });
  TEX.blood = canvasTex(128, 128, (g) => { for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.pow(r(), 1.8) * 58, s = (1 - d / 62) * 15 * r() + 1.2; g.fillStyle = `rgba(${70 + r() * 30},${4 + r() * 6},4,${.6 + r() * .4})`; g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, s, 0, 7); g.fill(); } });
  TEX.blade = canvasTex(128, 128, (g) => { for (let i = 0; i < 46; i++) { const x = 8 + r() * 112, h = 40 + r() * 84, b = (r() - .5) * 44, w = 1.6 + r() * 2.6, l = 60 + r() * 60, gr = g.createLinearGradient(0, 128, 0, 128 - h); const y = r() * 34; gr.addColorStop(0, `rgb(${l * .5 + y * .4 | 0},${l * .58 | 0},${l * .25 | 0})`); gr.addColorStop(1, `rgb(${l * 1.05 + y | 0},${l * 1.12 | 0},${l * .5 | 0})`); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x + b * .3, 128 - h * .6, x + b, 128 - h); g.quadraticCurveTo(x + b * .3 + w, 128 - h * .5, x + w, 128); g.fill(); } });
  TEX.pine = canvasTex(256, 256, (g) => { const br = (x, y, a, l, d) => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.strokeStyle = '#2e241a'; g.lineWidth = d === 0 ? 4 : 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); const n = d === 0 ? 17 : 0; for (let i = 1; i < n; i++) { const t = i / n; for (const s of [-1, 1]) br(x + (ex - x) * t, y + (ey - y) * t, a + s * (.75 + r() * .35), l * .46 * (1.12 - t) + 8, 1); } if (d === 1) for (let i = 0; i < l * 1.5; i++) { const t = r(), px = x + (ex - x) * t, py = y + (ey - y) * t, q = a + (r() - .5) * 2.3, c = 34 + r() * 46; g.strokeStyle = `rgb(${c * .72 | 0},${c * 1.05 | 0},${c * .55 | 0})`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(q) * 12, py + Math.sin(q) * 12); g.stroke(); } }; br(128, 254, -Math.PI / 2, 240, 0); });
  TEX.leaf = canvasTex(256, 256, (g) => { for (let i = 0; i < 520; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, c = 48 + r() * 62 - (y - 128) * .14; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgb(${c * .92 | 0},${c | 0},${c * .45 | 0})`; g.beginPath(); g.ellipse(0, 0, 9, 4.6, 0, 0, 7); g.fill(); g.restore(); } });
}
