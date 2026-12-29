// What a shader can do for the ground at no cost in triangles: five-foot flags
// with their joints square to the street, each its own shade, gum trodden into
// them; mottled asphalt; paint worn through where the tyres go.
// (shade.js has the noise, and puts it into everything that hangs in the haze)
const NOISE = `
#define grit shHash
#define blotch shNoise`;

const FLAGS = `
{
  vec2 q = vec2(gridTurn.x * vFlat.x + gridTurn.y * vFlat.y, -gridTurn.y * vFlat.x + gridTurn.x * vFlat.y) / 1.524;
  vec2 cell = floor(q), edge = (0.5 - abs(fract(q) - 0.5)) * 1.524;
  float px = length(fwidth(vFlat));
  float joint = max(1.0 - smoothstep(0.006, 0.006 + px, edge.x), 1.0 - smoothstep(0.006, 0.006 + px, edge.y));
  float shade = grit(cell);
  diffuseColor.rgb *= 0.9 + 0.17 * shade + step(0.94, grit(cell + 7.3)) * 0.14;
  diffuseColor.rgb *= 1.0 - joint * 0.45 * (1.0 - smoothstep(0.02, 0.09, px));
  // gum, long since black
  vec2 g = vFlat / 0.34, gi = floor(g);
  vec2 spot = (fract(g) - 0.5 - (vec2(grit(gi + 1.7), grit(gi + 9.2)) - 0.5) * 0.7) * 0.34;
  float gum = step(0.83, grit(gi)) * (1.0 - smoothstep(0.011, 0.014 + px, length(spot) - grit(gi + 3.1) * 0.012));
  diffuseColor.rgb *= 1.0 - gum * 0.55 * (1.0 - smoothstep(0.015, 0.05, px));
  diffuseColor.rgb *= 0.86 + 0.2 * blotch(vFlat * 0.55) + 0.06 * blotch(vFlat * 3.1);
}`;

const TARMAC = `
diffuseColor.rgb *= 0.8 + 0.26 * blotch(vFlat * 0.21) + 0.14 * blotch(vFlat * 1.3);`;

const PAINT = `
{
  float wear = blotch(vFlat * 1.7) * 0.6 + blotch(vFlat * 7.0) * 0.4;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.07, 0.075), smoothstep(0.46, 0.74, wear) * 0.85);
}`;

// `own` takes the joints from a `flat` attribute (along and across the street)
// in place of the map, for pavements that run every which way
export function wear(material, kind, angle = 0, own = false) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.gridTurn = { value: [Math.cos(angle), Math.sin(angle)] };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vFlat;${own ? '\nattribute vec2 flat2;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFlat = ${own ? 'flat2' : '(modelMatrix * vec4(transformed, 1.0)).xz'};`);
    if (kind === 'tarmac') shader.fragmentShader = `#define TARMAC true\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vFlat;\nuniform vec2 gridTurn;\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>${kind === 'flags' ? FLAGS : kind === 'paint' ? PAINT : TARMAC}`);
  };
  material.customProgramCacheKey = () => `wear-${kind}${own ? '-own' : ''}`;
}
