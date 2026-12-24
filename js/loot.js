'use strict';
/* Лут: содержимое ящиков и тел, меню обыска. Содержимое зависит от зерна рейда, поэтому у всех игроков оно одинаковое. */
const JUNK = [['Сигареты', 4000, .1], ['Спички', 1500, .1], ['Тушёнка', 7000, .6], ['Сгущёнка', 9000, .5], ['Болты', 6000, .8], ['Моток провода', 8000, .4], ['Изолента', 5000, .2], ['Зарядник', 11000, .5], ['Флешка', 34000, .1], ['Часы', 22000, .2], ['Золотая цепочка', 27000, .1], ['Процессор', 41000, .2], ['Видеокарта', 92000, 1.4], ['Аккумулятор', 19000, 2.2], ['Бензин, канистра', 24000, 4]];
const MED = { bandage: ['Бинт', 2000, .1], splint: ['Шина', 5000, .3], pills: ['Обезболивающее', 4000, .1], medkit: ['Аптечка', 12000, .5], nade: ['Граната Ф-1', 8000, .6], smk: ['Дымовая граната', 7000, .6], fls: ['Светошумовая граната', 9000, .4], chg: ['Заряд на стену', 18000, 1.1], gl: ['Граната к подствольнику', 9000, .25], rk: ['Выстрел к РПГ-7', 24000, 2] }, BAG_MAX = 24;

const Loot = {
  seed: 1, cur: null, n: 0,
  key(o) { return o.i ? 1 + G.items.indexOf(o.i) : typeof o.a.nid === 'number' ? 1000 + o.a.nid : 9000 + +String(o.a.nid || 'p0').slice(1); },
  box(o) { // содержимое создаётся при первом обращении
    const h = o.i || o.a; if (h.box) return h.box; const r = mkRng((this.seed * 131 + this.key(o) * 7919) >>> 0), L = [], add = q => { q.id = 'g' + L.length; L.push(q); }, any = a => a[r() * a.length | 0], junk = k => { const j = r() < k ? 6 + r() * 9 | 0 : r() * 8 | 0; add({ t: 'junk', j }); }; for (let i = 0; i < 5; i++) r();
    if (o.i) { for (let i = 0, n = 2 + r() * 3 | 0; i < n; i++) junk(.3); if (r() < .75) add({ t: 'ammo', cal: any(Object.keys(AMMO)), n: 30 + (r() * 4 | 0) * 10 }); for (const [k, c] of [['bandage', .5], ['medkit', .3], ['pills', .3], ['splint', .3], ['nade', .3], ['smk', .22], ['fls', .22], ['chg', .12], ['gl', .2], ['rk', .08]]) if (r() < c) add({ t: k }); if (r() < .16) add({ t: 'vest', cls: 5, dur: 45, max: 55 }); if (r() < .16) add({ t: 'helm', cls: 4, dur: 30, max: 35 }); }
    else { const a = o.a, b = a.builds ? a.builds.map(packBuild) : [packBuild(a.build)], pm = a.kind !== 'scav'; for (const q of b) { const w = WEAPONS[q.w], cap = calcStats(readBuild(q)).cap; add({ t: 'gun', b: q, n: 1 + r() * cap | 0 }); add({ t: 'ammo', cal: w.cal, n: cap * (1 + (r() * (pm ? 3 : 2) | 0)) }); } if (a.armor.body?.cls) add({ t: 'vest', cls: a.armor.body.cls, dur: 14 + r() * 28 | 0, max: a.kind === 'mate' ? 50 : 45 }); if (a.armor.helm?.cls) add({ t: 'helm', cls: a.armor.helm.cls, dur: 8 + r() * 16 | 0, max: 25 }); if (r() < .7) add({ t: 'bandage' }); if (r() < (pm ? .5 : .15)) add({ t: 'medkit' }); if (r() < .3) add({ t: 'pills' }); if (r() < (pm ? .5 : .2)) add({ t: 'nade' }); if (r() < (pm ? .3 : .05)) add({ t: 'smk' }); if (r() < (pm ? .3 : .05)) add({ t: 'fls' }); for (let i = 0, n = (pm ? 2 : 1) + r() * 2 | 0; i < n; i++) junk(pm ? .45 : .15); if (a.rg) add({ t: 'rk' }); }
    return h.box = { L, rev: 0 };
  },
  clean(q) { // предмет, пришедший по сети
    const id = String(q?.id).slice(0, 12), t = q?.t; if (t === 'junk') return JUNK[q.j | 0] ? { id, t, j: q.j | 0 } : null; if (Object.hasOwn(MED, t)) return { id, t, hp: num(q.hp || 0, 0, 400) }; if (t === 'ammo') return Object.hasOwn(AMMO, q.cal) ? { id, t, cal: q.cal, n: num(q.n, 1, 600) | 0 } : null; if (t === 'gun') return { id, t, b: packBuild(readBuild(q.b)), n: num(q.n, 0, 100) | 0 }; if (t === 'vest' || t === 'helm') return { id, t, cls: num(q.cls, 1, 6) | 0, dur: num(q.dur, 0, 100), max: num(q.max, 1, 100) }; return null;
  },
  info(q) { // название, подробности, цена, вес
    const P = G.player, ar = (n, c) => [n + `, класс ${q.cls}`, `прочность ${q.dur | 0}/${q.max}; на вас класс ${c.cls}, ${c.dur | 0}/${c.max}`, 0, 0]; if (q.t === 'junk') { const j = JUNK[q.j]; return [j[0], '', j[1], j[2]]; } if (q.t === 'medkit' && q.hp) return ['Аптечка', `остаток ${q.hp | 0}`, 0, .5]; if (MED[q.t]) return [MED[q.t][0], 'в подсумок', 0, MED[q.t][2]];
    if (q.t === 'ammo') { const g = P.guns.find(g => g.w.cal === q.cal); return [`Патроны ${q.cal.replace('x', '×')}`, `${q.n} шт., ${g ? 'подходят к ' + g.w.n : 'не подходят к вашему оружию'}`, 0, 0]; } if (q.t === 'gun') { const w = WEAPONS[q.b.w], m = q.b.m; return [w.n, [M[m.optic]?.n, M[m.muzzle]?.n].filter(Boolean).join(', '), 0, 0]; } return q.t === 'vest' ? ar('Бронежилет', P.armor.body) : ar('Шлем', P.armor.helm);
  },
  kg() { return G.player.bag.reduce((s, q) => s + this.info(q)[3], 0); },
  count() { const P = G.player; P.val = P.bag.reduce((s, q) => s + this.info(q)[2], 0) + (P.doc ? 85000 : 0); P.bagW = this.kg(); G.ui.pocket(); G.ui.ammo(); },
  sync(o, d) { if (Net.live) Net.ev({ t: 'l', ...(o.i ? { i: G.items.indexOf(o.i) } : { a: o.a.nid }), ...d }); },
  put(o, q, far) { if (!far) { q.id = 'p' + Net.id + '_' + ++this.n; this.sync(o, { add: q }); } const b = this.box(o); b.L.push(q); b.rev = b.L.length; const h = o.i || o.a; h.done = h.looted = false; },
  gone(o, id, far) { const b = this.box(o), k = b.L.findIndex(q => q.id === id); if (k < 0) return false; const q = b.L[k]; b.L.splice(k, 1); if (k < b.rev) b.rev--; if (!far) this.sync(o, { x: id }); if (q.t === 'gun' && o.a?.body?.gun) { const g = o.a.gunsM?.[WEAPONS[q.b.w].side ? 1 : 0] || o.a.body.gun; g.root.visible = false; } if (!b.L.length) { if (o.i) { o.i.done = true; o.i.g.rotation.z = .12; } else o.a.looted = true; } return true; },
  remote(o, d) { if (d.add) { const q = this.clean(d.add); if (q) this.put(o, q, 1); } else if (d.x !== undefined) this.gone(o, String(d.x), 1); if (this.cur && (this.cur.i || this.cur.a) === (o.i || o.a)) this.draw(); },

  /* взять предмет; true — получилось */
  take(q, auto) {
    const o = this.cur, P = G.player, K = P.pocket; let back = []; if (!o || !this.box(o).L.includes(q)) return false; if (q.t === 'junk') { if (this.kg() + this.info(q)[3] > BAG_MAX) { this.note('Рюкзак полон: выложите что-нибудь'); return false; } P.bag.push(q); } else if (q.t === 'medkit') K.medkit.hp = Math.min(600, Math.max(0, K.medkit.hp) + (q.hp || 300)); else if (MED[q.t]) { if (q.t === 'gl' && !P.guns.some(g => g.m.gl) || q.t === 'rk' && !P.rpg) { if (!auto) this.note(q.t === 'gl' ? 'У вас нет подствольника' : 'У вас нет РПГ-7'); return false; } K[q.t]++; P.nadeFix(); }
    else if (q.t === 'ammo') { const g = P.guns.find(g => g.w.cal === q.cal); if (!g) { if (!auto) this.note('Нет оружия под этот патрон'); return false; } g.feed(q.n); }
    else if (q.t === 'gun') { if (auto || P.rl || P.use || P.swNext !== undefined) return false; const s = WEAPONS[q.b.w].side ? 1 : 0, old = P.guns[s], g = new Gun(readBuild(q.b), 0); g.mag = Math.max(0, Math.min(q.n, g.s.cap) - 1); g.chamber = q.n > 0 ? 1 : 0; back.push({ t: 'gun', b: packBuild(old.b), n: old.mag + old.chamber }); if (old.w.cal === g.w.cal) { g.feed(old.spare); } else { const n = old.spare; if (n) back.push({ t: 'ammo', cal: old.w.cal, n }); } if (P.cur === s) { P.root.remove(old.m.root); if (old.lz) G.W.scene.remove(old.lz); } P.guns[s] = g; old.dispose(); P.swNext = undefined; P.equip(s); if (Net.live) Net.ev({ t: 'g', id: P.nid, s, b: packBuild(g.b) }); }
    else { const k = q.t === 'vest' ? 'body' : 'helm', c = P.armor[k]; if (auto && (q.cls < c.cls || q.cls * q.dur <= c.cls * c.dur)) return false; back.push({ t: q.t, cls: c.cls, dur: Math.round(c.dur), max: c.max }); P.armor[k] = { cls: q.cls, dur: q.dur, max: q.max, st: q.t === 'vest' ? 1 : undefined }; }
    this.gone(o, q.id); back.forEach(b => this.put(o, b)); this.count(); if (!auto) SND.click(q.t === 'gun' ? 'bolt' : 'cloth'); return true;
  },
  all() { if (!this.cur) return; const b = this.box(this.cur); let n = 0; for (const q of b.L.slice(0, b.rev)) if (this.take(q, 1)) n++; SND.click(n ? 'cloth' : 'dry'); if (n) this.note(''); else if (!$('lnote').textContent) this.note('Здесь остались только оружие и то, что вам не подходит'); this.draw(); },
  drop(q) { const P = G.player, k = P.bag.indexOf(q); if (k < 0 || !this.cur) return; P.bag.splice(k, 1); this.put(this.cur, { ...q }); this.count(); SND.click('cloth'); this.draw(); },

  /* ---- меню ---- */
  open(o) { this.cur = o; this.t = 0; G.key = {}; G.fire = G.aim = false; SND.click('cloth'); $('lh').textContent = o.i ? 'Ящик' : o.a.name; this.note(''); $('loot').hidden = false; document.exitPointerLock?.(); this.draw(); },
  close(relock = true) { if (!this.cur) return; this.cur = null; $('loot').hidden = true; G.key = {}; G.fire = G.fireHit = G.aim = false; if (relock && !G.nolock) G.lock(1); },
  note(t) { $('lnote').textContent = t; },
  tick(dt) { const o = this.cur; if (!o) return; const P = G.player, b = this.box(o), p = o.i ? o.i.pos : o.a.rig.j[0]; if (P.dead || G.over) return this.close(false); if (p.distanceTo(P.pos) > 3.2) return this.close(); if (b.rev < b.L.length && (this.t += dt) > .32) { this.t = 0; b.rev++; SND.click('cloth'); this.draw(); } },
  draw() {
    const o = this.cur; if (!o) return; const b = this.box(o), P = G.player, rub = v => v ? '₽' + v.toLocaleString('ru') : '', row = (q, mine) => { const [n, d, v, w] = this.info(q); return `<button data-${mine ? 'd' : 'q'}="${esc(q.id)}"><b>${esc(n)}</b><span>${rub(v)}</span><small>${esc(d)}${d && w ? ', ' : ''}${w ? w.toFixed(1) + ' кг' : ''}</small><i>${mine ? 'Выложить' : q.t === 'gun' ? 'Взять вместо своего' : q.t === 'vest' || q.t === 'helm' ? 'Надеть' : 'Взять'}</i></button>`; };
    $('ll').innerHTML = b.L.slice(0, b.rev).map(q => row(q)).join('') + (b.rev < b.L.length ? '<p>Обыскиваем…</p>' : b.L.length ? '' : '<p>Пусто</p>'); $('lb').innerHTML = (P.doc ? '<div class="it"><b>Документы</b><span>₽85 000</span></div>' : '') + P.bag.map(q => row(q, 1)).join('') || '<p>Пока пусто</p>'; $('lw').textContent = `${this.kg().toFixed(1)} из ${BAG_MAX} кг, ₽${P.val.toLocaleString('ru')}`;
  },
  init() {
    $('ll').onclick = e => { const id = e.target.closest('[data-q]')?.dataset.q; if (!id || !this.cur) return; const q = this.box(this.cur).L.find(q => q.id === id); this.note(''); if (q) this.take(q); this.draw(); }; $('lb').onclick = e => { const id = e.target.closest('[data-d]')?.dataset.d, q = G.player.bag.find(q => q.id === id); if (q) this.drop(q); }; $('lall').onclick = () => this.all(); $('lcl').onclick = () => this.close();
    document.addEventListener('keydown', e => { if (!this.cur || G.paused) return; if (e.code === 'F5' || e.code === 'F12') return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Space') this.all(); else if (['Escape', 'KeyF', 'Tab', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) this.close(); }, true);
  },
};
