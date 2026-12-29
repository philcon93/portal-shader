import { STEPS } from '../settings'
import { finishGlsl, noiseGlsl, vertexShader } from './noise'

/**
 * Arcane veil. Organic cells crawl across the opening while a lattice of
 * glyphs fades in and out. The marks are spread over the whole surface.
 *
 * Extra uniforms beyond the shared set: uPattern scales the glyph lattice.
 */

export { vertexShader }

export const fragmentShader = /* glsl */ `
${noiseGlsl}

float glyph(vec2 local, float seed) {
  // A few strokes inside each cell: a bar, a hook and a ring fragment.
  float bar = 1.0 - smoothstep(0.035, 0.09, abs(local.x) + abs(local.y) * 0.12);
  float hook = 1.0 - smoothstep(0.045, 0.11, abs(length(local - vec2(0.06, -0.03)) - 0.22));
  float slash = 1.0 - smoothstep(0.03, 0.08, abs(local.x * 0.75 + local.y));
  float pick = step(0.33, seed) + step(0.66, seed);
  float mark = pick < 1.0 ? bar : (pick < 2.0 ? hook : slash);
  float inside = step(max(abs(local.x), abs(local.y)), 0.36);
  return mark * inside;
}

vec4 veil(vec3 p) {
  float z = max(-p.z, 0.0);
  vec2 crawl = vec2(sin(uFlow * 0.4) * 0.05, uFlow * 0.09);
  vec2 uv = p.xy + crawl + (vec2(
    fbm(vec3(p.xy * 1.5, uFlow * 0.22 + z)),
    fbm(vec3(p.yx * 1.6, uFlow * 0.2))
  ) - 0.5) * uDistortion * 0.24;

  vec3 q = vec3(uv * 2.6, z * 1.05 + uFlow * 0.1);
  float cells = worley(q);
  float membrane = 1.0 - smoothstep(0.015, 0.12, cells);
  float flesh = fbm(q * 1.35);
  float breath = 0.5 + 0.5 * sin(uFlow * 0.9 + flesh * 5.0);

  float scale = 6.4 * uPattern;
  vec2 grid = uv * scale;
  vec2 cell = floor(grid);
  vec2 local = fract(grid) - 0.5;
  float seed = hash13(vec3(cell, floor(uFlow * 0.4)));
  float appear = smoothstep(0.2, 0.65, hash13(vec3(cell + 8.0, floor(uFlow * 0.25 + seed))));
  float mark = glyph(local, seed) * appear * breath;

  vec3 col = mix(uOuter * 0.7, uInner, clamp(flesh * 0.7 + membrane * 0.45, 0.0, 1.0));
  col = mix(col, uAccent, clamp(mark * 1.35 + membrane * 0.18, 0.0, 1.0));

  float fade = exp(-z * 0.32 / max(uDepth, 0.15));
  float density = (0.5 + membrane * 0.55 + flesh * 0.25 + mark * 0.7) * fade;
  return vec4(col * (0.36 + membrane * 0.5 + mark * 1.7 + flesh * 0.2), density);
}

void main() {
  vec3 rd = normalize(vWorld - cameraPosition);
  float travel = uDepth * 1.7;
  float stepSize = travel / ${STEPS}.0;
  float jitter = marchJitter();

  vec3 light = vec3(0.0);
  float through = 1.0;
  for (int i = 0; i < ${STEPS}; i++) {
    vec3 p = vWorld + rd * (float(i) + jitter) * stepSize;
    vec4 layer = veil(p);
    float alpha = 1.0 - exp(-layer.a * 2.0 * stepSize);
    light += layer.rgb * alpha * through;
    through *= 1.0 - alpha;
  }
  light += uOuter * 0.18 * through;

${finishGlsl}
}
`
