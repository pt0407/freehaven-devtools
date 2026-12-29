// What is written over the picture while he works: where the mouse is and what it
// would do there, the orders, a gauge, what people say, the takings and, at the
// end, how the shift went. And boards: screens, tickets and papers in the room
// itself, drawn on and pressed like the real ones.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CSS = `
#work { position: fixed; inset: 0; z-index: 30; pointer-events: none; font: 600 16px/1.35 system-ui, sans-serif; color: #fff; user-select: none; }
#work .dot { position: absolute; left: 0; top: 0; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; box-shadow: 0 0 0 2px rgba(255,255,255,.9), 0 0 6px 2px rgba(0,0,0,.55); transition: width .1s, height .1s, margin .1s, background .1s; }
#work .dot.on { width: 30px; height: 30px; margin: -15px 0 0 -15px; background: rgba(255,214,92,.28); box-shadow: 0 0 0 3px #ffd65c, 0 0 8px 2px rgba(0,0,0,.55); }
#work .dot.down { width: 16px; height: 16px; margin: -8px 0 0 -8px; background: rgba(255,214,92,.75); }
#work .tip { position: absolute; left: 0; top: 0; padding: 3px 9px; border-radius: 6px; background: rgba(12,13,16,.8); white-space: nowrap; font-size: 15px; }
#work .goal { position: absolute; left: 50%; bottom: 34px; transform: translateX(-50%); padding: 9px 18px; border-radius: 8px; background: rgba(12,13,16,.78); font-size: 18px; max-width: min(760px, 88vw); text-align: center; }
#work .head { position: absolute; right: 24px; top: 20px; text-align: right; text-shadow: 0 1px 3px #000, 0 0 2px #000; }
#work .head b { display: block; font-size: 20px; } #work .head i { display: block; font-style: normal; font-size: 28px; font-weight: 800; color: #6fe08a; font-variant-numeric: tabular-nums; }
#work .head small { display: block; font-size: 15px; opacity: .92; }
#work .notes { position: absolute; left: 24px; top: 20px; display: flex; gap: 12px; align-items: flex-start; flex-wrap: wrap; max-width: 62vw; }
#work .note { width: 176px; background: #fbf8ec; color: #1c1b18; padding: 10px 12px 12px; box-shadow: 0 6px 16px rgba(0,0,0,.4); font: 600 15px/1.4 ui-monospace, Menlo, monospace; transform-origin: 50% 0; }
#work .note b { display: block; font-size: 16px; border-bottom: 1px dashed #8d887a; padding-bottom: 4px; margin-bottom: 5px; } #work .note s { opacity: .45; } #work .note em { font-style: normal; color: #a8321f; } #work .note u { display: block; height: 5px; margin-top: 8px; background: #d8d2bd; text-decoration: none; } #work .note u::after { content: ''; display: block; height: 100%; width: var(--left); background: var(--hue, #3f8f55); }
#work .say { position: absolute; left: 0; top: 0; max-width: 300px; padding: 7px 13px; border-radius: 12px; background: #fff; color: #15171a; font-size: 17px; box-shadow: 0 3px 12px rgba(0,0,0,.35); }
#work .pop { position: absolute; left: 0; top: 0; font-size: 22px; font-weight: 800; text-shadow: 0 1px 3px #000, 0 0 3px #000; white-space: nowrap; }
#work .gauge { position: absolute; left: 0; top: 0; width: 190px; padding: 7px 10px 9px; border-radius: 8px; background: rgba(12,13,16,.8); font-size: 14px; }
#work .gauge div { position: relative; height: 12px; margin-top: 5px; border-radius: 6px; background: #3b3f46; overflow: hidden; } #work .gauge div i { position: absolute; top: 0; bottom: 0; background: #57c27a; } #work .gauge div b { position: absolute; top: 0; bottom: 0; width: 4px; margin-left: -2px; background: #fff; }
#work .card { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); min-width: 320px; max-width: 86vw; padding: 24px 28px; border-radius: 10px; background: rgba(16,17,21,.93); }
#work .card h2 { margin: 0; font-size: 26px; } #work .card p { margin: 2px 0 16px; opacity: .85; font-weight: 500; } #work .card dl { display: grid; grid-template-columns: 1fr auto; gap: 8px 28px; margin: 0; font-size: 18px; } #work .card dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; } #work .card footer { margin-top: 18px; font-size: 15px; opacity: .8; }
@media (max-width: 760px) { #work .note { width: 138px; font-size: 13px; } #work .goal { font-size: 16px; } }
`;
let styled = false;
const el = (parent, name, words = '') => { const e = document.createElement('div'); e.className = name; e.textContent = words; parent.append(e); return e; };

export class Desk {
  constructor(bench) {
    if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
    this.bench = bench;
    document.getElementById('work')?.remove();
    const root = (this.root = document.createElement('div'));
    root.id = 'work';
    document.body.append(root);
    this.notes = el(root, 'notes');
    this.head = el(root, 'head');
    this.head.innerHTML = '<b></b><small></small><i></i>';
    this.head.children[0].textContent = bench.job.title;
    this.goalEl = el(root, 'goal'); this.goalEl.hidden = true;
    this.dot = el(root, 'dot'); this.tip = el(root, 'tip'); this.tip.hidden = true;
    this.lines = new Map(); this.pops = []; this.tickets = new Map();
    this.card = null; this.gaugeEl = null;
  }
  round(words) { this.head.children[1].textContent = words; }
  earned(n) { this.head.children[2].textContent = `$${n}`; }
  goal(words) { if (words === this.goalWords) return; this.goalWords = words; this.goalEl.textContent = words || ''; this.goalEl.hidden = !words; }
  // said over the goal for a moment
  note(words, seconds = 2.6) { this.passing = { words, left: seconds }; }
  bubble(words, who, seconds = 1.2 + words.length * 0.05) { this.lines.get(who)?.el.remove(); this.lines.set(who, { el: el(this.root, 'say', words), left: seconds }); }
  forget(who) { this.lines.get(who)?.el.remove(); this.lines.delete(who); }
  pop(words, at, colour = '#ffffff') { const e = el(this.root, 'pop', words); e.style.color = colour; this.pops.push({ el: e, at: at.isVector3 ? at.clone() : V(...at), t: 0 }); }
  // an order: { title, lines: [[words, done]], left: 0 to 1 }
  ticket(id, about) {
    if (!about) { this.tickets.get(id)?.remove(); this.tickets.delete(id); return; }
    let e = this.tickets.get(id);
    if (!e) { e = el(this.notes, 'note'); this.tickets.set(id, e); }
    e.textContent = '';
    const b = document.createElement('b'); b.textContent = about.title; e.append(b);
    for (const [words, done, wrong] of about.lines) { const d = document.createElement(done ? 's' : wrong ? 'em' : 'span'); d.textContent = words; e.append(d, document.createElement('br')); }
    if (about.left != null) { const u = document.createElement('u'); u.style.setProperty('--left', `${Math.round(about.left * 100)}%`); u.style.setProperty('--hue', about.left > 0.5 ? '#3f8f55' : about.left > 0.22 ? '#c98a1d' : '#bb3a26'); e.append(u); }
  }
  // how far something has got, and where it ought to stop: all 0 to 1. By the mouse, or at a place
  gauge(about) {
    if (!about) { if (this.gaugeEl) this.gaugeEl.hidden = true; this.gaugeAt = null; return; }
    if (!this.gaugeEl) { this.gaugeEl = el(this.root, 'gauge'); this.gaugeEl.innerHTML = '<span></span><div><i></i><b></b></div>'; }
    const e = this.gaugeEl, [i, b] = e.lastChild.children;
    e.hidden = false; e.firstChild.textContent = about.label;
    i.style.left = `${about.from * 100}%`; i.style.width = `${(about.to - about.from) * 100}%`;
    b.style.left = `${Math.min(1, Math.max(0, about.value)) * 100}%`;
    this.gaugeAt = about.at || null;
  }
  show(title, words, rows, foot = 'Click to go on') {
    this.hide();
    const e = el(this.root, 'card'), h = document.createElement('h2'), p = document.createElement('p'), dl = document.createElement('dl'), f = document.createElement('footer');
    h.textContent = title; p.textContent = words; f.textContent = foot;
    for (const [a, b] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; dl.append(dt, dd); }
    e.append(h, p, dl, f);
    this.goal(''); this.dot.hidden = true;
    this.card = { el: e, ok: false, from: this.bench.time + 0.6 };
  }
  hide() { this.card?.el.remove(); this.card = null; this.dot.hidden = false; }

  step(dt) {
    const { bench } = this, { cur, hover, boardHit, hand } = bench, place = (e, x, y) => { e.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`; };
    place(this.dot, cur.x, cur.y);
    const button = boardHit?.board.under(boardHit.u, boardHit.v), tool = hand.tool;
    const words = this.card ? '' : bench.held ? bench.held.saying?.() || '' : button ? button.hint || '' : hover ? (typeof hover.hint === 'function' ? hover.hint(tool) : hover.hint) || hover.name || '' : '';
    this.dot.className = `dot${cur.down ? ' down' : hover || button ? ' on' : ''}`;
    if (words !== this.tipWords) { this.tipWords = words; this.tip.textContent = words; this.tip.hidden = !words; }
    if (words) place(this.tip, Math.min(cur.x + 22, innerWidth - 12 - this.tip.offsetWidth), Math.min(cur.y + 16, innerHeight - 40));
    if (this.passing) { this.goalEl.textContent = this.passing.words; this.goalEl.hidden = false; if ((this.passing.left -= dt) < 0) { this.passing = null; this.goalEl.textContent = this.goalWords || ''; this.goalEl.hidden = !this.goalWords; } }
    for (const [who, line] of this.lines) {
      if ((line.left -= dt) < 0) { line.el.remove(); this.lines.delete(who); continue; }
      const at = who === bench.me || !who.head ? null : who.head().add(V(0, 0.2, 0)).project(bench.game.camera);
      const w = line.el.offsetWidth, x = at && at.z < 1 ? (at.x + 1) / 2 * innerWidth : innerWidth / 2, y = at && at.z < 1 ? (1 - at.y) / 2 * innerHeight : innerHeight * 0.3;
      place(line.el, Math.min(innerWidth - w - 12, Math.max(12, x + 26)), Math.min(innerHeight * 0.6, Math.max(14, y - line.el.offsetHeight / 2)));
      line.el.style.opacity = Math.min(1, line.left * 4);
    }
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]; p.t += dt;
      if (p.t > 1.5) { p.el.remove(); this.pops.splice(i, 1); continue; }
      const s = bench.screen(p.at); place(p.el, s.x - p.el.offsetWidth / 2, s.y - 24 - p.t * 46); p.el.style.opacity = Math.min(1, (1.5 - p.t) * 3);
    }
    if (this.gaugeEl && !this.gaugeEl.hidden) { const s = this.gaugeAt ? bench.screen(this.gaugeAt) : cur; place(this.gaugeEl, Math.min(innerWidth - 220, s.x + 26), Math.max(12, s.y - 74)); }
    for (const b of bench.boards) b.tick(dt, boardHit?.board === b ? boardHit : null);
  }
  dispose() { this.root.remove(); }
}

// A flat thing with something on it: `draw(g, W, H, board)` paints it, `board.button`
// makes a part of it do something when it is pressed.
const spot = V(), way = V(), turned = new THREE.Matrix4();
export class Board {
  constructor(bench, { at, w, h, wide = 768, yaw = 0, tilt = 0, glow = 0, draw, rough = 0.85, parent = null }) {
    Object.assign(this, { bench, w, h, draw, live: true, buttons: [], upright: Math.abs(tilt) < 0.9 });
    const c = (this.canvas = document.createElement('canvas'));
    c.width = wide; c.height = Math.round(wide * h / w);
    this.g = c.getContext('2d');
    const map = (this.map = new THREE.CanvasTexture(c));
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    this.material = glow ? new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow, roughness: 0.18 }) : new THREE.MeshStandardMaterial({ map, roughness: rough, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.material);
    this.mesh.position.set(...at); this.mesh.rotation.set(tilt, yaw, 0, 'YXZ');
    this.mesh.receiveShadow = !glow;
    (parent || bench.root).add(this.mesh);
    bench.boards.add(this);
    this.dirty = true;
  }
  button(x, y, w, h, press, hint = '') { const b = { x, y, w, h, press, hint }; this.buttons.push(b); return b; }
  under(u, v) { const x = u * this.canvas.width, y = (1 - v) * this.canvas.height; return this.buttons.find((b) => !b.off && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null; }
  press(u, v) { const b = this.under(u, v); if (b) { b.press(b, u * this.canvas.width, (1 - v) * this.canvas.height); this.dirty = true; } else this.missed?.(u * this.canvas.width, (1 - v) * this.canvas.height); }
  // where the line of sight meets it (the line is in the bench's own measure)
  hit({ o, d }, back) {
    turned.multiplyMatrices(back, this.mesh.matrixWorld).invert();
    spot.copy(o).applyMatrix4(turned); way.copy(d).transformDirection(turned);
    if (way.z > -1e-4 && spot.z > 0 || spot.z < 0) return null;
    const k = -spot.z / way.z, x = spot.x + way.x * k, y = spot.y + way.y * k;
    if (Math.abs(x) > this.w / 2 || Math.abs(y) > this.h / 2) return null;
    const point = V(x, y, 0).applyMatrix4(turned.invert());
    return { board: this, u: x / this.w + 0.5, v: y / this.h + 0.5, far: point.distanceTo(o), point };
  }
  redraw() { this.dirty = true; }
  // is the mouse on the button that starts there
  lit(x, y) { return this.overKey === `${x} ${y}`; }
  tick(dt, hit) {
    const over = hit && this.under(hit.u, hit.v);
    const key = over ? `${over.x} ${over.y}` : '';
    if (key !== this.overKey) { this.overKey = key; if (this.buttons.length) this.dirty = true; }
    if (!this.dirty) return;
    this.dirty = false;
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.buttons.length = 0;
    this.draw(this.g, this.canvas.width, this.canvas.height, this);
    this.map.needsUpdate = true;
  }
  dispose() { this.map.dispose(); this.material.dispose(); this.mesh.geometry.dispose(); this.mesh.removeFromParent(); this.bench.boards.delete(this); }
}
