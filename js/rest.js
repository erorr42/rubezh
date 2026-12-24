'use strict';
/* Упор: оружие стоит на сошках или лежит цевьём на опоре (пол, подоконник, мешки, ящик, машина).
   Пока оружие на упоре, точка касания неподвижна, а стрелок ходит вокруг неё: поворот и наклон ствола двигают голову и корпус. */
const REST = { yaw: [.62, .42], up: [.3, .24], dn: [-.34, -.26], sway: [.1, .26], rec: [.34, .52] }; // первое число — сошки, второе — без них
const _re = new THREE.Euler(0, 0, 0, 'YXZ'), _rq = new THREE.Quaternion();
/* точка касания в системе оружия: ступни сошек или низ цевья */
function restFoot(g) {
  if (g.restF) return g.restF; if (!g.bip) { const b = g.hgR + (g.leftB || 0); return g.restF = V3(0, -b - .03, -g.leftC[2]); }
  let lo = 0, z = 0, n = 0; const L = g.bip.children.map(m => m.geometry.attributes.position); for (const p of L) for (let i = 0; i < p.count; i++) lo = Math.min(lo, p.getY(i)); for (const p of L) for (let i = 0; i < p.count; i++) if (p.getY(i) < lo + .012) { z += p.getZ(i); n++; }
  return g.restF = V3(0, g.bip.position.y + lo, g.bip.position.z + z / Math.max(1, n));
}
/* сошки: k = 1 разложены, 0 сложены */
function setBip(g, k) { if (g.bip) g.bip.rotation.x = lerp(g.bipA, 0, k); }
/* у других игроков ножки выдвигаются до опоры: поза бойца совпадает с ней не до сантиметра */
function restLegs(g, on, W) {
  let k = 1; if (on) { const f = restFoot(g), p = (g.rp ??= V3()).copy(f).applyQuaternion(g.root.quaternion).add(g.root.position), L = g.bip.position.y - f.y; k = clamp(1 + (p.y - W.floor(p.x, p.z, p.y + .12, .02, 0).y) / L, .6, 2.2); if (k === 2.2) k = 1; } g.bip.scale.y = k;
}
Object.assign(Player.prototype, {
  /* место оружия перед глазами на упоре: без прицеливания голова чуть выше и дальше */
  restPose(a, o) { const m = this.gun.m; return o.set(0, -m.axis - .07 * (1 - a), m.eyeF - .07 * (1 - a)); },
  /* где окажутся глаза, если оружие стоит в точке A и смотрит туда-то */
  restEye(A, yaw, pitch, a, o) { this.restPose(a, o).add(restFoot(this.gun.m)); _rq.setFromEuler(_re.set(pitch, yaw, 0)); return o.applyQuaternion(_rq).negate().add(A); },
  /* помещается ли стрелок: рост, стены вокруг и ствол */
  restFits(E, yaw, pitch, base) {
    const W = this.G.W, m = this.gun.m, h = E.y - base; if (this.prT ? h < .17 || h > .56 : h < .9 || h > 1.7) return false;
    const p = this._rp ??= V3(), H = this.prT ? .5 : Math.max(1.15, h + .1); p.set(E.x, base, E.z); W.resolve(p, .27, H, .46); if (Math.hypot(p.x - E.x, p.z - E.z) > .03) return false;
    const f = W.floor(E.x, E.z, base, .22, .3); if (Math.abs(f.y - base) > .3 || f.ceil < E.y + .08) return false;
    const d = (this._rd ??= V3()).set(0, 0, -1).applyQuaternion(_rq.setFromEuler(_re.set(pitch, yaw, 0))), b = W.ray(E, d, m.len - m.eyeF + .03); if (b && !b.box?.tree) return false;
    const c = (this._rc ??= V3()).set(0, -m.axis, m.eyeF).applyQuaternion(_rq).add(E), q = W.ray(c, d, m.len); return !q || !!q.box?.tree; // и сам ствол, он ниже линии прицела
  },
  canRest() { const g = this.gun; return !this.alt && !g.glOn && !g.w.side && !this.sprint && this.ground && !this.vault && !this.use && !this.thr && !this.ko && !this.dead && this.swNext === undefined && !Duel.frozen; },
  /* ищем опору перед собой */
  findRest() {
    const G = this.G, W = G.W, g = this.gun; if (!this.canRest()) return null; const b = !!g.m.bip, ft = restFoot(g.m), L = g.m.eyeF * -1 - ft.z, sx = -Math.sin(this.yaw), cz = -Math.cos(this.yaw), base = this.pos.y, top = base + (this.prT ? .45 : 1.5), pitch = clamp(this.pitch, REST.dn[b ? 0 : 1] * .7, REST.up[b ? 0 : 1] * .7);
    const x0 = this.pos.x, z0 = this.pos.z, hs = s => W.floor(x0 + sx * s, z0 + cz * s, top, .015, 0).y; let best = null; const A = V3(), E = V3(), from = V3(x0, this.eye.y, z0), dir = V3();
    for (let s = .28; s < 1.4; s += .04) {
      const y = hs(s); if (!this.prT && y < base + .35) continue; const cost = Math.abs(s - L) + (this.prT ? 0 : Math.abs(y - (this.eye.y - .28)) * .5); if (best && cost >= best.cost) continue;
      if (Math.abs(hs(s + .03) - y) > .05 || Math.abs(hs(s - .03) - y) > .05) continue; // не на самом краю
      if (!b && !this.prT && hs(s - .17) > y - .12) continue; // магазину нужно место перед краем
      A.set(x0 + sx * s, y, z0 + cz * s); this.restEye(A, this.yaw, pitch, 0, E); if (E.distanceTo(this.eye) > .95 || !this.restFits(E, this.yaw, pitch, base)) continue;
      dir.copy(A); dir.y += .06; dir.sub(from); const l = dir.length(), q = W.ray(from, dir.multiplyScalar(1 / l), l - .03); if (q && !q.ground && !(q.box.y + q.box.hy <= y + .02)) continue; // стена между глазами и опорой
      best = { cost, A: A.clone(), yaw: this.yaw, pitch, b };
    }
    return best;
  },
  toggleRest() {
    if (this.mnt) return this.unrest(); if (this.alt || this.gun.glOn) return; const g = this.gun, ui = this.G.ui; if (g.w.side) return ui.toast('Пистолет не поставить на упор'); if (Math.hypot(this.vel.x, this.vel.z) > 2.2) return ui.toast('Остановитесь, чтобы поставить оружие'); const r = this.findRest(); if (!r) return ui.toast(g.m.bip ? 'Здесь не поставить на сошки' : 'Здесь не на что опереть оружие');
    this.mnt = { ...r, a: this.pos.clone(), base: this.pos.y, t: 0, p0: this.pitch, ly: r.yaw, lp: r.pitch, held: true }; this.vel.set(0, 0, 0); SND.click(r.b ? 'bip' : 'cloth'); if (!r.b) SND.click('mode'); this.camR.p.v -= .5; this.G.noise(this.pos, 8, this);
  },
  unrest(q) { const M = this.mnt; if (!M) return; this.mnt = null; if (!q) SND.click(M.b ? 'bipoff' : 'cloth'); },
  /* каждый кадр до движения: обзор в пределах упора, корпус идёт за оружием. true — стоим на упоре */
  restMove(dt, mv) {
    const M = this.mnt; if (!M) { this.mk = Math.max(0, (this.mk || 0) - dt * 4.5); return false; } const G = this.G, W = G.W; if (!mv) M.held = false;
    if ((mv && (!M.held || M.t > .5)) || G.hit.Space || G.key.KeyQ || G.key.KeyE || !this.canRest() || M.gun && M.gun !== this.gun) { this.unrest(); return false; } M.gun = this.gun;
    M.t += dt; this.mk = Math.min(1, this.mk + dt * 3); const k = ease(this.mk), i = M.b ? 0 : 1, a = ease(this.ads), E = this._rE ??= V3(); if (k < 1) this.pitch = lerp(this.pitch, clamp(this.pitch, REST.dn[i], REST.up[i]), k);
    let y = M.yaw + clamp(Math.atan2(Math.sin(this.yaw - M.yaw), Math.cos(this.yaw - M.yaw)), -REST.yaw[i], REST.yaw[i]), p = clamp(this.pitch, k < 1 ? Math.min(this.pitch, REST.dn[i]) : REST.dn[i], k < 1 ? Math.max(this.pitch, REST.up[i]) : REST.up[i]);
    const ok = (y, p) => this.restFits(this.restEye(M.A, y, p, a, E), y, p, M.base); if (k >= 1 && !ok(y, p)) { if (ok(y, M.lp)) p = M.lp; else if (ok(M.ly, p)) y = M.ly; else { y = M.ly; p = M.lp; } }
    this.yaw = y; this.pitch = p; M.ly = y; M.lp = p; this.restEye(M.A, y, p, a, E); this.pos.x = lerp(M.a.x, E.x, k); this.pos.z = lerp(M.a.z, E.z, k); this.vel.x = this.vel.z = 0; M.cr = clamp((1.66 - (E.y - M.base)) / .58); return true;
  },
  /* подсказка: есть ли рядом опора */
  restHint(dt) { if (this.mnt) return this.restOk = true; if ((this.rhT = (this.rhT || 0) - dt) > 0) return this.restOk; this.rhT = .25; return this.restOk = Math.hypot(this.vel.x, this.vel.z) < .6 && !!this.findRest(); },
});
