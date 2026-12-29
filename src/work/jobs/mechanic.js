// In the garage: a car on the lift, its wheel off, a new tyre or new brake pads
// put on, and every nut done up to the figure on the card, across and not round.
import * as THREE from 'three';
import { WHEEL, stud } from '../kit-garage.js';

const PI = Math.PI, V = (...a) => new THREE.Vector3(...a), pick = (list) => list[Math.floor(Math.random() * list.length)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HY = 1.13, HZ = -0.66, WALL = HZ + 0.06, CART = [0.86, 0, -0.42], TOP = 0.92, NEW = [-0.92, 0.855, -0.5], FLOOR = [-0.5, WHEEL.r, 0.02], BIN = [-0.42, 0, -0.32], CAP = [0.112, HY + 0.045, HZ + 0.018], HOOK = [0.06, HY + 0.29, HZ - 0.1], CARS = ['saloon', 'hatchback', 'compact SUV', 'estate', 'muscle car', 'executive saloon'];
const TRAY = [0.72, TOP, -0.34], GUN = [1.04, TOP + 0.222, -0.6], BAR = [0.66, TOP + 0.02, -0.57], BOX = [1.0, TOP, -0.32];

export default {
  id: 'mechanic', title: 'Mechanic', unit: 'Cars', room: 'work_garage', rounds: 3, top: TOP, pay: 140, roam: [0.42, 0.5], minutes: 150, left: null,
  eye: [0.02, 1.56, 0.22], look: [0.06, 1.12, -0.6], off: [0.05, -0.1, 0.34], fov: 68, tip: 0.24, pan: 0.24, area: { x: [-1.25, 1.2], y: [0.2, 1.75], z: [-0.62, -0.24] }, reach: 'far',
  *play(b) {
    const { desk, sound } = b, S = (b.shop = { nuts: [], on: null });
    b.wall = WALL; b.set('toolcart', CART); b.set('nuttray', TRAY); b.set('wheelstand', [NEW[0], 0, NEW[2]]);
    // over the cart the mouse works on its top, everywhere else on the side of the car
    b.every(() => {
      if (S.job === 'brakes') { const bare = !S.wheel; S.cap.live = bare; if (S.old) S.old.live = bare && !S.old.gone; for (const n of S.nuts) if (n.bolt) n.live = bare; }
      if (!b.ray) return; const { o, d } = b.ray, k = (TOP + 0.03 - o.y) / Math.min(-0.05, d.y), x = o.x + d.x * k, z = o.z + d.z * k, over = d.y < -0.05 && x > 0.52 && x < 1.24 && z > -0.72 && z < -0.12; b.wall = over ? null : WALL; });

    // ---- the tools ----
    const gun = b.put('impactwrench', GUN, 0.5, { tool: true, tip: [0, 0, -0.004], carryYaw: 0, carryTilt: 0, lift: 0.1, hint: 'Impact wrench' });
    const bar = b.put('torquewrench', BAR, 0, { tool: true, tip: [0, 0, -0.004], carryYaw: 0, carryTilt: 0, lift: 0.08, hint: 'Torque wrench', tilt: 0 });
    gun.take = bar.take = true;
    const mouth = (n) => V(n.at.x, n.at.y, n.at.z + (n.bolt ? 0.008 : 0.02));
    for (const t of [gun, bar]) t.keep = (to) => { const n = S.on; if (n && b.cur.down) to.copy(mouth(n)); else if (b.hover?.nut && b.wall != null) to.copy(mouth(b.hover)).z += 0.035; else if (b.wall != null) to.z = WALL + 0.09; };
    let rattle = 0;
    gun.moved = (dt) => {
      const n = S.on; if (!n || !b.cur.down) { S.on = null; gun.carryRoll = 0; return; }
      if (b.tipAt().distanceTo(mouth(n)) > 0.02) return;
      n.undone += dt * (n.bolt ? 2.4 : 1.7); gun.carryRoll = Math.sin(b.time * 170) * 0.012; n.obj.rotation.z += dt * 26 * n.undone; n.obj.position.z += dt * 0.02;
      if ((rattle -= dt) < 0) { rattle = 0.055; sound.burst(0.03, 0.16, 1500, 420); }
      if (n.undone >= 1) { S.on = null; n.on = false; n.tight = 0; n.easy = 0.003; const k = S.nuts.indexOf(n), a = k * 0.9, r = k ? 0.043 : 0, at = n.bolt ? [0.87 + n.slot * 0.055, TOP + 0.013, -0.43] : [TRAY[0] + Math.cos(a) * r, TOP + 0.017, TRAY[2] + Math.sin(a) * r]; n.home = { at: V(...at), yaw: n.bolt ? 0.7 : 0, tilt: n.bolt ? 0 : -PI / 2 }; b.fly(n, at, n.home.yaw, 0.42, 0.16, n.home.tilt, () => sound.tone(2300, 0.04, 0.06)); }
    };
    bar.moved = () => {
      const n = S.on; if (!n || !b.cur.down) { if (n) finish(n); S.on = null; bar.carryRoll = 0; desk.gauge(null); return; }
      const far = clamp((S.from - b.cur.y / innerHeight) * -3.1, 0, 1.15); if (far > S.most) { const more = far - S.most; S.most = far; n.tight += more * (n.bolt ? 46 : 118); n.obj.rotation.z -= more * 0.5; if (Math.random() < 0.3) sound.burst(0.012, 0.03, 2600, 1400, 'highpass'); if (!n.clicked && n.tight >= n.want) { n.clicked = true; sound.burst(0.03, 0.35, 3400, 1800, 'highpass'); desk.pop('Click', mouth(n), '#ffd75e'); } }
      bar.carryRoll = -far; desk.gauge({ label: `${Math.round(n.tight * 0.7376)} lb-ft`, from: 1 / 1.5, to: 1.14 / 1.5, value: n.tight / n.want / 1.5, at: mouth(n).add(V(-0.1, 0.13, 0)) });
    };
    const finish = (n) => { const k = n.tight / n.want; if (k < 1) { if (k > 0.35) desk.note('Not there yet: pull until it clicks'); return; } if (n.done) return; n.done = true; const over = k > 1.14; if (over) { S.good -= 0.05; desk.pop('Too tight', mouth(n), '#ff8a7a'); } else desk.pop('✓', mouth(n), '#6fe08a'); if (!n.bolt) { const i = n.slot, last = S.last; if (last != null && [1, 4].includes((i - last + 5) % 5) && S.order.length < 4) { S.good -= 0.03; desk.note('Across, not round: it pulls the wheel up flat'); } S.last = i; S.order.push(i); } };

    // ---- nuts and bolts ----
    const place = (n) => (n.bolt ? V(CAP[0] + 0.004, CAP[1] + (n.slot ? -1 : 1) * 0.076, CAP[2] + 0.0365) : V(stud(n.slot)[0], HY + stud(n.slot)[1], HZ + (S.wheel?.up ? WHEEL.seat - 0.002 : 0.03)));
    const nut = (slot, bolt) => {
      const n = b.put(bolt ? 'capbolt' : 'lugnut', [0, 0, 0], 0, { nut: true, bolt, slot, on: true, undone: 0, tight: 999, want: bolt ? 47 : 120, done: true, easy: 0.012, first: 0.35, carryTilt: 0, carryYaw: 0 });
      n.home = { at: place(n), yaw: 0, tilt: 0 }; n.obj.position.copy(n.home.at); n.obj.rotation.z = slot * 1.1; S.nuts.push(n);
      n.use = (tool) => { if (!n.on) return; if (tool === gun) { if (n.fresh) { desk.note('Do these up with the torque wrench'); return; } n.undone = 0; S.on = n; } else if (n.fresh && !n.done) { S.on = n; S.from = b.cur.y / innerHeight; S.most = 0; } else desk.note(n.fresh ? 'That one is done' : 'That is for doing them up'); };
      n.take = () => { if (n.on) { desk.note(n.fresh ? 'Now the torque wrench' : 'It wants the impact wrench'); return false; } return true; };
      n.keep = (to) => { if (b.wall != null) { const s = free(to, n); to.z = WALL + 0.05; if (s) { to.x = s.x; to.y = s.y; to.z = s.z + 0.012; } } };
      n.drop = (zone, at) => {
        const s = b.wall != null && free(at, n); if (!s) return false;
        n.slot = s.slot; n.on = true; n.easy = 0.012; n.fresh = true; n.done = n.clicked = false; n.tight = 0; const to = place(n); n.home = { at: to, yaw: 0, tilt: 0 }; const from = at.clone(); let spun = 0;
        b.tween(0.55, (k) => { n.obj.position.lerpVectors(from, to, k); n.obj.rotation.set(0, 0, -k * 15); if (k * 6 > spun) { spun++; sound.burst(0.015, 0.03, 2200, 900, 'highpass'); } }, () => { n.tight = 9; }); return true;
      };
      return n;
    };
    // the nearest stud with nothing on it
    const free = (at, n) => { let best = null, least = n.bolt ? 0.1 : 0.075; if (n.bolt ? !S.cap?.up : !S.wheel?.up) return null; for (let i = 0; i < (n.bolt ? 2 : 5); i++) { if (S.nuts.some((q) => q !== n && q.bolt === n.bolt && q.on && q.slot === i)) continue; const p = place({ bolt: n.bolt, slot: i }), far = Math.hypot(p.x - at.x, p.y - at.y); if (far < least) { least = far; best = p; best.slot = i; } } return best; };

    // ---- the wheel, held by both hands ----
    const both = (t, half) => { t.taken = () => b.left(() => [t.at.x - half, t.at.y + 0.02, t.at.z], [0.18, 0, -0.98], [1, 0, 0], 0.2, [[0.3, 0.4, 0.2], [0.3, 0.4, 0.2], [0.3, 0.4, 0.2], [0.3, 0.4, 0.2]]); };
    const wheel = (kind, at, up) => {
      const t = b.put(kind, at, 0, { heavy: true, easy: 0, carryTilt: 0, carryYaw: 0, wheel: kind, up, hint: kind === 'wheel_new' ? 'New tyre' : 'Wheel' }); both(t, WHEEL.r);
      t.take = () => { if (t.up && S.nuts.some((n) => !n.bolt && n.on)) { desk.note('The nuts first'); return false; } if (!t.up && t !== S.fit) { desk.note('That one is scrap'); return false; } if (!t.up && S.job === 'brakes' && !S.ready()) { desk.note('Finish the brakes first'); return false; } if (t.up) sound.burst(0.2, 0.2, 260, 90); t.up = false; if (S.wheel === t) S.wheel = null; return true; };
      t.keep = (to) => { b.wall = WALL; const far = Math.hypot(to.x, to.y - HY); to.z = HZ + 0.25; if (far < 0.13) { to.x *= 0.15; to.y = HY + (to.y - HY) * 0.15; to.z = HZ + 0.05; } };
      t.drop = (zone, p) => {
        b.left(null); const hub = Math.hypot(p.x, p.y - HY) < 0.15;
        if (hub && t === S.fit) { t.up = true; S.wheel = t; t.home = { at: V(0, HY, HZ), yaw: 0, tilt: 0 }; b.fly(t, t.home.at, 0, 0.16, 0, 0, () => { sound.burst(0.14, 0.4, 240, 80); }); return true; }
        const to = t === S.fit ? NEW : FLOOR; t.home = { at: V(...to), yaw: 0, tilt: to === FLOOR ? -0.12 : 0 }; b.fly(t, to, 0, 0.45, 0.02, t.home.tilt, () => { sound.burst(0.2, 0.35, 170, 60); }); return true;
      };
      return t;
    };

    // ---- what is to be done next ----
    b.next = () => {
      const lug = S.nuts.filter((n) => !n.bolt), cap = S.nuts.filter((n) => n.bolt), off = (list) => list.find((n) => n.on && !n.fresh), loose = (list) => list.find((n) => !n.on), slack = (list) => { const left = list.filter((n) => n.on && n.fresh && !n.done); return left.find((n) => S.last == null || [2, 3].includes((n.slot - S.last + 5) % 5)) || left[0]; };
      if (!S.job || S.finished) return ['wait', ''];
      if (off(lug)) return ['undo', S.gunned ? 'Hold it on each nut until it spins off' : 'Take the impact wrench and undo the five nuts', off(lug)];
      if (S.wheel && S.wheel !== S.fit || S.job === 'brakes' && S.wheel && !S.ready()) return ['off', 'Pull the wheel off and set it down', S.wheel];
      if (S.job === 'brakes' && !S.ready()) {
        if (off(cap)) return ['undo', 'Undo the two bolts on the caliper', off(cap)]; if (S.cap.up && !S.pads?.fresh) return ['capoff', 'Lift the caliper away', S.cap]; if (S.old && !S.old.gone) return ['padsout', 'Worn pads out and into the scrap bin', S.old]; if (!S.pads) return ['padsin', 'New pads out of the box and into the bracket', S.box];
        if (!S.cap.up) return ['capon', 'Caliper back over the pads', S.cap]; if (loose(cap)) return ['thread', 'Put its two bolts back', loose(cap)]; if (slack(cap)) return ['tighten', 'Torque wrench: pull down until it clicks', slack(cap)];
      }
      if (!S.wheel) return ['on', S.job === 'tyre' ? 'New wheel up onto the studs' : 'Wheel back onto the studs', S.fit]; if (loose(lug)) return ['thread', 'Start each nut by hand', loose(lug)]; if (slack(lug)) return ['tighten', 'Torque wrench: across, not round. Pull down until it clicks', slack(lug)]; return ['wait', ''];
    };

    // ---- the car goes up ----
    const bring = (kind) => {
      const rig = b.game.car(kind); b.game.works?.split?.(rig); const w = rig.t.wheels[0], outer = rig.t.halfW, g = rig.group; g.rotation.y = -PI / 2; rig.shade.visible = false; const holder = new THREE.Group(); holder.add(g); b.root.add(holder);
      const zc = w.x; g.position.set(w.z, HY - w.y, HZ - zc); rig.pivots[0].visible = false; void outer;
      // its own small caliper is folded away: the real one is put there
      for (const m of Object.values(rig.meshes)) { if (m.userData.part !== 'detail') continue; m.geometry = m.geometry.clone(); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) > zc - 0.02 && p.getX(i) < zc + 0.11 && Math.hypot(p.getY(i) - w.y, p.getZ(i) - w.z) < w.y * 0.8) p.setX(i, zc - 0.05); p.needsUpdate = true; S.cut = m.geometry; }
      return { rig, holder, low: HY - w.y };
    };
    b.on ||= null;

    yield* b.shift(function* (round) {
      const job = (S.job = ['tyre', 'brakes', 'tyre'][round % 3]), car = bring(S.kinds?.[round] || pick(CARS)); Object.assign(S, { nuts: [], good: 1, order: [], last: null, wheel: null, cap: null, pads: null, old: null, box: null, finished: false, gunned: false });
      const lift = b.set('carlift', [car.rig.t.wheels[0].z - 0.1, 0, HZ - car.rig.t.wheels[0].x]); lift.obj.rotation.y = PI / 2; lift.obj.position.x = 1.5; lift.live = false;
      const disc = b.set('brakedisc', [0, HY, HZ]); S.cap = b.put('caliper', CAP, 0, { up: true, first: 0.1, easy: 0, carryTilt: 0, carryYaw: 0, hint: 'Caliper' });
      S.wheel = wheel('wheel_old', [0, HY, HZ], true); S.fit = job === 'tyre' ? wheel('wheel_new', NEW, false) : S.wheel; for (let i = 0; i < 5; i++) nut(i, false);
      const moving = [car.holder, lift.obj, disc.obj, S.cap.obj, S.wheel.obj, ...S.nuts.map((n) => n.obj)];
      if (job === 'brakes') {
        for (let i = 0; i < 2; i++) { const n = nut(i, true); moving.push(n.obj); }
        S.old = b.put('pads_old', [CAP[0], CAP[1], HZ - 0.0], 0, { first: 0.05, carryTilt: 0, carryYaw: 0, hint: 'Worn pads' }); moving.push(S.old.obj); S.box = b.put('padbox', BOX, 0.2, { hint: 'New pads' }); S.bin = b.set('scrapbin', BIN);
        S.old.take = () => !S.cap.up || (desk.note('They are behind the caliper'), false); S.old.keep = (to) => { to.z = WALL + 0.1; b.wall = WALL; }; S.old.drop = (zone, p) => { if (Math.abs(p.x - BIN[0]) < 0.26 && p.y < 0.95) { const t = S.old; b.fly(t, [BIN[0], 0.2, BIN[2]], 0.4, 0.3, 0.05, 0.6, () => { sound.burst(0.16, 0.3, 900, 200); t.remove(); }); return true; } return false; };
        S.box.take = () => { if (S.pads) return false; const t = b.put('pads_new', [BOX[0], TOP + 0.1, BOX[2]], 0, { first: 0.05, carryTilt: 0, carryYaw: 0 }); t.keep = (to) => { if (b.wall != null) to.z = WALL + 0.06; }; t.drop = (zone, p) => { if (Math.hypot(p.x - CAP[0], p.y - CAP[1]) < 0.16 && S.old.gone && !S.cap.up) { t.home = { at: V(CAP[0], CAP[1], HZ), yaw: 0, tilt: 0 }; t.live = false; t.fresh = true; b.fly(t, t.home.at, 0, 0.16, 0, 0, () => { sound.burst(0.06, 0.2, 1200, 400); S.pads = t; }); } else { b.fly(t, [BOX[0], TOP + 0.05, BOX[2]], 0, 0.25, 0.05, 0, () => t.remove()); } return true; }; b.grab(t); return false; };
        const cap = S.cap; cap.take = () => { if (S.nuts.some((n) => n.bolt && n.on)) { desk.note(S.pads ? 'It is bolted on' : 'Its two bolts first'); return false; } cap.up = false; return true; };
        cap.keep = (to) => { b.wall = WALL; to.z = HZ + 0.1; if (Math.hypot(to.x - CAP[0], to.y - CAP[1]) < 0.07) { to.set(CAP[0], CAP[1], CAP[2] + 0.02); } };
        cap.drop = (zone, p) => { const back = S.pads && Math.hypot(p.x - CAP[0], p.y - CAP[1]) < 0.13; cap.up = !!back; cap.home = { at: V(...(back ? CAP : HOOK)), yaw: 0, tilt: 0 }; b.fly(cap, cap.home.at, back ? 0 : 0.2, 0.25, 0.02, back ? 0 : 0.15, () => sound.burst(0.06, 0.25, 700, 200)); return true; };
      } else { S.cap.live = false; S.bin = null; }
      S.ready = () => S.job !== 'brakes' || !!S.pads && S.cap.up && S.nuts.filter((n) => n.bolt).every((n) => n.on && n.done && n.fresh);
      // up it comes
      const rise = moving.map((o) => o.position.y), others = moving.filter((o) => o !== lift.obj); b.root.updateMatrixWorld(true); let up = false; S.finished = true; sound.burst(1.6, 0.12, 120, 60); b.tween(1.7, (k) => { const e = k * k * (3 - 2 * k); for (const o of others) o.position.y = rise[moving.indexOf(o)] - (1 - e) * 0.72; }, () => { up = true; }); yield () => up; S.finished = false;
      const asked = b.time, par = job === 'tyre' ? 85 : 135, name = car.rig.t.id; let beat = 0; void name;
      const lines = () => { const lug = S.nuts.filter((n) => !n.bolt), list = [['Front left wheel off', !S.wheel || S.wheel.up && S.touched]]; if (job === 'brakes') list.push(['New brake pads', !!S.pads], ['Caliper bolts 35 lb-ft', S.ready()]); else list.push(['Fit the new tyre', S.wheel === S.fit]); list.push(['Five nuts, 89 lb-ft', lug.every((n) => n.on && n.done && n.fresh)]); return list; };
      yield () => { if ((beat -= 1 / 60) <= 0) { beat = 0.3; if (!S.wheel) S.touched = true; if (b.hand.tool === gun) S.gunned = true; desk.ticket('now', { title: job === 'tyre' ? 'Puncture' : 'Brakes squeal', lines: lines(), left: clamp(1 - (b.time - asked) / par, 0, 1) }); desk.goal(round < 2 ? b.next()[1] : ''); } return S.ready() && S.wheel === S.fit && S.nuts.every((n) => n.on && n.done && n.fresh) && !S.on; };
      S.touched = false; S.finished = true; desk.goal(''); b.stowTool(); let down = false; const now = moving.concat(S.fit.obj, S.pads ? [S.pads.obj] : []).filter((o, i, all) => o.parent && o !== lift.obj && all.indexOf(o) === i && (o !== moving[4] || S.wheel === S.fit)), from = now.map((o) => o.position.y);
      const good = clamp(S.good - clamp((b.time - asked - par) / par, 0, 0.8) * 0.3, 0, 1); desk.pop(good > 0.9 ? 'Good as new' : good > 0.7 ? 'Roadworthy' : 'It will hold', [0, HY + 0.42, WALL], good > 0.7 ? '#6fe08a' : '#ff8a7a'); yield 0.8;
      sound.burst(1.4, 0.1, 110, 60); b.tween(1.5, (k) => { const e = k * k * (3 - 2 * k); now.forEach((o, i) => { o.position.y = from[i] - e * 0.72; }); }, () => { down = true; }); yield () => down; yield 0.3;
      desk.ticket('now', null); desk.gauge(null); for (const t of [...b.things]) if (t.wheel || t.nut || ['caliper', 'brakedisc', 'pads_new', 'pads_old', 'padbox', 'scrapbin', 'carlift'].includes(t.item.kind)) t.remove(); car.holder.removeFromParent(); S.cut?.dispose(); S.job = null; yield 0.4;
      return { good, tip: good > 0.92 ? pick([0, 5, 10]) : 0 };
    }, (i, n) => `Car ${i + 1} of ${n}`);
  },
};
