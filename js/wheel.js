/* ===== Быстрое меню: держать Tab, вести мышь, отпустить ===== */
const Wheel = {
  on: false, L: [], i: -1, x: 0, y: 0, ic: {}, seen: {}, who: null, R: 292, r: 118,
  /* что есть у бойца: k — ключ, n — подпись, c — сколько (null — без счёта), q — клавиша, off — сейчас нельзя, go — действие */
  items() {
    const P = G.player, L = P.pocket, had = this.seen, out = [], add = (k, n, c, q, go, cur, sub) => out.push({ k, n, c, q, go, cur, sub, off: c === 0 }), gi = P.guns.findIndex(g => g.m.gl);
    P.guns.forEach((g, i) => add('g' + i, g.w.n, null, i + 1, () => { if (P.alt || P.cur !== i) { g.glOn = false; P.swap(i); } else if (g.glOn) P.glToggle(); }, !P.alt && P.cur === i && !g.glOn, `в магазине ${g.mag}`));
    add('kn', KNIVES[P.knife.id].n, null, 3, () => P.swap(2), P.kOn, 'нож');
    if (P.rpg) add('rpg', 'РПГ-7', P.rpg.in + L.rk, 8, () => P.swap(3), P.rOn);
    if (gi >= 0) { const g = P.guns[gi]; add('gl', 'Подствольник', (g.glIn | 0) + L.gl, 'J', () => { if (P.alt || P.cur !== gi) { g.glOn = true; g.glR ??= 1; P.swap(gi); } else if (!g.glOn) P.glToggle(); }, !P.alt && P.cur === gi && !!g.glOn, BOOM[g.m.gl.k].n); }
    for (const k in NADES) { const c = L[NADES[k]] | 0; if (c) had[k] = 1; if (had[k]) add(k, BOOM[k].n, c, 'G', () => { P.nk = k; SND.click('cloth'); G.ui.pocket(); G.ui.toast(BOOM[k].n + ': бросить — G'); }, P.nk === k, BOOM[k].d); }
    const own = Charges.own(P).length; if (L.chg || own) had.chg = 1;
    if (had.chg) { add('chg', 'Заряд', L.chg | 0, 9, () => Duel.frozen || P.startChg(), false, 'выбрать место на любой поверхности'); add('det', 'Подорвать', own, 0, () => Duel.frozen || P.startDet(), false, own ? 'все поставленные заряды' : 'поставленных зарядов нет'); }
    const h = P.hp; add('medkit', 'Аптечка', Math.max(0, L.medkit.hp | 0), 4, () => P.startUse('medkit'), false, 'лечит раны'); add('bandage', 'Бинт', L.bandage, 5, () => P.startUse('bandage'), false, h.bleeding() ? 'остановить кровь' : 'кровотечения нет'); add('splint', 'Шина', L.splint, 6, () => P.startUse('splint'), false, Object.values(h.frac).some(Boolean) ? 'вылечить перелом' : 'переломов нет'); add('pills', 'Обезболивающее', L.pills, 7, () => P.startUse('pills'), false, 'снимает боль');
    return out;
  },
  open() {
    const P = G.player; if (this.on || !P || P.dead || P.ko || G.spect) return; this.prep(); this.L = this.items(); this.on = true; this.i = -1; this.x = this.y = 0; G.fire = G.fireHit = false; this.build(); $('whl').hidden = false; this.pick();
  },
  close(go) { if (!this.on) return; this.on = false; $('whl').hidden = true; const q = this.L[this.i], P = G.player; if (!go || !q || !P || P.dead || P.ko || G.paused) return; if (q.off) return G.ui.toast(q.k === 'det' ? 'Установленных зарядов нет' : 'Закончилось: ' + q.n); q.go(); G.ui.ammo(); G.ui.pocket(); },
  /* мышь водит невидимую точку вокруг середины */
  move(dx, dy) { this.x += dx; this.y += dy; const l = Math.hypot(this.x, this.y); if (l > 130) { this.x *= 130 / l; this.y *= 130 / l; } const n = this.L.length, a = Math.atan2(this.x, -this.y), i = l < 38 ? -1 : (Math.round(a / (Math.PI * 2 / n)) + n) % n; if (i !== this.i) { this.i = i; this.pick(); } $('whp').setAttribute('transform', `rotate(${(a / DEG).toFixed(1)})`); $('whp').style.opacity = l < 38 ? 0 : 1; },
  step(d) { const n = this.L.length; this.i = this.i < 0 ? 0 : (this.i + d + n) % n; const a = this.i * Math.PI * 2 / n; this.x = Math.sin(a) * 100; this.y = -Math.cos(a) * 100; this.pick(); this.move(0, 0); },
  pick() { const q = this.L[this.i]; document.querySelectorAll('#whl [data-i]').forEach(e => e.classList.toggle('sel', +e.dataset.i === this.i)); $('whc').innerHTML = q ? `<b>${q.n}</b><span>${q.off && q.k !== 'det' ? 'закончилось' : q.sub || ''}</span>` : '<span>Ведите мышь<br>и отпустите Tab</span>'; },
  build() {
    const n = this.L.length, R = this.R, r = this.r, w = Math.PI / n, g = .012, pt = (a, d) => `${(Math.sin(a) * d).toFixed(1)} ${(-Math.cos(a) * d).toFixed(1)}`, m = (R + r) / 2 + 20, W = Math.min(124, 2 * Math.sin(w) * m * .95);
    let s = '', t = ''; this.L.forEach((q, i) => {
      const a = i * 2 * w, b = a - w + g, c = a + w - g; s += `<path data-i="${i}" class="${q.off ? 'off' : ''}${q.cur ? ' cur' : ''}" d="M${pt(b, R)}A${R} ${R} 0 0 1 ${pt(c, R)}L${pt(c - g, r)}A${r} ${r} 0 0 0 ${pt(b + g, r)}Z"/>`;
      t += `<div data-i="${i}" class="wi${q.off ? ' off' : ''}" style="left:${(Math.sin(a) * m).toFixed(1)}px;top:${(-Math.cos(a) * m).toFixed(1)}px;width:${W.toFixed(0)}px"><img src="${this.ic[this.key(q.k)] || ''}" alt=""><span><i>${q.q}</i>${q.c === null ? '' : q.c}</span></div>`;
    });
    $('whl').innerHTML = `<div class="wb"><svg viewBox="-300 -300 600 600">${s}<path id="whp" d="M0 ${-r + 4}l-9 13h18z"/></svg>${t}<div id="whc"></div></div>`;
  },
  /* ---- картинки: снимки настоящих моделей ---- */
  key(k) { const P = G.player; return k[0] === 'g' && k !== 'gl' ? P.guns[k[1]].w.n + JSON.stringify(P.guns[k[1]].b.mods) : k === 'kn' ? 'kn' + P.knife.id : k === 'gl' ? P.guns.find(g => g.m.gl).m.gl.k : k; },
  model(k) {
    const P = G.player, H = () => (this.hd ??= new Hands()).p, one = o => { const g = new THREE.Group(), c = o.clone(); c.visible = true; c.position.set(0, 0, 0); g.add(c); return g; };
    if (k === 'gl') return [boomMesh(P.guns.find(g => g.m.gl).m.gl.k), [1, .25, .35], [.35, 0, -1]];
    if (k[0] === 'g') return [buildGun(P.guns[k[1]].b, true).root, [1, .1, 0]];
    if (k === 'kn') return [buildKnife(P.knife.id).root, [1, .2, 0], [0, .55, -1]]; if (k === 'rpg') return [buildRpg().root, [1, .1, 0]];
    if (k === 'f1' || k === 'smk' || k === 'fls') return [boomMesh(k), [.35, .3, 1]]; if (k === 'chg') return [Charges.model().m, [.3, 1, .35], [0, 0, -1]];
    if (k === 'det') return [new THREE.Mesh(ASSETS.geo.det, MAT.tDet), [.3, 1, .35], [1, 0, 0]];
    if (k === 'medkit') return [one(H().pouch), [-1, .25, .3]]; if (k === 'bandage') return [one(H().roll), [.7, .5, 1]]; if (k === 'splint') return [one(H().board), [.6, .4, 1]];
    const g = new THREE.Group(), c = H(); for (const [o, z] of [[c.btl, 0], [c.cap0, .036]]) { const q = o.clone(); q.visible = true; q.position.set(0, 0, z); g.add(q); } return [g, [1, .3, .25], [0, 0, 1]];
  },
  prep() { if (this.who !== G.player) { this.who = G.player; this.seen = {}; } for (const q of this.items()) { const k = this.key(q.k); if (this.ic[k] === undefined) try { this.ic[k] = this.shot(...this.model(q.k)); } catch (e) { this.ic[k] = ''; console.warn(e); } } },
  shot(o, dir, up = [0, 1, 0]) {
    const W = 240, H = 160, r = GFX.r, s = new THREE.Scene(), c = new THREE.OrthographicCamera(); s.environment = Armory.scene.environment; s.environmentIntensity = 1.5; const l = new THREE.DirectionalLight(0xffffff, 2.2); s.add(l, l.target, o); o.visible = true; o.updateMatrixWorld(true);
    c.layers.enableAll(); l.layers.enableAll(); c.up.set(...up); c.position.set(...dir).normalize().multiplyScalar(3); c.lookAt(0, 0, 0); c.updateMatrixWorld(); l.position.copy(c.position).add(V3(0, 2, 0));
    const b = [1e9, -1e9, 1e9, -1e9], v = V3(), I = c.matrixWorldInverse.copy(c.matrixWorld).invert(); o.traverse(m => { const p = m.isMesh && m.visible && m.geometry.attributes.position; if (!p) return; for (let i = 0; i < p.count; i += p.count > 4000 ? 5 : 1) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(I); b[0] = Math.min(b[0], v.x); b[1] = Math.max(b[1], v.x); b[2] = Math.min(b[2], v.y); b[3] = Math.max(b[3], v.y); } });
    const h = Math.max((b[1] - b[0]) / W * H, b[3] - b[2]) * .54, w = h * W / H, x = (b[0] + b[1]) / 2, y = (b[2] + b[3]) / 2; Object.assign(c, { left: x - w, right: x + w, top: y + h, bottom: y - h, near: .01, far: 8 }); c.updateProjectionMatrix();
    const T = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), sh = r.shadowMap.autoUpdate, ac = r.autoClear; r.shadowMap.autoUpdate = false; r.autoClear = true; r.setClearColor(0, 0); r.setRenderTarget(T); r.clear(); r.render(s, c); const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(T, 0, 0, W, H, px); r.setRenderTarget(null); r.setClearColor(col, al); r.shadowMap.autoUpdate = sh; r.autoClear = ac; T.dispose();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = ((H - 1 - j) * W + i) * 4, q = (j * W + i) * 4, A = px[a + 3]; for (let n = 0; n < 3; n++) im.data[q + n] = A ? 255 * Math.pow(Math.min(1, px[a + n] / A * 1.15), 1 / 2.2) : 0; im.data[q + 3] = A; } g.putImageData(im, 0, 0); return cv.toDataURL();
  },
  tick() { const P = G.player; if (P !== this.who && P && !P.dead) this.prep(); if (this.on && (P.dead || P.ko || G.spect)) this.close(false); },
};
