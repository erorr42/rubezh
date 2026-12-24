'use strict';
/* Разрушения. Стена при первом попадании режется на неровные ячейки: взрыв выбивает их, вместе с ними уходят обои, плинтус и наличники.
   Что сломано, решает тот, чья граната или пуля; остальные получают готовый список ячеек. */
const RT = { // max — предельная толщина, r — радиус пролома, cu/cv — ячейка, ju/jv — неровность, hp — попаданий на 12 см толщины, m/c — материал и цвет излома
  brick: { max: .32, r: 1.2, cu: .125, cv: .15, ju: .1, jv: .1, hp: 9, m: 'brick', c: 0xd8b49c, ch: 'brick', dust: 0xb09a88 },
  plaster: { max: .32, r: 1.42, cu: .19, cv: .19, ju: .4, jv: .4, hp: 5, m: 'plaster', c: 0xc8c0b0, ch: 'stone', dust: 0xc9c2b4 },
  concrete: { max: .26, r: .88, cu: .19, cv: .19, ju: .4, jv: .4, hp: 0, m: 'concrete', c: 0xc4c0b6, ch: 'stone', dust: 0xb4b0a8, bar: 1 },
  wood: { max: .28, r: 1.25, cu: .3, cv: .1175, ju: .36, jv: .2, hp: 6, m: 'wood', c: 0xe0bd90, ch: 'wood', dust: 0xa89070 },
  sheet: { max: .12, r: 1.05, cu: .2, cv: .2, ju: .34, jv: .34, hp: 0, m: 'sheet', c: 0x8a8a88, ch: 'metal', dust: 0x9a9690 },
};
const RB = 4, RZ = .2, RPROP = { table: 1.4, desk: 1.2, chair: 2.1, cab: 1.3, rack: 1.2, box: 2.1, bag: 1.9, tv: 2.1, bucket: 2, mcrate: 1, can: 1.4 };
/* многоугольник относительно прямой a→b: слева остаётся внутри */
function cutPoly(P, au, av, bu, bv, out) {
  const nu = -(bv - av), nv = bu - au, S = P.map(p => (p[0] - au) * nu + (p[1] - av) * nv), A = [], n = P.length; const o = out ? [] : null;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = P[i], q = P[j], s = S[i], t = S[j]; if (s >= 0) A.push(p); if (o && s <= 0) o.push(p); if (s > 0 && t < 0 || s < 0 && t > 0) { const k = s / (s - t), m = new Array(p.length); for (let c = 0; c < m.length; c++) m[c] = p[c] + (q[c] - p[c]) * k; A.push(m); o?.push(m); } }
  /* грань ровно на линии реза остаётся внутри и не удваивается */ if (o && S.some(s => s < -1e-7)) out.push(o); return A;
}
/* торец плиты лежит ровно на границе сетки: округление не должно выносить его наружу */
const edge = (x, a, b) => x < a && x > a - .003 ? a : x > b && x < b + .003 ? b : x;
const polyOk = P => { if (P.length < 3) return false; const a = P[0]; for (let i = 2; i < P.length; i++) { const b = P[i - 1], c = P[i], x1 = b[2] - a[2], y1 = b[3] - a[3], z1 = b[4] - a[4], x2 = c[2] - a[2], y2 = c[3] - a[3], z2 = c[4] - a[4], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; if (x * x + y * y + z * z > 1e-10) return true; } return false; };

/* геометрия одного материала: куски знают свои вершины; растёт по мере надобности */
class RStore {
  constructor(scene, mat, mesh, pieces) { this.mat = mat; this.L = pieces || []; this.saved = []; this.dyn = !mesh; if (mesh) { this.mesh = mesh; this.n = mesh.geometry.attributes.position.count; } else { this.cap = 6144; this.n = 0; const g = this.make(this.cap); this.mesh = new THREE.Mesh(g, MAT[mat]); this.mesh.name = 'ruin_' + mat; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; g.setDrawRange(0, 0); scene.add(this.mesh); } }
  make(cap) { const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = new THREE.BufferAttribute(new Float32Array(cap * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } return g; }
  /* V — вершины [_, _, x,y,z, n, uv, цвет] подряд; возвращает начало */
  add(V) {
    const s = this.n, n = V.length; if (!n) return s; if (s + n > this.cap) { while (s + n > this.cap) this.cap *= 2; const g = this.make(this.cap), o = this.mesh.geometry; for (const k in g.attributes) g.attributes[k].array.set(o.attributes[k].array); this.mesh.geometry = g; o.dispose(); }
    const A = this.mesh.geometry.attributes, p = A.position.array, q = A.normal.array, u = A.uv.array, c = A.color.array; for (let i = 0; i < n; i++) { const v = V[i], k = s + i; for (let j = 0; j < 3; j++) { p[k * 3 + j] = v[2 + j]; q[k * 3 + j] = v[5 + j]; c[k * 3 + j] = v[10 + j]; } u[k * 2] = v[8]; u[k * 2 + 1] = v[9]; }
    for (const k in A) { A[k].addUpdateRange(s * A[k].itemSize, n * A[k].itemSize); A[k].needsUpdate = true; } this.n = s + n; this.mesh.geometry.setDrawRange(0, this.n); return s;
  }
  hide(s, n) { const a = this.mesh.geometry.attributes.position, p = a.array; if (!this.dyn) this.saved.push([s, p.slice(s * 3, (s + n) * 3)]); for (let i = s; i < s + n; i += 3) for (let j = 1; j < 3; j++) for (let k = 0; k < 3; k++) p[(i + j) * 3 + k] = p[i * 3 + k]; a.addUpdateRange(s * 3, n * 3); a.needsUpdate = true; }
  reset() { if (this.dyn) { this.n = 0; this.L = []; this.mesh.geometry.setDrawRange(0, 0); return; } const a = this.mesh.geometry.attributes.position; for (let i = this.saved.length - 1; i >= 0; i--) { const [s, q] = this.saved[i]; a.array.set(q, s * 3); a.addUpdateRange(s * 3, q.length); a.needsUpdate = true; } this.saved = []; for (const q of this.L) { q.off = false; q.hid = 0; q.sm = null; if (q.grp) q.grp.L = []; } }
}

class Ruin {
  constructor(W) {
    this.W = W; this.st = W.pieces; this.dy = {}; this.P = []; this.roots = []; for (const b of W.boxes.slice()) this.enlist(b); this.ch = new Chunks(W); this.any = false;
  }
  /* ломается ли этот ящик и в какой он плоскости */
  enlist(b) {
    const T = RT[b.phys], W = this.W; if (!T || b.tree || b.target || b.hard) return; const h = [b.hx, b.hy, b.hz], k = h[0] <= h[1] && h[0] <= h[2] ? 0 : h[2] <= h[1] ? 2 : 1, th = h[k] * 2; if (th > T.max || h.some((v, i) => i !== k && v < .25)) return; const flat = k === 1;
    if (flat && b.y - b.hy - W.h(b.x, b.z) < .5) return; if (W.kind === 'range' && flat) return; if (!flat && W.dm && Math.max(Math.abs(b.x) - W.dm.x, Math.abs(b.z) - W.dm.z) > -.5) return;
    let N, U, V; const X = V3(b.c, 0, -b.s), Z = V3(b.s, 0, b.c); if (flat) { let a = Math.atan2(X.z, X.x) % (Math.PI / 2); if (a < -1e-4) a += Math.PI / 2; if (a > Math.PI / 2 - 1e-3) a = 0; N = V3(0, 1, 0); U = V3(Math.cos(a), 0, Math.sin(a)); V = V3(-Math.sin(a), 0, Math.cos(a)); } else { N = k === 0 ? X : Z; if (N.x < -1e-4 || (Math.abs(N.x) <= 1e-4 && N.z < 0)) N.negate(); U = V3(N.z, 0, -N.x); V = V3(0, 1, 0); }
    const c = V3(b.x, b.y, b.z), e = Q => Math.abs(X.dot(Q)) * b.hx + Math.abs(Q.y) * b.hy + Math.abs(Z.dot(Q)) * b.hz, r = { b, T, th, sub: [], u0: c.dot(U) - e(U), u1: c.dot(U) + e(U), v0: c.dot(V) - e(V), v1: c.dot(V) + e(V), d0: c.dot(N) - th / 2, d1: c.dot(N) + th / 2 }, d = c.dot(N);
    let P = null; for (let i = this.P.length - 1; i >= 0 && !P; i--) { const q = this.P[i]; if (q.flat === flat && q.N.dot(N) > .99999 && Math.abs(q.U.dot(U)) > .99999 && Math.abs(q.d - d) < .05 && r.u0 < q.u1 + 3 && r.u1 > q.u0 - 3 && r.v0 < q.v1 + 1.5 && r.v1 > q.v0 - 1.5) P = q; }
    if (!P) this.P.push(P = { i: this.P.length, flat, N, U, V, d, T, R: [], u0: 1e9, u1: -1e9, v0: 1e9, v1: -1e9, d0: 1e9, d1: -1e9 }); for (const q of ['u0', 'v0', 'd0']) P[q] = Math.min(P[q], r[q]); for (const q of ['u1', 'v1', 'd1']) P[q] = Math.max(P[q], r[q]); P.R.push(r); b.pl = P; b.rt = r; this.roots.push(r);
  }
  /* сетка плоскости: считается при первом повреждении */
  grid(P) {
    if (P.cov) return P; const { cu, cv } = P.T; P.cu = cu; P.cv = cv; const ni = P.ni = Math.max(1, Math.ceil((P.u1 - P.u0) / cu - .01)), nj = P.nj = Math.max(1, Math.ceil((P.v1 - P.v0) / cv - .01)), C = P.cov = new Int16Array(ni * nj).fill(-1), F = new Float32Array(ni * nj); P.gone = new Uint8Array(ni * nj); P.hp = new Map(); P.frag = new Map(); P.sml = new Map(); P.grp = null; P.sh = new Set(); P.vc = new Map();
    P.R.forEach((r, n) => { const a = Math.max(0, Math.floor((r.u0 - P.u0) / cu)), b = Math.min(ni - 1, Math.floor((r.u1 - P.u0) / cu)), c = Math.max(0, Math.floor((r.v0 - P.v0) / cv)), d = Math.min(nj - 1, Math.floor((r.v1 - P.v0) / cv)); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const u = P.u0 + i * cu, v = P.v0 + j * cv, f = (Math.min(u + cu, r.u1) - Math.max(u, r.u0)) * (Math.min(v + cv, r.v1) - Math.max(v, r.v0)) / (cu * cv), k = i * nj + j; if (f > .06 && f > F[k]) { F[k] = f; C[k] = n; } } });
    P.was = this.reach(P); return P;
  }
  /* узел сетки: по границам блоков линия ровная, внутри — рваная */
  vx(P, i, j) { const k = i * 4096 + j; let v = P.vc.get(k); if (!v) { const T = P.T, h = (a, s) => { const q = Math.sin(a * 127.1 + i * 311.7 + j * 74.7 + P.i * 19.3 + s) * 43758.5453; return q - Math.floor(q) - .5; }; v = [P.u0 + (i + (i % RB && i < P.ni ? h(1, 0) * 2 * T.ju : 0)) * P.cu, P.v0 + (j + (j % RB && j < P.nj ? h(2, 5) * 2 * T.jv : 0)) * P.cv]; P.vc.set(k, v); } return v; }
  /* ячейка как набор выпуклых кусков */
  quad(P, i, j) { const K = [this.vx(P, i, j), this.vx(P, i + 1, j), this.vx(P, i + 1, j + 1), this.vx(P, i, j + 1)]; for (let e = 0; e < 4; e++) { const a = K[(e + 3) % 4], b = K[e], c = K[(e + 1) % 4]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) <= 0) return [[b, c, K[(e + 2) % 4]], [b, K[(e + 2) % 4], a]]; } return [K]; }
  /* ячейки, которые ещё держатся за опору */
  reach(P) {
    const { ni, nj, cov, gone } = P, ok = new Uint8Array(ni * nj), st = [], put = k => { if (cov[k] >= 0 && !gone[k] && !ok[k]) { ok[k] = 1; st.push(k); } };
    if (P.flat) { const S = this.sup(P); for (let k = 0; k < S.length; k++) if (S[k]) put(k); } else P.R.forEach(r => { r.base ??= this.based(P, r); if (r.base) { const j = clamp(Math.floor((r.v0 - P.v0) / P.cv + .1), 0, nj - 1); for (let i = Math.max(0, Math.floor((r.u0 - P.u0) / P.cu)); i <= Math.min(ni - 1, Math.floor((r.u1 - P.u0) / P.cu)); i++) { put(i * nj + j); } } });
    while (st.length) { const k = st.pop(), j = k % nj; if (j) put(k - 1); if (j < nj - 1) put(k + 1); if (k >= nj) put(k - nj); if (k < (ni - 1) * nj) put(k + nj); } return ok;
  }
  based(P, r) { for (const t of [.1, .5, .9]) { const p = this.at(P, lerp(r.u0, r.u1, t), r.v0, (r.d0 + r.d1) / 2); if (this.W.h(p.x, p.z) > r.v0 - .3) return true; for (const b of this.W.near(p.x, p.z, .05)) if (b.pl !== P && !b.rub && Math.abs(b.y + b.hy - r.v0) < .13) return true; } return false; }
  /* где перекрытие лежит на стенах или само держит стену: там не ломается */
  sup(P) {
    const { ni, nj } = P, S = new Uint8Array(ni * nj), y0 = P.d0, y1 = P.d1, mark = (x, z, r, f) => { const u = x * P.U.x + z * P.U.z - P.u0, v = x * P.V.x + z * P.V.z - P.v0; for (let i = Math.max(0, Math.floor((u - r) / P.cu)); i <= Math.min(ni - 1, (u + r) / P.cu); i++) for (let j = Math.max(0, Math.floor((v - r) / P.cv)); j <= Math.min(nj - 1, (v + r) / P.cv); j++) { const a = P.u0 + (i + .5) * P.cu, b = P.v0 + (j + .5) * P.cv; if (f(a * P.U.x + b * P.V.x, a * P.U.z + b * P.V.z)) S[i * nj + j] = 1; } };
    const c = this.at(P, (P.u0 + P.u1) / 2, (P.v0 + P.v1) / 2, 0), R = Math.hypot(P.u1 - P.u0, P.v1 - P.v0) / 2 + 1; for (const b of this.W.boxes) if (!b.dead && b.pl !== P && !b.rub && !b.furn && !b.tree && !b.pl?.flat && b.y + b.hy > y0 - .13 && b.y - b.hy < y1 + .13 && Math.abs(b.x - c.x) < R + b.ex && Math.abs(b.z - c.z) < R + b.ez) mark(b.x, b.z, Math.hypot(b.hx, b.hz) + .15, (x, z) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c - dz * b.s) < b.hx + .13 && Math.abs(dx * b.s + dz * b.c) < b.hz + .13; });
    for (const it of G.items || []) if (it.pos && Math.abs(it.pos.y - y1) < .6) mark(it.pos.x, it.pos.z, .5, () => 1); return S;
  }
  at(P, u, v, d) { return V3(P.U.x * u + P.V.x * v + P.N.x * d, P.V.y * v + P.N.y * d, P.U.z * u + P.V.z * v + P.N.z * d); }
  cell(P, p) { const i = Math.floor((p.dot(P.U) - P.u0) / P.cu), j = Math.floor((p.dot(P.V) - P.v0) / P.cv); return i < 0 || j < 0 || i >= P.ni || j >= P.nj ? -1 : i * P.nj + j; }
  mid(P, k) { return this.at(P, P.u0 + (Math.floor(k / P.nj) + .5) * P.cu, P.v0 + (k % P.nj + .5) * P.cv, P.d); }
  dyn(m) { return this.dy[m] ??= new RStore(this.W.scene, m); }

  /* ---- кто сломал: решение ---- */
  blast(p, F = 1) {
    const W = this.W, ops = [], fl = W.floor(p.x, p.z, p.y, .05, .1).y, lift = .95 * (1 - clamp((p.y - fl) / .9)), o = p.clone(); o.y += .18; const d = V3();
    /* снизу вверх по расстоянию: ближняя стена прикрывает дальнюю */
    for (const P of this.P) {
      const ds = p.dot(P.N), gap = Math.max(P.d0 - ds, ds - P.d1, 0); if (gap > 2.1 * F) continue; const pu = p.dot(P.U), pv = p.dot(P.V) + (P.flat ? 0 : lift); if (pu < P.u0 - 1.5 * F || pu > P.u1 + 1.5 * F || pv < P.v0 - 1.5 * F || pv > P.v1 + 1.5 * F) continue;
      this.grid(P); const S = P.flat ? this.sup(P) : null, L = [], near = new Set(), R = 1.6 * F, side = ds < P.d ? P.d0 : P.d1; const { cu, cv, ni, nj } = P;
      for (let i = Math.max(0, Math.floor((pu - R - P.u0) / cu)); i <= Math.min(ni - 1, (pu + R - P.u0) / cu); i++) for (let j = Math.max(0, Math.floor((pv - R - P.v0) / cv)); j <= Math.min(nj - 1, (pv + R - P.v0) / cv); j++) {
        const k = i * nj + j; if (P.gone[k] || S?.[k]) continue; const rt = P.R[P.cov[k]], T = rt?.T || P.T, th = rt?.th || .2, r = T.r * F * (P.flat ? .85 : 1) * (1.12 - th * .5) * (1 - Math.pow(gap / 2.2 / F, 1.6)); if (r < .3) continue;
        const u = P.u0 + (i + .5) * cu, v = P.v0 + (j + .5) * cv, a = Math.atan2(v - pv, u - pu), w = 1 + .16 * Math.sin(a * 3 + P.i * 2 + pu) + .1 * Math.sin(a * 7 + pv * 3) + (Math.random() - .5) * .16, /* в стене дыра ближе к проёму двери, чтобы пройти в рост */ e = P.flat ? 2 : 2.7, q = Math.pow(Math.pow(Math.abs(u - pu), e) + Math.pow(Math.abs(v - pv), e), 1 / e) / (r * w); if (q > 1.5) continue;
        const t = this.at(P, u, v, side); d.subVectors(t, o); const l = d.length(); if (l > .05) { d.divideScalar(l); const h = this.shade(o, d, l - .03, P); if (h) continue; } if (q < 1 + Math.min(.35, (P.hp.get(k) || 0) * .09)) L.push(k); else near.add(k);
      }
      for (const k of near) if (P.cov[k] >= 0) this.hurt(P, k, 3); /* рядом стена надломлена: следующий взрыв выбьет больше */ const A = this.settle(P, L); if (A.length) ops.push([P.i, ...A]);
    }
    const pr = []; (W.props || []).forEach((q, n) => { const R = RPROP[q.name]; if (!R || q.off) return; const c = V3(q.x, q.y + .25, q.z), l = c.distanceTo(o); if (l > R * F) return; d.subVectors(c, o).divideScalar(Math.max(l, .01)); if (l > .5 && this.shade(o, d, l - .3, null)) return; pr.push(n); });
    return this.commit(ops, pr, p);
  }
  /* преграда на пути взрыва; мебель не в счёт */
  shade(o, d, l, P) { const W = this.W, p = o.clone(); for (let n = 0; n < 4 && l > 0; n++) { const h = W.ray(p, d, l); if (!h || h.box?.pl === P && P) return false; if (h.ground || h.box && !h.box.furn && (h.box.pl || Math.min(h.box.hx, h.box.hz) > .12)) return true; p.addScaledVector(d, h.t2 + .01); l -= h.t2 + .01; } return false; }
  hurt(P, k, v) { const h = (P.hp.get(k) || 0) + v; P.hp.set(k, h); return h; }
  /* пуля крошит стену: после нескольких попаданий кусок вываливается */
  chew(b, p, d, pow) {
    const P = b.pl, T = b.rt?.T; if (!P || !T.hp || b.owner) return; this.grid(P); const q = p.clone().addScaledVector(P.N, 0), k = this.cell(P, q); if (k < 0 || P.gone[k] || P.cov[k] < 0) return; const lim = T.hp * Math.max(1, b.rt.th / .12); if (P.flat && this.sup(P)[k]) return; if (this.hurt(P, k, pow) < lim) { for (const m of this.nb(P, k)) this.hurt(P, m, pow * .3); return; }
    const L = [k]; if (T === RT.brick) { const i = Math.floor(k / P.nj), m = k + ((i + (k % P.nj & 1)) & 1 ? -P.nj : P.nj); if (m >= 0 && m < P.gone.length && !P.gone[m]) L.push(m); } const A = this.settle(P, L); if (A.length) this.commit([[P.i, ...A]], [], p.clone().addScaledVector(d, -1), 1);
  }
  nb(P, k) { const j = k % P.nj, o = []; if (j) o.push(k - 1); if (j < P.nj - 1) o.push(k + 1); if (k >= P.nj) o.push(k - P.nj); if (k < (P.ni - 1) * P.nj) o.push(k + P.nj); return o; }
  /* к выбитым ячейкам добавить то, что повисло в воздухе или держится на честном слове */
  settle(P, L) {
    if (!L.some(k => P.cov[k] >= 0)) return []; const A = new Set(L), S = P.flat ? this.sup(P) : null, g = P.gone; for (const k of A) g[k] = 1;
    /* уцелевший кусок не бывает уже двух ячеек: тонкие зубья отваливаются */ const J = P.nj, has = (i, j) => i >= 0 && j >= 0 && i < P.ni && j < J && !g[i * J + j] && P.cov[i * J + j] >= 0, firm = m => { const i = Math.floor(m / J), j = m % J; for (const a of [-1, 1]) for (const b of [-1, 1]) if (has(i + a, j) && has(i, j + b) && has(i + a, j + b)) return true; return false; };
    for (let n = 0, F = [...A]; n < 8 && F.length; n++) { const N = []; for (const k of F) for (const m of this.nb(P, k)) if (!g[m] && P.cov[m] >= 0 && !S?.[m] && !firm(m)) { g[m] = 1; A.add(m); N.push(m); } F = N; }
    const ok = this.reach(P); for (let k = 0; k < ok.length; k++) if (P.was[k] && !ok[k] && !g[k]) { g[k] = 1; A.add(k); } 
    /* окно или дверь, вокруг которых почти не осталось стены, вываливаются вместе с рамой */
    const seen = new Set(); for (const k0 of [...A]) for (const k1 of [k0, ...this.nb(P, k0)]) { if (P.cov[k1] >= 0 || seen.has(k1)) continue; const C = [k1]; let on = 0, off = 0; seen.add(k1); for (let q = 0; q < C.length && q < 500; q++) for (const m of this.nb(P, C[q])) if (P.cov[m] < 0) { if (!seen.has(m)) { seen.add(m); C.push(m); } } else g[m] ? off++ : on++; if (C.length < 500 && off > on * .8) for (const m of C) if (!P.gone[m] || !A.has(m)) A.add(m); }
    for (const k of A) g[k] = 0; return [...A];
  }
  commit(ops, pr, p, sm) { if (!ops.length && !pr.length) return; this.apply(ops, pr, p, sm); if (Net.live) Net.ev({ t: 'X', o: ops, r: pr, p: arr(p), s: sm ? 1 : 0 }); }
  recv(d) { if (d.c) return this.recvFall(d); if (d.id) { this.who = Net.by(d.id) || null; this.wt = 6; } if (!Array.isArray(d.o) || d.o.length > 60) return; const ops = []; for (const o of d.o) { const P = Array.isArray(o) && this.P[o[0] | 0]; if (!P) continue; this.grid(P); ops.push([P.i, ...o.slice(1, 6000).map(k => k | 0).filter(k => k >= 0 && k < P.gone.length)]); } this.apply(ops, (Array.isArray(d.r) ? d.r : []).slice(0, 80).map(n => n | 0), vec(d.p), d.s); }

  /* ---- выполнение ---- */
  apply(ops, pr, p, sm) {
    const W = this.W; this.any = true; const box = [1e9, 1e9, -1e9, -1e9]; let sum = 0, main = null, best = 0;
    for (const [n, ...ids] of ops) { const P = this.P[n], L = [...new Set(ids)].filter(k => !P.gone[k]); if (!L.length) continue; const solid = L.filter(k => P.cov[k] >= 0); this.remove(P, L); sum += solid.length; if (solid.length > best) { best = solid.length; main = P; }
      for (const k of L) { const m = this.mid(P, k); box[0] = Math.min(box[0], m.x); box[1] = Math.min(box[1], m.z); box[2] = Math.max(box[2], m.x); box[3] = Math.max(box[3], m.z); } this.fall(P, solid, p, sm); if (P.flat) this.drop(P); }
    for (const n of pr) this.smash(W.props?.[n], p); if (box[0] < 1e8 && !sm) W.renav(box[0] - .8, box[1] - .8, box[2] + .8, box[3] + .8); else if (sum) this.lazy = [Math.min(box[0], this.lazy?.[0] ?? 1e9), Math.min(box[1], this.lazy?.[1] ?? 1e9), Math.max(box[2], this.lazy?.[2] ?? -1e9), Math.max(box[3], this.lazy?.[3] ?? -1e9)], this.lt = .7;
    if (main) { const c = sm ? this.mid(main, ops[0][1]) : p; SND.crash(c, main.T.ch, sm ? .3 : clamp(sum * main.cu * main.cv / 3, .45, 1)); } for (const a of G.actors) if (a.dead && a.body?.rag) { a.body.rag.sleep = 0; a.body.rag.t = Math.min(a.body.rag.t, 5); } if (!sm) this.loosen(ops.map(o => this.P[o[0]]), box, p); this.stir(box);
  }
  remove(P, L) {
    this.grid(P); const bl = new Set(L.map(k => Math.floor(Math.floor(k / P.nj) / RB) * 4096 + Math.floor(k % P.nj / RB))); for (const k of L) P.gone[k] = 1; /* выбитые ячейки не рисуются вовсе */ for (const b of bl) this.shatter(P, Math.floor(b / 4096), b % 4096); const touch = new Set(), out = {};
    for (const k of L) {
      for (const f of P.frag.get(k) || []) f.st.hide(f.s, f.n); P.frag.delete(k); for (const q of P.sml.get(k) || []) if (!q.off) { q.off = true; q.st.hide(q.s, q.n); } const i = Math.floor(k / P.nj), j = k % P.nj; P.R.forEach(r => { if (r.u1 > P.u0 + i * P.cu && r.u0 < P.u0 + (i + 1) * P.cu && r.v1 > P.v0 + j * P.cv && r.v0 < P.v0 + (j + 1) * P.cv) touch.add(r); });
      for (const [di, dj, a, b, c, d] of [[-1, 0, 0, 1, 0, 0], [1, 0, 1, 0, 1, 1], [0, -1, 0, 0, 1, 0], [0, 1, 1, 1, 0, 1]]) { const m = i + di, n = j + dj; if (m < 0 || n < 0 || m >= P.ni || n >= P.nj) continue; const q = m * P.nj + n; if (!P.gone[q] && P.cov[q] >= 0) this.rim(P, q, i + a, j + b, i + c, j + d, m + .5 - i - .5, n - j, out); }
    }
    for (const m in out) { const st = this.dyn(m), s = st.add(out[m].V); for (const [k, a, n] of out[m].F) { let f = P.frag.get(k); if (!f) P.frag.set(k, f = []); f.push({ st, s: s + a, n }); } } for (const r of touch) this.solid(P, r); for (const [g, S] of P.grp || []) { let n = 0; for (const k of S) n += P.gone[k]; if (n > S.size * .22) { for (const q of g.L) if (!q.off) { q.off = true; q.st.hide(q.s, q.n); } P.grp.delete(g); for (let i = 0; i < 8; i++) { const c = this.mid(P, [...S][Math.random() * S.size | 0]); this.ch.add(RT.wood, c, V3(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)), rnd(.05, .12)); } } } this.clean(P);
  }
  /* разрезать блок стены на ячейки: и саму стену, и всё, что на ней наклеено */
  shatter(P, bi, bj) {
    const id = bi * 4096 + bj; if (P.sh.has(id)) return; P.sh.add(id); const { cu, cv, nj } = P, U0 = P.u0 + bi * RB * cu, U1 = P.u0 + Math.min(P.ni, (bi + 1) * RB) * cu, V0 = P.v0 + bj * RB * cv, V1 = P.v0 + Math.min(nj, (bj + 1) * RB) * cv, D0 = P.d0 - RZ, D1 = P.d1 + RZ, B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const u of [U0, U1]) for (const v of [V0, V1]) for (const d of [D0, D1]) { const q = this.at(P, u, v, d); B[0] = Math.min(B[0], q.x); B[1] = Math.min(B[1], q.y); B[2] = Math.min(B[2], q.z); B[3] = Math.max(B[3], q.x); B[4] = Math.max(B[4], q.y); B[5] = Math.max(B[5], q.z); } const { U, V, N } = P;
    for (const st of [...Object.values(this.st), ...Object.values(this.dy)]) { if (st.mat === 'glass') continue; const G0 = st.mesh.geometry.attributes; if (!G0.uv || !G0.normal || !G0.color) continue; let A = G0.position.array; const OUT = { V: [], F: [] }, rest = []; /* изнанка обоев утоплена в стену: её не видно */ const hid = T => { if (st.q?.b) return false; for (const p of T) { const d = p[2] * N.x + p[3] * N.y + p[4] * N.z; if (d < P.d0 + .002 || d > P.d1 - .002) return false; } return Math.abs(T[0][5] * N.x + T[0][6] * N.y + T[0][7] * N.z) > .9; };
      for (const q of st.L) { const b = q.bb; if (q.off || b[0] > B[3] || b[3] < B[0] || b[1] > B[4] || b[4] < B[1] || b[2] > B[5] || b[5] < B[2]) continue; if (q.b && q.b.pl !== P) continue;
        if (!q.b) { /* отделка: целиком лежит у этой стены? */ let d0 = 1e9, d1 = -1e9, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = q.s; i < q.s + q.n; i++) { const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2], d = x * N.x + y * N.y + z * N.z, u = x * U.x + z * U.z, v = x * V.x + y * V.y + z * V.z; if (d < d0) d0 = d; if (d > d1) d1 = d; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; } if (d0 < D0 || d1 > D1) continue; /* дверь отлетает целиком, а не кусками */ if (q.grp) { if (q.sm !== P) { q.sm = P; q.grp.L.push(q); const G = (P.grp ??= new Map()); let S = G.get(q.grp); if (!S) G.set(q.grp, S = new Set()); for (let i = Math.max(0, Math.floor((u0 - P.u0) / cu)); i <= Math.min(P.ni - 1, (u1 - P.u0) / cu); i++) for (let j = Math.max(0, Math.floor((v0 - P.v0) / cv)); j <= Math.min(nj - 1, (v1 - P.v0) / cv); j++) S.add(i * nj + j); } continue; } if (!q.cut && Math.max(u1 - u0, v1 - v0) < .75) { if (q.sm !== P) { q.sm = P; const k = this.cell(P, this.at(P, (u0 + u1) / 2, (v0 + v1) / 2, P.d)); if (k >= 0) P.sml.has(k) ? P.sml.get(k).push(q) : P.sml.set(k, [q]); } continue; } }
        st.q = q; const nn = G0.normal.array, uu = G0.uv.array, cc = G0.color.array, r0 = rest.length; let bad = 0;
        for (let t = q.s; t < q.s + q.n; t += 3) {
          const T = []; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = t; i < t + 3; i++) { const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2], u = edge(x * U.x + z * U.z, P.u0, P.u1), v = edge(x * V.x + y * V.y + z * V.z, P.v0, P.v1); if (u < a0) a0 = u; if (u > a1) a1 = u; if (v < b0) b0 = v; if (v > b1) b1 = v; T.push([u, v, x, y, z, nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2], uu[i * 2], uu[i * 2 + 1], cc[i * 3], cc[i * 3 + 1], cc[i * 3 + 2]]); }
          if (a0 >= U1 - 1e-5 && a1 > U1 || a1 <= U0 + 1e-5 && a0 < U0 || b0 >= V1 - 1e-5 && b1 > V1 || b1 <= V0 + 1e-5 && b0 < V0 || a0 > U1 || a1 < U0 || b0 > V1 || b1 < V0 || !polyOk(T)) continue; let I = T; const O = []; for (const [x0, y0, x1, y1] of [[U0, V0, U1, V0], [U1, V0, U1, V1], [U1, V1, U0, V1], [U0, V1, U0, V0]]) { if (I.length < 3) break; I = cutPoly(I, x0, y0, x1, y1, O); }
          st.hide(t, 3); bad++; if (hid(T)) continue; for (const o of O) if (polyOk(o)) for (let i = 2; i < o.length; i++) rest.push(o[0], o[i - 1], o[i]); if (!polyOk(I)) continue; a0 = b0 = 1e9; a1 = b1 = -1e9; for (const p of I) { a0 = Math.min(a0, p[0]); a1 = Math.max(a1, p[0]); b0 = Math.min(b0, p[1]); b1 = Math.max(b1, p[1]); }
          const i0 = Math.max(bi * RB, Math.floor((a0 - P.u0) / cu - .5)), i1 = Math.min(bi * RB + RB - 1, P.ni - 1, Math.floor((a1 - P.u0) / cu + .5)), j0 = Math.max(bj * RB, Math.floor((b0 - P.v0) / cv - .5)), j1 = Math.min(bj * RB + RB - 1, nj - 1, Math.floor((b1 - P.v0) / cv + .5));
          for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { if (P.gone[i * nj + j]) continue; const s = OUT.V.length; for (const K of this.quad(P, i, j)) { let C = I; for (let e = 0; e < K.length && C.length > 2; e++) { const f = K[e], g = K[(e + 1) % K.length]; C = cutPoly(C, f[0], f[1], g[0], g[1]); } if (!polyOk(C)) continue; for (let e = 2; e < C.length; e++) OUT.V.push(C[0], C[e - 1], C[e]); } if (OUT.V.length > s) OUT.F.push([i * nj + j, s, OUT.V.length - s]); }
        }
        /* изрезан целиком: больше его не перебирать */ if (bad && (q.hid = (q.hid || 0) + bad) >= q.n / 3) q.off = true; if (rest.length > r0) rest.push([r0, rest.length - r0, q]); /* метка куска */
      }
      const dy = OUT.V.length || rest.length ? this.dyn(st.mat) : null; if (!dy) continue; { const s = dy.add(OUT.V); for (const [k, a, n] of OUT.F) { let f = P.frag.get(k); if (!f) P.frag.set(k, f = []); f.push({ st: dy, s: s + a, n }); } }
      for (let i = 0; i < rest.length;) { let e = i; while (rest[e].length !== 3) e++; const [, n, q] = rest[e], L = rest.slice(e - n, e), s = dy.add(L), b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const v of L) for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], v[2 + c]); b[c + 3] = Math.max(b[c + 3], v[2 + c]); } (this.late ??= []).push([dy, { st: dy, s, n, bb: b, b: q.b, cut: 1 }]); i = e + 1; }
    }
    for (const [st, q] of this.late || []) st.L.push(q); this.late = null;
  }
  /* излом: грань толщиной в стену между выбитой ячейкой и уцелевшей k */
  rim(P, k, i0, j0, i1, j1, si, sj, out) {
    const A = this.vx(P, i0, j0), B = this.vx(P, i1, j1), rn = (i, j, s) => { const q = Math.sin(i * 91.7 + j * 47.3 + s * 13.1 + P.i) * 24634.63; return q - Math.floor(q) - .5; };
    for (const r of P.R) { let t0 = 0, t1 = 1; const du = B[0] - A[0], dv = B[1] - A[1]; for (const [p, q] of [[-du, A[0] - r.u0], [du, r.u1 - A[0]], [-dv, A[1] - r.v0], [dv, r.v1 - A[1]]]) { if (Math.abs(p) < 1e-9) { if (q < 0) t1 = -1; continue; } const t = q / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); } if (t1 - t0 < .02) continue;
      const T = r.T, [m, col] = this.core(r), o = out[m] ??= { V: [], F: [] }, s = o.V.length, n = this.lite ? 1 : r.th > .16 ? 4 : r.th > .08 ? 2 : 1, d0 = r.d0 - (r.b.log || 0), d1 = r.d1 + (r.b.log || 0), us = m === 'brick' && ASSETS.ok ? .6 : US_OF[m] || .34, c = new THREE.Color(col), am = T === RT.sheet ? 0 : T === RT.brick ? .02 : .035;
      const pt = (e, h) => { const t = e ? t1 : t0, i = e ? i1 : i0, j = e ? j1 : j0, w = h && h < n ? am : 0; return this.at(P, A[0] + du * t + rn(i, j, h) * 2 * w, A[1] + dv * t + rn(i, j, h + 9) * 2 * w, lerp(d0, d1, h / n)); }, W2 = this.at(P, -si, -sj, 0), l = Math.hypot(du, dv);
      for (let h = 0; h < n; h++) { const q = [pt(0, h), pt(1, h), pt(1, h + 1), pt(0, h + 1)], N = V3().crossVectors(q[1].clone().sub(q[0]), q[3].clone().sub(q[0])).normalize(); let I = [0, 1, 2, 0, 2, 3]; if (N.dot(W2) < 0) { N.negate(); I = [0, 2, 1, 0, 3, 2]; } const g = .82 + rn(i0 + h, j0, 3) * .3; for (const x of I) { const v = q[x], L = A[0] + A[1] + (x === 1 || x === 2 ? l : 0), D = lerp(d0, d1, (x > 1 ? h + 1 : h) / n); o.V.push([0, 0, v.x, v.y, v.z, N.x, N.y, N.z, L * us, D * us, c.r * g, c.g * g, c.b * g]); } }
      o.F.push([k, s, o.V.length - s]);
      /* арматура из бетона */ if (T.bar && r.th > .1 && rn(i0, j0, 21) > (this.lite ? .43 : .12)) { const R = out.rust ??= { V: [], F: [] }, s2 = R.V.length, L = .12 + (rn(i1, j1, 23) + .5) * .3, a = this.at(P, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, P.d + rn(i0, j1, 5) * .06), e = a.clone().add(this.at(P, -si * L + rn(i0, j0, 6) * .1, -sj * L + rn(i0, j0, 7) * .1, P.flat ? -Math.abs(rn(i0, j0, 8)) * .2 : rn(i0, j0, 8) * .16)), dir = e.clone().sub(a).normalize(), x = V3(dir.y, dir.z, dir.x).cross(dir).normalize(), y = x.clone().cross(dir), w = .007; const ring = q => [0, 1, 2, 3].map(z => q.clone().addScaledVector(z & 1 ? x : y, (z < 2 ? 1 : -1) * w)); const p0 = ring(a), p1 = ring(e); for (let z = 0; z < 4; z++) { const z2 = (z + 1) % 4, n2 = p0[z].clone().add(p0[z2]).sub(a).sub(a).normalize(); for (const v of [p0[z], p0[z2], p1[z2], p0[z], p1[z2], p1[z], p0[z], p1[z2], p0[z2], p0[z], p1[z], p1[z2]]) R.V.push([0, 0, v.x, v.y, v.z, n2.x, n2.y, n2.z, v.x + v.z, v.y, .8, .7, .62]); } R.F.push([k, s2, R.V.length - s2]); } }
  }
  /* что внутри стены: под штукатуркой кирпич, у блоков — сам блок */
  core(r) { return r.T === RT.plaster ? r.b.mat === 'block' ? ['block', 0xdcd8ce] : ['brick', 0xd8b49c] : r.b.mat === 'pine' ? ['pine', 0xd8c0a0] : [r.T.m, r.T.c]; }
  /* столкновения уцелевшей части: столбцы по ячейкам, одинаковые соседи сливаются */
  solid(P, r) {
    const W = this.W, b = r.b, { cu, cv, nj, gone } = P; for (const q of r.sub) W.unbox(q); r.sub = []; const i0 = Math.max(0, Math.floor((r.u0 - P.u0) / cu + 1e-4)), i1 = Math.min(P.ni - 1, Math.floor((r.u1 - P.u0) / cu - 1e-4)), j0 = Math.max(0, Math.floor((r.v0 - P.v0) / cv + 1e-4)), j1 = Math.min(nj - 1, Math.floor((r.v1 - P.v0) / cv - 1e-4)); b.dead = true;
    let run = null; const put = () => { if (!run) return; const u0 = Math.max(r.u0, P.u0 + run.a * cu), u1 = Math.min(r.u1, P.u0 + run.b * cu); if (u1 - u0 < .02) return; for (const [a, c] of run.L) { const v0 = Math.max(r.v0, P.v0 + a * cv), v1 = Math.min(r.v1, P.v0 + c * cv); if (v1 - v0 < .02) continue; const m = this.at(P, (u0 + u1) / 2, (v0 + v1) / 2, (r.d0 + r.d1) / 2), H = [(u1 - u0) / 2, (v1 - v0) / 2, r.th / 2], x = V3(b.c, 0, -b.s), z = V3(b.s, 0, b.c), e = Q => Math.abs(Q.dot(P.U)) * H[0] + Math.abs(Q.dot(P.V)) * H[1] + Math.abs(Q.dot(P.N)) * H[2]; r.sub.push(W.collider(m.x, m.y, m.z, e(x), e(V3(0, 1, 0)), e(z), Math.atan2(b.s, b.c), b.phys, { pl: P, rt: r })); } };
    for (let i = i0; i <= i1; i++) { const L = []; let s = -1; for (let j = j0; j <= j1 + 1; j++) { const k = j <= j1 && !gone[i * nj + j]; if (k && s < 0) s = j; if (!k && s >= 0) { L.push([s, j]); s = -1; } } const key = L.join('|'); if (run && run.key === key) run.b = i + 1; else { put(); run = { a: i, b: i + 1, L, key }; } } put();
  }
  /* следы пуль и кровь на выбитом месте исчезают вместе с ним */
  clean(P) { const M = new THREE.Matrix4(), p = V3(), z = new THREE.Matrix4().makeScale(0, 0, 0); for (const D of [FX.holes, FX.blood]) { let ch = 0; for (let i = 0; i < D.count; i++) { D.getMatrixAt(i, M); p.setFromMatrixPosition(M); const d = p.dot(P.N); if (d < P.d0 - .1 || d > P.d1 + .1) continue; const k = this.cell(P, p); if (k >= 0 && P.gone[k]) { D.setMatrixAt(i, z); ch = 1; } } if (ch) D.instanceMatrix.needsUpdate = true; } }
  /* куски и пыль */
  fall(P, L, p, sm) {
    const T = P.T, area = L.length * P.cu * P.cv, n = Math.min(sm ? 4 : 120, Math.ceil(area * (sm ? 60 : 34))), at = p.dot(P.N) < P.d ? 1 : -1;
    for (let i = 0; i < n; i++) { const k = L[Math.random() * L.length | 0], r = P.R[P.cov[k]] || P.R[0], c = this.mid(P, k), v = c.clone().sub(p).normalize(), s = sm ? rnd(.3, 1.2) : rnd(1, 5.5) / (.6 + c.distanceTo(p) * .5); c.addScaledVector(P.N, rnd(-.4, .4) * r.th); v.multiplyScalar(s).addScaledVector(P.N, at * rnd(0, sm ? .8 : 2)); v.y += sm ? 0 : rnd(-.5, 1.8); if (P.flat && p.y > P.d) v.y = -rnd(0, 2); this.ch.add(r.T === RT.plaster && r.b.mat !== 'block' && Math.random() < .55 ? RT.brick : r.T, c, v, sm ? rnd(.03, .07) : rnd(.022, .07) + Math.random() ** 5 * .1); }
    const m = Math.min(sm ? 2 : 26, Math.ceil(area * 9)); for (let i = 0; i < m; i++) { const c = this.mid(P, L[Math.random() * L.length | 0]), s = rnd(.3, 2.2) * (sm ? .3 : 1); FX.part(c.x, c.y, c.z, P.N.x * at * s + rnd(-.5, .5), rnd(-.3, .5), P.N.z * at * s + rnd(-.5, .5), sm ? rnd(.6, 1.2) : rnd(1.8, 4.6), .25, sm ? rnd(.3, .6) : rnd(1.1, 2.6), T.dust, sm ? .3 : .34, { d: 1.7, g: .05 }); if (!sm) for (let q = 0; q < 3; q++) FX.part(c.x, c.y, c.z, rnd(-2, 2) + P.N.x * at * 2, rnd(-1, 3), rnd(-2, 2) + P.N.z * at * 2, rnd(.4, 1), .035, .02, T.dust, .9, { g: 9.8, d: .5 }); }
  }
  /* мебель, под которой не стало пола */
  drop(P) { for (const q of this.W.props || []) if (!q.off && Math.abs(q.y - P.d1) < .12) { const k = this.cell(P, V3(q.x, P.d1, q.z)); if (k >= 0 && P.gone[k]) this.smash(q, V3(q.x, q.y + 1, q.z)); } this.ch.wake(); }
  smash(q, p) {
    if (!q || q.off) return; q.off = true; const M = new THREE.Matrix4(); q.im.getMatrixAt(q.ix, M); q.m0 = M; q.im.setMatrixAt(q.ix, new THREE.Matrix4().makeScale(0, 0, 0)); q.im.instanceMatrix.needsUpdate = true; if (q.cb) q.cb.dead = true; const T = q.name === 'bag' ? null : q.name === 'bucket' || q.name === 'can' || q.name === 'tv' ? RT.sheet : RT.wood, c = V3(q.x, q.y + .3, q.z); if (T) for (let i = 0; i < (q.cb ? 14 : 6); i++) { const o = c.clone().add(V3(rnd(-.35, .35), rnd(-.2, .4), rnd(-.35, .35))), v = o.clone().sub(p).normalize().multiplyScalar(rnd(1, 4)); v.y += rnd(.3, 2); this.ch.add(T, o, v, rnd(.04, .1)); } FX.puff(c, V3(0, 1, 0), 0x9a8a72, 1); this.ch.wake();
    for (const o of this.W.props) if (!o.off && o.y > q.y + .15 && o.y < q.y + 1.6 && Math.hypot(o.x - q.x, o.z - q.z) < (q.cb ? Math.max(q.cb.hx, q.cb.hz) : .4)) this.smash(o, p);
  }
  update(dt) { this.ch.update(dt); this.tickFall(dt); if (this.lazy && (this.lt -= dt) <= 0) { const b = this.lazy; this.lazy = null; this.W.renav(b[0] - .8, b[1] - .8, b[2] + .8, b[3] + .8); } }
  /* новый раунд: всё снова целое */
  reset() {
    if (!this.any) return; this.any = false; this.lazy = null; this.clearFalls(); const W = this.W; for (const s of [...Object.values(this.st), ...Object.values(this.dy)]) s.reset(); for (const r of this.roots) { if (r.sub.length || r.b.dead) { for (const q of r.sub) W.unbox(q); r.sub = []; r.b.dead = false; } } for (const P of this.P) P.cov = null;
    for (const q of W.props || []) if (q.off) { q.off = false; q.im.setMatrixAt(q.ix, q.m0); q.im.instanceMatrix.needsUpdate = true; if (q.cb) q.cb.dead = false; } this.ch.reset(); for (const D of [FX.holes, FX.blood]) { D.count = 0; D.userData.i = 0; } W.renav();
  }
}

/* Обломки: летят, отскакивают и остаются лежать */
class Chunks {
  constructor(W) {
    this.W = W; this.L = []; this.M = {}; const mk = (m, n, sx, sy, sz, q) => { const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = s => { const a = Math.sin(x * 37.1 + y * 61.7 + z * 91.3 + s) * 9341.7; return (a - Math.floor(a) - .5) * q; }; p.setXYZ(i, (x + h(1)) * sx, (y + h(2)) * sy, (z + h(3)) * sz); } g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .22, u.getY(i) * .22); const o = new THREE.InstancedMesh(g, MAT[m], n); o.count = 0; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.name = 'chunk_' + m; o.userData = { i: 0, n }; o.setColorAt(0, new THREE.Color(1, 1, 1)); W.scene.add(o); return o; };
    this.M = { brick: mk('brick', 300, 1.5, .75, 1, .22), stone: mk('concrete', 300, 1.35, .62, 1, .3), wood: mk('wood', 200, .35, .2, 3.4, .3), metal: mk('sheet', 60, 1.6, .06, 1.2, .5) };
  }
  add(T, p, v, s) { const o = this.M[T.ch], u = o.userData, i = u.i; u.i = (i + 1) % u.n; o.count = Math.max(o.count, i + 1); const c = this.L.find(q => q.o === o && q.i === i) || (this.L.push({ o, i }), this.L.at(-1)); Object.assign(c, { p: p.clone(), v: v.clone(), r: new THREE.Euler(rnd(6), rnd(6), rnd(6)), w: V3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), s, t: 0, on: true, n: 0 }); const k = rnd(.7, 1.05), q = new THREE.Color(T === RT.plaster ? 0xe0d8c8 : T === RT.wood ? 0xd8b088 : T === RT.brick ? 0xe0b8a0 : 0xc8c4bc).multiplyScalar(k); o.setColorAt(i, q); o.instanceColor.needsUpdate = true; }
  wake() { for (const c of this.L) if (!c.on) { c.on = true; c.t = 0; c.n = 2; c.v.set(0, 0, 0); c.w.set(0, 0, 0); } }
  update(dt) {
    const Q = this._q ??= new THREE.Quaternion(), M = this._m ??= new THREE.Matrix4(), S = this._s ??= V3(), D = this._d ??= V3();
    for (const c of this.L) { if (!c.on) continue; c.t += dt; c.v.y -= 9.81 * dt; const l = c.v.length() * dt; if (l > .02) { D.copy(c.v).normalize(); const h = this.W.ray(c.p, D, l + .02); if (h && Math.abs(h.n.y) < .5) { const k = c.v.dot(h.n); c.v.addScaledVector(h.n, -1.3 * k).multiplyScalar(.6); } } c.p.addScaledVector(c.v, dt); c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
      const wood = c.o === this.M.wood, f = this.W.floor(c.p.x, c.p.z, c.p.y + .08, .01, .12).y + c.s * (wood ? .12 : c.o === this.M.metal ? .04 : .34); if (c.p.y < f) { c.p.y = f; if (c.v.y < -1.6 && c.n < 2) SND.chunk(c.p, c.o === this.M.wood ? 'wood' : c.o === this.M.metal ? 'metal' : 'stone', c.s); c.n++; c.v.set(c.v.x * .5, Math.abs(c.v.y) * .22, c.v.z * .5); c.w.multiplyScalar(.45); if (c.n > 3 && c.v.lengthSq() < .12) { c.on = false; c.r.x = Math.round(c.r.x / Math.PI) * Math.PI + (c.s * 77 % 1 - .5) * .3; c.r.z = Math.round(c.r.z / Math.PI) * Math.PI; } } else if (c.t > 9) c.on = false;
      c.o.setMatrixAt(c.i, M.compose(c.p, Q.setFromEuler(c.r), S.setScalar(c.s))); c.o.instanceMatrix.needsUpdate = true; }
  }
  reset() { this.L = []; for (const k in this.M) { const o = this.M[k]; o.count = 0; o.userData.i = 0; } }
}
