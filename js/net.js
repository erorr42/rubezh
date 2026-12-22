'use strict';
/* Совместный рейд. Браузеры соединяются напрямую (WebRTC, PeerJS). Хост считает ботов и время,
   каждый игрок сам отвечает за своё движение и здоровье, попадания засчитывает стрелявший. */
const NET_V = 1, NET_MAX = 4, NET_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
OUTFITS.mate = [{ j: 0x6b6a4e, p: 0x5d5c46, v: 0x3c4a34, h: 'helm', hc: 0x55573f, vest: 'plate', pack: 1 }, { j: 0x4d5a6a, p: 0x3f4650, v: 0x2b3440, h: 'helm', hc: 0x33404f, vest: 'plate', pack: 1 }, { j: 0x7a6a50, p: 0x6a5c46, v: 0x5a4630, h: 'helm', hc: 0x6e5a3c, vest: 'plate', pack: 1 }, { j: 0x4a4e48, p: 0x34372f, v: 0x5a2f28, h: 'helm', hc: 0x3a3d38, vest: 'plate', pack: 1 }];
const num = (v, a = -1e4, b = 1e4) => { v = +v; return v >= a && v <= b ? v : clamp(v || 0, a, b); }, vec = a => V3(num(a?.[0]), num(a?.[1]), num(a?.[2])), arr = (v, k = 1000) => [Math.round(v.x * k) / k, Math.round(v.y * k) / k, Math.round(v.z * k) / k];
const packBuild = b => ({ w: b.w, m: b.mods, s: b.opt?.shift || 0, r: b.opt?.riser || 0 });
function readBuild(q, side) { // чужие данные проверяем по своим таблицам
  const w = WEAPONS[q?.w] && Object.hasOwn(WEAPONS, q.w) ? q.w : side ? 'glock' : 'm4', b = defBuild(w); for (const k in b.mods) { const v = q?.m?.[k]; if (k === 'ammo' ? AMMO[WEAPONS[w].cal].some(a => a.id === v) : WEAPONS[w].slots[k]?.includes(v)) b.mods[k] = v; } b.opt = { ...defOptic(WEAPONS[w], b.mods.optic), shift: num(q?.s, -2, 5), riser: num(q?.r, 0, 3) }; return b;
}

/* Чужой игрок или бот хоста: поза восстанавливается по снимкам с небольшой задержкой */
class Puppet {
  constructor(G, d) {
    this.G = G; this.puppet = true; this.nid = d.id; this.name = String(d.n || '?').slice(0, 16); this.isPlayer = !!d.pl; this.kind = d.pl ? 'mate' : d.k === 'pmc' ? 'pmc' : 'scav'; const O = OUTFITS[this.kind], oi = (d.o | 0) % O.length, bs = (d.b || []).slice(0, 2).map((q, i) => readBuild(q, i)); this.body = new Body(G.W.scene, this.kind, oi, bs[0]); this.rig = this.body; this.gunsM = [this.body.gun]; this.builds = bs; if (bs[1]) { const g = buildGun(bs[1], true); g.root.visible = false; this.body.g.add(g.root); this.gunsM.push(g); } this.wi = 0;
    this.armor = d.pl ? { body: { cls: 4, dur: 50, max: 50, st: 1 }, helm: { cls: 3, dur: 30, max: 30 } } : { body: d.ar?.[0] ? { cls: d.ar[0], dur: 40, max: 40, st: 0 } : null, helm: d.ar?.[1] ? { cls: d.ar[1], dur: 25, max: 25 } : null };
    this.pos = vec(d.p); this.vel = V3(); this.yaw = num(d.y); this.pitch = 0; this.crouch = this.prone = this.lean = 0; this.aim = 0; this.hpk = 1; this.gun = { light: false }; this.buf = []; this.off = null; this.stepD = 0; this.dead = false; this.pend = false; if (d.pl) { this.pend = this.dead = true; this.body.g.visible = false; this.tag(); } else this.pose(.016);
  }
  tag() { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = '700 40px "Sofia Sans Extra Condensed",Arial Narrow'; g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 6; g.fillStyle = '#b9d47c'; g.fillText(this.name, 128, 36); g.beginPath(); g.moveTo(118, 46); g.lineTo(138, 46); g.lineTo(128, 60); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = this.lbl = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, sizeAttenuation: false })); s.scale.set(.16, .04, 1); s.layers.set(1); s.renderOrder = 9; s.visible = false; this.G.W.scene.add(s); }
  push(ts, a) { const now = performance.now(), o = now - ts; this.off = this.off === null ? o : Math.min(this.off + .4, o); this.buf.push({ t: ts, a }); if (this.buf.length > 30) this.buf.shift(); if (this.pend) { this.pend = false; this.dead = false; this.body.g.visible = true; this.put(a, a, 0); } }
  put(a, b, k) { const L = i => lerp(a[i], b[i], k); this.pos.set(L(1) / 100, L(2) / 100, L(3) / 100); let dy = (b[4] - a[4]) / 1000; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw = a[4] / 1000 + dy * k; this.pitch = L(5) / 1000; this.crouch = L(6) / 100; this.prone = L(7) / 100; this.lean = L(8) / 100; this.aim = L(9) / 100; this.vel.set(L(10) / 100, 0, L(11) / 100); this.gun.light = !!(b[12] & 2); this.hpk = b[13] / 100; const w = b[12] & 1; if (w !== this.wi && this.gunsM[w]) { this.gunsM[this.wi].root.visible = false; this.wi = w; this.body.gun = this.gunsM[w]; this.body.gun.root.visible = true; } }
  regun(s, q) { const b = readBuild(q, s), g = buildGun(b, true), o = this.gunsM[s]; this.body.g.add(g.root); if (o) { this.body.g.remove(o.root); o.root.traverse(m => m.isMesh && m.geometry.dispose()); } this.gunsM[s] = g; this.builds[s] = b; g.root.visible = this.wi === s; if (this.wi === s) this.body.gun = g; }
  pose(dt) { this.rig.pose({ pos: this.pos, yaw: this.yaw, pitch: this.pitch, crouch: this.crouch, prone: this.prone, lean: this.lean, vx: this.vel.x, vz: this.vel.z, aim: this.aim }, dt); this.body.sync(); }
  update(dt) {
    if (this.lbl) { this.lbl.visible = !this.dead; if (!this.dead) { this.lbl.position.copy(this.rig.j[J.head]); this.lbl.position.y += .32 + this.lbl.position.distanceTo(this.G.cam.position) * .02; } } if (this.dead) { if (this.body.rag) this.body.stepRag(dt, this.G.W); return; }
    const B = this.buf; if (B.length) { const t = performance.now() - this.off - 110; while (B.length > 2 && B[1].t <= t) B.shift(); const a = B[0], b = B[1] || a; this.put(a.a, b.a, b === a ? 0 : clamp((t - a.t) / (b.t - a.t))); } this.pose(dt);
    const sp = Math.hypot(this.vel.x, this.vel.z); this.stepD += sp * dt; if (this.stepD > (sp > 3.6 ? 1.3 : .8)) { this.stepD = 0; if (this.pos.distanceTo(this.G.cam.position) < 38) SND.step(this.pos, this.G.W.floor(this.pos.x, this.pos.z, this.pos.y, .2, .5).phys, (sp > 3.6 ? 1.1 : .55) * (this.crouch > .5 ? .4 : 1)); }
  }
  die(v, imp, j) { if (this.dead && !this.pend) return; if (this.pend) this.pose(.016); this.pend = false; this.dead = true; this.body.g.visible = true; this.body.ragdoll(v, imp, this.rig.j[j] || this.rig.j[1]); if (this.lbl) this.lbl.visible = false; if (Math.random() < .5) SND.hurt(this.rig.j[J.head], 1.2); }
  leave() { if (this.dead && !this.pend) return; this.pend = false; this.dead = true; this.looted = true; this.body.g.visible = false; if (this.lbl) this.lbl.visible = false; }
}

const Net = {
  peer: null, host: false, code: '', id: 0, conns: new Map(), list: [], live: false, raid: 0, bots: 0, acc: 0, q: null, st: '',
  get on() { return !!this.code; },
  mates() { return G.actors.filter(a => a.puppet && a.isPlayer && (!a.dead || a.pend)); },
  by(id) { return G.actors.find(a => a.nid === id); },
  name() { return ($('nn').value.trim() || 'Боец').slice(0, 16); },
  me() { return { name: this.name(), b: [packBuild(Armory.builds[Armory.prim]), packBuild(Armory.builds.glock)] }; },

  /* ---- комната ---- */
  async lib() { if (window.Peer) return; await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; s.integrity = 'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR'; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('нет связи с сервером комнат')); document.head.append(s); }); },
  say(t, bad) { this.st = t; $('nst').textContent = t; $('nst').className = bad ? 'dn' : ''; },
  async create() {
    this.close(); this.say('Создаём комнату…'); const T = this.tok = {}; try { await this.lib(); } catch (e) { return this.say('Не получилось: ' + e.message, 1); } if (this.tok !== T) return; const code = [...crypto.getRandomValues(new Uint8Array(5))].map(v => NET_ABC[v % NET_ABC.length]).join(''), p = this.peer = new Peer('rubezh-' + code);
    p.on('open', () => { if (this.peer !== p || this.code) return; this.code = code; this.host = true; this.id = 0; this.say('Комната открыта. Отправьте другу ссылку.'); this.lobby(); }); p.on('connection', c => this.accept(c)); p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => { try { if (this.peer === p) p.reconnect(); } catch { } }, 2000); }); p.on('error', e => { if (this.peer !== p) return; if (e.type === 'unavailable-id') return this.create(); if (!this.code) { this.close(); this.say('Не удалось создать комнату: нет связи с сервером комнат.', 1); } });
  },
  accept(c) {
    let m = null; const drop = () => { if (m) { const x = m; m = null; this.gone(x); } }; const no = t => { c.send({ t: 'no', m: t }); setTimeout(() => c.close(), 500); };
    c.on('data', d => { if (!d || typeof d !== 'object') return; if (!m) { if (d.t !== 'hi') return; if (d.v !== NET_V) return no('У вас и у хоста разные версии игры. Обновите страницу (Ctrl+F5).'); if (this.conns.size >= NET_MAX - 1) return no('В комнате уже ' + NET_MAX + ' игрока.'); let id = 1; while (this.conns.has(id)) id++; m = { id, c, name: String(d.me?.name || 'Боец').slice(0, 16), b: Array.isArray(d.me?.b) ? d.me.b.slice(0, 2) : [], last: performance.now(), play: false }; this.conns.set(id, m); SND.click('ui'); c.send({ t: 'ok', id }); this.say(m.name + ' в комнате.'); return this.lobby(); } m.last = performance.now(); try { this.fromMate(m, d); } catch (e) { console.warn('net', e); } }); c.on('close', drop); c.on('error', drop); c._drop = drop;
  },
  gone(m) { this.conns.delete(m.id); const a = this.live && this.by('p' + m.id); if (a && !(a.dead && !a.pend)) { a.leave(); G.ui.toast(m.name + ' отключился'); this.all({ t: 'o', id: a.nid }); } try { m.c.close(); } catch { } this.say(m.name + ' вышел из комнаты.'); this.lobby(); },
  async join(code) {
    code = code.trim().toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(code)) return this.say('Код комнаты: 5 букв и цифр.', 1); this.close(); this.say('Подключаемся…'); const T = this.tok = {}; try { await this.lib(); } catch (e) { return this.say('Не получилось: ' + e.message, 1); } if (this.tok !== T) return;
    const p = this.peer = new Peer(); const fail = t => { if (this.peer !== p) return; this.lost(t); }; const tm = setTimeout(() => { if (!this.code) fail('Не удалось соединиться. Возможно, прямое соединение блокирует сеть или VPN: отключите VPN или попробуйте другую сеть.'); }, 20000);
    p.on('open', () => { if (this.peer !== p || this.hc) return; const c = this.hc = p.connect('rubezh-' + code, { reliable: true, serialization: 'json' }); c.on('open', () => c.send({ t: 'hi', v: NET_V, me: this.me() })); c.on('data', d => { if (this.peer !== p || !d) return; this.hl = performance.now(); if (d.t === 'ok') { clearTimeout(tm); this.code = code; this.host = false; this.id = d.id | 0; this.say('Вы в комнате. Рейд начнёт хост.'); this.lobby(); } else if (d.t === 'no') { clearTimeout(tm); fail(String(d.m).slice(0, 200)); } else try { this.fromHost(d); } catch (e) { console.warn('net', e); } }); c.on('close', () => { clearTimeout(tm); fail('Связь с хостом потеряна.'); }); });
    p.on('error', e => { if (e.type === 'peer-unavailable') { clearTimeout(tm); fail('Комната не найдена. Проверьте код: комната живёт, пока у хоста открыта игра.'); } else if (!this.code) { clearTimeout(tm); fail('Нет связи с сервером комнат.'); } });
  },
  lost(t) { const l = this.live; this.close(); this.say(t, 1); if (l && G.on) G.finish('quit', { msg: t }); this.lobby(); },
  close() { this.tok = null; if (this.live && this.host) this.all({ t: 'e' }); const p = this.peer; this.peer = null; this.hc = null; this.code = ''; this.host = false; this.live = false; this.conns.clear(); this.list = []; this.q = null; if (p) setTimeout(() => p.destroy(), 150); },
  lobby() {
    const on = this.on; if (this.host) { this.list = [{ id: 0, n: this.name() }, ...[...this.conns.values()].map(m => ({ id: m.id, n: m.name }))]; this.all({ t: 'L', l: this.list }, null, 1); } $('noff').hidden = on; $('non').hidden = !on; $('ncode').textContent = this.code; $('nl').innerHTML = this.list.map(p => `<li>${esc(p.n)}${p.id === 0 ? ' <small>хост</small>' : ''}${p.id === this.id ? ' <small>вы</small>' : ''}</li>`).join(''); $('nurl').value = location.href.split('#')[0].split('?')[0] + '#' + this.code; $('ngo').hidden = !this.host; $('bnet').textContent = on ? `Комната ${this.code}: ${this.list.length}` : 'Играть с другом'; $('bnet').classList.toggle('hot', on);
  },
  init() {
    $('nn').value = STORE.get('name', ''); $('nn').oninput = () => { STORE.set('name', $('nn').value.trim().slice(0, 16)); }; const open = v => { $('net').hidden = !v; if (v) this.lobby(); }; $('bnet').onclick = () => { SND.init(); open(true); }; $('ncl').onclick = () => open(false); $('nnew').onclick = () => { SND.init(); this.create(); }; $('njoin').onclick = () => { SND.init(); this.join($('nc').value); }; $('nc').onkeydown = e => { if (e.key === 'Enter') $('njoin').click(); }; $('nleave').onclick = () => { this.close(); this.say('Вы вышли из комнаты.'); this.lobby(); }; $('ngo').onclick = () => { open(false); G.start('raid', Armory.tod); };
    $('ncopy').onclick = async () => { const e = $('nurl'); try { await navigator.clipboard.writeText(e.value); } catch { e.select(); document.execCommand('copy'); } $('ncopy').textContent = 'Скопировано'; setTimeout(() => $('ncopy').textContent = 'Скопировать ссылку', 1500); }; const h = location.hash.slice(1).toUpperCase(); if (/^[A-Z0-9]{5}$/.test(h)) { $('nc').value = h; open(true); this.say('Вас пригласили в комнату ' + h + '. Введите имя и нажмите «Войти».'); } this.lobby();
    addEventListener('pagehide', () => { if (this.on) { if (this.host) this.all({ t: 'bye' }, null, 1); else this.up({ t: 'bye' }); } });
    /* таймер в отдельном потоке: рейд не замирает, если вкладка свёрнута */
    const beat = () => { const now = performance.now(); if (this.live && G.on && now - (G.last || now) > 120 && !G.manual) this.slow = now; if (this.live && G.on && !G.manual && now - (this.slow || -1e9) < 1000 && now - (G.last || now) > 25) { const dt = Math.min(.1, (now - (G.last || now)) / 1000); G.last = now; for (let n = Math.ceil(dt / .05), i = 0; i < n && G.on; i++) G.step(dt / n); } if (this.on && now - (this.pt || 0) > 2000) { const late = now - (this.pt || now) > 6000; this.pt = now; if (this.host) { this.all({ t: 'p' }, null, 1); if (!late) for (const m of [...this.conns.values()]) if (now - m.last > 20000) m.c._drop(); } else { this.up({ t: 'p' }); if (!late && now - this.hl > 20000) this.lost('Связь с хостом потеряна.'); } } };
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)']))); w.onmessage = beat; } catch { setInterval(beat, 100); }
  },

  /* ---- отправка ---- */
  all(d, not, lob) { if (!lob) d.g = this.raid; for (const m of this.conns.values()) if (m !== not && (lob || m.play) && m.c.open) { if (d.t === 's' && m.c.dataChannel?.bufferedAmount > 60000) continue; m.c.send(d); } },
  up(d) { d.g = this.raid; const c = this.hc; if (c?.open && !(d.t === 's' && c.dataChannel?.bufferedAmount > 60000)) c.send(d); },
  ev(d) { if (this.live) this.host ? this.all(d) : this.up(d); },
  pack(a, id) { const P = a.isPlayer && !a.puppet, r = Math.round; return [id, r(a.pos.x * 100), r(a.pos.y * 100), r(a.pos.z * 100), r(a.yaw * 1000), r(a.pitch * 1000), r((a.crouch || 0) * 100), r((P ? ease(a.prone) : a.prone || 0) * 100), r((a.lean || 0) * 100), r((P ? 1 : a.aim) * 100), r(a.vel.x * 100), r(a.vel.z * 100), (P ? a.cur : a.wi || 0) | (a.gun?.light ? 2 : 0), r((P ? a.hp.total() / 440 : a.hpk ?? 1) * 100)]; },
  tick(dt) { if (!this.live || (this.acc += dt) < .05) return; this.acc = 0; const P = G.player, ts = Math.round(performance.now()); if (this.host) { const l = []; for (const a of G.actors) if (!a.dead) l.push(this.pack(a, a === P ? 'p0' : a.nid)); this.all({ t: 's', ts, tm: Math.round(G.time * 10) / 10, a: l }); } else if (!P.dead) this.up({ t: 's', ts, a: this.pack(P, 0) }); },
  fire(o, p, d, a, v0, w) { const s = o.isPlayer ? o.gun.s : o.st; this.ev({ t: 'f', id: o === G.player ? 'p' + this.id : o.nid, p: arr(p), d: arr(d, 1e5), a: a.id, v: Math.round(v0), w, l: s.loud, s: s.flash }); },
  nade(o, p, v) { this.ev({ t: 'n', id: o === G.player ? 'p' + this.id : o.nid, p: arr(p), v: arr(v) }); },
  hit(b, a, part, z, en, d) { this.ev({ t: 'h', to: a.nid, k: part, z, m: b.dmg, q: b.pen, e: en, d: arr(d), p: arr(b.p), s: Math.round(b.o.distanceTo(b.p)), a: b.a.id, w: b.wid }); },
  died(id, v, i, j) { this.ev({ t: 'd', id, v: arr(v), i: i ? arr(i) : null, j }); },
  out() { this.ev({ t: 'o', id: 'p' + this.id }); },
  loot(b) { this.ev({ t: 'l', i: G.items.indexOf(b.i) }); },
  desc(b) { return { id: b.nid, k: b.kind, o: b.oi, n: b.name, b: [packBuild(b.build)], p: arr(b.pos, 100), y: b.yaw, ar: [b.armor.body?.cls || 0, b.armor.helm?.cls || 0] }; },
  addBot(b) { b.nid = ++this.bots; if (this.live && G.on) this.ev({ t: 'b', b: this.desc(b) }); },

  /* ---- рейд ---- */
  begin(sp, tod) { // хост: миры готовы, зовём остальных
    this.raid = (this.raid + 1) % 1e6; this.live = true; this.acc = 0; const pl = [{ id: 'p0', pl: 1, o: 0, n: this.name(), b: this.me().b }]; for (const m of this.conns.values()) { m.play = true; const d = { id: 'p' + m.id, pl: 1, o: m.id, n: m.name, b: m.b, p: [sp[0], 0, sp[1]] }; pl.push(d); G.actors.push(new Puppet(G, d)); } this.all({ t: 'S', tod, sp, seed: Loot.seed, tm: G.time, pl, bots: G.actors.filter(a => a instanceof Bot).map(b => this.desc(b)) });
  },
  async enter(d) { // клиент: хост начал рейд
    this.raid = d.g; this.q = []; this.live = false; for (const i of ['net', 'pause', 'end']) $(i).hidden = true; G.on = false; const tod = TOD[d.tod] && Object.hasOwn(TOD, d.tod) ? d.tod : 'day'; await G.start('raid', tod, { sp: [num(d.sp?.[0], -130, 130), num(d.sp?.[1], -130, 130)], pl: d.pl.slice(0, NET_MAX), bots: d.bots.slice(0, 40), tm: num(d.tm, 0, 1500), seed: num(d.seed, 1, 1e6) | 0 }); if (!this.on || !G.on) return; this.live = true; this.acc = 0; this.hl = performance.now(); const q = this.q || []; this.q = null; for (const m of q) if (m.t !== 's' && m.t !== 'f' && m.t !== 'n') this.fromHost(m);
  },
  over() { if (!this.live) return; if (this.host) { this.all({ t: 'e' }); for (const m of this.conns.values()) m.play = false; } else this.out(); this.live = false; },

  /* ---- приём ---- */
  shot(d) { const o = this.by(d.id); if (!o || o.dead || o === G.player) return; const w = WEAPONS[d.w]; if (!w) return; const a = AMMO[w.cal].find(q => q.id === d.a); if (!a) return; const p = vec(d.p); Bullets.fire(p, vec(d.d).normalize(), a, num(d.v, 60, 1200), o, d.w); SND.shot(p, w.cal, num(d.l, 0, 2), false); FX.flash(p, num(d.s, 0, 2) * .7); },
  common(d) {
    if (d.t === 'f') this.shot(d); else if (d.t === 'n') { const o = this.by(d.id); if (o) { SND.click('pin', o.pos); Nades.throw(vec(d.p), vec(d.v), o, G); } } else if (d.t === 'l') { const it = d.i !== undefined && G.items[d.i | 0], a = !it && this.by(d.a); if (it?.kind === 'doc') { if (!it.done) G.taken(it); } else if (it) Loot.remote({ i: it }, d); else if (a?.body) Loot.remote({ a }, d); } else if (d.t === 'g') { const a = this.by(d.id); if (a?.puppet) a.regun(d.s ? 1 : 0, d.b); }
    else if (d.t === 'd') { const a = this.by(d.id); if (a?.puppet) { a.die(vec(d.v), d.i ? vec(d.i) : null, d.j | 0); if (a.isPlayer) G.ui.toast(a.name + ' погиб'); } } else if (d.t === 'o') { const a = this.by(d.id); if (a?.puppet && a.isPlayer) { a.leave(); G.ui.toast(a.name + ' покинул рейд'); } }
  },
  wound(d, from) { const a = d.to === 'p' + this.id ? G.player : this.by(d.to); if (!a || a.dead || a.puppet || !from) return; const w = WEAPONS[d.w], am = w && AMMO[w.cal].find(q => q.id === d.a); if (!am || !PART_HP[d.k]) return; const dir = vec(d.d).normalize(), p = vec(d.p), en = num(d.e, 0, 1); Bullets.wound({ a: am, dmg: num(d.m, 0, am.dmg), pen: num(d.q, 0, am.pen), v: dir.clone().multiplyScalar(500 * en), v0: 500, p, o: p.clone().addScaledVector(dir, -num(d.s, 0, 900)), owner: from, wid: d.w }, a, d.k, d.z, en, dir, G); },
  fromMate(m, d) { // хост получает от игрока
    if (d.t === 'bye') return m.c._drop(); if (d.t === 'me') { m.name = String(d.me?.name || 'Боец').slice(0, 16); if (Array.isArray(d.me?.b)) m.b = d.me.b.slice(0, 2); return this.lobby(); } if (!this.live || d.g !== this.raid || !m.play) return; const id = 'p' + m.id, a = this.by(id); if (!a) return;
    if (d.t === 's') { if (Array.isArray(d.a) && d.a.length === 14 && d.a.every((v, i) => !i || Number.isFinite(v)) && (!a.dead || a.pend)) { a.push(num(d.ts, 0, 1e12), d.a); } return; } if (d.t === 'z') return G.noise(vec(d.p), num(d.r, 0, 200), a, !!d.s); if (d.t === 'h') { if (d.to === 'p0' || !String(d.to).startsWith('p')) return this.wound(d, a); const t = this.conns.get(+String(d.to).slice(1)); if (t?.play) t.c.send({ ...d, from: id }); return; }
    if ('fndog'.includes(d.t)) d.id = id; if ('fnldog'.includes(d.t)) { this.common(d); this.all(d, m); }
  },
  fromHost(d) { // игрок получает от хоста
    if (d.t === 'L') { this.list = (d.l || []).slice(0, NET_MAX); return this.lobby(); } if (d.t === 'bye') return this.lost('Хост закрыл игру.'); if (d.t === 'S') return this.enter(d); if (d.t === 'p' || d.g !== this.raid) return; if (this.q) return void this.q.push(d); if (!this.live) return;
    if (d.t === 's') { if (Number.isFinite(d.tm)) G.time = d.tm; for (const s of d.a) { const a = s[0] !== 'p' + this.id && this.by(s[0]); if (a?.puppet && (!a.dead || a.pend)) a.push(d.ts, s); } } else if (d.t === 'h') this.wound(d, d.from ? this.by(d.from) : this.by('p0')); else if (d.t === 'b') G.actors.push(new Puppet(G, d.b)); else if (d.t === 'k') { G.player.kills.push({ n: String(d.n), k: d.k, part: PART_N[d.p] ? d.p : 'thorax', dist: num(d.s, 0, 2000), boom: d.b, bleed: d.l, ammo: { n: String(d.a || '') } }); } else if (d.t === 'e') { if (G.on) G.finish('quit', { msg: 'Хост завершил рейд' }); } else this.common(d);
  },
  sendMe() { if (this.on && !this.host) this.up({ t: 'me', me: this.me() }); },
  credit(o, b, i) { const m = this.conns.get(+String(o.nid).slice(1)); if (m) m.c.send({ t: 'k', g: this.raid, n: b.name, k: b.kind, p: i.part, s: Math.round(i.dist || 0), b: i.boom, l: i.bleed, a: i.ammo?.n }); },
};
