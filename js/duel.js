'use strict';
/* Дуэль: каждый сам за себя, число побед и длину раунда выбирает хост. Раунды ведёт хост, номер рейда меняется каждый раунд,
   поэтому опоздавшие сообщения прошлого раунда отбрасываются сами. */
const DUEL_W = [3, 5, 10, 15, 25], DUEL_T = [60, 120, 180, 300], DUEL_CD = 3.5;
const duelRule = r => ({ w: DUEL_W.includes(r?.w) ? r.w : 5, t: DUEL_T.includes(r?.t) ? r.t : 120, m: duelMap(r?.m) }); // чужие и сохранённые значения только из списка
const Duel = {
  ph: 'wait', t: 0, n: 0, sc: {}, who: {}, fin: false, win: null, settle: 0,
  pref: duelRule(STORE.get('duel', {})), rule: duelRule(), // выбор хоста и правила идущей дуэли
  get on() { return G.mode === 'duel'; },
  get frozen() { return this.on && (this.ph === 'wait' || this.ph === 'cd'); },
  init(pl) { this.ph = 'wait'; this.t = 0; this.n = 0; this.sc = {}; this.who = {}; this.fin = false; this.win = null; this.settle = 0; for (const d of pl) { this.who[d.id] = d; this.sc[d.id] = 0; } this.big('Ждём соперника'); },
  big(a, b = '') { $('cdn').innerHTML = a ? `<b>${esc(a)}</b><span>${esc(b)}</span>` : ''; },
  name(id) { return id === G.player.nid ? 'Вы' : String(this.who[id]?.n || '?').slice(0, 16); },
  score() { return Object.keys(this.sc).map(id => ({ id, n: this.name(id), s: this.sc[id], me: id === G.player.nid })).sort((a, b) => b.me - a.me || b.s - a.s); },
  line() { return this.score().map(q => q.n + ' ' + q.s).join(' : '); },
  foes() { return G.actors.filter(a => a.puppet && a.isPlayer && !a.left); },
  /* начало раунда у всех: новые бойцы, полный боекомплект */
  round(d) {
    this.n = d.n | 0; this.ph = 'cd'; this.t = DUEL_CD; this.settle = 0; SND.dull(0); G.spect = null; G.over = false; G.act = null; G.time = this.rule.t; Bullets.reset(); Helms.reset(); for (const n of Nades.list) G.W.scene.remove(n.m); Nades.reset();
    const o = G.player, id = o.nid, at = d.sp[id]; for (const a of G.actors) if (a.puppet) a.dispose(); o.remove(); const P = G.player = new Player(G, [Armory.builds[Armory.prim], Armory.builds.glock]); P.nid = id; P.shots = o.shots; P.hitsN = o.hitsN; P.pocket.nade = 1; G.actors = [P]; this.place(P, at); for (const k in d.sp) if (k !== id && this.who[k]) G.actors.push(new Puppet(G, { ...this.who[k], p: [G.W.spawns[d.sp[k] | 0]?.[0] || 0, 0, G.W.spawns[d.sp[k] | 0]?.[1] || 0] }));
    G.fire = G.fireHit = false; G.ui.weapon(); P.update(.016);
  },
  place(P, i) { const s = G.W.spawns[i | 0] || G.W.spawns[0]; P.pos.set(s[0], G.W.floor(s[0], s[1], .4).y, s[1]); P.yaw = Math.atan2(s[0], s[1]); },
  next() { const ids = ['p0', ...this.foes().map(a => a.nid)], sp = {}, k = ids.length > 2 ? 4 : 2; ids.forEach((id, i) => sp[id] = (i + this.n) % k); const d = { t: 'R', n: this.n + 1, sp }; Net.raid = (Net.raid + 1) % 1e6; Net.all(d); this.round(d); },
  /* итог раунда у всех */
  result(d) {
    for (const k in this.sc) this.sc[k] = num(d.sc?.[k], 0, 99) | 0; this.ph = 'end'; this.t = 4; this.win = d.w; this.fin = !!d.fin; const me = d.w === G.player.nid; this.big(!d.w ? 'Ничья' : this.fin ? (me ? 'Победа' : 'Поражение') : me ? 'Раунд за вами' : 'Раунд: ' + this.name(d.w), this.line()); SND.click('ui');
  },
  tick(dt) {
    const host = Net.host; this.t -= dt; if (host && !this.fin && !this.foes().length) return G.finish('quit', { msg: 'Соперник вышел' });
    if (this.ph === 'wait') { if (host && (this.foes().every(a => !a.pend) || this.t < -20)) this.next(); }
    else if (this.ph === 'cd') { if (this.t <= 0) { this.ph = 'live'; this.t = 1; this.big('Бой'); SND.click('mode'); } else this.big(Math.ceil(this.t), `Раунд ${this.n}, до ${this.rule.w} побед`); }
    else if (this.ph === 'live') { G.time -= dt; if (this.t <= 0 && $('cdn').firstChild) this.big(''); if (!host) return; const L = [G.player, ...this.foes()].filter(a => !a.dead || a.pend); if (L.length < 2) this.settle += dt; if (this.settle > 1.2 || G.time <= 0) { const w = L.length === 1 ? L[0].nid : null; if (w) this.sc[w]++; const d = { t: 'W', w, sc: { ...this.sc }, fin: w && this.sc[w] >= this.rule.w ? 1 : 0 }; Net.all(d); this.result(d); } }
    else if (this.ph === 'end' && this.t <= 0) { if (this.fin) G.finish('duel'); else if (host) this.next(); }
  },
  died() { const n = this.n; setTimeout(() => { if (G.on && this.on && this.n === n && this.ph === 'live' && G.player.dead && Net.mates().length > 1) G.spectate('dead'); }, 2600); },
};
