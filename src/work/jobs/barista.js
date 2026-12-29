// Behind the machine: coffee is ground into the portafilter, tamped, locked in
// and drawn into the cup asked for; milk is poured, steamed and poured again;
// syrup, lid, and over the counter it goes.
import * as THREE from 'three';
import { Item } from '../../acts/items.js';
import { CUPS, OZ } from '../kit-cafe.js';
import { Fill, Stream, pours } from '../wet.js';

const TOP = 0.92, V = (...a) => new THREE.Vector3(...a), pick = (list) => list[Math.floor(Math.random() * list.length)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const M = [-0.42, TOP, -0.64], G = [-1.06, TOP, -0.62], on = (at, x, y, z) => [at[0] + x, at[1] + y, at[2] + z];
const FORK = on(G, 0, 0.2, 0.082), GROUP = on(M, -0.14, 0.285, 0.11), TRAY = on(M, -0.14, 0.0795, 0.11), TAP = on(M, 0.005, 0.0795, 0.158), WAND = on(M, 0.357, 0.085, 0.214), MAT = [0.17, TOP + 0.064, -0.42], KNOCK = [0.13, TOP, -0.68], PICKUP = [0.3, TOP, -0.93];
const PI = Math.PI, SIZE = { s: 'Small', m: 'Medium', l: 'Large' }, HOT = [140, 157];
const MENU = [
  { name: 'latte', sizes: 'ml', milk: true }, { name: 'flat white', sizes: 's', milk: true }, { name: 'vanilla latte', sizes: 'ml', milk: true, syrup: ['vanilla', 2] }, { name: 'caramel latte', sizes: 'ml', milk: true, syrup: ['caramel', 2] },
  { name: 'mocha', sizes: 'sm', milk: true, syrup: ['mocha', 3] }, { name: 'americano', sizes: 'sml', water: true }, { name: 'double espresso', sizes: 's' },
];
const NAMES = ['Maya', 'Devon', 'Priya', 'Luis', 'Tasha', 'Owen', 'Imani', 'Ray', 'Noor', 'Gus', 'Elena', 'Kofi'];
const DARKEST = new THREE.Color(0x1d0c05), CREMA = new THREE.Color(0x8a4c1c), MILKY = new THREE.Color(0xc99a6a), MOCHA = new THREE.Color(0x8a5a3a);
// the heart poured on top
let heart = null;
const art = () => {
  if (heart) return heart;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128);
  for (const [k, colour] of [[1.0, 'rgba(255,244,226,.96)'], [0.8, 'rgba(176,112,58,.8)'], [0.66, 'rgba(255,244,226,.96)'], [0.44, 'rgba(176,112,58,.75)'], [0.32, 'rgba(255,244,226,.96)']]) { g.save(); g.scale(k, k); g.fillStyle = colour; g.beginPath(); g.moveTo(0, 82); g.bezierCurveTo(-96, 20, -92, -66, -40, -66); g.bezierCurveTo(-14, -66, 0, -46, 0, -34); g.bezierCurveTo(0, -46, 14, -66, 40, -66); g.bezierCurveTo(92, -66, 96, 20, 0, 82); g.fill(); g.restore(); }
  heart = new THREE.CanvasTexture(c); heart.colorSpace = THREE.SRGBColorSpace; return heart;
};

export default {
  id: 'barista', title: 'Barista', unit: 'Drinks', room: 'work_cafe', rounds: 5, top: TOP, pay: 102, roam: [0.62, 0.72],
  eye: [0, 1.67, 0.02], look: [0, 1.27, -0.86], fov: 68, tip: 0.24, pan: 0.17, area: { x: [-1.2, 1.24], z: [-0.98, -0.27] }, left: [-0.3, TOP + 0.03, -0.29],
  *play(b) {
    const { desk, sound } = b, S = (b.cafe = { filter: 'empty', dose: 0, press: 0, shot: 0, milk: 0, heat: 40 });
    b.set('cafecounter', [0, 0, 0]); b.set('espressomachine', M); b.set('coffeegrinder', G); b.set('tampmat', [MAT[0], TOP, MAT[2]]); b.set('napkins', [0.5, TOP, -0.88], 0.2); b.set('tipjar', [0.05, TOP, -0.9]);
    const idle = b.set('portafilter', on(M, 0.15, 0.285, 0.11), 0); void idle;
    // over the machine the hand goes up to where things are
    b.heightAt = (p) => { const { held } = b; if (p.x < -0.93) return held === filter ? FORK[1] : TOP + 0.03; if (p.x < 0.0 && p.z < -0.4) return held === filter ? GROUP[1] - 0.03 : TOP + 0.08; if (held === filter && Math.hypot(p.x - KNOCK[0], p.z - KNOCK[2]) < 0.12) return TOP + 0.17; return held === filter ? MAT[1] : TOP; };
    b.zone('fork', FORK, [0.13, 0.14]); b.zone('group', GROUP, [0.12, 0.14]); b.zone('tray', TRAY, [0.085, 0.14]); b.zone('tap', TAP, [0.06, 0.14]); b.zone('wand', WAND, [0.12, 0.13]); b.zone('mat', MAT, [0.09, 0.12]); b.zone('knock', KNOCK, [0.1, 0.1]); b.zone('pickup', PICKUP, [0.3, 0.09]);

    // ---- the portafilter ----
    const filter = b.put('portafilter', GROUP, 0, { take: true, lift: 0.02, reach: 0.18 });
    filter.where = 'group'; filter.home.yaw = 0;
    const heap = new Item('grounds').object, puck = new Item('puck').object; for (const o of [heap, puck]) { o.visible = false; filter.obj.add(o); }
    const goFilter = (where) => { const at = { group: GROUP, fork: FORK, mat: MAT }[where]; filter.where = where; filter.home.at.set(...at); if (where === 'group') { filter.carryYaw = null; b.fly(filter, at, -0.75, 0.14, 0, 0, () => { b.fly(filter, at, 0, 0.22, 0, 0, () => sound.burst(0.09, 0.06, 700, 220)); }); } else { b.fly(filter, at, 0, 0.16, 0, 0); sound.burst(0.05, 0.05, 1600, 600); } return true; };
    filter.taken = () => { if (S.brewing) S.brewing = false; };
    filter.drop = (zone) => {
      if (zone?.name === 'knock') { if (S.filter === 'used' || S.filter === 'ground' || S.filter === 'tamped') { S.filter = 'empty'; S.dose = S.press = 0; heap.visible = puck.visible = false; sound.burst(0.16, 0.09, 520, 110); b.tween(0.2, () => {}, () => goFilter('mat')); return true; } return goFilter('mat'); }
      if (zone?.name === 'fork') { if (S.filter === 'used') { desk.note('Knock the old coffee out first'); return goFilter('mat'); } return goFilter('fork'); }
      if (zone?.name === 'group' || zone?.name === 'tray') return goFilter('group');
      if (zone?.name === 'mat') return goFilter('mat');
      return false;
    };
    filter.saying = () => (S.filter === 'used' ? 'Knock it out in the box' : S.filter === 'empty' ? 'To the grinder' : S.filter === 'ground' ? 'To the tamping stand' : 'Lock it into the machine');
    filter.hint = () => ({ empty: 'Portafilter, empty', ground: `Portafilter, ${S.dose.toFixed(1)} g`, tamped: 'Portafilter, tamped', used: 'Portafilter, used' })[S.filter];

    // ---- grinder: 18 g for a double ----
    const fall = new Stream(b, 0x3a1f10, 0.011, 0.95), grind = b.put('syrup_cap', on(G, 0.045, 0.335, 0.085), 0, { hint: 'Hold to grind: 18 g', easy: 0.02 });
    grind.hold = (dt) => {
      if (filter.where !== 'fork' || filter.flight) { desk.note('Hang the portafilter in the grinder first'); return; }
      S.dose = Math.min(26, S.dose + dt * 6.5); S.filter = 'ground'; const k = clamp(S.dose / 18, 0.12, 1.4); heap.visible = true; puck.visible = false; heap.scale.set(Math.min(1, 0.6 + k * 0.4), k, Math.min(1, 0.6 + k * 0.4)); heap.position.y = -0.026 + 0.026 * k;
      fall.run(V(...on(G, 0, 0.252, 0.094)), FORK[1] + 0.004, 0.8); desk.gauge({ label: `Ground ${S.dose.toFixed(1)} g`, from: 17 / 26, to: 19.2 / 26, value: S.dose / 26, at: on(G, 0.1, 0.3, 0.1) });
      if ((S.whir = (S.whir || 0) - dt) < 0) { S.whir = 0.05; sound.burst(0.05, 0.08, 520, 330); sound.burst(0.02, 0.06, 2600, 1800); }
    };
    grind.let = () => { b.tween(0.9, () => {}, () => { if (!b.cur.down) desk.gauge(null); }); };

    // ---- tamper: thirty pounds ----
    const REST = [0.33, TOP, -0.42], tamper = b.put('tamper', REST, 0.4, { take: true, lift: 0.075, hint: 'Tamper' });
    const seat = () => filter.where === 'mat' && !filter.flight && S.filter === 'ground' && b.offLine(V(MAT[0], MAT[1] + 0.03, MAT[2])) < 0.055;
    tamper.keep = (at) => { if (seat()) at.set(MAT[0], MAT[1] + 0.002 - clamp(S.press / 60, 0, 0.5) * 0.012, MAT[2]); };
    tamper.moved = (dt, at) => { if (!seat() || Math.abs(at.y - MAT[1]) > 0.012) { if (S.press) S.press = Math.max(0, S.press - dt * 60); return; } S.press = Math.min(60, S.press + dt * 24); b.body.wantLean = 0.05; desk.gauge({ label: `Pressing ${Math.round(S.press)} lb`, from: 25 / 60, to: 36 / 60, value: S.press / 60, at: on(MAT, 0.08, 0.1, 0) }); };
    tamper.saying = () => (seat() ? 'Let go at 30 lb' : 'Press it down on the coffee');
    tamper.drop = () => { b.body.wantLean = 0; if (S.press > 8) { S.filter = 'tamped'; S.pressed = S.press; heap.visible = false; puck.visible = true; sound.burst(0.07, 0.06, 420, 160); } S.press = 0; desk.gauge(null); return false; };

    // ---- cups ----
    let cup = null;
    const total = () => (cup ? cup.shot + cup.water + cup.milk + cup.pumps * 0.3 : 0), full = () => (cup ? total() / (OZ[cup.size] * 0.9) : 0);
    const paint = () => {
      if (!cup) return;
      const c = cup, white = c.milk / Math.max(0.1, c.milk + c.shot * 1.6 + c.water * 0.5);
      c.fill.set(clamp(full(), 0, 1)); c.fill.material.color.copy(c.water > 1 ? DARKEST : CREMA).lerp(c.syrups.mocha ? MOCHA : MILKY, clamp(white * 1.35, 0, 1));
      if (!c.shot && c.pumps) c.fill.material.color.set(0x6a3410);
      c.art.position.y = c.fill.mesh.position.y + 0.0006; c.art.scale.setScalar(c.fill.mesh.scale.x * 0.78); c.art.visible = c.milk > 1; c.art.material.opacity = clamp((full() - 0.62) / 0.3, 0, 1);
    };
    const CUPAT = { s: [0.62, TOP, -0.8], m: [0.73, TOP, -0.8], l: [0.84, TOP, -0.8] };
    for (const size of 'sml') {
      const stack = b.put(`cups_${size}`, CUPAT[size], 0, { hint: `${SIZE[size]} cup, ${OZ[size]} oz` });
      stack.take = () => {
        if (cup) { desk.note('There is a cup out already'); return false; }
        const [r0, r1, h] = CUPS[size], c = (cup = b.put(`cup_${size}`, [CUPAT[size][0], TOP + 0.13, CUPAT[size][2]], 0, { take: true, lift: 0.02 }));
        Object.assign(c, { size, shot: 0, water: 0, milk: 0, pumps: 0, syrups: {}, lid: false, where: 'hand', high: h });
        c.fill = new Fill(c.obj, r0 - 0.002, r1 - 0.002, 0.008, h - 0.006, 0x2a1409);
        c.art = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: art(), transparent: true, roughness: 0.2, depthWrite: false })); c.art.visible = false; c.obj.add(c.art);
        c.hint = () => (c.lid ? `${SIZE[size]}, lid on` : `${SIZE[size]} cup, ${Math.round(full() * 100)}% full`);
        c.saying = () => { const z = b.zoneAt(b.point)?.name; return z === 'tray' ? 'Under the coffee' : z === 'tap' ? 'Under the hot water' : z === 'pickup' ? 'Hand it over' : ''; };
        c.drop = (zone, at) => {
          const put = (p, where) => { c.where = where; c.first = where === 'tray' || where === 'tap' ? 0.3 : 0; c.home.at.set(...p); c.home.yaw = 0; b.fly(c, p, 0, 0.16, 0.01); sound.burst(0.035, 0.04, 900, 400); return true; };
          if (zone?.name === 'tray') return put(TRAY, 'tray');
          if (zone?.name === 'tap') return put(TAP, 'tap');
          if (zone?.name === 'pickup' && S.guest) { if (total() < 1) { desk.note('There is nothing in it yet'); return put([PICKUP[0], TOP, -0.62], 'bench'); } c.where = 'over'; c.live = false; S.served = c; put([PICKUP[0], TOP, PICKUP[2]], 'over'); return true; }
          if (at.x > 0.0) return put([clamp(at.x, 0.28, 1.1), TOP, clamp(at.z, -0.68, -0.34)], 'bench');
          return put([0.45, TOP, -0.6], 'bench');
        };
        b.grab(c); return false;
      };
      if (size !== 's') stack.first = 0.01;
    }
    // ---- drawing the shot, and hot water ----
    const left = new Stream(b, 0x4a2008, 0.0022), right = new Stream(b, 0x4a2008, 0.0022), hot = new Stream(b, 0xdfe8ea, 0.004, 0.05);
    const brew = b.put('syrup_cap', on(M, -0.24, 0.392, 0.192), 0, { easy: 0.022, hint: () => (S.brewing ? 'Stop the shot' : 'Draw a shot: 2 oz') });
    brew.press = () => {
      sound.tone(1100, 0.04, 0.05);
      if (S.brewing) { S.brewing = false; return; }
      if (filter.where !== 'group' || filter.flight) { desk.note('Lock the portafilter in first'); return; }
      if (S.filter !== 'tamped') { desk.note(S.filter === 'ground' ? 'It has not been tamped' : S.filter === 'used' ? 'That coffee has been used: knock it out' : 'There is no coffee in it'); return; }
      S.brewing = true; S.shot = 0; S.drawn = 0; S.kept = [S.dose, S.pressed];
      // too little or loose and it gushes, too much or hard and it drips
      S.rate = 0.34 * clamp(1 + (18 - S.dose) * 0.09 + (30 - S.pressed) * 0.012, 0.35, 2);
    };
    b.every((dt) => {
      if (!S.brewing) { if (S.drawn > 0 && S.filter === 'tamped') { S.filter = 'used'; b.tween(0.7, () => {}, () => { if (!S.brewing) desk.gauge(null); }); } return; }
      S.drawn += dt; if ((S.hum = (S.hum || 0) - dt) < 0) { S.hum = 0.07; sound.burst(0.09, 0.035, 190, 140); }
      if (S.drawn < 1.1) return;
      const c = cup?.where === 'tray' && !cup.lid && !b.hand.thing?.where?.includes?.('x') ? cup : null, y = c ? c.fill.top(b).y : TRAY[1];
      left.run(V(...on(GROUP, -0.011, -0.062, 0)), y, 0.9); right.run(V(...on(GROUP, 0.011, -0.062, 0)), y, 0.9);
      S.shot += dt * S.rate; if (c) { c.shot += dt * S.rate; paint(); if (Math.random() < dt * 3) b.puff([TRAY[0], y + 0.05, TRAY[2]], { size: 0.03, k: 0.09 }); }
      desk.gauge({ label: `${c ? '' : 'No cup! '}${S.shot.toFixed(1)} oz`, from: 1.8 / 3.2, to: 2.25 / 3.2, value: S.shot / 3.2, at: on(M, -0.04, 0.24, 0.16) });
      if (S.shot > 3.2) S.brewing = false;
    });
    const water = b.put('syrup_cap', on(M, 0.25, 0.392, 0.192), 0, { easy: 0.022, hint: 'Hold for hot water' });
    water.hold = (dt) => { const c = cup?.where === 'tap' && !cup.lid ? cup : null; hot.run(V(...on(M, 0.005, 0.233, 0.158)), c ? c.fill.top(b).y : TAP[1]); if ((S.run = (S.run || 0) - dt) < 0) { S.run = 0.06; sound.burst(0.03, 0.08, 2400, 1200); } if (!c) { desk.note('Put the cup under the hot water'); return; } c.water += dt * 3.4; paint(); if (Math.random() < dt * 6) b.puff([TAP[0], TOP + 0.24, TAP[2]], { size: 0.05, k: 0.12 }); if (full() > 1.03) spill(); desk.gauge({ label: `Cup ${Math.round(full() * 100)}%`, from: 0.8, to: 0.95, value: full() / 1.1, at: on(TAP, 0.08, 0.1, 0) }); };
    water.let = () => desk.gauge(null);
    const spill = () => { if (S.spilt) return; S.spilt = true; desk.pop('Spilt!', cup.at, '#ff8a7a'); sound.burst(0.1, 0.2, 1500, 500); };

    // ---- milk ----
    const jug = b.put('milk', [0.56, TOP, -0.42], 0.3, { hint: 'Whole milk', take: true }), PITCH = [0.44, TOP, -0.42], pitcher = b.put('pitcher', PITCH, 0, { take: true, heavy: false }), milk = new Fill(pitcher.obj, 0.0435, 0.036, 0.006, 0.1, 0xf6f1e6, 0.35);
    pitcher.where = 'bench';
    const showMilk = () => milk.set(S.milk / 18);
    pours(b, jug, { spout: [0, 0.232, 0.0], tilt: 1.75, high: 0.012, lift: 0.01, colour: 0xfbf7ee, r: 0.0055, left: () => S.milk < 18, into: () => (pitcher.where === 'bench' ? { at: V(PITCH[0], TOP + 0.108, PITCH[2]), y: milk.top(b).y } : null), run: (dt, k) => { S.milk = Math.min(18, S.milk + dt * k * 5.5); S.heat = Math.max(40, S.heat - dt * 30); showMilk(); const need = S.order ? S.need() : 8; desk.gauge({ label: `Milk ${S.milk.toFixed(0)} oz`, from: need / 18, to: Math.min(1, (need + 2.4) / 18), value: S.milk / 18, at: on(PITCH, 0.12, 0.16, 0) }); } });
    jug.drop = () => { desk.gauge(null); return false; };
    pours(b, pitcher, {
      spout: [-0.054, 0.108, 0], tilt: 1.2, high: 0.02, lift: 0.012, colour: 0xf3e6cf, left: () => S.milk > 0,
      into: () => (cup && !cup.lid && cup.where !== 'hand' && cup.where !== 'over' && S.milk > 0 ? { at: V(cup.at.x, cup.at.y + cup.high, cup.at.z), y: cup.fill.top(b).y } : null),
      run: (dt, k) => { const n = Math.min(S.milk, dt * k * 3.6); S.milk -= n; cup.milk += n; cup.heat = S.heat; showMilk(); paint(); if (full() > 1.03) spill(); desk.gauge({ label: `Cup ${Math.round(full() * 100)}%`, from: 0.8, to: 0.95, value: full() / 1.1, at: V(cup.at.x + 0.08, cup.at.y + 0.14, cup.at.z) }); },
    });
    pitcher.hint = () => (S.milk > 0.3 ? `Milk, ${Math.round(S.heat)}°F` : 'Pitcher');
    pitcher.saying = () => (b.zoneAt(b.point)?.name === 'wand' ? 'Under the steam' : S.milk > 0.3 ? `Milk, ${Math.round(S.heat)}°F` : '');
    pitcher.taken = () => { S.steaming = false; b.left(b.job.left); };
    pitcher.drop = (zone) => {
      desk.gauge(null);
      if (zone?.name === 'wand') { pitcher.where = 'wand'; pitcher.home.at.set(...WAND); pitcher.home.yaw = 0.5; b.fly(pitcher, WAND, 0.5, 0.2, 0); b.left(on(WAND, -0.052, 0.05, 0.03), [0.55, 0.1, -0.83], [0.85, 0, 0.5], 0.3, [[0.4, 0.5, 0.3], [0.4, 0.5, 0.3], [0.45, 0.5, 0.3], [0.5, 0.5, 0.3]]); return true; }
      if (zone?.name === 'knock') { S.milk = 0; S.heat = 40; showMilk(); }
      pitcher.where = 'bench'; pitcher.home.at.set(...PITCH); pitcher.home.yaw = 0; return false;
    };
    const steam = b.put('syrup_cap', on(M, 0.325, 0.392, 0.205), 0, { easy: 0.026, hint: () => (S.steaming ? 'Shut the steam off' : 'Steam') });
    steam.press = () => { if (S.steaming) { S.steaming = false; sound.burst(0.1, 0.1, 5000, 1500, 'highpass'); return; } if (pitcher.where !== 'wand') { desk.note('Hold the pitcher under the steam wand first'); sound.burst(0.5, 0.18, 6000, 2600, 'highpass'); for (let i = 0; i < 6; i++) b.puff(on(M, 0.364, 0.11, 0.22), { size: 0.06, k: 0.2, rise: -0.05 }); return; } S.steaming = true; };
    b.every((dt) => {
      if (!S.steaming) return;
      if (S.milk > 1) S.heat = Math.min(205, S.heat + dt * 150 / (6 + S.milk));
      if ((S.hiss = (S.hiss || 0) - dt) < 0) { S.hiss = 0.05; sound.burst(0.07, 0.09, 4200 + S.heat * 12, 1900, 'highpass'); }
      if (Math.random() < dt * (S.heat > 120 ? 10 : 3)) b.puff(on(WAND, 0, 0.11, 0), { size: 0.045, k: 0.13 });
      S.whirl = 1; desk.gauge({ label: `Milk ${Math.round(S.heat)}°F`, from: (HOT[0] - 40) / 165, to: (HOT[1] - 40) / 165, value: (S.heat - 40) / 165, at: on(WAND, 0.1, 0.16, 0) });
      if (S.heat > 172 && !S.scald) { S.scald = true; desk.pop('Scalded!', WAND, '#ff8a7a'); }
    });
    b.every(() => { if (!S.steaming && S.whirl) { S.whirl = 0; b.tween(0.6, () => {}, () => { if (!S.steaming) desk.gauge(null); }); } });

    // ---- syrups and lids ----
    ['vanilla', 'caramel', 'mocha'].forEach((id, i) => {
      const at = [0.98 + i * 0.1, TOP, -0.82], bottle = b.put(`syrup_${id}`, at, 0, { hint: `${{ vanilla: 'Vanilla', caramel: 'Caramel', mocha: 'Dark chocolate' }[id]}: one pump` }), pump = b.set('pumphead', on(at, 0, 0.236, 0)), drip = new Stream(b, { vanilla: 0xe8c878, caramel: 0x9a4f12, mocha: 0x2a120a }[id], 0.003);
      bottle.press3 = [0, 0.298, 0]; bottle.palm = [0, -0.95, 0.1]; bottle.way = [-0.2, -0.75, -0.6];
      bottle.press = () => {
        if (!cup || cup.lid || cup.where === 'over') { desk.note(cup ? 'The lid is on' : 'Take a cup first'); return; }
        // the cup is brought under it, and back again
        const c = cup, from = c.at.clone(), under = V(at[0], TOP, at[2] + 0.075); c.live = false; b.fly(c, under, 0, 0.2, 0.03, 0, () => {
          b.tween(0.42, (k) => { pump.obj.position.y = at[1] + 0.236 - Math.sin(k * PI) * 0.03; if (k > 0.3) drip.run(V(at[0], at[1] + 0.27 - Math.sin(k * PI) * 0.03, at[2] + 0.061), c.fill.top(b).y); }, () => { c.pumps++; c.syrups[id] = (c.syrups[id] || 0) + 1; paint(); desk.pop(`${c.syrups[id]}`, on(at, 0, 0.3, 0.05)); b.fly(c, c.where === 'tray' || c.where === 'tap' ? V(0.86, TOP, -0.55) : from, 0, 0.2, 0.03); if (c.where !== 'bench') { c.where = 'bench'; c.home.at.set(0.86, TOP, -0.55); } c.live = true; sound.burst(0.06, 0.09, 700, 300); }); });
      };
    });
    const lids = b.put('cuplids', [0.95, TOP, -0.5], 0, { hint: 'Lids' });
    lids.take = () => {
      const lid = b.put('cuplid', [lids.at.x, TOP + 0.1, lids.at.z], 0, { take: true, lift: 0.17 });
      const cap = () => { if (!cup || cup.lid || cup.where === 'over' || cup.where === 'tray') return false; cup.lid = true; lid.live = false; const c = cup; b.fly(lid, V(c.at.x, c.at.y + c.high - 0.005, c.at.z), 0, 0.18, 0.01, 0, () => { c.obj.attach(lid.obj); sound.burst(0.04, 0.035, 1900, 900); }); c.cap = lid; if (c.size === 's') lid.obj.scale.setScalar(0.9); return true; };
      lid.drop = (zone, at) => { if (cup && Math.hypot(at.x - cup.at.x, at.z - cup.at.z) < 0.09 && cap()) return true; lid.remove(); return true; };
      lid.tap = () => { if (!cap()) lid.remove(); };
      b.grab(lid); return false;
    };
    const box = b.put('knockbox', KNOCK, 0, { hint: 'Knock box' }); box.press = () => desk.note('Drag the used portafilter here');

    // ---- what comes next ----
    S.need = () => (S.order.milk ? Math.max(3, OZ[S.order.size] * 0.8 - 2 - (S.order.syrup?.[1] || 0) * 0.3) : 0);
    b.next = () => {
      const o = S.order, c = cup;
      if (!o) return ['wait', ''];
      const wantShot = !c || c.shot < 0.5;
      if (wantShot && S.brewing) return ['stop', 'Press the button again to stop at 2 oz'];
      if (wantShot && S.filter === 'used') return ['knock', 'Take the portafilter out and knock the old coffee into the box'];
      if (wantShot && S.filter === 'empty' && filter.where !== 'fork') return ['fork', 'Drag the portafilter to the grinder on the left'];
      if (wantShot && filter.where === 'fork' && S.dose < 17) return ['grind', 'Hold the green button on the grinder: 18 grams'];
      if (wantShot && S.filter === 'ground' && filter.where !== 'mat') return ['mat', 'Take it to the tamping stand'];
      if (wantShot && S.filter === 'ground') return ['tamp', 'Drag the tamper onto the coffee, hold it down, let go at 30 lb'];
      if (wantShot && filter.where !== 'group') return ['lock', 'Lock the portafilter into the machine'];
      if (!c) return ['cup', `Take a ${SIZE[o.size].toLowerCase()} cup`];
      if (o.syrup && (c.syrups[o.syrup[0]] || 0) < o.syrup[1] && c.shot < 0.5) return ['syrup', `Press the ${o.syrup[0] === 'mocha' ? 'chocolate' : o.syrup[0]} pump: ${o.syrup[1]} times`];
      if (wantShot && c.where !== 'tray') return ['tray', 'Put the cup under the portafilter'];
      if (wantShot) return ['brew', 'Press the green button on the machine for the shot'];
      if (S.brewing) return ['stop', 'Press the button again to stop at 2 oz'];
      if (o.milk && c.milk < 2) {
        if (S.milk < S.need() - 0.4 && S.heat < 100) return ['fill', 'Hold the milk over the pitcher until it is in the green'];
        if (S.heat < HOT[0] && pitcher.where !== 'wand') return ['wand', 'Put the pitcher under the steam wand'];
        if (S.heat < HOT[0] && !S.steaming) return ['steam', 'Turn the steam on at the knob'];
        if (S.steaming) return ['shut', 'Shut it off at 150°F'];
      }
      if (o.milk && full() < 0.8 && S.milk > 0.2) return ['pour', 'Pour the milk into the cup'];
      if (o.water && full() < 0.8 && c.where !== 'tap') return ['tap', 'Put the cup under the hot water, in the middle'];
      if (o.water && full() < 0.8) return ['water', 'Hold the other green button for hot water'];
      if (!c.lid) return ['lid', 'Put a lid on it'];
      return ['serve', 'Hand it over the counter'];
    };

    // ---- the shift ----
    let line = null;
    const come = () => { const g = b.guest(null, [2.6 + Math.random(), -3.2]); g.go(1.25, -2.0, 0.2); g.clip = pick(['waiting', 'phone', 'look_around']); return g; };
    line = come();
    yield* b.shift(function* (round) {
      const guest = line; line = round + 1 < b.score.of ? come() : null;
      const kind = !round ? MENU[0] : pick(MENU), size = pick([...kind.sizes]), name = pick(NAMES), par = 62 + (kind.milk ? 26 : 0) + (kind.syrup ? 8 : 0);
      guest.clip = null; yield guest.go(0.34, -1.5, 0);
      guest.call(`${pick(['Hi, can I get a', 'Hey, a', 'Morning! A', 'Could I have a'])} ${kind.name === 'double espresso' ? '' : `${SIZE[size].toLowerCase()} `}${kind.name}${pick([', please', '?', ' to go'])}${''}`, 3.4);
      guest.clip = 'waiting'; S.guest = guest; S.order = { ...kind, size, name, asked: b.time }; S.served = null; S.spilt = S.scald = false; S.shot = S.drawn = 0;
      const rows = () => { const o = S.order, c = cup; return [[`${SIZE[size]} cup`, !!c && c.size === size], ...(o.syrup ? [[`${o.syrup[1]} pumps ${o.syrup[0]}`, (c?.syrups[o.syrup[0]] || 0) === o.syrup[1]]] : []), ['2 oz espresso', (c?.shot || 0) > 1.7], ...(o.milk ? [['Milk at 150°F', (c?.milk || 0) > 2]] : []), ...(o.water ? [['Hot water', (c?.water || 0) > 2]] : []), ['Lid', !!c?.lid]]; };
      let beat = 0;
      yield () => {
        if (S.served) return true;
        if ((beat -= 1 / 60) < 0) { beat = 0.3; desk.ticket('now', { title: `${name}: ${kind.name}`, lines: rows(), left: Math.max(0, 1 - (b.time - S.order.asked) / par) }); }
        const [, words] = b.next(); desk.goal(round < 2 ? words : ''); return false;
      };
      desk.goal(''); desk.ticket('now', null);
      const c = S.served, o = S.order, [dose, press] = S.kept || [0, 0], notes = [];
      let good = 1; const off = (k, words) => { good -= k; notes.push(words); };
      if (c.size !== size) off(0.25, 'wrong size');
      if (c.shot < 0.5) off(0.5, 'no coffee in it'); else { if (Math.abs(c.shot - 2) > 0.35) off(0.12, c.shot < 2 ? 'weak' : 'bitter'); if (Math.abs(dose - 18) > 1.6) off(0.08, dose < 18 ? 'thin' : 'harsh'); if (press < 22 || press > 40) off(0.06, 'uneven'); }
      for (const id of ['vanilla', 'caramel', 'mocha']) { const want = o.syrup?.[0] === id ? o.syrup[1] : 0, got = c.syrups[id] || 0; if (want !== got) off(Math.min(0.3, 0.1 * Math.abs(want - got)), want > got ? 'not sweet enough' : 'too sweet'); }
      if (o.milk && c.milk < 2) off(0.35, 'where’s the milk?'); else if (o.milk) { if (c.heat < HOT[0] - 6) off(0.15, 'lukewarm'); if (c.heat > 166) off(0.18, 'burnt milk'); } else if (c.milk > 1) off(0.25, 'I didn’t want milk');
      if (o.water && c.water < 2) off(0.3, 'too strong');
      if (o.milk || o.water) { const k = c.shot + c.water + c.milk; if (k < OZ[c.size] * 0.62) off(0.12, 'half empty'); }
      if (S.spilt) off(0.08, 'sticky'); if (!c.lid) off(0.08, 'no lid?');
      good = clamp(good - clamp((b.time - o.asked - par) / par, 0, 0.6) * 0.4, 0, 1);
      S.order = null; S.guest = null; cup = null; S.milk = 0; S.heat = 40; S.steaming = false;
      if (pitcher.where === 'wand') { pitcher.where = 'bench'; pitcher.home.at.set(...PITCH); b.fly(pitcher, PITCH, 0, 0.3, 0.05); b.left(b.job.left); } showMilk();
      yield 0.35;
      const item = b.give(c); if (c.cap) b.things.delete(c.cap);
      guest.onGone = () => { c.art.material.dispose(); c.art.geometry.dispose(); c.fill.material.dispose(); c.fill.mesh.geometry.dispose(); c.stream?.stop(); };
      yield guest.do(function* (a) { yield a.take('R', item, { seconds: 0.5 }); yield a.carry('R', [0.24, 0.36, -0.02], 0.45); });
      guest.call(good > 0.88 ? pick(['Perfect. Thank you!', 'Oh, that’s good.', 'You’re a star.']) : good > 0.6 ? `Thanks… ${notes[0] || 'took a while'}.` : `Ugh, ${notes[0] || 'finally'}.`);
      desk.pop(good > 0.9 ? 'Perfect' : good > 0.7 ? 'Good' : notes[0] || 'Slow', [PICKUP[0], 1.25, PICKUP[2]], good > 0.7 ? '#6fe08a' : '#ff8a7a');
      guest.clip = null; guest.go(-1.6, -3.4); guest.go(-2.2, -6);
      guest.do(function* () { b.tween(0.01, () => {}, () => guest.remove()); yield 0.1; });
      return { good, tip: good > 0.85 ? 1 + Math.floor(Math.random() * 3) : 0 };
    }, (i, n) => `Customer ${i + 1} of ${n}`);
  },
};
