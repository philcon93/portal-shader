import { STEPS } from '../settings'
import { finishGlsl, noiseGlsl, vertexShader } from './noise'

/**
 * Liquid membrane. Travelling waves and caustic veins cover the whole opening.
 * A second sheet sits behind the first, so parallax reads as depth in the water
 * rather than a tunnel.
 *
 * Extra uniforms beyond the shared set: uPattern scales the caustic frequency.
 */

export { vertexShader }

export const fragmentShader = /* glsl */ `
${noiseGlsl}

float waveField(vec2 uv, float z) {
  float t = uFlow;
  float w = 0.0;
  w += sin(uv.x * 8.4 + t * 1.5 + z * 1.4);
  w += sin(uv.y * 6.8 - t * 1.15 + uv.x * 1.7);
  w += sin((uv.x * 0.7 + uv.y) * 5.1 + t * 0.85);
  w += (fbm(vec3(uv * 1.9, t * 0.28 + z)) - 0.5) * 1.8 * uDistortion;
  return w;
}

vec4 liquid(vec3 p, float sheet) {
  float z = max(-p.z, 0.0) + sheet;
  vec2 uv = p.xy;
  float wave = waveField(uv, z);
  vec2 warped = uv + vec2(wave, waveField(uv.yx + 1.7, z)) * 0.045 * uDistortion;

  float caustic = 0.0;
  caustic += pow(max(sin(waveField(warped * 1.2, z) * (3.6 * uPattern)), 0.0), 8.0);
  caustic += pow(max(sin((warped.x - warped.y) * 11.0 * uPattern + uFlow * 2.0), 0.0), 12.0);
  float film = fbm(vec3(warped * 2.8, uFlow * 0.35 + z));
  float ripple = 0.5 + 0.5 * sin(wave * 2.4 + film * 3.0);

  float veins = clamp(caustic * 0.95 + ripple * 0.2, 0.0, 1.0);
  vec3 col = mix(uOuter, uInner, clamp(film * 0.5 + ripple * 0.4, 0.0, 1.0));
  col = mix(col, uAccent, veins * 0.72);

  float fade = exp(-z * 0.4 / max(uDepth, 0.15));
  float density = (0.5 + veins * 0.65 + film * 0.22) * fade;
  return vec4(col * (0.38 + veins * 1.05 + film * 0.18), density);
}

void main() {
  vec3 rd = normalize(vWorld - cameraPosition);
  float travel = uDepth * 1.6;
  float stepSize = travel / ${STEPS}.0;
  float jitter = marchJitter();

  vec3 light = vec3(0.0);
  float through = 1.0;
  for (int i = 0; i < ${STEPS}; i++) {
    float t = (float(i) + jitter) * stepSize;
    vec3 p = vWorld + rd * t;
    // Offset the far sheet along the view ray so the water has parallax.
    vec4 nearSheet = liquid(p, 0.0);
    vec4 farSheet = liquid(p + rd * 0.22, 0.7);
    vec4 layer = mix(farSheet, nearSheet, 0.58);
    float alpha = 1.0 - exp(-layer.a * 1.9 * stepSize);
    light += layer.rgb * alpha * through;
    through *= 1.0 - alpha;
  }
  light += uOuter * 0.22 * through;

${finishGlsl}
}
`
