'use strict';
/* Оборона: отряд удерживает дом, боты идут волнами. Волны ведёт хост (или одиночный игрок), остальным приходит состояние.
   Погибший возвращается в строй в перерыве, поражение — когда в живых никого. */
const WAVES_N = [5, 10, 15, 0], WAVE_REST = 25;
const wavesRule = r => ({ n: WAVES_N.includes(r?.n) ? r.n : 10 }); // 0 — без конца
const Waves = {
  C: [12, 28], ph: 'rest', n: 0, t: 0, q: 0, lf: 0, rule: wavesRule(), pref: wavesRule(STORE.get('waves', {})), end: 0, dead: 0, sup: null,
  get on() { return G.mode === 'waves'; },
  get host() { return !Net.live || Net.host; },
  title(r = this.pref) { return r.n ? r.n + ' волн' : 'без конца'; },
  /* место у дома, чтобы бойцы не стояли друг в друге */
  spot(i = 0) { const [x, z] = this.C; return G.W.randFree(x + (i % 2 ? 1.5 : -1.5), z + (i > 1 ? 1.5 : -1.5), 1.6); },
  init() {
    this.ph = 'rest'; this.n = 0; this.t = 20; this.q = 0; this.lf = 0; this.end = 0; this.dead = 0; this.lt = 0; this.dir = null; this.flood(); const [x, z] = this.C, W = G.W, q = W.cpos(W.snap(x - 1, z + 1));
    G.item('sup', [q[0], W.floor(q[0], q[1], W.h(q[0], q[1]) + .4).y, q[1], .5]); this.sup = G.items[G.items.length - 1]; this.big('Оборона', 'Удержите дом. Первая волна через 20 с');
  },
  big(a, b = '', T = 4) { $('cdn').innerHTML = a ? `<b>${esc(a)}</b><span>${esc(b)}</span>` : ''; this.bt = T; },
  alive() { return G.actors.filter(a => !a.isPlayer && !a.dead); },
  squad() { return [G.player, ...G.actors.filter(a => a.puppet && a.isPlayer && !a.left)]; },
  send() { if (Net.live && Net.host) Net.all({ t: 'V', ph: this.ph, n: this.n, tm: Math.round(this.t * 10) / 10, lf: this.lf, dir: this.dir }); },
  /* состояние от хоста */
  recv(d) { const ph = ['rest', 'fight', 'win', 'lost'].includes(d.ph) ? d.ph : this.ph, n = num(d.n, 0, 999) | 0; this.t = num(d.tm, 0, 600); this.lf = num(d.lf, 0, 200) | 0; this.dir = typeof d.dir === 'string' ? d.dir.slice(0, 20) : null; if (ph !== this.ph || n !== this.n) { this.n = n; this.phase(ph); } },
  phase(ph) {
    this.ph = ph; this.lt = 0; SND.click('mode'); if (ph === 'fight') this.big('Волна ' + this.n, this.dir ? 'Противник идёт: ' + this.dir : ''); else if (ph === 'rest') { this.big('Волна отбита', this.n + (this.rule.n ? ' из ' + this.rule.n : '') + '. Пополните запас у ящика в доме'); this.sweep(); if (G.player.dead) this.back(); } else { this.end = 4; this.big(ph === 'win' ? 'Дом удержан' : 'Позиция потеряна', 'Волн отбито: ' + this.held()); }
  },
  held() { return this.ph === 'fight' || this.ph === 'lost' ? Math.max(0, this.n - 1) : this.n; },
  /* сколько бойцов в волне: растёт с номером и числом игроков */
  size(n, p) { return Math.min(40, Math.round((3 + n * 1.3) * (.65 + .35 * p))); },
  start() { this.n++; this.q = this.size(this.n, this.squad().length); this.lf = this.q; const a = rnd(6.283), k = this.n < 3 ? 1 : this.n < 7 ? 2 : 3; this.miss = 0; /* только стороны, откуда можно дойти */ this.from = Array.from({ length: k }, (_, i) => { const b = a + i * 6.283 / k; for (let j = 0; j < 16; j++) { const c = b + (j + 1 >> 1) * (j % 2 ? .39 : -.39) + rnd(-.2, .2); if (this.place([c])) return c; } return b; }); const N = ['с востока', 'с юго-востока', 'с юга', 'с юго-запада', 'с запада', 'с северо-запада', 'с севера', 'с северо-востока']; this.dir = k < 3 ? this.from.map(a => N[(Math.round(a / .7854) % 8 + 8) % 8]).filter((v, i, L) => L.indexOf(v) === i).join(' и ') : 'со всех сторон'; this.st = 0; this.phase('fight'); this.send(); },
  /* один боец за пределами видимости отряда */
  /* сколько клеток идти до дома от каждой точки карты; 0 — не дойти */
  flood() { const W = G.W, n = W.nn, D = this.way = new Uint16Array(n * n), a = W.snap(...this.C); if (a < 0) return; const Q = new Int32Array(n * n); let i = 0, e = 1; Q[0] = a; D[a] = 1; while (i < e) { const k = Q[i++]; for (const d of [1, -1, n, -n]) { const q = k + d; if (W.reach[q] && !D[q]) { D[q] = D[k] + 1; Q[e++] = q; } } } },
  place(from) {
    const W = G.W, eyes = this.squad().filter(a => !a.dead).map(a => a.rig.j[J.head]); for (let i = 0; i < 24; i++) { const a = pick(from) + rnd(-.35, .35), r = rnd(62, 88) * (i > 14 ? 1.15 : 1), x = clamp(this.C[0] + Math.cos(a) * r, -126, 126), z = clamp(this.C[1] + Math.sin(a) * r, -126, 126), q = W.randFree(x, z, 5), p = V3(q[0], W.h(q[0], q[1]) + 1.6, q[1]); if (!W.free(q[0], q[1]) || eyes.some(e => p.distanceTo(e) < 38 || (i < 16 && p.distanceTo(e) < 70 && W.los(e, p)))) continue; const d = this.way[W.cell(q[0], q[1])]; if (!d || d > 230) continue; return q; } return null;
  },
  spawn() {
    const q = this.place(this.from); if (!q) { if (++this.miss > 2) { this.miss = 0; this.from.push(rnd(6.283)); } return false; } this.miss = 0; const b = new Bot(G, Math.random() < clamp((this.n - 1) * .09, 0, .7) ? 'pmc' : 'scav', q[0], q[1], Math.random() * 24 | 0); b.siege = true; b.wait = rnd(1.5); G.actors.push(b); Net.addBot(b); return true;
  },
  /* куда идёт боец: к ближайшему живому игроку */
  goal(b) { let g = null, d = 1e9; for (const a of this.squad()) { if (a.dead) continue; const q = a.pos.distanceTo(b.pos); if (q < d) { d = q; g = a.pos; } } const [x, z] = g ? [g.x, g.z] : this.C; /* издалека идём к дому по карте расстояний, отрезками */ const W = G.W, n = W.nn, D = this.way; let k = W.cell(b.pos.x, b.pos.z); if (!D[k]) k = Math.max(0, W.snap(b.pos.x, b.pos.z)); if (D[k] > 55 && Math.hypot(x - this.C[0], z - this.C[1]) < 40) { for (let i = rnd(28, 40) | 0; i > 0; i--) { let q = k; for (const e of Math.random() < .5 ? [1, n, -1, -n] : [-n, -1, n, 1]) if (D[k + e] && D[k + e] < D[q]) q = k + e; k = q; } return [...W.cpos(k), true, 1]; } return [...G.W.randFree(x, z, d > 40 ? 12 : 6), d > 34]; },
  tick(dt) {
    this.t -= dt; this.lt += dt; if (this.bt > 0 && (this.bt -= dt) <= 0 && this.ph !== 'win' && this.ph !== 'lost') this.big(''); if (this.end > 0) { if ((this.end -= dt) <= 0) G.finish('waves'); return; }
    if (this.ph === 'rest' && this.t <= 5 && this.t > 0 && Math.ceil(this.t) !== this.cs) { this.cs = Math.ceil(this.t); this.big(this.cs, 'Волна ' + (this.n + 1), 1.1); SND.click('ui'); } if (this.ph === 'rest' && this.t > 5) this.cs = 0;
    if (!this.host) return; if ((this.sy = (this.sy || 0) + dt) > 2) { this.sy = 0; this.send(); } const L = this.squad(); if (L.every(a => a.dead && !a.pend)) { if ((this.dead += dt) > 2.4) { this.phase('lost'); this.send(); } return; } this.dead = 0;
    if (this.ph === 'rest') { if (this.t <= 0) this.start(); return; }
    const A = this.alive(); if (this.q > 0 && A.length < 12 && (this.st -= dt) <= 0) { this.st = rnd(.5, 2.2); if (this.spawn()) this.q--; } const lf = this.q + this.alive().length; if (lf !== this.lf) { this.lf = lf; this.send(); }
    if (!lf) { if (this.rule.n && this.n >= this.rule.n) this.phase('win'); else { this.t = WAVE_REST; this.phase('rest'); } this.send(); }
  },
  /* убираем старые тела, чтобы не копились */
  sweep() { const D = G.actors.filter(a => !a.isPlayer && a.dead); for (const a of D.slice(0, Math.max(0, D.length - 6))) { if (Loot.cur?.a === a) Loot.close(); a.puppet ? a.dispose() : a.body.dispose(); G.actors.splice(G.actors.indexOf(a), 1); } },
  /* погибший возвращается с полным снаряжением */
  back() {
    Replay.stop(); const o = G.player, id = o.nid; o.remove(); G.spect = null; G.over = false; G.act = null; SND.dull(0); const P = G.player = new Player(G, [Armory.builds[Armory.prim], Armory.builds.glock]); P.nid = id; for (const k of ['shots', 'hitsN', 'heads', 'kills', 'bag', 'val']) P[k] = o[k]; G.actors[G.actors.indexOf(o)] = P; const s = this.spot(Net.id); P.pos.set(s[0], G.W.floor(s[0], s[1], G.W.h(s[0], s[1]) + .4).y, s[1]); P.yaw = o.yaw; G.fire = G.fireHit = false; G.ui.weapon(); P.update(.016); if (Net.live) Net.ev({ t: 'y', id }); G.ui.toast('Вы снова в строю');
  },
  /* у других: прежняя кукла убирается, новая появится с первым снимком */
  backed(a) { const i = G.actors.indexOf(a); if (i < 0 || !a.dead || a.pend || a.left) return; const d = { id: a.nid, pl: 1, o: a.oi, n: a.name, b: a.builds.map(packBuild), kn: a.knId, lk: a.lk, p: [a.pos.x, a.pos.y, a.pos.z] }; a.dispose(); G.actors[i] = new Puppet(G, d); },
  died() { if (G.on && this.on && G.player.dead && !G.spect && !this.end && Net.mates().length) G.spectate('dead'); },
  /* ящик с боеприпасами */
  supply() { const P = G.player, K = P.pocket; for (const g of P.guns) { if (g.w.res) g.res = Math.max(g.res, g.w.res); else { const n = g.w.spare ?? 6; g.mags = g.mags.filter(m => m >= g.s.cap); while (g.mags.length < n) g.mags.push(g.s.cap); } } K.medkit.hp = Math.max(K.medkit.hp, 300); K.bandage = Math.max(K.bandage, 3); K.splint = Math.max(K.splint, 1); K.pills = Math.max(K.pills, 1); K.nade = Math.max(K.nade, 2); if (!P.armor.helm && Look.helm) { P.armor.helm = { cls: 3, dur: 30, max: 30 }; } P.armor.body.dur = P.armor.body.max; SND.click('in'); G.ui.weapon(); G.ui.toast('Запас пополнен'); },
  panel() { const t = Math.max(0, Math.ceil(this.t)); return `<b>${this.ph === 'rest' ? '0:' + String(t).padStart(2, '0') : 'Волна ' + this.n}</b>` + (this.ph === 'rest' ? `<div>до волны ${this.n + 1}${this.rule.n ? ' из ' + this.rule.n : ''}</div>` : `<div>${this.rule.n ? 'из ' + this.rule.n + ', ' : ''}осталось <em>${this.lf}</em></div>`); },
  /* последние бойцы видны на компасе, чтобы не искать их по всей карте */
  marks() { if (this.ph !== 'fight' || this.lf > 3 || this.lt < 40) return []; return this.alive().map(a => a.pos); },
};
