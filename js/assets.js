'use strict';
/* Загрузка готовых моделей. Формат .bin: u32 длина заголовка, JSON, данные (см. assets/README.md). */
const ASSETS = { ok: false, geo: {}, tex: {} };
function parseBin(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, out = {};
  for (const m of h.m) {
    const g = new THREE.BufferGeometry(), v = m.v, p = new Uint16Array(buf, o + m.p, v * 3), nn = new Int8Array(buf, o + m.nn, v * 4), P = new Float32Array(v * 3), N = new Float32Array(v * 3);
    for (let i = 0; i < v; i++) for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[i * 3 + k] / 65535 * m.s + m.lo[k]; N[i * 3 + k] = nn[i * 4 + k] / 127; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + m.ix, m.i), 1));
    if (m.uv !== undefined) { const u = new Uint16Array(buf, o + m.uv, v * 2), U = new Float32Array(v * 2); for (let i = 0; i < v; i++) { U[i * 2] = u[i * 2] / 65535 * m.us + m.ul[0]; U[i * 2 + 1] = u[i * 2 + 1] / 65535 * m.us + m.ul[1]; } g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); }
    if (m.sk !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o + m.sk, v * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o + m.w, v * 4), 4, true)); }
    g.userData = { mat: m.mat, meta: m.meta }; g.computeBoundingBox(); out[m.n] = g;
  }
  return out;
}
/* Наборы текстур: имя материала -> файл в assets. Буквы после двоеточия — какие карты есть: c цвет, n нормали, r шероховатость и металл */
const TEXM = { tEo: 'eo:cnr', tAcog: 'acog:cr', tNf: 'nf:cnr', tPso: 'pso:cnr', tSup: 'sup:cn', tSupk: 'supk:cn', tMz: 'mz:cnr', tPeq: 'peq:cnr', tLamp: 'lamp:cnr', tRk3: 'rk3:cnr', tKar: 'kar:cnr', tM9: 'm9:cnr', tTal: 'tal:cnr', tBal: 'bal:cnr', tSti: 'sti:cnr', tGlove: 'glove:cnr', tSnp: 'snp:cnr', tAwd: 'awd:cnr', tR870: 'r870:cnr', tShell: 'shell:cnr', tSv98: 'sv98:cnr', tPkp: 'pkp:cnr', tRpg: 'rpg:cnr', tM203: 'm203:cnr', tM406: 'm406:cnr', tVog: 'vog:cnr', tSmk: 'smk:cnr', tM84: 'm84:cnr', tChg: 'chg:cnr', tDet: 'det:cnr' };
const TEXP = { tUaz: 'uaz:cnr', tGaz: 'gaz:cnr', tMos: 'mos:cnr', tBr1: 'br1:cnr', tBr2: 'br2:cnr', tRock1: 'rock1:cn', tRock2: 'rock2:cn', tSandbag: 'sandbag:cn', tBarrelR: 'barrel:cnr', tStoveR: 'stove:cnr', tDeskR: 'desk:cnr', tCanR: 'can:cnr', tBox: 'box:cn', tBarrier: 'barrier:cn', tMcrate: 'mcrate:cn', tTyre: 'tyre:cn', tCab: 'cab:cn', tChair: 'chair:cn', tTable: 'table:cn', tShelf: 'shelf:cn', tSofa: 'sofa:cn', tRack: 'rack:cn', tTv: 'tv:cn', tBag: 'bag:cn', tBed: 'bed:cn', tBucket: 'bucket:cn', tWcrate: 'wcrate:cn', tBtr: 'btr:cn', tBtrW: 'btrw:c', tBtrL: 'btrl:c', tBtrG: 'btrg:c', tUzB: 'uzb:cn', tDshk: 'dshk:cn', tUral: 'ural:cn', tStop: 'stop:cn', tBooth: 'booth:cn', tNvg: 'nvg:cn' };
const texFiles = T => Object.values(T).flatMap(v => { const [f, k] = v.split(':'); return [...k].map(c => f + '_' + c); });
function texMats(T, o = {}) { for (const k in T) { const [f, m] = T[k].split(':'), t = ASSETS.tex, r = m.includes('r') ? t[f + '_r'] : null; MAT[k] = new THREE.MeshStandardMaterial({ map: t[f + '_c'], normalMap: m.includes('n') ? t[f + '_n'] : null, roughnessMap: r, metalnessMap: r, roughness: r ? 1 : .85, metalness: r ? 1 : 0, envMapIntensity: 1.15, ...o }); MAT[k].name = k; } }
/* Хостинг иногда отвечает ошибкой 503: пробуем ещё, с паузой. f получает номер попытки */
async function retry(f, n = 5) { for (let i = 0; ; i++) try { return await f(i); } catch (e) { if (i >= n - 1) throw e; await new Promise(r => setTimeout(r, 400 * 2 ** i * (.7 + Math.random() * .6))); } }
async function getFiles(n, ver, say) {
  const A = ASSETS, url = (f, i) => 'assets/' + f + '?v=' + ver + (i ? '&t=' + i : ''), L = new THREE.TextureLoader(); let k = 0;
  const one = async f => {
    if (f.endsWith('.bin')) { const b = await retry(async i => { const r = await fetch(url(f, i)); if (!r.ok) throw new Error(f + ': ' + r.status); return r.arrayBuffer(); }); Object.assign(A.geo, parseBin(b)); }
    else { const t = await retry(i => L.loadAsync(url(f + '.webp', i))); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (f.endsWith('_c')) t.colorSpace = THREE.SRGBColorSpace; A.tex[f] = t; }
    say?.(++k / n.length);
  }, q = n.slice(); await Promise.all(Array.from({ length: 12 }, async () => { while (q.length) await one(q.shift()); }));
}
async function loadAssets(ver, say) {
  const A = ASSETS, n = ['soldier.bin', 'guns.bin', 'mods.bin', 'furn.bin', 'mags.bin', 'lguns.bin', 'knives.bin', 'hands.bin', 'boom.bin', 'fir.bin', 'leaf.bin', 'concrete_c', 'concrete_n', 'plaster_c', 'plaster_n', 'brick_c', 'brick_n', 'sheet_c', 'sheet_n', 'wood_c', 'wood_n', 'asphalt_c', 'asphalt_n', 'grass_c', 'grass_n', 'dirt_c', 'dirt_n', 'rust_c', 'rust_n', 'bark_c', 'bark_n', 'grass2_c', 'bark2_c', 'bark2_n', 'fir_c', 'leaf_c', 'tuft_c', 'soldier_c', 'soldier_n', 'ak_c', 'ak_n', 'ak_r', 'm4_c', 'm4_n', 'm4_r', 'nade_c', 'nade_n', 'nade_r', ...texFiles(TEXM)];
  try { await getFiles(n, ver, say); A.ok = true; } catch (e) { console.warn('Модели не загрузились, беру запасные.', e); A.ok = false; }
  A.parts = {}; for (const k in A.geo) { const i = k.indexOf('#'); if (i > 0) (A.parts[k.slice(0, i)] ??= []).push(k); }
  /* Машины, камни и мебель нужны только на карте: грузим их, пока открыто меню */
  if (A.ok) A.props = getFiles(['cars.bin', 'props.bin', 'veh.bin', ...texFiles(TEXP)], ver).then(() => { A.pok = true; }, e => { console.warn('Обстановка не загрузилась, беру запасную.', e); A.pok = false; });
}
/* Покрышка: у готовой модели мало граней и торчат углы, делаем свою в тех же размерах — круглую, с протектором */
function tyreGeo() {
  const P = [[.196, -.06], [.19, -.07], [.2, -.08], [.232, -.087], [.268, -.089], [.292, -.084], [.306, -.076], [.316, -.066], [.322, -.045], [.325, -.015], [.325, .015], [.322, .045], [.316, .066], [.306, .076], [.292, .084], [.268, .089], [.232, .087], [.2, .08], [.19, .07], [.196, .06], [.215, .058], [.27, .066], [.295, .045], [.3, 0], [.295, -.045], [.27, -.066], [.215, -.058], [.196, -.06]], n = P.length - 1;
  const g = new THREE.LatheGeometry(P.map(q => new THREE.Vector2(...q)), 48), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i)); g.rotateX(Math.PI / 2); g.translate(0, .324, 0); g.computeBoundingBox(); g.computeBoundingSphere(); g.userData = { mat: 'tyreP' }; ASSETS.geo.tyre = g;
  MAT.tyreP = new THREE.MeshStandardMaterial({ ...genTex(256, (u, v, o) => { const k = v * n, tr = k > 6 && k < 13, d = fbm(u, v, 40, 3, 401), a = fbm(u, v, 4, 4, 403); let h = 0; if (tr) { const m = Math.abs(k - 9.5), w = ((u * 6 + m * .28) % 1 + 1) % 1; h = m < .22 || Math.abs(m - 1.9) < .2 || w < .2 ? -1 : 0; } else if (k < 6 || (k > 13 && k < 19)) { const e = k < 6 ? k : 19 - k; h = Math.abs(e - 2.3) < .16 || Math.abs(e - 4.4) < .14 ? .5 : 0; if (e > 5 && (u * 12) % 1 < .3) h = -.7; } const dust = smooth(.5, .8, a) * .5 + (h < 0 ? .25 : 0), l = (.115 + d * .05) * (h < 0 ? .62 : 1); setc(o, l + dust * .1, l + dust * .085, l + dust * .06, 1); o.h = h * .8 + d * .15; }, 1.6), roughness: .92, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1.5 });
}
/* Один раз создать материалы обстановки, когда она догрузится */
async function propsReady() { if (!ASSETS.ok) return false; await ASSETS.props; if (ASSETS.pok && !MAT.tUaz) { /* у стола сглажены рёбра, крышка идёт треугольниками: считаем нормали по граням */ { const o = ASSETS.geo.desk, g = o.toNonIndexed(); g.computeVertexNormals(); g.userData = o.userData; g.computeBoundingBox(); ASSETS.geo.desk = g; } tyreGeo(); texMats(TEXP); for (const [k, r, m] of [['tBtr', .68, .12], ['tBtrG', .42, .6], ['tDshk', .5, .22], ['tUzB', .55, .1], ['tUral', .62, .1], ['tNvg', .5, .2]]) { MAT[k].roughness = r; MAT[k].metalness = m; } MAT.tUzB.side = THREE.DoubleSide; /* тёмная сталь: без поправки в пасмурную погоду она сливается в чёрное пятно */ MAT.tDshk.side = THREE.DoubleSide; MAT.tDshk.color.setScalar(1.7); MAT.tDshk.envMapIntensity = 1.9; MAT.tCarGlass = new THREE.MeshStandardMaterial({ color: 0x10161a, roughness: .07, metalness: .2, transparent: true, opacity: .72, envMapIntensity: 1.6 }); } return ASSETS.pok; }
