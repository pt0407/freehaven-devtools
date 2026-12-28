// Makes models off the main thread, and draws the pictures they wear.
import { make, buffers } from './make.js';

let kinds = import('./kinds/index.js');
self.onmessage = async ({ data }) => {
  try {
    if (data.draw) { const d = await import('./draw.js'), solid = d.drawSkins(), sprays = d.drawSprays(); self.postMessage({ skins: { solid, sprays } }, [solid.paint.buffer, solid.relief.buffer, sprays.data.buffer]); return; }
    const { KINDS } = await kinds, m = make(KINDS[data.kind], data.kind, data.seed, data.words);
    self.postMessage({ id: data.id, model: m }, buffers(m));
  } catch (e) { self.postMessage({ id: data.id, error: e.stack || String(e) }); }
};
