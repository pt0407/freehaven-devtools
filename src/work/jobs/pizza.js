// The pizza counter: a ball of dough is stretched by hand to the ring on the
// board, sauced from the ladle, strewn, slid into the oven on the peel, cut and
// boxed.
import * as THREE from 'three';
import { Item } from '../../acts/items.js';
import { Pie } from '../pie.js';

const PI = Math.PI, TOP = 0.92, V = (...a) => new THREE.Vector3(...a), pick = (list) => list[Math.floor(Math.random() * list.length)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const BOARD = [0, TOP, -0.52], OVEN = [-0.94, TOP, -0.68], STONE = [-0.94, TOP + 0.124, -0.62], BOX = [0.86, TOP, -0.54];
const NAMES = { shreds: 'Mozzarella', pepperoni: 'Pepperoni', mushrooms: 'Mushrooms', peppers: 'Green pepper', olives: 'Olives', basil: 'Basil' };
const MENU = [['Pepperoni', ['pepperoni']], ['Margherita', ['basil']], ['Garden', ['mushrooms', 'peppers', 'olives']], ['Funghi', ['mushrooms', 'basil']], ['The Works', ['pepperoni', 'mushrooms', 'peppers']], ['Corner Special', ['pepperoni', 'olives']]];

export default {
  id: 'pizza', title: 'Pizza maker', unit: 'Pizzas', room: 'work_pizza', rounds: 3, top: TOP, pay: 98, roam: [0.62, 0.66], minutes: 150,
  eye: [0, 1.67, 0.02], look: [0, 1.22, -0.86], fov: 70, tip: 0.26, pan: 0.17, area: { x: [-1.2, 1.2], z: [-0.98, -0.27] }, left: [-0.27, TOP + 0.03, -0.3],
  *play(b) {
    const { desk, sound } = b, S = (b.pizza = {});
    b.set('pizzacounter', [0, 0, 0]); b.set('deckoven', OVEN); b.set('floured', BOARD); b.set('coldrail', [0.12, TOP + 0.03, -0.87]); b.set('boxpile', [1.0, TOP, -0.5], 0.06).obj.visible = false;
    // the oven glows inside
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.19), new THREE.MeshBasicMaterial({ color: 0xff7a2a })); glow.position.set(OVEN[0], TOP + 0.2, OVEN[2] - 0.32); b.root.add(glow);
    b.every(() => glow.material.color.setRGB(1.9 + Math.sin(b.time * 3) * 0.12, 0.55, 0.14));
    b.heightAt = (p) => { const { held } = b; if (p.x < -0.5) return held === S.pie ? STONE[1] - 0.002 : TOP + 0.1; if (held === S.pie && p.x > 0.62) return TOP + 0.03; if (Math.hypot(p.x - BOARD[0], p.z - BOARD[2]) < 0.24) return TOP + 0.02 + (held && held !== S.pie ? 0.012 : 0); return TOP; };
    b.zone('board', BOARD, [0.24, 0.2]); b.zone('oven', STONE, [0.42, 0.34]); b.zone('box', BOX, [0.2, 0.22]); b.zone('over', [0.3, TOP, -0.92], [0.5, 0.1]);

    const here = (p = b.point) => [p.x - BOARD[0], p.z - BOARD[2]];
    const laid = () => S.pie && S.pie.where === 'board' && !S.pie.flight;
    let fresh = 0;
    b.every((dt) => { if (S.pie?.item.stale && (fresh -= dt) < 0) { fresh = 0.07; S.pie.item.draw(); } });

    // ---- dough: pushed out from the middle ----
    const balls = b.put('doughballs', [0.45, TOP, -0.44], 0, { hint: 'A ball of dough' });
    balls.take = () => {
      if (S.pie) { desk.note('There is one on the go'); return false; }
      const pie = new Pie(), t = b.put(pie, [balls.at.x, TOP + 0.06, balls.at.z], 0, { take: true, lift: 0.04 });
      t.grip = { on: [0, 0.03, 0], thumb: [-1, 0, 0], fingers: [0, -0.6, -0.8], r: 0.03, along: 0.09, over: [0.6, 0.5] }; pie.grips = { main: t.grip }; t.box.setFromCenterAndSize(V(0, 0.02, 0), V(0.11, 0.045, 0.11));
      t.drop = (zone) => { if (zone?.name !== 'board') { t.remove(); return true; } set(t); return true; }; t.tap = () => set(t);
      b.grab(t); return false;
    };
    const set = (t) => { S.pie = t; t.where = 'board'; t.take = false; t.tap = null; t.home.at.set(BOARD[0], TOP + 0.0205, BOARD[2]); b.fly(t, t.home.at, 0, 0.16, 0.02, 0, () => sound.burst(0.09, 0.09, 320, 110)); knead(t); };
    const knead = (t) => {
      t.box.setFromCenterAndSize(V(0, 0.01, 0), V(0.37, 0.03, 0.37)); t.easy = 0; t.whole = [[0.12, 0.14, 0.1], [0.12, 0.14, 0.1], [0.14, 0.16, 0.1], [0.16, 0.18, 0.12]]; t.way = [-0.3, -0.28, -0.9]; t.palm = [0, -1, 0.2];
      t.touch = () => { const [x, z] = here(), k = Math.min(1, 0.19 / Math.max(0.001, Math.hypot(x, z))); return V(BOARD[0] + x * k, TOP + 0.05, BOARD[2] + z * k); };
      t.hint = () => (t.item.sauced ? '' : 'Press and push it out to the ring');
      t.hold = (dt) => { if (t.item.sauced) return; const [x, z] = here(); const by = t.item.push(x, z, dt); if (by > 0.0004 && Math.random() < dt * 9) sound.burst(0.05, 0.12, 260, 120); desk.gauge({ label: `Dough ${Math.round(t.item.mean / 0.0254 * 2)}″`, from: 12.2 / 15, to: 13.7 / 15, value: t.item.mean / 0.0254 * 2 / 15, at: [BOARD[0] + 0.2, TOP + 0.12, BOARD[2]] }); };
      t.let = () => desk.gauge(null);
    };

    // ---- sauce ----
    const POT = [-0.37, TOP, -0.6]; b.set('saucepot', [POT[0], TOP, POT[2]]);
    const ladle = b.put('ladle', [POT[0], TOP + 0.075, POT[2]], 2.5, { take: true, hint: 'Ladle', lift: 0.012 }), full = new Item('ladleful').object; ladle.obj.add(full); full.visible = false;
    ladle.got = () => { ladle.full = 1; full.visible = true; full.scale.set(1, 1, 1); };
    ladle.moved = (dt, at) => { if (!laid() || ladle.full <= 0) return; const [x, z] = here(at); if (S.pie.item.mean < 0.12) { if (Math.hypot(x, z) < 0.12) desk.note('Stretch the dough first'); return; } if (S.pie.item.baked) return; if (ladle.last && Math.hypot(x - ladle.last[0], z - ladle.last[1]) < 0.007) return; if (S.pie.item.ladle(x, z)) { S.pie.item.sauced = true; ladle.full -= 0.0048; full.scale.set(0.4 + ladle.full * 0.6, 1, 0.4 + ladle.full * 0.6); full.visible = ladle.full > 0.02; if (Math.random() < 0.2) sound.burst(0.03, 0.06, 500, 200); } ladle.last = [x, z]; };
    ladle.saying = () => (laid() ? `Sauce ${Math.round(S.pie.item.cover('sauce') * 100)}%` : ''); ladle.drop = () => { ladle.full = 0; full.visible = false; return false; };

    // ---- what goes on ----
    ['shreds', 'pepperoni', 'mushrooms', 'peppers', 'olives', 'basil'].forEach((kind, i) => {
      const at = [0.12 - 0.415 + i * 0.166, TOP + 0.036, -0.87], bin = b.put(`bin_${kind}`, at, 0, { hint: NAMES[kind] }); bin.obj.rotation.x = 0.12;
      bin.take = () => {
        const t = b.put(`lot_${kind}`, [at[0], TOP + 0.07, at[2] + 0.02], 0, { take: true, lift: 0.05 }); t.left = kind === 'shreds' ? 26 : 10;
        t.moved = (dt, p) => {
          if (!laid() || t.left <= 0) return; const [x, z] = here(p); if (Math.hypot(x, z) > 0.16) return;
          if (!S.pie.item.sauced || S.pie.item.baked) { desk.note(S.pie.item.baked ? 'It is baked already' : 'Sauce first'); return; }
          if (t.last && Math.hypot(x - t.last[0], z - t.last[1]) < (kind === 'shreds' ? 0.02 : 0.038)) return;
          if (kind === 'shreds' ? S.pie.item.shake(x, z) : S.pie.item.lay(kind, x + (Math.random() - 0.5) * 0.01, z + (Math.random() - 0.5) * 0.01)) { t.left--; t.last = [x, z]; t.obj.scale.setScalar(0.55 + 0.45 * t.left / (kind === 'shreds' ? 26 : 10)); sound.burst(0.02, 0.04, 1800, 900); }
          if (t.left <= 0) t.obj.visible = false;
        };
        t.saying = () => (t.left <= 0 ? 'Take some more' : laid() ? (kind === 'shreds' ? `Cheese ${Math.round(S.pie.item.cover('shreds') * 100)}%` : `${NAMES[kind]}: ${S.pie.item.on[kind] || 0}`) : NAMES[kind]);
        t.drop = () => { t.remove(); return true; };
        b.grab(t); return false;
      };
    });

    // ---- into the oven and out ----
    const peel = new Item('peel').object;
    const liftable = (t) => {
      t.hold = null; t.touch = null; t.take = true; t.grip = { ...new Item('peel').grips.main }; t.item.grips = { main: t.grip }; t.easy = 0.005; t.lift = 0.02; t.heavy = true;
      t.hint = () => (t.where === 'oven' ? (t.item.baked < 0.8 ? 'Baking' : t.item.baked < 1.3 ? 'Golden: take it out' : 'Burning!') : t.item.baked ? (S.pie.item.cuts.length < 4 ? 'Cut it, or box it' : 'Into the box') : 'Slide the peel under it, and into the oven');
      t.taken = () => { t.obj.add(peel); peel.visible = true; desk.gauge(null); };
      t.drop = (zone) => {
        const go = (where, at) => { t.where = where; t.home.at.set(...at); b.fly(t, at, 0, 0.24, 0.01, 0, () => { peel.removeFromParent(); }); sound.burst(0.12, 0.08, 1400, 500); return true; };
        if (zone?.name === 'oven') return go('oven', STONE);
        if (zone?.name === 'box' && S.box && t.item.baked > 0.3) { go('box', [BOX[0], TOP + 0.004, BOX[2]]); t.live = false; return true; }
        if (zone?.name === 'box') desk.note('It has to be baked first');
        return go('board', [BOARD[0], TOP + 0.0205, BOARD[2]]);
      };
    };
    b.every((dt) => {
      const t = S.pie, low = t && b.point.x < -0.5 && (b.held === t || t.where === 'oven'); if (low !== S.low) { S.low = low; if (low) b.look([0.02, 1.36, 0.16], [-0.06, 1.05, -0.8], 62, 4); else b.lookBack(); }
      if (!t) return;
      if (!t.item.lifted && t.item.sauced && t.item.cover('shreds') > 0.3 && !b.held) { t.item.lifted = true; liftable(t); }
      if (t.where !== 'oven' || b.held === t) return;
      t.item.bake(dt / 15); if (Math.random() < dt * (t.item.baked > 1.3 ? 9 : 2)) b.puff([STONE[0] + (Math.random() - 0.5) * 0.3, TOP + 0.26, OVEN[2] + 0.34], t.item.baked > 1.3 ? { colour: 0x6a6664, size: 0.1, k: 0.3 } : { size: 0.06, k: 0.1 });
      desk.gauge({ label: t.item.baked < 1 ? 'Baking' : t.item.baked < 1.3 ? 'Golden' : 'Burning!', from: 0.85 / 1.8, to: 1.28 / 1.8, value: t.item.baked / 1.8, at: [OVEN[0] + 0.3, TOP + 0.36, OVEN[2] + 0.36] });
      if (t.item.baked > 1 && !t.rang) { t.rang = true; for (let i = 0; i < 3; i++) sound.tone(1800, 0.07, 0.12, null, i * 0.18); }
    });

    // ---- the wheel: four cuts through the middle ----
    const wheel = b.put('pizzawheel', [0.3, TOP, -0.36], 0.5, { take: true, hint: 'Pizza cutter', lift: 0.0 });
    wheel.moved = (dt, at) => {
      if (!laid() || !S.pie.item.baked) return; const [x, z] = here(at), far = Math.hypot(x, z), { item } = S.pie;
      wheel.carryYaw = wheel.from ? Math.atan2(-(x - wheel.from[0]), -(z - wheel.from[1])) * (far > 0.02 ? 1 : 1) : 0;
      if (far > 0.135) { if (wheel.from && wheel.through && Math.hypot(x - wheel.from[0], z - wheel.from[1]) > 0.24) { const a = Math.atan2(z - wheel.from[1], x - wheel.from[0]); if (item.cuts.length < 8 && !item.cuts.some((c) => Math.abs(Math.sin(c - a)) < 0.3)) { item.cuts.push(a); item.stale = true; sound.burst(0.16, 0.12, 2600, 900, 'highpass'); } } wheel.from = [x, z]; wheel.through = false; } else if (far < 0.05) wheel.through = true;
    };
    wheel.got = () => { wheel.from = null; wheel.through = false; }; wheel.saying = () => (laid() && S.pie.item.baked ? `Straight across, ${S.pie.item.cuts.length} of 4` : ''); wheel.drop = () => { wheel.carryYaw = null; return false; };

    // ---- the box ----
    const open = () => { S.box = b.put('boxbase', [BOX[0], TOP + 0.001, BOX[2]], 0, { heavy: true, lift: 0.03 }); S.box.live = false; S.shut = false; const lid = (S.lid = new Item('boxlid').object); lid.position.set(0, 0.043, -0.185); lid.rotation.x = -1.75; S.box.obj.add(lid); };
    const shut = () => { if (S.shut) return; S.shut = true; const { lid, box } = S; b.tween(0.4, (k) => { lid.rotation.x = -1.75 * (1 - k * k); }, () => { sound.burst(0.09, 0.09, 700, 200); box.live = true; box.press = null; box.take = true; box.hint = 'Hand it over'; }); };

    b.next = () => {
      const t = S.pie, p = t?.item; if (!S.order) return ['wait', ''];
      if (!t) return ['dough', 'Drag a ball of dough onto the board'];
      if (t.where === 'box') return S.shut ? ['serve', 'Hand the box over the counter'] : ['shut', 'Shut the lid'];
      if (!p.sauced && p.round < 0.72) return ['stretch', 'Press the dough and push it out, all the way round, to the ring'];
      if (!p.baked && p.cover('sauce') < 0.72) return ['sauce', 'Take the ladle and spread the sauce round and round'];
      if (!p.baked && p.cover('shreds') < 0.72) return ['cheese', 'Take a handful of cheese and scatter it'];
      const want = !p.baked && S.order.list.find((k) => (p.on[k] || 0) < 8); if (want) return ['on', `Lay out the ${NAMES[want].toLowerCase()}`, want];
      if (t.where === 'oven') return p.baked < 0.95 ? ['bake', 'Let it bake until it is golden'] : ['out', 'Take it out, onto the board'];
      if (!p.baked) return ['oven', 'Slide it into the oven on the left'];
      if (p.cuts.length < 4) return ['cut', 'Take the cutter: straight across, four times'];
      return ['box', 'Slide it into the box'];
    };

    let line = null;
    const come = () => { const g = b.guest(null, [2.6 + Math.random(), -3.2]); g.go(1.45, -2.2, 0.2); g.clip = pick(['waiting', 'phone', 'look_around']); return g; };
    line = come();
    yield* b.shift(function* (round) {
      const guest = line; line = round + 1 < b.score.of ? come() : null;
      const [name, list] = !round ? MENU[0] : pick(MENU), par = 105 + list.length * 8;
      guest.clip = null; yield guest.go(0.42, -1.52, 0);
      guest.call(`${pick(['Can I get a', 'One', 'Hey, a'])} ${name}${pick([' to go', ', please', ''])}.`, 3.2); guest.clip = 'waiting';
      S.order = { name, list, asked: b.time }; S.pie = null; S.out = false; open();
      S.box.drop = (zone, at) => { if (at.z > -0.74) return false; b.rest(S.box, V(0.5, TOP, -0.84), TOP); S.out = true; S.box.live = false; return true; };
      let beat = 0;
      yield () => {
        const p = S.pie?.item;
        if (S.pie?.where === 'box' && !S.shut && !S.pie.flight && !S.box.press) { S.box.live = true; S.box.press = shut; S.box.press3 = [0, 0.2, -0.2]; S.box.box.max.y = 0.3; S.box.hint = 'Shut the lid'; S.box.obj.attach(S.pie.obj); }
        if (S.shut && S.box.box.max.y > 0.1) S.box.box.max.y = 0.05;
        if ((beat -= 1 / 60) < 0) { beat = 0.3; desk.ticket('now', { title: name, lines: [['Dough to the ring', !!p && (p.sauced || p.round > 0.72)], ['Sauce', !!p && p.cover('sauce') > 0.72], ['Mozzarella', !!p && p.cover('shreds') > 0.72], ...list.map((k) => [NAMES[k], (p?.on[k] || 0) >= 8]), ['Golden, 8 slices', !!p && p.baked > 0.85 && p.cuts.length >= 4]], left: Math.max(0, 1 - (b.time - S.order.asked) / par) }); }
        desk.goal(round < 1 ? b.next()[1] : ''); return S.out;
      };
      desk.goal(''); desk.ticket('now', null); desk.gauge(null);
      const p = S.pie.item, notes = []; let good = 1; const off = (k, words) => { if (k > 0.03) { good -= k; notes.push([k, words]); } };
      off((1 - clamp(p.round / 0.8, 0, 1)) * 0.25, p.mean < 0.15 ? 'a bit small' : 'a funny shape'); off((1 - clamp(p.cover('sauce') / 0.75, 0, 1)) * 0.25, 'dry'); off((1 - clamp(p.cover('shreds') / 0.75, 0, 1)) * 0.25, 'hardly any cheese');
      for (const k of list) off((1 - clamp((p.on[k] || 0) / 8, 0, 1)) * 0.25, p.on[k] ? `not much ${NAMES[k].toLowerCase()}` : `no ${NAMES[k].toLowerCase()}`); for (const k in p.on) if (!list.includes(k)) off(0.15, `I didn’t ask for ${NAMES[k].toLowerCase()}`);
      off(p.baked < 0.8 ? 0.3 : p.baked > 1.55 ? 0.45 : p.baked > 1.32 ? 0.18 : 0, p.baked < 0.8 ? 'raw' : 'burnt');
      const cuts = p.cuts.map((a) => ((a % PI) + PI) % PI).sort((x, y) => x - y); let odd = 0; cuts.forEach((a, i) => { const gap = i ? a - cuts[i - 1] : a + PI - cuts.at(-1); odd += Math.abs(gap - PI / 4); }); off(cuts.length < 4 ? 0.12 : clamp(odd * 0.05, 0, 0.1), 'crooked slices');
      good = clamp(good - clamp((b.time - S.order.asked - par) / par, 0, 0.6) * 0.35, 0, 1); notes.sort((x, y) => y[0] - x[0]);
      S.order = null; const pie = S.pie, item = b.give(S.box); b.things.delete(pie); S.pie = null;
      guest.onGone = () => pie.item.dispose();
      yield 0.2;
      yield guest.do(function* (a) { yield a.take('R', item, { seconds: 0.55 }); yield a.carry('R', [0.12, 0.3, 0.04], 0.5); });
      guest.call(good > 0.88 ? pick(['Oh, that smells amazing.', 'Beautiful. Thanks!', 'Now that’s a pizza.']) : good > 0.6 ? `Okay… ${notes[0]?.[1] || 'took a while'}.` : `Seriously? ${notes[0]?.[1] || 'So slow'}.`);
      desk.pop(good > 0.9 ? 'Perfect' : good > 0.7 ? 'Good' : notes[0]?.[1] || 'Slow', [0.5, 1.25, -0.9], good > 0.7 ? '#6fe08a' : '#ff8a7a');
      guest.clip = null; guest.go(-1.6, -3.6); guest.go(-2.2, -6);
      guest.do(function* () { b.tween(0.01, () => {}, () => guest.remove()); yield 0.1; });
      return { good, tip: good > 0.85 ? 3 + Math.floor(Math.random() * 4) : 0 };
    }, (i, n) => `Order ${i + 1} of ${n}`);
    glow.geometry.dispose(); glow.material.dispose();
  },
};
