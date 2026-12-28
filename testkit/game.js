// Drives the running game from a script, for tests and pictures. Paste this file
// into the console of the game's page, or load it (testkit/catch.mjs serves it):
//   (0, eval)(await (await fetch('http://127.0.0.1:5198/game.js')).text())
//   await kit.boot(12); await kit.run(3); await kit.near('street')
// The game's own hook is window.game. Nothing here is saved: kit.boot turns saving off.
window.kit = (() => {
  const nap = (ms) => new Promise((r) => setTimeout(r, ms)), KEEP = 'http://127.0.0.1:5198';
  const kit = {
    // starts a free game and stops its clock: from here time only passes in run()
    async boot(hour = 12, weather = 'clear') {
      for (let i = 0; i < 600 && !window.game?.last; i++) await nap(250);
      const g = window.game;
      if (!g?.last) throw new Error('the game did not load');
      g.keep = () => {};
      if (g.story) g.story.pending = false;
      g.begin();
      g.renderer.setAnimationLoop(null);
      g.pause?.(false);
      kit.sky(hour, weather);
      await kit.run(1, 33);
      return 'ready';
    },
    sky(hour, weather) { const g = window.game; g.clock.minutes = hour * 60; if (weather) g.weather.force = weather; },
    // `secs` of game time. `ms` is the rest between steps: streaming needs some
    async run(secs, ms = 8) { for (let i = 0; i < secs * 60; i++) { window.game.step(1 / 60); if (i % 6 === 5) await nap(ms); } },
    // keys held for a while: kit.hold(['KeyW', 'ShiftLeft'], 2)
    async hold(keys, secs) { const g = window.game; g.keys.clear(); for (const k of keys) g.keys.add(k); await kit.run(secs); g.keys.clear(); },
    // one picture from (x, y, z) towards (tx, ty, tz), in the world's metres
    shot(x, y, z, tx, ty, tz) {
      const g = window.game, c = g.camera, own = g.player.camera;
      g.player.camera = () => { c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.updateMatrixWorld(); };
      g.step(1 / 60); g.step(1 / 60);
      g.player.camera = own;
      g.draw(1 / 60);
    },
    // that picture as a JPEG, sent to testkit/catch.mjs if it is running
    async keep(name) {
      window.game.draw(1 / 60);
      const blob = await new Promise((r) => window.game.renderer.domElement.toBlob(r, 'image/jpeg', 0.86));
      await fetch(`${KEEP}/${name}.jpg`, { method: 'POST', body: blob }).catch(() => {});
      return `${name}.jpg ${Math.round(blob.size / 1024)} KB`;
    },
    // heights measured from the ground there
    async see(name, x, y, z, tx, ty, tz) { const w = window.game.world; kit.shot(x, w.floorAt(x, z) + y, z, tx, w.floorAt(tx, tz) + ty, tz); return kit.keep(name); },
    // along the street the player is in, from its kerb
    async near(name, side = 1, y = 1.7, ahead = 0) {
      const g = window.game, p = g.player.at, n = g.nav.nearest(p.x, p.z, (e) => e.drive && !e.fast);
      if (!n) return 'no street here';
      const q = g.nav.point(n.edge, 1, Math.max(4, Math.min(n.edge.len - 4, n.s + ahead)), 0, {}), w = (n.edge.width / 2 + 2) * side, x = q.x - q.fz * w, z = q.z + q.fx * w;
      return kit.see(name, x, y, z, x + q.fx * 30 + q.fz * 4 * side, 1.4, z + q.fz * 30 - q.fx * 4 * side);
    },
    // milliseconds, middle of n: the game's own step, and the picture with the graphics chip made to finish
    cost(n = 24) {
      const g = window.game, gl = g.renderer.getContext(), px = new Uint8Array(4), step = [], draw = [], mid = (a) => +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1);
      for (let i = 0; i < n; i++) {
        let t = performance.now(); g.step(1 / 60); step.push(performance.now() - t);
        t = performance.now(); g.draw(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); draw.push(performance.now() - t);
      }
      return { step: mid(step), draw: mid(draw) };
    },
  };
  return kit;
})();
