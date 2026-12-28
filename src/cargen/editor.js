// The car editor's panel: the options of data/vehicle_customization.json,
// used by the showroom and by the garage in the game.
const ROWS = [
  ['paint_color', 'Paint', 'paint_colors'], ['finish', 'Finish', 'finishes'], ['rim_color', 'Rims', 'rim_colors'],
  ['stripes', 'Stripes', 'stripes'], ['stripe_color', 'Stripe colour', 'stripe_colors'], ['spoiler', 'Spoiler', 'spoilers'],
  ['roof_accessory', 'Roof', 'roof_accessories'], ['window_tint', 'Window tint', null],
];

export const loadCatalog = async () => (await fetch('/data/vehicle_customization.json')).json();

// `change(options)` is called with what the player just picked
export function carEditor(catalog, config, change) {
  const panel = document.createElement('div');
  panel.className = 'car-editor';
  panel.style.cssText = 'display:grid;grid-template-columns:auto auto;gap:6px 10px;align-items:center;background:rgba(16,18,22,0.9);color:#e8eaee;padding:14px 16px;border-radius:10px;font:13px system-ui,sans-serif';
  for (const [key, label, table] of ROWS) {
    const name = document.createElement('label');
    name.textContent = label;
    let input;
    if (table) {
      input = document.createElement('select');
      const choices = Array.isArray(catalog[table]) ? catalog[table] : Object.keys(catalog[table] || {});
      if (table === 'rim_colors' && !choices.includes('stock')) choices.unshift('stock');
      // the factory colour may not be in the list
      if (!choices.includes(config[key])) input.add(new Option('factory', ''));
      for (const value of choices) input.add(new Option(value.replace(/_/g, ' '), value));
      input.value = choices.includes(config[key]) ? config[key] : '';
      input.onchange = () => { if (input.value) change({ [key]: input.value }); };
    } else {
      input = document.createElement('input');
      input.type = 'range';
      input.min = 0; input.max = 1; input.step = 0.05;
      input.value = config[key];
      input.oninput = () => change({ [key]: Number(input.value) });
    }
    input.style.cssText = 'background:#22252b;color:inherit;border:1px solid #4a4e57;border-radius:6px;padding:3px 6px';
    panel.append(name, input);
  }
  return panel;
}
