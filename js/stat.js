'use strict';
/* Счёт боя. Каждый сам считает свои выстрелы и попадания, а полученный урон записывает на того, кто его нанёс:
   здоровье бойца точно знает только его компьютер. В дуэли все рассылают друг другу свои числа, из них складывается таблица. */
const Stat = {
  all: {}, my: { x: 0, k: {} },
  reset() { this.all = {}; this.my = { x: 0, k: {} }; },
  /* sh — один выстрел: у картечи много пуль, но попадание считается одно */
  hit(sh, part) { const P = G.player; if (!sh) return; if (!sh.n++) P.hitsN++; if (part === 'head' && !sh.h++) P.heads++; },
  from(o) { return Net.live && o && o !== G.player && o.nid ? this.my.k[o.nid] ??= [0, 0] : null; },
  took(i) { const q = this.from(i.owner); if (q) q[0] += i.lost || 0; },
  /* погиб: истёкший кровью записывается на того, кто ранил последним */
  died(i) { this.my.x++; const q = this.from(i.owner); if (q) { q[1]++; const h = G.player.hp; if (i.t !== undefined && Replay.T - i.t > .12) q[0] += Math.max(0, h.total()); } this.send(); },
  pack() { const P = G.player; return { t: 'T', id: P.nid, s: P.shots, h: P.hitsN, e: P.heads, x: this.my.x, k: this.my.k }; },
  send() { if (!Net.live || !Duel.on) return; const d = JSON.parse(JSON.stringify(this.pack())); for (const id in d.k) d.k[id][0] = Math.round(d.k[id][0]); this.recv(d); Net.ev(d); },
  recv(d) { if (!Duel.on || !Duel.who[d.id]) return; const n = v => num(v, 0, 99999) | 0, k = {}; for (const id in Duel.who) if (Array.isArray(d.k?.[id]) && id !== d.id) k[id] = [n(d.k[id][0]), n(d.k[id][1])]; this.all[d.id] = { s: n(d.s), h: n(d.h), e: n(d.e), x: n(d.x), k }; },
  acc: (h, s) => s ? Math.min(100, Math.round(h / s * 100)) + '%' : '0%',
  table() {
    const me = G.player.nid, L = Object.values(Duel.who).map(w => { const q = this.all[w.id] || { s: 0, h: 0, e: 0, x: 0 }; let d = 0, k = 0; for (const id in this.all) { const z = this.all[id].k[w.id]; if (z) { d += z[0]; k += z[1]; } } return { w, q, d, k, tm: Duel.side(w.id) }; }).sort((a, b) => (Duel.rule.tm ? (b.tm === Duel.mine) - (a.tm === Duel.mine) : 0) || b.k - a.k || b.d - a.d), top = (f, m) => { const v = Math.max(...L.map(f)); return q => L.length > 1 && v > 0 && f(q) === v ? ' class="hi"' : ''; }, K = top(q => q.k), D = top(q => q.d), H = top(q => q.q.e), A = top(q => q.q.s ? q.q.h / q.q.s : 0);
    return `<table class="st"><thead><tr><th scope="col">Боец</th><th scope="col">Убийств</th><th scope="col">Смертей</th><th scope="col">Точность</th><th scope="col">В голову</th><th scope="col">Урон</th></tr></thead><tbody>` + L.map((r, i) => `<tr class="${r.w.id === me ? 'me' : ''}${Duel.rule.tm && i && L[i - 1].tm !== r.tm ? ' sp' : ''}"><th scope="row">${esc(String(r.w.n || '?').slice(0, 16))}${r.w.id === me ? '<small>вы</small>' : ''}</th><td${K(r)}>${r.k}</td><td>${r.q.x}</td><td${A(r)}>${this.acc(r.q.h, r.q.s)}<small>${r.q.h} из ${r.q.s}</small></td><td${H(r)}>${r.q.e}</td><td${D(r)}>${r.d}</td></tr>`).join('') + '</tbody></table>';
  },
  rows() { const P = G.player; return `<dt>Точность</dt><dd>${this.acc(P.hitsN, P.shots)}, ${P.hitsN} из ${P.shots}</dd><dt>Попаданий в голову</dt><dd>${P.heads}</dd>`; },
};
