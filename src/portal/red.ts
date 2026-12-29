import { STEPS } from '../settings'
import { finishGlsl, noiseGlsl, vertexShader } from './noise'

/**
 * Molten wall. Dark crust plates, bright cracks and rising heat cover the whole
 * opening. The shimmer warps the surface; nothing pulls toward a centre.
 *
 * Extra uniforms beyond the shared set: uPattern scales the crack network.
 */

export { vertexShader }

export const fragmentShader = /* glsl */ `
${noiseGlsl}

vec4 molten(vec3 p) {
  float z = max(-p.z, 0.0);
  vec2 uv = p.xy;

  // Heat shimmer travels upward across the whole wall.
  float shimmer = fbm(vec3(uv * 2.6, uFlow * 0.7 + z * 0.6));
  uv += (vec2(shimmer, fbm(vec3(uv.yx * 2.3 + 4.0, uFlow * 0.45))) - 0.5) * uDistortion * 0.2;
  uv.y += z * 0.04;

  // Convection rises. Depth only shifts the sample, it does not focus it.
  vec3 q = vec3(uv.x * (2.4 * uPattern), uv.y * (2.4 * uPattern) - uFlow * 0.55, z * 1.2);

  float plates = worley(q);
  float crack = 1.0 - smoothstep(0.02, 0.09 + uDistortion * 0.025, plates);
  float crust = ridged(q * 1.35 + vec3(0.0, uFlow * 0.12, 0.0));
  float heat = fbm(q * 0.9 + vec3(uFlow * 0.04, -uFlow * 0.28, 0.0));
  float ember = pow(crack, 1.4) * (0.45 + heat);

  vec3 col = mix(uOuter * 0.35, uOuter, clamp(crust * 0.7 + heat * 0.2, 0.0, 1.0));
  col = mix(col, uInner, clamp(ember * 1.25, 0.0, 1.0));
  col = mix(col, uAccent, clamp(crack * heat * 0.7, 0.0, 1.0));

  float fade = exp(-z * 0.35 / max(uDepth, 0.15));
  float density = (0.62 + crust * 0.4 + crack * 0.65) * fade;
  return vec4(col * (0.42 + ember * 1.45 + crust * 0.15), density);
}

void main() {
  vec3 rd = normalize(vWorld - cameraPosition);
  float travel = uDepth * 1.8;
  float stepSize = travel / ${STEPS}.0;
  float jitter = marchJitter();

  vec3 light = vec3(0.0);
  float through = 1.0;
  for (int i = 0; i < ${STEPS}; i++) {
    vec3 p = vWorld + rd * (float(i) + jitter) * stepSize;
    vec4 layer = molten(p);
    float alpha = 1.0 - exp(-layer.a * 2.1 * stepSize);
    light += layer.rgb * alpha * through;
    through *= 1.0 - alpha;
  }
  light += uOuter * 0.2 * through;

${finishGlsl}
}
`
