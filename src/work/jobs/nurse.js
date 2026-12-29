// In the clinic: blood pressure by ear, temperature, an injection drawn to the
// line, a blood sample, and a plaster on it.
import * as THREE from 'three';
import { Board } from '../desk.js';
import { Prop } from '../bench.js';
import { Syringe, VIALS } from '../kit-clinic.js';

const PI = Math.PI, TAU = PI * 2, V = (...a) => new THREE.Vector3(...a), pick = (list) => list[Math.floor(Math.random() * list.length)], clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rand = (a, b) => a + Math.random() * (b - a);
const TOP = 0.917, CART = [0.92, 0, -0.78], GAUGE = [1.1, TOP, -0.94], REST = [0.36, 0, -0.76], RED = 0x6e0a0c;
const PEOPLE = [
  { who: 'female_adult_03', why: 'Flu shot', says: 'I’m here for my flu shot. Quick, please.', do: ['shot'], vial: 'flu', dose: 0.5 },
  { who: 'male_adult_08', why: 'Check-up', says: 'Just the yearly check-up.', do: ['temp', 'press'] },
  { who: 'male_adult_01', why: 'Strep throat', says: 'My throat is killing me.', do: ['temp', 'shot'], vial: 'pen', dose: 1.2, hot: true },
  { who: 'male_adult_11', why: 'Dizzy spells', says: 'I get dizzy when I stand up.', do: ['press', 'blood'], dose: 3 },
];

export default {
  id: 'nurse', title: 'Nurse', unit: 'Patients', room: 'work_clinic', rounds: 4, top: TOP, pay: 300, roam: [0.36, 0.42], minutes: 100, folk: PEOPLE.map((p) => p.who), left: null, reach: 'far',
  eye: [0.3, 1.6, -0.3], look: [0.38, 1.08, -1.05], off: [0.24, -0.1, -0.1], fov: 68, tip: 0.24, pan: 0.26, area: { x: [-0.6, 1.24], z: [-1.4, -0.45] },
  *play(b) {
    const { desk, sound } = b, S = (b.ward = { on: null, mm: 0, beat: 0 });
    b.set('trolley', CART); b.set('armrest', REST); b.set('gaugebox', GAUGE, -0.55); b.heightAt = (p) => (p.x > 0.56 ? TOP : 1.0);
    const P = {}, near = (at, r) => at && b.offLine(at) < r;

    // ---- where things are on the patient, wherever they move ----
    const bone = (name, out = V()) => b.local3(S.guest.person.bones[name].getWorldPosition(out)), seen = { head: V(), arm: V(), crook: V() }, spots = {};
    const spot = (name, half) => { const t = b.put(new Prop(new THREE.Object3D(), half), [0, 0, 0], 0, { first: 0.5, easy: 0 }); t.box.set(V(-half[0], -half[1], -half[2]), V(...half)); t.live = false; return (spots[name] = t); };
    spot('head', [0.09, 0.11, 0.09]); spot('arm', [0.05, 0.05, 0.05]); spot('crook', [0.05, 0.05, 0.05]); P.head = seen.head; P.arm = seen.arm; P.crook = seen.crook;
    b.every(() => {
      if (!S.guest?.person?.bones?.Head) return; const sh = bone('L_UpperArm'), el = bone('L_Forearm'), wr = bone('L_Hand');
      seen.head.copy(bone('Head')).add(V(0, 0.085, 0.105)); seen.arm.lerpVectors(sh, el, 0.66).add(V(0.022, 0.012, 0.04)); seen.crook.lerpVectors(el, wr, 0.12).add(V(0, 0.036, 0.012)); seen.mid = V().lerpVectors(sh, el, 0.52); seen.along = V().subVectors(el, sh).normalize();
      for (const k in spots) { spots[k].obj.position.copy(seen[k]); spots[k].live = !!S.sat && b.hand.tool === (k === 'head' ? gun : jab); }
      // bent close to see what the needle does
      const close = S.on && b.cur.down ? S.on : null; if (close !== S.close) { S.close = close; if (close) { const at = close.at, x = at.x - b.along, eye = close.kind === 'draw' ? [x - 0.24, at.y + 0.17, at.z + 0.3] : [x - 0.1, at.y + 0.24, at.z + 0.38]; b.look(eye, [x, at.y + 0.04, at.z], 48, 5); b.calm = 1; } else { b.lookBack(); b.calm = 0; } }
    });

    b.wardAt = (k) => seen[k];

    // ---- thermometer ----
    const gun = b.put('thermometer', [1.12, TOP + 0.022, -0.63], 0.6, { tool: true, carryYaw: 0, carryTilt: 0, tilt: -PI / 2 * 0, lift: 0.12, tip: [0, 0, -0.042], hint: 'Thermometer' }); gun.take = true; gun.obj.rotation.z = PI / 2; gun.home.at.y = TOP + 0.112;
    const read = new Board(b, { at: [0, 0.0222, 0.03], w: 0.026, h: 0.036, wide: 130, tilt: -PI / 2, glow: 1, parent: gun.obj, draw: (g, w, h) => { g.fillStyle = S.temp ? (S.temp > 100.4 ? '#e0523a' : '#5fc47a') : '#8fb0c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#101418'; g.textAlign = 'center'; g.font = '700 44px system-ui'; g.fillText(S.temp ? S.temp.toFixed(1) : '--.-', w / 2, h * 0.56); g.font = '600 24px system-ui'; g.fillText('°F', w / 2, h * 0.82); } }); read.live = false;
    gun.keep = (to) => { if (near(P.head, 0.13)) to.copy(P.head).add(V(-0.0, 0.0, 0.075)); }; gun.held0 = 0;
    gun.moved = (dt) => { const on = b.cur.down && near(P.head, 0.13) && S.todo?.has('temp') && b.tipAt().distanceTo(P.head) < 0.12; gun.held0 = on ? gun.held0 + dt : 0; if (on && gun.held0 > 0.7) { S.todo.delete('temp'); S.temp = S.person.hot ? rand(101.2, 103.1) : rand(97.6, 99.1); read.redraw(); sound.tone(1900, 0.09, 0.14); desk.pop(`${S.temp.toFixed(1)}°F${S.temp > 100.4 ? ': a fever' : ''}`, V().copy(P.head).add(V(0, 0.18, 0)), S.temp > 100.4 ? '#ff9a7a' : '#6fe08a'); } };
    spots.head.use = () => {};

    // ---- blood pressure ----
    const cuff = b.put('cuff', [0.72, TOP, -0.6], 0, { hint: 'Cuff' }), bulb = b.put('bulb', [0.93, TOP, -0.62], 0.15, { flat: true, hint: () => (S.cuffed ? 'Squeeze it' : 'Pump') }); let ring = null, hose = null;
    const dial = new Board(b, { at: [GAUGE[0] - Math.sin(0.55) * 0.0015, TOP + 0.2, GAUGE[2]], w: 0.215, h: 0.285, wide: 430, yaw: -0.55, glow: 0.95, draw: (g, w, h, board) => {
      g.fillStyle = '#1b232c'; g.fillRect(0, 0, w, h); const cx = w / 2, cy = 196, r = 176; g.fillStyle = '#f5f4ee'; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; const ang = (mm) => PI * 0.75 + mm / 240 * PI * 1.5;
      for (let mm = 0; mm <= 240; mm += 4) { const a = ang(mm), big = mm % 20 === 0; g.strokeStyle = '#1a1a1a'; g.lineWidth = big ? 4 : 1.6; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94); g.lineTo(cx + Math.cos(a) * r * (big ? 0.82 : 0.88), cy + Math.sin(a) * r * (big ? 0.82 : 0.88)); g.stroke(); if (mm % 40 === 0) { g.fillStyle = '#1a1a1a'; g.font = '700 25px system-ui'; g.fillText(mm, cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66); } }
      const a = ang(S.mm + S.beat * 5), thump = S.beat > 0.25; g.fillStyle = thump ? '#d8322a' : '#c9c4b8'; g.font = `${thump ? 54 : 44}px system-ui`; g.fillText('♥', cx, cy + 92); g.strokeStyle = '#b3201a'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - Math.cos(a) * 26, cy - Math.sin(a) * 26); g.lineTo(cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84); g.stroke(); g.fillStyle = '#222'; g.beginPath(); g.arc(cx, cy, 12, 0, TAU); g.fill();
      const key = (x, words, on, value, press) => { const bw = w / 2 - 18, y = 392, bh = h - y - 14, hot = board.lit(x, y); g.fillStyle = on ? (hot ? '#4f95d8' : '#2f6fb8') : '#39434e'; g.beginPath(); g.roundRect(x, y, bw, bh, 12); g.fill(); g.fillStyle = '#fff'; g.font = '600 24px system-ui'; g.fillText(words, x + bw / 2, y + 30); g.font = '800 46px system-ui'; g.fillText(value ?? '--', x + bw / 2, y + 84); const k = board.button(x, y, bw, bh, press, words); k.off = !on; };
      key(12, 'First beat', S.falling && S.sys == null, S.sys, () => mark('sys')); key(w / 2 + 6, 'Last beat', S.falling && S.sys != null && S.dia == null, S.dia, () => mark('dia'));
    } }); dial.live = true;
    const mark = (which) => { S[which] = Math.round(S.mm); const off = Math.abs(S[which] - S.bp[which === 'sys' ? 0 : 1]); sound.tone(1400, 0.05, 0.1); desk.pop(off < 7 ? 'Spot on' : off < 15 ? 'Close' : 'Missed it', [GAUGE[0], TOP + 0.4, GAUGE[2]], off < 7 ? '#6fe08a' : off < 15 ? '#ffd75e' : '#ff8a7a'); S.good -= off < 7 ? 0 : off < 15 ? 0.07 : 0.2; if (which === 'dia') { S.falling = false; S.todo.delete('press'); S.emptying = true; desk.note(`${S.sys} over ${S.dia}: ${S.sys > 138 ? 'high' : 'fine'}. Take the cuff off`); } };
    cuff.take = true; cuff.keep = (to) => { if (near(seen.mid, 0.12)) to.copy(seen.mid).add(V(0.02, 0, 0.09)); };
    cuff.drop = () => { if (!near(seen.mid, 0.14) || !S.todo?.has('press')) return false; cuff.obj.visible = false; cuff.live = false; ring = b.put('cuff_on', [0, 0, 0], 0, { first: 0.3, hint: 'Take it off' }); ring.obj.quaternion.setFromUnitVectors(V(0, -1, 0), seen.along); ring.obj.position.copy(seen.mid); ring.press = null; ring.live = false; S.cuffed = true; sound.burst(0.25, 0.14, 2600, 700, 'highpass');
      const curve = new THREE.CatmullRomCurve3([V().copy(seen.mid).addScaledVector(seen.along, 0.1).add(V(0.02, 0, 0.055)), V(0.5, 1.0, -0.84), V(0.78, 0.94, -0.98), V(1.0, 0.96, -0.98), V(1.05, 1.0, -0.96)]); hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 50, 0.0036, 8), new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.7 })); hose.castShadow = true; b.root.add(hose); return true; };
    bulb.press = () => { if (!S.cuffed || S.falling || S.emptying) { desk.note(S.falling ? 'Let it fall now' : 'The cuff goes on their arm first'); return; } S.mm = Math.min(230, S.mm + 23); bulb.obj.scale.set(0.86, 0.8, 1); b.tween(0.18, (k) => bulb.obj.scale.set(0.86 + 0.14 * k, 0.8 + 0.2 * k, 1)); sound.burst(0.13, 0.2, 700, 200); if (S.mm > S.bp[0] + 24) { S.falling = true; S.next = 0.3; desk.note('Now it falls. Mark the first beat, then the last'); } };
    b.every((dt) => {
      if (S.falling) { S.mm = Math.max(0, S.mm - dt * 9.5); if (S.mm < S.bp[0] && S.mm > S.bp[1]) { if ((S.next -= dt) < 0) { S.next = 60 / S.pulse; S.beat = 1; sound.burst(0.07, 0.4, 110, 50); } } if (S.mm < 40) { if (S.sys == null) S.sys = 0; mark('dia'); } dial.redraw(); }
      if (S.emptying) { S.mm = Math.max(0, S.mm - dt * 90); dial.redraw(); if (S.mm <= 0 && ring && !ring.live) { ring.live = true; ring.press = () => { ring.live = false; const t = ring; ring = null; sound.burst(0.3, 0.16, 3000, 800, 'highpass'); t.remove(); hose.removeFromParent(); hose.geometry.dispose(); hose.material.dispose(); hose = null; cuff.obj.visible = true; cuff.live = true; b.fly(cuff, cuff.home.at, 0, 0.01, 0); S.cuffed = S.emptying = false; }; } }
      if (S.beat > 0) { S.beat = Math.max(0, S.beat - dt * 5); dial.redraw(); } if (ring) { ring.obj.position.copy(seen.mid); ring.obj.quaternion.setFromUnitVectors(V(0, -1, 0), seen.along); ring.obj.scale.setScalar(1 + S.mm / 240 * 0.1); }
      if (ring?.live) { ring.touch = () => seen.mid.clone().add(V(0.02, 0.02, 0.06)); }
    });

    // ---- syringe and vials ----
    const jab = b.put(new Syringe(), [0.84, TOP + 0.012, -0.8], 0, { tool: true, tip: [0, 0, 0], carryYaw: 0, carryTilt: 0.55, lift: 0.1, hint: 'Syringe' }); jab.take = true; jab.home.tilt = PI / 2; jab.obj.rotation.set(PI / 2, 0, 0, 'YXZ'); jab.home.at.z = -0.86; jab.obj.position.z = -0.86;
    const bottles = Object.keys(VIALS).map((id, i) => { const t = b.put(`vial_${id}`, [0.62 + i * 0.062, TOP, -0.95], 0, { vial: id, hint: VIALS[id][0].toLowerCase(), easy: 0.012 }); t.use = (tool) => { if (tool !== jab) return; if (!S.todo?.has('shot')) { desk.note('No injection for this one'); return; } if (jab.item.ml > 0.03 && S.from !== id) { desk.note('Empty it first: there is something else in it'); return; } S.on = { kind: 'draw', at: V(t.at.x, TOP + 0.034, t.at.z), y: b.cur.y, ml: jab.item.ml, id }; }; return t; });
    jab.keep = (to) => { const s = S.on; if (s && b.cur.down) { to.copy(s.at); return; } for (const t of bottles) if (b.hover === t) { to.set(t.at.x, TOP + 0.062, t.at.z); return; } for (const k of ['arm', 'crook']) if (b.hover === spots[k]) { to.copy(seen[k]).add(V(0.004, 0.022, 0.03)); return; } };
    const need = () => S.person?.dose || 0;
    jab.moved = (dt) => {
      const s = S.on; jab.carryTilt += ((s?.kind === 'draw' || bottles.includes(b.hover) ? 0 : 0.55) - jab.carryTilt) * Math.min(1, dt * 12);
      if (!s) return; if (!b.cur.down) { finish(s); S.on = null; desk.gauge(null); return; }
      if (b.tipAt().distanceTo(s.at) > 0.02) return; const pull = (s.y - b.cur.y) / innerHeight; s.t = (s.t || 0) + dt;
      if (s.kind === 'draw') { jab.item.set(clamp(s.ml + pull * need() * 4.2, 0, 5), VIALS[s.id][2]); S.from = s.id; }
      if (s.kind === 'blood') jab.item.set(clamp(Math.max(jab.item.ml, pull * 12), 0, 5), RED);
      if (s.kind === 'push') { if (!s.felt) { s.felt = true; S.guest.call(pick(['Ow.', 'Ooh.', 'Ah!', 'Didn’t feel a thing.']), 1); } jab.item.set(Math.min(jab.item.ml, clamp(s.ml + pull * need() * 4.2, 0, 5))); }
      const max = need() * 1.6; desk.gauge(s.kind === 'push' ? { label: `${jab.item.ml.toFixed(1)} mL left`, from: 0, to: 0.04, value: jab.item.ml / max, at: V().copy(s.at).add(V(-0.13, 0.12, 0)) } : { label: `${jab.item.ml.toFixed(2)} of ${need()} mL`, from: 0.93 / 1.6, to: 1.07 / 1.6, value: jab.item.ml / max, at: V().copy(s.at).add(V(-0.13, 0.14, 0)) });
    };
    const finish = (s) => {
      if (s.kind === 'draw') { const k = jab.item.ml / need(); if (k > 0.93 && k < 1.07) desk.pop('Right on the line', s.at, '#6fe08a'); return; }
      if (s.kind === 'push' && jab.item.ml < 0.04) { jab.item.set(0); const k = s.ml / need(), right = S.from === S.person.vial; if (!right) { S.good -= 0.5; desk.pop('Wrong medicine!', s.at, '#ff6a5a'); } else if (k < 0.93 || k > 1.07) { S.good -= clamp(Math.abs(k - 1) * 0.8, 0.08, 0.4); desk.pop(k < 1 ? 'Too little' : 'Too much', s.at, '#ffb07a'); } else desk.pop('✓', s.at, '#6fe08a'); S.todo.delete('shot'); S.todo.add('plaster'); S.hole = 'arm'; }
      if (s.kind === 'blood') { const k = jab.item.ml / need(); if (k < 0.9) { desk.note('A little more'); return; } if (k > 1.15) S.good -= 0.08; desk.pop('✓', s.at, '#6fe08a'); S.todo.delete('blood'); S.todo.add('plaster'); S.hole = 'crook'; S.sample = true; b.tween(0.6, () => {}, () => jab.item.set(0)); }
    };
    const stick = (k, kind) => (tool) => { if (tool !== jab) return; if (S.done.has(k)) return; if (!S.clean) { if (!S.told) { S.told = true; desk.note('Swab the skin first'); return; } S.good -= 0.15; S.clean = true; } if (kind === 'push' && jab.item.ml < 0.05) { desk.note('Draw the dose from the vial first'); return; } S.on = { kind, at: seen[k], y: b.cur.y, ml: jab.item.ml }; };
    spots.arm.use = stick('arm', 'push'); spots.crook.use = stick('crook', 'blood');

    // ---- swab and plaster ----
    const pad = b.put('swabs', [0.98, TOP, -0.9], 0, { hint: 'Swab' }), box = b.put('plasterbox', [0.63, TOP, -0.78], 0.1, { hint: 'Plaster' });
    const place = () => (S.todo?.has('blood') ? 'crook' : S.todo?.has('shot') ? 'arm' : S.hole);
    pad.take = () => { const t = b.put('swab', [0.98, TOP + 0.06, -0.9], 0, {}); let far = 0, was = null; t.keep = (to) => { const k = place(); if (k && near(seen[k], 0.11)) { const o = b.point; to.set(seen[k].x + clamp((o.x - seen[k].x) * 0.5, -0.03, 0.03), seen[k].y + 0.004, seen[k].z + clamp((b.cur.y / innerHeight - b.screen(seen[k]).y / innerHeight) * 0.3, -0.03, 0.03)); } }; t.moved = () => { const k = place(); if (!k || S.clean || b.tipAt().distanceTo(seen[k]) > 0.07) { was = null; return; } const c = V(b.cur.x, b.cur.y, 0); if (was) far += c.distanceTo(was); was = c; if (far > 420) { S.clean = true; desk.pop('Clean', seen[k], '#6fe08a'); sound.burst(0.1, 0.08, 3600, 1600, 'highpass'); } }; t.drop = () => { b.fly(t, [1.05, 0.5, -0.4], 0, 0.3, 0.05, 0, () => t.remove()); return true; }; b.grab(t); return false; };
    box.take = () => { const t = b.put('plaster', [0.63, TOP + 0.06, -0.78], 0, {}); t.keep = (to) => { if (S.hole && near(seen[S.hole], 0.11)) to.copy(seen[S.hole]).add(V(0, 0.012, 0.004)); }; t.drop = () => { if (!S.hole || !near(seen[S.hole], 0.12) || !S.todo.has('plaster')) { b.fly(t, [0.63, TOP + 0.03, -0.78], 0, 0.25, 0.04, 0, () => t.remove()); return true; } const k = S.hole; t.obj.position.copy(seen[k]).add(k === 'arm' ? V(0.006, -0.002, -0.002) : V(0, -0.004, 0)); t.obj.rotation.set(k === 'arm' ? 1.0 : 0.25, k === 'arm' ? 0.3 : 1.2, 0, 'YXZ'); b.things.delete(t); S.guest.person.bones[k === 'arm' ? 'L_UpperArm' : 'L_Forearm'].attach(t.obj); S.stuck.push(t); S.todo.delete('plaster'); S.done.add(k); sound.burst(0.05, 0.1, 1400, 500); return true; }; b.grab(t); return false; };

    b.next = () => {
      const T = S.todo; if (!T || !S.sat) return ['wait', '']; if (T.has('temp')) return ['temp', 'Thermometer to the forehead, hold the button'];
      if (T.has('press')) { if (!S.cuffed) return ['cuff', 'Wrap the cuff round the upper arm']; if (!S.falling) return ['pump', 'Squeeze the pump until the needle is past their pressure']; return S.sys == null ? ['first', 'Watch the needle: press First beat when the heart starts'] : ['last', 'Press Last beat when it stops']; } if (S.cuffed) return ['uncuff', 'Take the cuff off'];
      if (T.has('shot') || T.has('blood')) { if (!S.clean) return ['swab', 'Rub the skin with a swab']; if (T.has('blood')) return ['blood', 'Syringe into the crook of the arm. Hold and pull up slowly']; const k = jab.item.ml / need(); if (S.from !== S.person.vial || k < 0.93 || k > 1.07) return ['draw', `Draw ${need()} mL of ${VIALS[S.person.vial][0].toLowerCase()}: hold on the vial and pull up`]; return ['inject', 'Into the arm. Hold and push down']; }
      if (T.has('plaster')) return ['plaster', 'A plaster on it']; return ['wait', ''];
    };

    yield* b.shift(function* (round) {
      const p = (S.person = PEOPLE[round % PEOPLE.length]); Object.assign(S, { good: 1, todo: null, done: new Set(), stuck: [], sat: false, clean: false, told: false, hole: null, temp: null, sys: null, dia: null, mm: 0, from: null, falling: false, emptying: false, sample: false, pulse: rand(62, 88) }); const s = Math.round(rand(108, 136) + (p.why === 'Dizzy spells' ? 22 : 0)); S.bp = [s, Math.round(s * rand(0.6, 0.68))]; read.redraw(); dial.redraw();
      const g = (S.guest = b.guest(p.who, [-2.0, -3.3])); yield g.go(-0.85, -0.7, 0.6, 1.5); yield g.go(0.0, -0.58, 0); g.call(p.says, 3);
      // up on to the bed
      g.person.play('sit', 0.4); g.clip = 'sit'; const from = g.pos.clone(), to = b.world3([0.06, 0, -0.99]); let hips = 0.5, up = false; g.high = 0; b.tween(0.8, (k) => { const e = k * k * (3 - 2 * k); g.person.root.updateWorldMatrix(true, true); hips = g.person.bones.Pelvis.getWorldPosition(V()).y - g.person.root.position.y; g.pos.lerpVectors(from, to, e); g.high = (0.77 + 0.1 - hips) * e; }, () => { up = true; }); yield () => up;
      const rest = b.world3([0.37, 0.985, -0.67]); let over = false; g.do(function* (a) { yield a.to('L', rest, [1, -0.12, -0.05], [0, 0.8, 0.6], 0.7); yield () => over; yield a.free('L', 0.5); }); yield 0.9;
      S.todo = new Set(p.do); S.sat = true; const asked = b.time, par = { shot: 40, temp: 12, press: 45, blood: 34 }, most = p.do.reduce((n, k) => n + par[k], 12); let beat = 0; const words = { temp: 'Temperature', press: 'Blood pressure', shot: `${p.dose} mL ${p.vial ? VIALS[p.vial][0].toLowerCase() : ''}, upper arm`, blood: `Blood sample, ${p.dose} mL` };
      yield () => { if ((beat -= 1 / 60) <= 0) { beat = 0.3; desk.ticket('now', { title: p.why, lines: p.do.map((k) => [words[k] + (k === 'temp' && S.temp ? `: ${S.temp.toFixed(1)}°F` : k === 'press' && S.dia != null ? `: ${S.sys}/${S.dia}` : ''), !S.todo.has(k)]).concat(p.do.some((k) => k === 'shot' || k === 'blood') ? [['Plaster', S.done.size > 0]] : []), left: clamp(1 - (b.time - asked) / most, 0, 1) }); desk.goal(round < 3 ? b.next()[1] : ''); } return !S.todo.size && !S.cuffed && !S.on; };
      desk.goal(''); b.stowTool(); over = true; S.sat = false; const good = clamp(S.good - clamp((b.time - asked - most) / most, 0, 0.8) * 0.3, 0, 1); g.call(good > 0.85 ? pick(['You’re good at this. Thank you.', 'That was easy.', 'Thanks, nurse.']) : good > 0.6 ? 'Thanks. I think.' : 'I want to see a doctor.'); desk.pop(good > 0.9 ? 'Perfect' : good > 0.7 ? 'Good' : 'Careless', V().copy(seen.head).add(V(0, 0.24, 0)), good > 0.7 ? '#6fe08a' : '#ff8a7a'); yield 1.2;
      desk.ticket('now', null); g.clip = null; const at = g.pos.clone(), off = b.world3([-0.1, 0, -0.6]), h = g.high; let down = false; b.tween(0.6, (k) => { g.pos.lerpVectors(at, off, k); g.high = h * (1 - k); }, () => { down = true; }); yield () => down; g.high = 0; S.todo = null;
      const stuck = S.stuck; g.onGone = () => { for (const t of stuck) { t.obj.removeFromParent(); t.item.dispose?.(); } }; g.go(-1.0, -0.9); g.go(-2.2, -3.6); g.do(function* () { b.tween(0.01, () => {}, () => g.remove()); yield 0.1; }); yield 1.4; return { good, tip: 0 };
    }, (i, n) => `Patient ${i + 1} of ${n}`);
  },
};
