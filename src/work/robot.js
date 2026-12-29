// Plays the jobs by itself, with the mouse alone, as someone who knows them
// would: `await bench.robot()` on /bench. It answers with what happened, so a
// job that can no longer be finished shows up at once.
import { Vector3 as P0 } from 'three';
const settle = (b, fn, page, most = 12) => { for (let t = 0; t < most && !fn(); t += 1 / 60) page.step(); return fn(); };

const PLAY = {
  // one step of the job at a time, by looking at what is there
  cashier(page, b) {
    const things = [...b.things].filter((t) => t.live), till = b.till;
    const goods = things.filter((t) => t.goods).sort((p, q) => (q.spec.weight - p.spec.weight) || q.at.x - p.at.x);
    const near = goods.filter((t) => t.at.x > -0.7);
    if (near.length) {
      const t = near[0];
      if (t.pounds && !t.done) { page.drag(t, [0, 0.93, -0.63], 0.45); const at = page.button(till.screen, t.spec.name); if (at) page.click(at); if (!t.done) return `weighing ${t.kind}`; }
      if (!t.done) {
        page.slide(t, 0.2); b.down(0); page.wait(0.3); page.slide([-0.05, 0.93, -0.63], 0.35); page.wait(0.15);
        if (t.stuck) { b.down(2); page.wait(0.25); }
        page.slide([0.06, 0.93, -0.63], 0.15); page.slide([0.48, 1.03, -0.61], 0.35); b.up(); page.wait(0.3);
        return t.done ? null : `scanning ${t.kind}`;
      }
      page.drag(t, [0.48, 1.03, -0.61], 0.35);
      return null;
    }
    if (till.mode === 'sale' && till.lines.length && !goods.length) { const at = page.button(till.screen, 'TOTAL'); if (at) page.click(at, 0.6); return null; }
    if (till.mode === 'ask') { const at = page.button(till.screen, 'CASH'); if (at) page.click(at, 0.5); if (till.mode === 'ask') { const two = page.button(till.screen, 'CARD'); if (two) page.click(two, 0.5); } return null; }
    if (till.mode === 'cash') { const bill = things.find((t) => t.take === true && /^note/.test(t.item.kind)); if (bill) page.drag(bill, [0.92, 0.93, -0.36], 0.4); else page.wait(0.3); return null; }
    if (till.mode === 'change') {
      let left = Math.round((till.paid - till.due - till.laid) * 100);
      for (const pile of till.stock) { const c = Math.round(pile.worth * 100); while (left >= c) { page.click(pile, 0.25); const now = Math.round((till.paid - till.due - till.laid) * 100); if (now === left) return `picking ${pile.item.kind}`; left = now; } }
      if (!left) page.click(till.drawer.spot, 0.8);
      return null;
    }
    const bag = things.find((t) => t.item.kind === 'paperbag');
    if (bag) { page.drag(bag, [0.36, 1, -0.9], 0.5); return null; }
    page.wait(0.4);
    return null;
  },
};

export function robot(page, { most = 420, slice = 25 } = {}) {
  const b = page.bench, began = performance.now(), log = (page.log ||= []), { id } = b.job;
  while (!b.over && b.time < most && performance.now() - began < slice * 1000) {
    if (b.desk.card) { page.wait(0.8); b.down(0); page.wait(0.3); continue; }
    const said = PLAY[id](page, b);
    if (said) { log.push(`${b.time.toFixed(0)}s ${said}`); if (log.filter((l) => l.endsWith(said)).length > 12) return { stuck: said, time: b.time, log: log.slice(-12) }; }
  }
  void settle;
  return { over: b.over, time: Math.round(b.time), score: b.score, grade: +b.grade.toFixed(2), pay: b.pay(), log: log.slice(-12) };
}
Object.assign(PLAY, {
  cook(page, b) {
    const all = [...b.things], live = all.filter((t) => t.live), of = (kind) => live.find((t) => t.item.kind === kind), said = [...b.desk.tickets.get('now')?.querySelectorAll('span') || []].map((e) => e.textContent), plate = all.find((t) => t.item.kind === 'plate' && !t.gone && t.obj.parent === b.root);
    const meat = live.filter((t) => t.patty), need = said.filter((w) => w === 'Patty').length, top = of('buntop'), P = [0.2, 1.02, -0.5];
    if (!plate || !said.length && !top && !plate.live) { page.wait(0.4); const bell = of('callbell'); if (plate?.away) page.click(bell.spot, 0.5); return null; }
    if (meat.length < need) { b.stowTool(); page.wait(0.2); page.drag(of('patty_pile'), [-0.55 + meat.length * 0.2, 0.95, -0.58], 0.5); return null; }
    if (!all.some((t) => t.kind === 'base' && !t.gone && t.obj.parent === b.root)) { page.click(of('bun_tray'), 0.7); return null; }
    if (said.includes('Fries')) { const k = of('basket'); if (/Lower|Golden|Tip/.test(k.hint())) { page.click(k.spot, 0.6); return null; } }
    for (const t of meat) {
      const under = t.heat[t.up ? 0 : 1], over = t.heat[t.up ? 1 : 0];
      if (under < 0.95) continue;
      if (!b.hand.tool) { page.click(of('cookspatula'), 0.3); if (!b.hand.tool) return 'taking the spatula'; }
      if (over > 0.85) page.drag(t, P, 0.5); else page.click(t, 0.6);
      return null;
    }
    const kind = { Cheese: 'cheese', Lettuce: 'lettuce', Tomato: 'tomatoes', Onion: 'onions', Pickles: 'pickles', Bacon: 'bacon' }, want = said.find((w) => kind[w]);
    if (want) { b.stowTool(); page.wait(0.15); page.click(of(`tub_${kind[want]}`), 0.35); return null; }
    if (meat.length) { page.wait(0.4); return null; }
    const wet = said.find((w) => /Ketchup|Mustard/.test(w));
    if (wet) { b.stowTool(); page.wait(0.15); page.drag(of(`squeeze_${wet.toLowerCase()}`), [[0.19, 1.0, -0.52], [0.16, 1.0, -0.5], [0.22, 1.0, -0.49], [0.17, 1.0, -0.48], [0.21, 1.0, -0.51], [0.18, 1.0, -0.53]], 0.35); return said.includes(wet) && [...b.desk.tickets.get('now')?.querySelectorAll('span') || []].some((e) => e.textContent === wet) ? `squeezing ${wet}` : null; }
    if (said.length) { page.wait(0.4); return null; }
    if (top) { b.stowTool(); page.click(top, 0.4); return null; }
    if (plate.live) { page.drag(plate, [0.1, 1.25, -1.12], 0.6); return plate.away ? null : 'putting it up'; }
    page.wait(0.3);
    return null;
  },
});
// jobs that say themselves what comes next: `b.next()` answers [step, words]
const near = (at, dx = 0, dy = 0, dz = 0) => [at.x + dx, at.y + dy, at.z + dz];
Object.assign(PLAY, {
  barista(page, b) {
    const S = b.cafe, of = (kind) => [...b.things].find((t) => t.item.kind === kind && t.live), cup = [...b.things].find((t) => /^cup_/.test(t.item.kind) && t.live), filter = of('portafilter'), caps = [...b.things].filter((t) => t.item.kind === 'syrup_cap'), [step] = b.next();
    const [grind, brew, water, steam] = caps, held = (t, done) => { page.slide(t.spot, 0.25); b.down(0); settle(b, done, page, 9); b.up(); page.wait(0.4); };
    const go = { wait: () => page.wait(0.4), stop: () => { settle(b, () => S.shot >= 1.95 || !S.brewing, page, 9); if (S.brewing) page.click(brew.spot, 0.4); }, knock: () => page.drag(filter, [0.13, 1.1, -0.68], 0.5), fork: () => page.drag(filter, [-1.06, 1.12, -0.54], 0.6), grind: () => held(grind, () => S.dose >= 17.9),
      mat: () => page.drag(filter, [0.17, 0.98, -0.42], 0.7), tamp: () => { page.slide(of('tamper'), 0.25); b.down(0); page.wait(0.3); page.slide([0.17, 1.0, -0.42], 0.3); settle(b, () => S.press > 29, page, 4); b.up(); page.wait(0.4); }, lock: () => page.drag(filter, [-0.56, 1.2, -0.53], 0.7), cup: () => { page.slide(of(`cups_${S.order.size}`), 0.3); b.down(0); page.wait(0.3); page.slide([0.86, 0.94, -0.55], 0.4); b.up(); page.wait(0.4); },
      syrup: () => page.click(of(`syrup_${S.order.syrup[0]}`), 1.4), tray: () => page.drag(cup, [-0.56, 1.02, -0.53], 0.7), brew: () => page.click(brew.spot, 0.3), fill: () => { const t = of('milk'); page.slide(t, 0.25); b.down(0); page.wait(0.3); page.slide([0.44, 1.03, -0.42], 0.3); settle(b, () => S.milk > S.need() + 0.6, page, 7); b.up(); page.wait(0.5); },
      wand: () => page.drag(of('pitcher'), [-0.06, 1.03, -0.43], 0.6), steam: () => page.click(steam.spot, 0.3), shut: () => { settle(b, () => S.heat > 146, page, 12); page.click(steam.spot, 0.4); }, pour: () => { if (cup.where !== 'bench') { page.drag(cup, [0.7, 0.94, -0.55], 0.6); return; } const at = near(cup.at, 0, 0.14); page.slide(of('pitcher'), 0.3); b.down(0); page.wait(0.3); page.slide(at, 0.5); settle(b, () => S.milk < 0.05 || (cup.milk + cup.shot) > { s: 8, m: 12, l: 16 }[cup.size] * 0.8, page, 6); b.up(); page.wait(0.4); },
      tap: () => page.drag(cup, [-0.415, 1.02, -0.48], 0.6), water: () => held(water, () => cup.water + cup.shot > { s: 8, m: 12, l: 16 }[cup.size] * 0.79), lid: () => { if (cup.where !== 'bench') { page.drag(cup, [0.7, 0.94, -0.55], 0.6); return; } page.click(of('cuplids'), 0.7); }, serve: () => page.drag(cup, [0.3, 0.94, -0.93], 0.6) }[step];
    b.robotSame = b.robotStep === step ? (b.robotSame || 0) + 1 : 0; b.robotStep = step;
    if (!go) return `no way to ${step}`;
    go();
    return b.robotSame > (step === 'wait' ? 40 : 6) ? `doing ${step}` : null;
  },
});
// several places one after another with the button held down
const along = (page, b, thing, places, seconds = 0.2) => { page.slide(thing, 0.25); b.down(0); page.wait(0.3); for (const p of places) page.slide(p, seconds); b.up(); page.wait(0.35); };
const round = (at, r, n, from = 0, turns = 1) => Array.from({ length: n }, (_, i) => { const a = from + i / n * Math.PI * 2 * turns, k = typeof r === 'function' ? r(i / n) : r; return [at[0] + Math.cos(a) * k, at[1], at[2] + Math.sin(a) * k]; });
const same = (b, step, most = 6) => { b.robotSame = b.robotStep === step ? (b.robotSame || 0) + 1 : 0; b.robotStep = step; return b.robotSame > most ? `doing ${step}` : null; };
Object.assign(PLAY, {
  pizza(page, b) {
    const S = b.pizza, of = (kind) => [...b.things].find((t) => t.item.kind === kind && t.live), [step, , what] = b.next(), M = [0, 0.945, -0.52];
    const go = { wait: () => page.wait(0.4), dough: () => page.drag(of('doughballs'), M, 0.5), stretch: () => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; b.stowTool(); page.slide([M[0] + Math.cos(a) * 0.03, M[1], M[2] + Math.sin(a) * 0.03], 0.12); b.down(0); page.wait(0.18); page.slide([M[0] + Math.cos(a) * 0.158, M[1], M[2] + Math.sin(a) * 0.158], 0.5); b.up(); page.wait(0.2); } },
      sauce: () => along(page, b, of('ladle'), round(M, (k) => 0.02 + k * 0.11, 34, 0, 3), 0.1), cheese: () => along(page, b, of('bin_shreds'), round(M, (k) => 0.02 + k * 0.11, 34, 0, 3), 0.1), on: () => along(page, b, of(`bin_${what}`), round(M, (k) => (k < 0.3 ? 0.045 : 0.11), 11, 0, 1.4), 0.2),
      oven: () => page.drag(S.pie, [-0.94, 1.05, -0.6], 0.8), bake: () => page.wait(0.5), out: () => page.drag(S.pie, M, 0.8), cut: () => { const t = of('pizzawheel'); page.slide(t, 0.25); b.down(0); page.wait(0.3); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.2, p = (k) => [M[0] + Math.cos(a) * k, M[1], M[2] + Math.sin(a) * k]; page.slide(p(-0.17), 0.3); page.wait(0.15); page.slide(p(0), 0.2); page.slide(p(0.17), 0.2); page.wait(0.15); } b.up(); page.wait(0.4); },
      box: () => page.drag(S.pie, [0.86, 0.96, -0.54], 0.8), shut: () => { page.wait(0.4); page.click([0.86, 1.1, -0.72], 0.7); }, serve: () => page.drag(S.box, [0.5, 0.96, -0.9], 0.6) }[step];
    if (!go) return `no way to ${step}`;
    go(); return same(b, step, step === 'wait' || step === 'bake' ? 50 : 6);
  },
});
// the till is worked the same way wherever it stands
function money(page, b) {
  const { till } = b, things = [...b.things].filter((t) => t.live), goods = [];
    if (till.mode === 'sale' && till.lines.length && !goods.length) { const at = page.button(till.screen, 'TOTAL'); if (at) page.click(at, 0.6); return null; }
    if (till.mode === 'ask') { const at = page.button(till.screen, 'CASH'); if (at) page.click(at, 0.5); if (till.mode === 'ask') { const two = page.button(till.screen, 'CARD'); if (two) page.click(two, 0.5); } return null; }
    if (till.mode === 'cash') { const bill = things.find((t) => t.take === true && /^note/.test(t.item.kind)); if (bill) page.drag(bill, [0.92, 0.93, -0.36], 0.4); else page.wait(0.3); return null; }
    if (till.mode === 'change') {
      let left = Math.round((till.paid - till.due - till.laid) * 100);
      for (const pile of till.stock) { const c = Math.round(pile.worth * 100); while (left >= c) { page.click(pile, 0.25); const now = Math.round((till.paid - till.due - till.laid) * 100); if (now === left) return `picking ${pile.item.kind}`; left = now; } }
      if (!left) page.click(till.drawer.spot, 0.8);
      return null;
    }
    const bag = things.find((t) => t.item.kind === 'paperbag');
    if (bag) { page.drag(bag, [0.36, 1, -0.9], 0.5); return null; }
    page.wait(0.4);
    return null;
}
Object.assign(PLAY, {
  sales(page, b) {
    const S = b.sales, { till } = b, [step, , what] = b.next();
    if (S.paying) return money(page, b);
    const go = { wait: () => page.wait(0.4), total: () => page.click(page.button(till.screen, 'TOTAL'), 0.6),
      fold: () => { const at = what.at, p = (x, z) => [at.x + x, 0.94, at.z + z]; if (!what.item.turned[0]) page.drag(p(-0.3, -0.2), p(0.09, -0.2), 0.5); else if (!what.item.turned[1]) page.drag(p(0.3, -0.2), p(-0.09, -0.2), 0.5); else page.drag(p(0, 0.3), p(0, -0.26), 0.5); },
      tag: () => page.drag([what.at.x, 0.94, what.at.z - 0.15], [0.46, 0.98, -0.76], 0.6), bag: () => page.drag([what.at.x, what.at.y + 0.02, what.at.z - 0.15], [0.5, 1.06, -0.47], 0.6), fetch: () => { const pile = [...b.things].find((t) => t.item.kind === 'foldedpile' && t.hint === `${what.colour}, ${what.size}`); page.drag(pile.spot, [0.02, 0.96, -0.5], 0.6); } }[step];
    if (!go) return `no way to ${step}`;
    go(); return same(b, step, step === 'wait' ? 40 : 6);
  },
});
Object.assign(PLAY, {
  mechanic(page, b) {
    const S = b.shop, [step, , what] = b.next(), of = (kind) => [...b.things].find((t) => t.item.kind === kind), H = [0, 1.13, -0.6];
    const take = (kind) => { const t = of(kind); if (b.hand.tool === t) return; b.stowTool(); page.wait(0.25); page.click(t, 0.6); };
    const hold = (thing, seconds) => { page.slide(thing.at.clone(), 0.25); b.down(0); page.wait(seconds); b.up(); page.wait(0.15); };
    const go = { wait: () => { b.stowTool(); page.wait(0.4); }, undo: () => { take('impactwrench'); hold(what, 1.3); }, off: () => { b.stowTool(); page.wait(0.3); page.drag([0.2, 1.3, -0.56], [-0.45, 0.5, -0.6], 0.8); page.wait(0.4); },
      capoff: () => { b.stowTool(); page.wait(0.3); page.drag(what.at.clone(), [0.05, 1.42, -0.6], 0.5); page.wait(0.3); }, padsout: () => { page.drag(what.at.clone(), [-0.42, 0.6, -0.6], 0.7); page.wait(0.4); }, padsin: () => { page.drag(what, [0.112, 1.175, -0.6], 0.7); page.wait(0.3); }, capon: () => { page.drag(what.at.clone(), [0.112, 1.175, -0.6], 0.6); page.wait(0.3); },
      on: () => { b.stowTool(); page.wait(0.2); page.drag(what.at.clone().setY(what.at.y + 0.15), H, 0.9); page.wait(0.3); },
      thread: () => { b.stowTool(); page.wait(0.2); const n = what.bolt ? 2 : 5, used = S.nuts.filter((q) => q.bolt === what.bolt && q.on).map((q) => q.slot), i = [...Array(n).keys()].find((k) => !used.includes(k)), a = Math.PI / 2 - i / 5 * Math.PI * 2, to = what.bolt ? [0.116, 1.175 + (i ? -1 : 1) * 0.076, -0.6] : [Math.cos(a) * 0.0572, 1.13 + Math.sin(a) * 0.0572, -0.6]; page.drag(what, to, 0.5); page.wait(0.5); },
      tighten: () => { take('torquewrench'); page.slide(what.at.clone(), 0.25); b.down(0); page.wait(0.3); for (let k = 0; k < 90 && !what.clicked; k++) { b.move(0, 5); page.step(); } page.wait(0.08); b.up(); page.wait(0.25); } }[step];
    if (!go) return `no way to ${step}`;
    go(); return same(b, step, step === 'wait' ? 40 : 9);
  },
});
Object.assign(PLAY, {
  nurse(page, b) {
    const S = b.ward, [step] = b.next(), of = (kind) => [...b.things].find((t) => t.item.kind === kind), at = (k) => S[k]?.clone?.() || null;
    const spot = (k) => [...b.things].find((t) => t.live !== undefined && t.use && t.box.max.y < 0.2 && !t.item.kind && t.at.distanceTo(b.wardAt(k)) < 0.02), P = (k) => b.wardAt(k).clone();
    void at; void spot;
    const take = (kind) => { const t = of(kind); if (b.hand.tool === t) return; b.stowTool(); page.wait(0.25); page.click(t, 0.6); }, pull = (dy, most, done) => { for (let i = 0; i < most && !done(); i++) { b.move(0, dy); page.step(); } };
    const go = { wait: () => page.wait(0.4), temp: () => { take('thermometer'); page.slide(P('head'), 0.4); b.down(0); page.wait(1.5); b.up(); page.wait(0.4); },
      cuff: () => { b.stowTool(); page.wait(0.2); page.drag(of('cuff'), P('mid'), 0.7); page.wait(0.4); }, pump: () => { page.click(of('bulb'), 0.15); }, first: () => { if (S.beat > 0.6) { const k = page.button([...b.boards].find((q) => q.buttons.length), 'First'); if (k) page.click(k, 0.1); } else page.step(); }, last: () => { if (S.mm < S.bp[1] + 1) { const k = page.button([...b.boards].find((q) => q.buttons.length), 'Last'); if (k) page.click(k, 0.1); } else page.step(); }, uncuff: () => { page.wait(0.3); page.click(P('mid').add(new P0(0.02, 0.02, 0.06)), 0.7); },
      swab: () => { b.stowTool(); page.wait(0.2); const k = S.todo.has('blood') ? 'crook' : 'arm'; page.slide(of('swabs'), 0.25); b.down(0); page.wait(0.4); page.slide(P(k), 0.4); for (let i = 0; i < 60 && !S.clean; i++) { b.move(Math.sin(i) * 14, Math.cos(i * 0.8) * 8); page.step(); } b.up(); page.wait(0.5); },
      draw: () => { take('syringe'); page.slide(of(`vial_${S.person.vial}`), 0.3); b.down(0); page.wait(0.35); const s = of('syringe').item, n = S.person.dose; pull(-2, 400, () => s.ml >= n * 0.99); page.wait(0.1); b.up(); page.wait(0.3); },
      inject: () => { page.slide(P('arm'), 0.35); b.down(0); page.wait(0.35); const s = of('syringe').item; pull(3, 300, () => s.ml < 0.02); page.wait(0.1); b.up(); page.wait(0.4); }, blood: () => { take('syringe'); page.slide(P('crook'), 0.35); b.down(0); page.wait(0.35); const s = of('syringe').item; pull(-3, 300, () => s.ml >= S.person.dose); page.wait(0.1); b.up(); page.wait(0.4); },
      plaster: () => { b.stowTool(); page.wait(0.3); page.drag(of('plasterbox'), P(S.hole), 0.5); page.wait(0.4); } }[step];
    if (!go) return `no way to ${step}`;
    go(); return same(b, step, step === 'wait' ? 40 : step === 'first' || step === 'last' ? 1200 : 14);
  },
});
