import { NOISE_SIZE, PORTAL_HEIGHT, PORTAL_WIDTH, PULSES } from '../settings'

/** Shared GLSL used by every portal wall. Each variant supplies its own pattern. */

export const vertexShader = /* glsl */ `
varying vec3 vWorld;
varying vec2 vLocal;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vLocal = position.xy;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const noiseGlsl = /* glsl */ `
precision highp sampler3D;

uniform sampler3D uNoise;
uniform float uTime;
uniform float uFlow;
uniform float uDistortion;
uniform float uPattern;
uniform float uRimGlow;
uniform float uDepth;
uniform float uHover;
uniform vec3 uOuter;
uniform vec3 uInner;
uniform vec3 uAccent;
uniform vec3 uRim;
uniform vec4 uPulses[${PULSES}];

varying vec3 vWorld;
varying vec2 vLocal;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(uNoise, (cell + f + 0.5) / ${NOISE_SIZE}.0).r;
}

float fbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += noise(p) * amp;
    p = p * 2.03 + vec3(1.7, 9.2, 4.1);
    amp *= 0.5;
  }
  return sum;
}

float ridged(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
    sum += n * n * amp;
    p = p * 2.11 + vec3(2.4, 1.3, 5.7);
    amp *= 0.5;
  }
  return sum;
}

// Distance to the nearest cell border. Low values are cracks or veins.
float worley(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  float nearest = 8.0;
  float second = 8.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 offset = vec3(float(x), float(y), float(z));
        vec3 feature = offset + vec3(
          hash13(cell + offset),
          hash13(cell + offset + 19.1),
          hash13(cell + offset + 47.7)
        );
        float d = length(feature - f);
        if (d < nearest) {
          second = nearest;
          nearest = d;
        } else if (d < second) {
          second = d;
        }
      }
    }
  }
  return second - nearest;
}

float edgeDistance(vec2 p) {
  vec2 halfSize = vec2(${PORTAL_WIDTH} * 0.5, ${PORTAL_HEIGHT} * 0.5);
  vec2 d = halfSize - abs(p);
  return min(d.x, d.y);
}

float pulseField(vec2 local) {
  float sum = 0.0;
  for (int i = 0; i < ${PULSES}; i++) {
    float age = uTime - uPulses[i].w;
    float dist = length(local - uPulses[i].xy);
    float ring = dist - age * 1.45;
    sum += exp(-ring * ring * 90.0) * exp(-age * 1.25);
  }
  return sum;
}

float marchJitter() {
  return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
}
`

export const finishGlsl = /* glsl */ `
  float edge = edgeDistance(vLocal);
  float crackle = fbm(vec3(vLocal * 6.4, uFlow * 0.55));
  float spark = pow(max(1.0 - abs(crackle - 0.5) * 2.2, 0.0), 5.0);
  float rim = exp(-max(edge, 0.0) * 20.0) * (0.4 + spark * 1.5);
  rim *= uRimGlow * (0.8 + uHover * 0.8);

  float pulse = pulseField(vLocal);
  light += uRim * rim * 1.05;
  light += uRim * pulse * 0.95;
  light += uAccent * pulse * 0.25;

  float seat = smoothstep(0.0, 0.05, edge);
  light *= mix(0.42, 1.0, seat);
  gl_FragColor = vec4(light, 1.0);
`
