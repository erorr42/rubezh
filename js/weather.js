'use strict';
/* Погода и ночь: звук дождя и ветра, молния и гром, сверчки и совы, фонарик на шлеме, фонари друзей, ночное видение. */
const Weather = {
  init(G) { this.drop(); const W = G.W, t = W.tod; this.t = 0; this.fl = 0; this.fk = null; this.nx = rnd(3, 8); this.ow = rnd(8, 20); this.ex = GFX.r.toneMappingExposure; this.nvk = 0; this.si = W.sun.intensity; this.th = []; this.tl = []; this.on = W.kind !== 'range'; if (t.dark === 1 || t.vis < 50) for (let i = 0; i < 2; i++) { const l = new THREE.SpotLight(0xf3f6ff, 0, 60, .36, .6, 1.3); l.layers.enable(1); W.scene.add(l, l.target); this.tl.push(l); } G.player.nv = G.player.lamp = false; this.gls = new Map(); this.rm = []; this.lk = 0; if (W.lamps?.length) for (let i = 0; i < (GFX.q === 'low' ? 3 : 5); i++) { const l = new THREE.PointLight(0xffdca8, 0, 8.5, 1.5); l.layers.enable(1); W.scene.add(l); this.rm.push({ l, q: null, k: 0 }); } },
  drop() { for (const k in this.lp || {}) this.lp[k]?.stop(.1); this.lp = {}; this.nvk = this.fl = 0; $('nv').className = ''; if (this.nz) return; this.nz = 1; const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'), d = g.createImageData(200, 200); for (let i = 0; i < 40000; i++) { const v = Math.random() ** 2 * 255; d.data.set([0, 0, 0, v], i * 4); } g.putImageData(d, 0, 0); $('nv').style.setProperty('--n', `url(${c.toDataURL()})`); },
  /* постоянный звук с нужной громкостью; ноль его гасит */
  bed(k, v) { if (!SND.ctx || !SND.has(k)) return; const L = this.lp ??= {}; if (v > .004 && !L[k]) L[k] = SND.loop(k, null, .0001); if (!L[k]) return; if (v <= .004) { L[k].stop(.6); L[k] = null; } else if (Math.abs((L[k].v ?? -1) - v) > .004) { L[k].v = v; L[k].set(v); } },
  tick(dt, G) {
    if (!G.W) return; const W = G.W, P = G.player, t = W.tod, ins = clamp(P.indoor), car = P.veh?.K.closed && !Veh.outside; this.t += dt;
    /* молния: два-три всполоха, гром приходит с задержкой по расстоянию */
    if (t.storm && this.on) { if ((this.nx -= dt) <= 0) { this.nx = rnd(6, 19); const d = Math.pow(Math.random(), 1.5) * 2600 + 180; this.fk = { t: 0, k: clamp(1.25 - d / 2600, .22, 1), n: [0, rnd(.09, .16), Math.random() < .6 ? rnd(.24, .4) : 9] }; const a = rnd(0, 6.28), p = V3(Math.cos(a) * 60, 40, Math.sin(a) * 60).add(P.pos); this.th.push([d / 340, d, p]); } for (const q of this.th) if ((q[0] -= dt) <= 0) { q.done = 1; SND.thunder(q[1], q[2], ins); } this.th = this.th.filter(q => !q.done); }
    this.fl = 0; if (this.fk) { const f = this.fk; f.t += dt; for (const n of f.n) if (f.t >= n) this.fl = Math.max(this.fl, Math.exp(-(f.t - n) * 13) * f.k); if (f.t > .9) this.fk = null; }
    /* звуки вокруг */
    if (this.on) { const o = 1 - ins * .75; this.bed('wnd', (t.storm ? .5 : W.val ? .16 : .09) * (car ? .15 : o)); this.bed('ngt', t.dark === 1 && !W.wet ? .3 * (car ? .1 : o) : 0); if (t.dark === 1 && !W.wet && (this.ow -= dt) < 0) { this.ow = rnd(14, 45); const a = rnd(0, 6.28); SND.vone(V3(P.pos.x + Math.cos(a) * 45, P.pos.y + 9, P.pos.z + Math.sin(a) * 45), 'owl', .5, 16); } }
    /* фонарик на шлеме, если на оружии фонаря нет */
    if (P.lamp && !P.dead && !P.ko && !P.veh && !G.spect) { const c = P.cam, q = this._q ??= V3(), f = this._f ??= V3(); q.set(.11, .09, .02).applyQuaternion(c.quaternion).add(c.position); f.set(0, -.03, -1).applyQuaternion(c.quaternion); P.torch.position.copy(q); P.torch.target.position.copy(q).addScaledVector(f, 10); P.torch.target.updateMatrixWorld(); P.torch.intensity = 260; }
    this.mates(G); this.nvg(dt, G); this.rooms(dt, G);
  },
  /* свет в комнатах: источники переезжают к ближайшим лампам. Если потолка над лампой больше нет, она погасла */
  rooms(dt, G) {
    const R = this.rm; if (!R?.length) return; const W = G.W, c = G.cam.position; if ((this.lk -= dt) <= 0) { this.lk = .3; const D = q => (q.x - c.x) ** 2 + ((q.y - c.y) * 1.8) ** 2 + (q.z - c.z) ** 2, top = q => !!W.ray(V3(q.x, q.y, q.z), V3(0, 1, 0), 1), L = W.lamps.filter(q => D(q) < 1600).sort((a, b) => D(a) - D(b)).slice(0, 12).filter(q => (q.c ??= top(q) ? 1 : 2) === 2 || top(q)).slice(0, R.length); for (const s of R) s.on = !!s.q && L.includes(s.q); const F = L.filter(q => !R.some(s => s.q === q)); for (const s of R) if (!s.on && s.k < .03 && F.length) { s.q = F.shift(); s.on = true; s.l.position.set(s.q.x, s.q.y - .12, s.q.z); s.l.color.setHex(s.q.w ? 0xfff0d8 : 0xffc98a); } }
    for (const s of R) { s.k = damp(s.k, s.on ? 1 : 0, 9, dt); s.l.intensity = s.k * (s.q?.w ? 4.6 : 3.6); }
  },
  /* фонари других бойцов: пятно света у двух ближайших и блик, если светят в нашу сторону */
  mates(G) {
    const c = G.cam.position, L = []; for (const a of G.actors) { if (a === G.player) continue; const on = !a.dead && !a.ko && !a.veh && !!(a.gun?.light), g = this.gls.get(a); if (on) { L.push(a); if (!g) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.flash, color: 0xe8f0ff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); G.W.scene.add(m); this.gls.set(a, m); } } else if (g) { G.W.scene.remove(g); g.material.dispose(); this.gls.delete(a); } }
    L.sort((a, b) => a.pos.distanceToSquared(c) - b.pos.distanceToSquared(c)); L.forEach((a, i) => { const h = a.rig.j[J.head], p = this._p ??= V3(), d = this._d ??= V3(); d.set(-Math.sin(a.yaw) * Math.cos(a.pitch || 0), Math.sin(a.pitch || 0), -Math.cos(a.yaw) * Math.cos(a.pitch || 0)); p.copy(h).addScaledVector(d, .35); const m = this.gls.get(a), l = this._l ??= V3(); l.subVectors(c, p); const n = l.length(); m.position.copy(p); m.scale.setScalar((.1 + n * .012) * Math.pow(clamp(l.dot(d) / n), 6)); const s = this.tl[i]; if (s) { s.position.copy(p); s.target.position.copy(p).addScaledVector(d, 10); s.target.updateMatrixWorld(); s.intensity = n < 130 ? 300 : 0; } }); for (let i = L.length; i < this.tl.length; i++) this.tl[i].intensity = 0;
  },
  toggle(P) { if (P.dead || P.ko || P.use) return; if (!P.nv && !P.armor.helm && !P.veh) return G.ui.toast('Прибор крепится на шлем, а шлема нет'); P.nv = !P.nv; SND.click(P.nv ? 'mode' : 'cloth'); },
  nvg(dt, G) {
    const P = G.player, on = P.nv && !P.dead && !P.ko && !G.spect && !Replay.on && (P.armor.helm || P.veh); if (P.nv && !P.armor.helm && !P.veh) P.nv = false; this.nvk = damp(this.nvk || 0, on ? 1 : 0, on ? 5 : 14, dt); const e = $('nv'), k = this.nvk > .02; if (e.className !== (k ? 'on' : '')) e.className = k ? 'on' : ''; if (k) { e.style.opacity = this.nvk; e.style.setProperty('--x', (Math.random() * 200 | 0) + 'px'); e.style.setProperty('--y', (Math.random() * 200 | 0) + 'px'); } const T = G.W.tod, g = T.dark === 1 ? 7.5 : T.dark ? 5 : 3; GFX.r.toneMappingExposure = this.ex * lerp(1, g, this.nvk);
    for (const a of G.actors) { if (a === P || !a.body) continue; const w = !!a.nv && !a.nh && !a.dead; if (w && !a.nvM && ASSETS.pok && ASSETS.geo.nvg) { a.nvM = new THREE.Mesh(ASSETS.geo.nvg, MAT[ASSETS.geo.nvg.userData.mat]); a.nvM.castShadow = true; a.body.g.add(a.nvM); } if (a.nvM) { a.nvM.visible = w; if (w) { a.nvM.quaternion.copy(a.rig.headQ); a.nvM.scale.setScalar(.62); a.nvM.position.set(0, .092, -.15).applyQuaternion(a.rig.headQ).add(a.rig.j[J.head]); } } }
  },
  /* вызывается перед отрисовкой: вспышка освещает небо и землю */
  light(W) { const f = this.fl || 0, u = W.sky.material.uniforms.fl; if (u) u.value = f * 1.1; W.sun.intensity = this.si + f * 7; if (f) { W.hemi.intensity += f * 2.2; W.scene.environmentIntensity += f * 1.2; } },
};
Object.assign(SND, {
  thunder(d, p, ins) { if (!this.ctx) return; const near = d < 900, n = near ? 'thn' : 'thf'; if (!this.has(n)) return; const { g, t } = this.out(null, clamp(1.35 - d / 2600, .3, 1.2) * (1 - ins * .45) * 1.3, .1); this.clip(g, t, n, 1, { rate: rnd(.92, 1.05) }); },
  /* дождь: ровный, ливень и стук по крыше */
  rain(on, k = 0) { if (!on) { for (const n of ['ran', 'ranh', 'ranm']) Weather.bed(n, 0); return; } const car = G.player?.veh && !Veh.outside ? G.player.veh.K.closed ? 1 : .4 : 0, h = on > 1, o = 1 - Math.max(k, car === 1 ? 1 : 0) * .72; Weather.bed('ran', (h ? .16 : .34) * o); Weather.bed('ranh', h ? .5 * o : 0); Weather.bed('ranm', Math.max(k * .16, car * .45) * (h ? 1.3 : 1)); },
});
