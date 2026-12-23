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
async function loadAssets(ver, say) {
  const A = ASSETS, n = ['soldier.bin', 'guns.bin', 'arm.bin', 'fir.bin', 'leaf.bin', 'concrete_c', 'concrete_n', 'plaster_c', 'plaster_n', 'brick_c', 'brick_n', 'sheet_c', 'sheet_n', 'wood_c', 'wood_n', 'asphalt_c', 'asphalt_n', 'grass_c', 'grass_n', 'dirt_c', 'dirt_n', 'rust_c', 'rust_n', 'bark_c', 'bark_n', 'grass2_c', 'bark2_c', 'bark2_n', 'fir_c', 'leaf_c', 'tuft_c', 'arm_c', 'arm_n', 'soldier_c', 'soldier_n', 'ak_c', 'ak_n', 'ak_r', 'm4_c', 'm4_n', 'm4_r', 'nade_c', 'nade_n', 'nade_r']; let k = 0; const url = f => 'assets/' + f + '?v=' + ver, L = new THREE.TextureLoader();
  try {
    await Promise.all(n.map(async f => {
      if (f.endsWith('.bin')) { const r = await fetch(url(f)); if (!r.ok) throw new Error(f + ': ' + r.status); Object.assign(A.geo, parseBin(await r.arrayBuffer())); }
      else { const t = await L.loadAsync(url(f + '.webp')); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (f.endsWith('_c')) t.colorSpace = THREE.SRGBColorSpace; A.tex[f] = t; }
      say(++k / n.length);
    })); A.ok = true;
  } catch (e) { console.warn('Модели не загрузились, беру запасные.', e); A.ok = false; }
}
