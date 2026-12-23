'use strict';
/* Запасной путь для комнаты. Сообщения идут через открытые серверы MQTT по обычному защищённому веб-соединению, поэтому работают
   там, где PeerJS недоступен или VPN не даёт соединиться напрямую. Всё зашифровано ключом из кода комнаты.
   Через тот же путь браузеры пробуют договориться о прямом соединении; если оно появилось, сервер больше не нужен. */
const RELAYS = [['EMQX', 'wss://broker.emqx.io:8084/mqtt'], ['HiveMQ', 'wss://broker.hivemq.com:8884/mqtt'], ['EMQX 2', 'wss://broker-cn.emqx.io:8084/mqtt']];
const _te = new TextEncoder(), _td = new TextDecoder(), rid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => v.toString(16).padStart(2, '0')).join('');
const joinU8 = L => { let n = 0; for (const a of L) n += a.length; const o = new Uint8Array(n); n = 0; for (const a of L) { o.set(a, n); n += a.length; } return o; };

/* одно соединение с одним сервером; простейший MQTT 3.1.1 без подтверждений */
class Bus {
  constructor(name, url, key, sub, cb) { Object.assign(this, { name, url, key, sub, cb, ok: false, dead: false, tries: 0, tx: Promise.resolve(), rx: Promise.resolve() }); this.open(); }
  open() {
    if (this.dead) return; let w; try { w = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return this.again(); } w.binaryType = 'arraybuffer'; let buf = new Uint8Array(0); const tm = setTimeout(() => { if (!this.ok) w.close(); }, 9000);
    w.onopen = () => this.pkt(0x10, [this.str('MQTT'), [4, 2, 0, 60], this.str('rbz' + rid(8))]); w.onclose = () => { clearTimeout(tm); if (this.ws !== w) return; this.ok = false; this.cb.state?.(this); this.again(); };
    w.onmessage = e => {
      buf = joinU8([buf, new Uint8Array(e.data)]); for (; ;) { let n = 0, i = 1, m = 1, b; do { if (i >= buf.length) return; b = buf[i++]; n += (b & 127) * m; m *= 128; } while (b & 128 && i < 5); if (buf.length < i + n) return; const h = buf[0] >> 4, d = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (h === 2) { if (d[1]) return w.close(); this.pkt(0x82, [[0, 1], this.str(this.sub), [0]]); } else if (h === 9) { if (d[2] === 128) return w.close(); clearTimeout(tm); this.ok = true; this.tries = 0; this.cb.state?.(this); } else if (h === 3) { const p = d.slice(2 + d[0] * 256 + d[1]); this.rx = this.rx.then(() => this.read(p)).catch(() => { }); } }
    };
    clearInterval(this.pg); this.pg = setInterval(() => { if (this.ok) this.raw(new Uint8Array([0xc0, 0])); }, 25000);
  }
  again() { if (!this.dead) setTimeout(() => this.open(), Math.min(15000, 1500 * 2 ** this.tries++)); }
  str(s) { const b = _te.encode(s); return joinU8([[b.length >> 8, b.length & 255], b]); }
  raw(u) { if (this.ws?.readyState === 1) this.ws.send(u); }
  pkt(h, L) { const b = joinU8(L), l = []; let n = b.length; do { let c = n % 128; n = n / 128 | 0; l.push(n ? c | 128 : c); } while (n); this.raw(joinU8([[h], l, b])); }
  async read(p) { const t = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.slice(0, 12) }, this.key, p.slice(12)); if (!this.dead) this.cb.msg(this, JSON.parse(_td.decode(t))); }
  send(topic, o) { const d = _te.encode(JSON.stringify(o)); this.tx = this.tx.then(async () => { if (!this.ok) return; const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, d)); this.pkt(0x30, [this.str(topic), iv, c]); }).catch(() => { }); }
  close() { setTimeout(() => { this.dead = true; clearInterval(this.pg); this.raw(new Uint8Array([0xe0, 0])); this.ws?.close(); }, 250); }
}

/* соединение с одним игроком, снаружи такое же, как у PeerJS. События нумеруются и повторяются, пока не дойдут;
   снимки положения (s) и отметки связи (p) не повторяются */
class RelayConn {
  constructor(net, id, to, bus, caller) { Object.assign(this, { net, id, to, bus, caller, open: true, relay: true, h: {}, out: [], n: 0, exp: 1, held: new Map(), ls: 0, dcT: 0, ice: [] }); }
  on(k, f) { this.h[k] = f; } emit(k, v) { this.h[k]?.(v); }
  get dataChannel() { return { bufferedAmount: this.dcOk ? this.dc.bufferedAmount : this.bus.ws?.bufferedAmount || 0 }; }
  get dcOk() { return this.dc?.readyState === 'open' && performance.now() - this.dcT < 6000; }
  put(o) { o.f = this.id; if (this.dcOk) try { this.dc.send(JSON.stringify(o)); return; } catch { } this.bus.send(this.to, o); }
  send(d) {
    if (!this.open) return; const now = performance.now(); if (d.t === 's' || d.t === 'p') { if (d.t === 's' && !this.dcOk) { if (now - this.ls < 60) return; this.ls = now; } this.put({ d, k: this.sk = (this.sk || 0) + 1 }); if (d.t === 'p' && this.dc?.readyState === 'open' && !this.dcOk) try { this.dc.send(JSON.stringify({ f: this.id })); } catch { } return; }
    const m = { n: ++this.n, d: JSON.parse(JSON.stringify(d)) }; this.out.push({ m, t: now, k: 0 }); this.put(m);
  }
  got(o, dc) {
    if (dc) this.dcT = performance.now(); if (!this.open) return; this.last = performance.now(); if (o.a !== undefined) this.out = this.out.filter(q => q.m.n > o.a); if (o.sig) this.sig(o.sig); if (o.fin) return this.end();
    if (o.n) { if (o.n >= this.exp && this.held.size < 500) this.held.set(o.n, o.d); while (this.held.has(this.exp)) { const d = this.held.get(this.exp); this.held.delete(this.exp++); this.emit('data', d); } this.put({ a: this.exp - 1 }); } else if (o.d && o.k > (this.rk || 0)) { this.rk = o.k; this.emit('data', o.d); }
  }
  beat(now) { for (const q of this.out) if (now - q.t > 900 + q.k * 500) { q.t = now; q.k = Math.min(q.k + 1, 4); this.put(q.m); } const r = !this.dcOk; if (r !== this.relay) { this.relay = r; this.net.lobby(); } }
  /* договариваемся о прямом соединении */
  direct() { try { const p = this.pc = new RTCPeerConnection(NET_ICE.config), use = c => { this.dc = c; c.onopen = () => { this.dcT = performance.now(); }; c.onmessage = e => { try { this.got(JSON.parse(e.data), true); } catch (x) { console.warn('net', x); } }; }; p.onicecandidate = e => { if (e.candidate) this.sigOut({ c: e.candidate.toJSON() }); }; p.ondatachannel = e => use(e.channel); if (this.caller) { use(p.createDataChannel('g')); p.createOffer().then(o => p.setLocalDescription(o)).then(() => this.sigOut({ s: { type: p.localDescription.type, sdp: p.localDescription.sdp } })).catch(() => { }); } } catch { } }
  sigOut(s) { const m = { n: ++this.n, d: { t: '_', s } }; this.out.push({ m, t: performance.now(), k: 0 }); this.put(m); }
  async sig(s) { try { if (!this.pc) this.direct(); const p = this.pc; if (!p) return; if (s.s) { await p.setRemoteDescription(s.s); for (const c of this.ice.splice(0)) await p.addIceCandidate(c); if (s.s.type === 'offer') { await p.setLocalDescription(await p.createAnswer()); this.sigOut({ s: { type: p.localDescription.type, sdp: p.localDescription.sdp } }); } } else if (s.c) { if (p.remoteDescription) await p.addIceCandidate(s.c); else this.ice.push(s.c); } } catch { } }
  end() { if (!this.open) return; this.open = false; try { this.pc?.close(); } catch { } this.emit('close'); }
  close() { if (!this.open) return; this.put({ fin: 1 }); if (this.dcOk) this.bus.send(this.to, { f: this.id, fin: 1 }); this.open = false; setTimeout(() => { try { this.pc?.close(); } catch { } }, 300); }
}

/* все серверы сразу: хост ждёт на каждом, гость берёт первый, где хост ответил */
class Relay {
  constructor(net, code, host, cb) { this.net = net; this.host = host; this.cb = cb; this.bus = []; this.conns = new Map(); this.dead = false; this.id = host ? 'h' : rid(8); this.start(code).catch(e => { console.warn('relay', e); }); }
  async start(code) {
    const k = await crypto.subtle.importKey('raw', _te.encode(code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: _te.encode('rubezh-room-1'), iterations: 150000 }, k, 384)), key = await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']); if (this.dead) return;
    this.top = 'rbz/' + [...b.slice(32)].map(v => v.toString(16).padStart(2, '0')).join('') + '/'; this.bus = RELAYS.map(([n, u]) => new Bus(n, u, key, this.top + this.id, { state: q => { if (this.dead) return; this.cb.state?.(); if (q.ok && !this.host && !this.c) this.syn(q); }, msg: (q, o) => this.msg(q, o) }));
    if (!this.host) this.st = setInterval(() => { if (this.c) return clearInterval(this.st); for (const q of this.bus) if (q.ok) this.syn(q); }, 1500);
  }
  get up() { return this.bus.filter(q => q.ok).map(q => q.name); }
  syn(q) { q.send(this.top + 'h', { f: this.id, syn: 1 }); }
  mk(id, q) { const c = new RelayConn(this.net, this.id, this.top + id, q, !this.host), on = c.h; c.emit = (k, v) => { if (k === 'data' && v?.t === '_') return c.sig(v.s); on[k]?.(v); }; this.conns.set(id, c); return c; }
  msg(q, o) {
    if (this.dead || typeof o?.f !== 'string') return; const f = o.f.slice(0, 32); let c = this.conns.get(f);
    if (this.host) { if (o.syn) { if (!c) { if (this.conns.size > 40) return; c = this.mk(f, q); this.cb.conn(c); } return q.send(this.top + f, { f: 'h', ack: 1 }); } if (!c) return; } else { if (f !== 'h') return; if (o.ack) { if (this.c) return; c = this.c = this.mk('h', q); this.cb.conn(c); c.emit('open'); return; } if (!c) return; }
    c.bus = q; try { c.got(o); } catch (e) { console.warn('net', e); }
  }
  beat(now) { for (const [k, c] of this.conns) if (c.open) { if (!c.bus.ok) c.bus = this.bus.find(q => q.ok) || c.bus; c.beat(now); } else if (this.host) this.conns.delete(k); }
  close() { this.dead = true; clearInterval(this.st); for (const c of this.conns.values()) c.close(); for (const q of this.bus) q.close(); }
}
