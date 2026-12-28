// Turns points read off a side-view photo into a model's shape, so a car takes
// its proportions from a real one. Points are pixels in the reference view
// (showroom.ref), in either direction; only their spacing matters.

// front, rear: the hubs [x, y]; r: tyre radius; nose, tail: the ends (x);
// sill: underside (y); roof: highest point (y); top: the line along bonnet,
// window sills and boot; cowl, back: foot of windscreen and rear window (x);
// line: the roof from the top of the windscreen to the top of the rear window;
// end: where the side glass stops (x); doors: the door gaps (x); wheelbase:
// the photographed car's, in metres. A tilted photo is levelled by its hubs.
// `real`: the real car's [length, front overhang, height]. A lens pulls the
// ends of a car in and bends its height, so those come from the figures and
// the photo gives the outline.
export function fromTrace(t, sheet) {
  const run = t.rear[0] - t.front[0];
  const tilt = (t.rear[1] - t.front[1]) / run;
  const level = (x, y) => y - (x - t.front[0]) * tilt;
  const k = t.wheelbase / Math.abs(run);                 // metres per pixel
  const dir = Math.sign(run);
  const [length, over, height] = t.real;
  const wheel = (x) => (x - t.front[0]) * dir * k;         // metres behind the front hub
  const ahead = over / -wheel(t.nose), behind = (length - over - t.wheelbase) / (wheel(t.tail) - t.wheelbase);
  const u = (x) => {
    const a = wheel(x);
    return over + (a < 0 ? a * ahead : a > t.wheelbase ? t.wheelbase + (a - t.wheelbase) * behind : a);
  };
  const floor = t.front[1] + t.r;
  const vertical = height / ((floor - level(...t.roof)) * k);
  const h = (x, y) => (floor - level(x, y)) * k * vertical;
  const L = length;
  const s = (x) => Math.min(1, Math.max(0, u(x) / L));
  let deck = t.top.map(([x, y]) => [s(x), h(x, y)]);
  deck[0][0] = 0;
  deck[deck.length - 1][0] = 1;
  // the outline curls down to the bumper in a photo, but a car has a face:
  // keep the ends nearly as tall as the body just inside them
  const at = (v) => {
    const i = deck.findIndex(([p]) => p >= v);
    const [a, b] = [deck[i - 1], deck[i]];
    return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0] || 1);
  };
  const tall = sheet.plan === 'box' ? 0.92 : 0.84;
  const nose = Math.max(deck[0][1], at(0.07) * tall), tail = Math.max(deck[deck.length - 1][1], at(0.93) * 0.86);
  const lead = sheet.plan === 'box' ? 0.035 : 0.06;
  deck = [[0, nose], ...deck.filter(([p, y]) => p > 0.008 && p < 0.992 && (p > lead || y > nose) && (p < 0.96 || y > tail)), [1, tail]];
  return {
    L, H: height, front: over, wheelbase: t.wheelbase, ground: h(...t.sill), deck,
    glass: {
      ...sheet.glass, cowl: s(t.cowl), header: s(t.line[0][0]), rear: s(t.line[t.line.length - 1][0]), tail: s(t.back),
      end: t.end == null ? undefined : s(t.end), line: t.line.map(([x, y]) => [s(x), h(x, y)]),
      panelFrom: t.panel == null ? undefined : s(t.panel),
    },
    doors: t.doors.map(s),
    bed: t.bed ? t.bed.map(s) : sheet.bed,
  };
}
