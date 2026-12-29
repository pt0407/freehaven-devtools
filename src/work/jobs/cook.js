// On the line: tickets come in, meat goes on the griddle and is turned when it
// is brown underneath, the bun is built on the plate from the tubs, sauce is
// squeezed on by hand, fries come up out of the oil in time, and the bell is
// rung for the waiter.
import * as THREE from 'three';
import { Dyed } from '../bench.js';

const TOP = 0.9, V = (...a) => new THREE.Vector3(...a), pick = (list) => list[Math.floor(Math.random() * list.length)];
const GRILL = [-0.43, TOP, -0.58], PLATE = [0.2, TOP + 0.018, -0.5], SIDE = 11;       // seconds to a side
const NAMES = { patty: 'Patty', cheese: 'Cheese', lettuce: 'Lettuce', tomatoes: 'Tomato', onions: 'Onion', pickles: 'Pickles', bacon: 'Bacon', ketchup: 'Ketchup', mustard: 'Mustard', fries: 'Fries' };
const THICK = { cheese: 0.0036, lettuce: 0.007, tomatoes: 0.006, onions: 0.0052, pickles: 0.004, bacon: 0.006 };
const MENU = [
  ['Classic', ['patty', 'cheese', 'lettuce', 'tomatoes', 'ketchup']], ['Plain Jane', ['patty', 'cheese', 'ketchup']], ['Smokehouse', ['patty', 'cheese', 'bacon', 'onions', 'mustard']],
  ['The Double', ['patty', 'cheese', 'patty', 'pickles', 'ketchup']], ['Garden', ['patty', 'lettuce', 'tomatoes', 'onions', 'pickles', 'mustard']], ['Big Rig', ['patty', 'patty', 'cheese', 'bacon', 'ketchup']],
];
const RAMP = [[0, 0xb0453c], [0.35, 0xa9715f], [0.7, 0x8a5a40], [1, 0x5e3a22], [1.35, 0x3f2616], [1.8, 0x17110e]].map(([k, c]) => [k, new THREE.Color(c)]), FRY = [[0, 0xfff0c0], [0.6, 0xf6d888], [1, 0xffffff], [1.5, 0x9a6a3a], [2, 0x3a2414]].map(([k, c]) => [k, new THREE.Color(c)]);
FRY[0][1].multiplyScalar(1.3); FRY[1][1].multiplyScalar(1.2);
const shade = (ramp, k, out = new THREE.Color()) => { let i = 1; while (i < ramp.length - 1 && ramp[i][0] < k) i++; const [a, ca] = ramp[i - 1], [b, cb] = ramp[i]; return out.copy(ca).lerp(cb, Math.min(1, Math.max(0, (k - a) / (b - a)))); };

export default {
  id: 'cook', title: 'Line cook', unit: 'Plates', room: 'work_kitchen', rounds: 5, top: TOP, pay: 118, roam: [0.5, 0.55],
  eye: [0, 1.66, -0.04], look: [0, 1.2, -0.9], fov: 68, tip: 0.2, pan: 0.16, area: { x: [-1.16, 1.14], z: [-1.2, -0.26] }, left: [-0.3, TOP + 0.03, -0.27],
  *play(b) {
    const { desk, sound } = b;
    b.set('kitchenline', [0, 0, 0]); b.set('griddle', GRILL); b.set('fryer', [-1.02, TOP, -0.6]);
    b.set('coldrail', [0.33, TOP + 0.03, -0.79]); b.set('cutboard', [PLATE[0], TOP, PLATE[2]]);
    b.heightAt = (p) => (p.z < -0.93 ? 1.217 : p.x < -0.84 ? TOP + 0.05 : TOP + (Math.abs(p.x - PLATE[0]) < 0.14 && b.held ? 0.09 : 0));
    b.zone('grill', GRILL, [0.36, 0.25]); b.zone('plate', PLATE, [0.15, 0.15]); b.zone('pass', [0.1, 1.217, -1.12], [1.1, 0.17]);

    // ---- meat ----
    const meat = [];
    const patty = (at) => {
      const item = new Dyed([['pattyhalf'], ['pattyhalf', 1]], [{ box: [0, 0, 0], half: [0.05, 0.009, 0.05] }], { main: { on: [0.036, 0.004, 0.004], thumb: [-0.55, 0.2, 0.8], fingers: [-0.8, -0.42, -0.42], r: 0.006, along: 0.1, over: [0.75, 0.65], loose: 0.6 } });
      const t = b.put(item, at, Math.random() * 6, { take: true, lift: 0.05, hint: 'Raw patty' });
      t.heat = [0, 0]; t.up = 0; t.patty = true; t.deep = 0.0105; t.easy = 0.012;
      t.drop = (zone, p) => { if (zone?.name === 'grill' && !t.on) { lay(t, p); return true; } if (zone?.name === 'plate' && t.on) return build('patty', t); if (zone?.name === 'grill') { const x = Math.min(GRILL[0] + 0.3, Math.max(GRILL[0] - 0.3, p.x)); t.home.at.set(x, TOP + 0.0105, Math.min(GRILL[2] + 0.19, Math.max(GRILL[2] - 0.19, p.z))); b.toHome(t, 0.1); return true; } if (!t.on) { t.remove(); return true; } return false; };
      return t;
    };
    const lay = (t, p) => {
      t.on = true; t.take = false; meat.push(t);
      t.home.at.set(Math.min(GRILL[0] + 0.3, Math.max(GRILL[0] - 0.3, p.x)), TOP + 0.0105, Math.min(GRILL[2] + 0.19, Math.max(GRILL[2] - 0.19, p.z)));
      b.toHome(t, 0.12); sound.burst(0.5, 0.16, 5200, 1800, 'highpass');
      t.hint = (tool) => { const under = t.heat[t.up ? 0 : 1], over = t.heat[t.up ? 1 : 0]; return `${tool ? '' : 'Take the spatula. '}${under > 1.45 ? 'Burning!' : under > 0.85 ? (over > 0.85 ? 'Done: drag it to the plate' : 'Brown underneath: click to flip') : 'Cooking'}`; };
      t.use = () => b.scoop(t);
      t.press = null;
      t.quick = () => flip(t);
    };
    const flip = (t) => {
      const from = t.home.tilt, to = from + Math.PI, y = t.home.at.y, x = t.home.at.x;
      t.turning = true; sound.burst(0.09, 0.08, 1800, 500);
      b.tween(0.44, (k) => { if (t.gone) return; t.obj.position.set(x, y + Math.sin(k * Math.PI) * 0.13, t.home.at.z); t.obj.rotation.set(from + Math.PI * k, t.yaw, 0, 'YXZ'); }, () => { t.home.tilt = to % (Math.PI * 2); t.obj.rotation.set(t.home.tilt, t.yaw, 0, 'YXZ'); t.up = 1 - t.up; t.turning = false; sound.burst(0.4, 0.17, 5200, 1700, 'highpass'); for (let i = 0; i < 3; i++) b.puff(t.at, { size: 0.07, k: 0.2 }); });
    };
    const dye = new THREE.Color();
    let hiss = 0;
    b.every((dt) => {
      for (let i = meat.length - 1; i >= 0; i--) {
        const t = meat[i];
        if (t.gone || t.placed) { meat.splice(i, 1); continue; }
        if (t.turning || b.hand.load === t) continue;
        const under = t.up ? 0 : 1;
        t.heat[under] = Math.min(2.1, t.heat[under] + dt / SIDE); t.heat[1 - under] = Math.min(t.heat[1 - under] + dt / SIDE * 0.05, Math.max(t.heat[1 - under], 0.5));
        t.item.paint(0, shade(RAMP, t.heat[0], dye)); t.item.paint(1, shade(RAMP, t.heat[1], dye));
        if (Math.random() < dt * (t.heat[under] > 1.4 ? 7 : 1.7)) b.puff(t.at, t.heat[under] > 1.4 ? { size: 0.09, colour: 0x8a8886, k: 0.3, rise: 0.26 } : { size: 0.05, k: 0.12 });
        if ((hiss -= dt) < 0) { hiss = 0.09; sound.burst(0.014, 0.12, 6200, 3600, 'highpass'); }
      }
    });
    b.set('patty_tray', [0.93, TOP, -0.44]);
    const tray = b.put('patty_pile', [0.93, TOP + 0.012, -0.44], 0, { hint: 'Raw patty' });
    tray.take = () => { b.grab(patty([tray.at.x, tray.at.y + 0.05, tray.at.z])); return false; };

    // ---- the plate being made up ----
    let plate = null, stack = [], high = 0, sauce = null, fries = null, order = null;
    const onto = (p) => plate && !plate.away && Math.hypot(p.x - PLATE[0], p.z - PLATE[2]) < 0.16;
    const build = (kind, t) => {
      if (!stack.length) { desk.note('Put a bun on the plate first'); return false; }
      if (stack.at(-1)?.kind === 'top') { desk.note('That one is closed'); return false; }
      const mid = kind === 'patty' ? 0.0102 : 0;
      t.placed = true; t.live = false; t.kind = kind;
      b.fly(t, [PLATE[0] - 0.012 + (Math.random() - 0.5) * 0.004, high + mid, PLATE[2] + (Math.random() - 0.5) * 0.004], t.yaw, 0.14, 0.02, kind === 'patty' ? t.home.tilt : 0, () => { sound.burst(0.05, 0.05, 700, 260); });
      high += kind === 'patty' ? 0.0205 : THICK[kind];
      stack.push(t); show(); return true;
    };
    const tubs = ['cheese', 'lettuce', 'tomatoes', 'onions', 'pickles', 'bacon'];
    tubs.forEach((kind, i) => {
      const x = 0.33 - 0.415 + i * 0.166, tub = b.put(`tub_${kind}`, [x, TOP + 0.036, -0.79], 0, { hint: NAMES[kind], tilt: 0 });
      tub.obj.rotation.x = 0.12;
      tub.take = () => {
        const t = b.put(kind, [x, TOP + 0.06, -0.77], Math.random() * 0.4, { take: true, lift: 0.05 });
        t.drop = (zone, p) => { if (onto(p) && build(kind, t)) return true; t.remove(); return true; };
        t.tap = () => { if (!plate || !build(kind, t)) t.remove(); };
        b.grab(t); return false;
      };
    });
    const buns = b.put('bun_tray', [1.03, TOP, -0.76], 0, { hint: 'Bun' });
    buns.take = () => {
      const base = b.put('bunbase', [buns.at.x, TOP + 0.08, buns.at.z], 0, { take: true, lift: 0.05 });
      const go = () => {
        if (!plate || stack.length) { base.remove(); if (stack.length) desk.note('There is a bun on the plate already'); return; }
        base.live = false; base.kind = 'base'; stack.push(base); high = PLATE[1] + 0.0078 + 0.0192;
        b.fly(base, [PLATE[0] - 0.012, PLATE[1] + 0.0076, PLATE[2]], 0, 0.16, 0.02);
        const lid = b.put('buntop', [buns.at.x, TOP + 0.09, buns.at.z], 0, { take: true, lift: 0.06, hint: 'Close it with the top of the bun' });
        lid.kind = 'top'; b.fly(lid, [PLATE[0] - 0.012, TOP + 0.02, PLATE[2] + 0.185], 0.4, 0.3, 0.08); lid.home.at.set(PLATE[0] - 0.012, TOP + 0.02, PLATE[2] + 0.185); lid.home.yaw = 0.4;
        const shut = () => { if (stack.length < 2) { desk.note('There is nothing in it yet'); return false; } lid.live = false; b.fly(lid, [PLATE[0] - 0.012, high, PLATE[2]], 0.4, 0.18, 0.03, 0, () => { sound.burst(0.05, 0.06, 600, 200); }); stack.push(lid); high += 0.04; ready(); return true; };
        lid.drop = (zone, p) => onto(p) && shut(); lid.tap = () => { if (!shut()) b.toHome(lid); };
        show();
      };
      base.drop = (zone, p) => { if (onto(p)) go(); else base.remove(); return true; }; base.tap = go;
      b.grab(base); return false;
    };
    // squeezed out where the bottle is moved
    const dot = new THREE.SphereGeometry(0.0033, 8, 6), wet = {};
    for (const [id, x, colour] of [['ketchup', 0.5, 0x9a0f08], ['mustard', 0.565, 0xd9a010]]) {
      wet[id] = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.22 });
      const t = b.put(`squeeze_${id}`, [x, TOP + 0.0, -0.6], 0.3, { take: true, tip: [0, 0.187, 0], lift: 0.075, hint: NAMES[id] });
      t.tip = null;
      t.got = () => { t.tip = [0, 0.187, 0]; t.last = null; t.run = 0; };
      t.moved = (dt) => {
        const over = onto(b.point) && stack.length && stack.at(-1).kind !== 'top';
        t.carryRoll = (t.carryRoll || 0) + ((over ? 2.55 : 0) - (t.carryRoll || 0)) * (1 - Math.exp(-11 * dt)); t.lift = 0.07;
        if (!over || t.carryRoll < 2.2) return;
        const p = b.tipAt(), dx = p.x - PLATE[0] + 0.012, dz = p.z - PLATE[2];
        if (Math.hypot(dx, dz) > 0.047 || t.last && t.last.distanceTo(p) < 0.0036) return;
        const add = (at) => { const m = new THREE.InstancedMesh(dot, wet[id], 1); m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(at.x, high + 0.0012, at.z)); m.frustumCulled = false; b.root.add(m); (sauce ||= []).push(m); m.layer = id; };
        if (t.last && t.last.distanceTo(p) < 0.03) { const n = Math.min(6, Math.ceil(t.last.distanceTo(p) / 0.0038)); for (let i = 1; i <= n; i++) add(t.last.clone().lerp(p, i / n)); t.run += t.last.distanceTo(p); } else add(p);
        t.last = p.clone(); sound.burst(0.012, 0.05, 900, 500);
        if (t.run > 0.07 && !stack.some((s) => s.kind === id)) { stack.push({ kind: id, sauce: true }); show(); }
      };
      t.saying = () => (stack.length ? 'Move it over the burger' : NAMES[id]);
      t.drop = () => { t.tip = null; t.carryRoll = 0; high += t.run > 0.07 ? 0.0018 : 0; return false; };
    }
    b.put('cookspatula', [-0.03, TOP + 0.002, -0.5], 0.1, { take: true, tool: true, tip: [0, 0.0008, -0.16], lift: 0.004, hint: 'Spatula', easy: 0.02 });

    // ---- fries ----
    const chip = new Dyed([['fries']], [], {}), HUNG = [-1.02, TOP + 0.1, -0.62], basket = b.put('basket', HUNG, 0, { hint: () => (fry.down ? (fry.k > 1.35 ? 'Burning! Lift it' : fry.k > 0.85 ? 'Golden: lift it' : 'Frying') : fry.k > 0.7 ? 'Tip them on the plate' : 'Lower the basket') });
    const fry = { k: 0, down: false };
    basket.press3 = [0, 0.145, 0.23]; basket.whole = [[1.1, 1.2, 0.7], [1.1, 1.2, 0.7], [1.15, 1.2, 0.7], [1.2, 1.2, 0.7]];
    basket.obj.add(chip.object); chip.object.position.y = 0.012; chip.object.scale.setScalar(1.35);
    chip.paint(0, shade(FRY, 0));
    basket.press = () => {
      if (fry.down) { fry.down = false; b.fly(basket, HUNG, 0, 0.35, 0); sound.burst(0.2, 0.25, 4000, 900, 'highpass'); return; }
      if (fry.k > 0.7) {
        if (!plate || fries) { desk.note('Nothing to put them on'); return; }
        fries = b.put(new Dyed([['fries']], [], {}), [-0.6, TOP + 0.2, -0.6], 0, {}); fries.live = false; fries.k = fry.k; fries.kind = 'fries'; fries.item.paint(0, shade(FRY, fry.k));
        b.fly(fries, [PLATE[0] + 0.062, PLATE[1] + 0.01, PLATE[2] - 0.045], 1, 0.4, 0.12); sound.burst(0.12, 0.2, 2600, 700, 'highpass');
        fry.k = 0; chip.object.visible = false; b.tween(1.6, () => {}, () => { chip.object.visible = true; chip.paint(0, shade(FRY, 0)); }); show(); return;
      }
      fry.down = true; b.fly(basket, [HUNG[0], TOP - 0.075, HUNG[2]], 0, 0.4, 0); sound.burst(0.6, 0.3, 5200, 1300, 'highpass');
    };
    b.every((dt) => { if (!fry.down) return; fry.k = Math.min(2, fry.k + dt / 13); chip.paint(0, shade(FRY, fry.k)); if (Math.random() < dt * 5) b.puff([-1.02 + (Math.random() - 0.5) * 0.2, TOP + 0.03, -0.6], { size: 0.06, k: 0.13, spread: 0.08 }); if ((fry.hum = (fry.hum || 0) - dt) < 0) { fry.hum = 0.1; sound.burst(0.016, 0.13, 4200, 2200, 'highpass'); } if (fry.k > 1 && !fry.rang) { fry.rang = true; sound.tone(1500, 0.06, 0.12); sound.tone(1500, 0.06, 0.12, null, 0.2); } if (fry.k < 0.2) fry.rang = false; });

    // ---- plates, the pass and the bell ----
    const pile = b.put('plate_pile', [0.62, TOP, -0.42], 0, { hint: 'Plates' });
    pile.live = false;
    const fresh = () => { plate = b.put('plate', [0.62, TOP + 0.06, -0.42], 0, { heavy: true, lift: 0.04, hint: 'Up on the pass' }); plate.live = false; stack = []; high = 0; sauce = null; fries = null; b.fly(plate, PLATE, 0, 0.35, 0.08, 0, () => sound.burst(0.06, 0.05, 2400, 900)); };
    let up = false, rung = false;
    const all = () => [...stack.filter((s) => !s.sauce), ...(fries ? [fries] : [])];
    const ready = () => {
      const p = plate;
      plate.live = true; plate.take = true; plate.easy = 0.02;
      plate.taken = () => { for (const s of all()) if (s.obj) p.obj.attach(s.obj); for (const m of sauce || []) p.obj.attach(m); };
      plate.drop = (zone, at) => { if (zone?.name !== 'pass') return false; plate.away = up = true; b.rest(plate, at.clone().setZ(-1.12), 1.217); plate.live = false; sound.burst(0.07, 0.07, 1900, 700); return true; };
      desk.goal('Put the plate up on the pass');
    };
    const bell = b.put('callbell', [0.74, 1.215, -1.08], 0, { hint: 'Ring for the waiter', easy: 0.02 });
    bell.press3 = [0, 0.066, 0];
    bell.press = () => { sound.tone(2350, 0.12, 0.9); sound.tone(4700, 0.05, 0.6); if (up) rung = true; else desk.note('Nothing is up yet'); };

    // ---- orders ----
    const make = () => { const [name, list] = pick(MENU), want = [...list], off = Math.random() < 0.35 && want.length > 4 ? want.splice(1 + Math.floor(Math.random() * (want.length - 1)), 1)[0] : null; if (Math.random() < 0.6) want.push('fries'); return { name, want, off, asked: b.time }; };
    const have = () => { const got = {}; for (const s of all()) if (s.kind in NAMES) got[s.kind] = (got[s.kind] || 0) + 1; for (const s of stack) if (s.sauce) got[s.kind] = 1; return got; };
    const lines = (o, got) => { const left = { ...got }; return [...o.want.map((k) => { const on = left[k] > 0; if (on) left[k]--; return [NAMES[k], on]; }), ...(o.off ? [[`NO ${NAMES[o.off].toUpperCase()}`, false, true]] : [])]; };
    let next = null;
    const show = () => { if (order) desk.ticket('now', { title: `#${41 + b.score.rounds}  ${order.name}`, lines: lines(order, have()), left: Math.max(0, 1 - (b.time - order.asked) / order.par) }); if (next) desk.ticket('next', { title: `Next: ${next.name}`, lines: next.want.map((k) => [NAMES[k], false]) }); else desk.ticket('next', null); };
    let beat = 0;
    b.every((dt) => { if ((beat -= dt) < 0) { beat = 0.5; show(); } });
    next = make();
    let waiter = null;
    yield* b.shift(function* (round) {
      order = next; order.asked = b.time; next = round + 1 < b.score.of ? make() : null;
      order.par = 42 + order.want.length * 5 + (order.want.filter((k) => k === 'patty').length - 1) * 6;
      up = rung = false; fresh(); show(); sound.tone(1300, 0.05, 0.08); sound.burst(0.1, 0.2, 2600, 1200, 'highpass');
      const STEPS = [[() => !meat.length && !stack.some((s) => s.kind === 'patty'), 'Put a raw patty on the griddle'], [() => !stack.length, 'Drag a bun onto the plate while it cooks'], [() => meat.length && !b.hand.tool && meat.some((t) => t.heat[1] > 0.8), 'Take the spatula. Click the patty to flip it, drag it to lift it off'], [() => true, 'Build what the ticket says, then close the bun']];
      yield () => { if (up) return true; if (stack.at(-1)?.kind !== 'top' && !round) desk.goal(STEPS.find(([is]) => is())[1]); else if (stack.at(-1)?.kind !== 'top') desk.goal(''); return false; };
      desk.goal('Ring the bell');
      yield () => rung;
      desk.goal('');
      const got = have(), want = {}; for (const k of order.want) want[k] = (want[k] || 0) + 1;
      let wrong = 0; for (const k in NAMES) wrong += Math.abs((want[k] || 0) - (got[k] || 0));
      const cooked = stack.filter((s) => s.kind === 'patty').map((s) => { const [p, q] = [Math.min(...s.heat), Math.max(...s.heat)]; return p < 0.6 ? 0 : p < 0.82 ? 0.6 : q > 1.7 ? 0.1 : q > 1.4 ? 0.6 : 1; }), done = cooked.length ? cooked.reduce((a, c) => a + c, 0) / cooked.length : 0;
      const crisp = fries ? (fries.k < 0.82 ? 0.5 : fries.k > 1.4 ? 0.4 : 1) : 1, late = Math.max(0, (b.time - order.asked - order.par) / order.par);
      const good = Math.max(0, 1 - wrong * 0.17 - (1 - done) * 0.4 - (1 - crisp) * 0.15 - Math.min(0.25, late * 0.35));
      waiter = b.guest(null, [3.0, -2.6]);
      const p = plate; order = null; desk.ticket('now', null);
      waiter.go(b.root.worldToLocal(p.obj.getWorldPosition(V())).x, -1.72, 0, 1.6);
      waiter.do(function* (a) { yield a.take('R', b.give(p), { seconds: 0.5 }); yield a.carry('R', [0.34, 0.14, 0.02], 0.45); });
      const w = waiter; w.onGone = () => { for (const s of [...stackOf]) s.item?.dispose?.(); for (const m of wetOf) m.dispose(); };
      const stackOf = all(), wetOf = sauce || [];
      for (const s of stackOf) if (s.obj) b.things.delete(s);
      yield () => p.item.owner;
      w.call(cooked.some((c) => !c) && done < 0.6 ? 'This is raw! They’ll send it back.' : wrong > 1 ? 'That’s not what they ordered…' : late > 0.5 ? 'Finally!' : good > 0.9 ? 'Beautiful, thanks chef.' : 'Got it.');
      w.go(-2.4, -4.4); w.do(function* () { b.tween(0.01, () => {}, () => w.remove()); yield 0.1; });
      desk.pop(good > 0.9 ? 'Perfect' : good > 0.7 ? 'Good' : good > 0.4 ? 'Hmm' : 'Sent back', [0.2, 1.3, -1.1], good > 0.7 ? '#6fe08a' : '#ff8a7a');
      return { good, tip: good > 0.85 ? 2 + Math.floor(Math.random() * 4) : 0 };
    }, (i, n) => `Order ${i + 1} of ${n}`);
  },
};
