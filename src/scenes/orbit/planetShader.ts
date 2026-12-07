/**
 * Procedural Solar System: no textures, everything comes from 3D noise sampled on each
 * sphere (no seams, no pinched poles, nothing to download). Light comes from the Sun
 * at uSunPos, so every planet has its own day and night side.
 */

/** 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT) + fBm helpers. */
const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * snoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s;
}
`

export const sphereVertex = /* glsl */ `
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vObj = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const surfaceFragment = /* glsl */ `
uniform int uKind;
uniform float uTime;
uniform vec3 uSunPos;
uniform vec3 uAtmo;
uniform float uAtmoStrength;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColC;
uniform float uBands;
uniform vec3 uStorm;
uniform float uSeed;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
${NOISE}

void main() {
  vec3 q = normalize(vObj);
  vec3 p = q + uSeed;
  vec3 n = normalize(vNormalW);
  vec3 L = normalize(uSunPos - vPosW);
  vec3 v = normalize(cameraPosition - vPosW);
  float ndl = dot(n, L);
  float day = smoothstep(-0.12, 0.3, ndl);

  vec3 col;
  float spec = 0.0;
  vec3 emit = vec3(0.0);

  if (uKind == 0) {
    // Earth: oceans, continents, polar ice, city lights on the night side.
    float h = fbm(p * 1.7);
    if (h < 0.02) {
      col = mix(uColA * 1.2, uColA * 0.35, clamp((0.02 - h) * 3.0, 0.0, 1.0));
      spec = 0.7;
    } else {
      float t = clamp((h - 0.02) * 2.4, 0.0, 1.0);
      col = mix(uColB, vec3(0.42, 0.36, 0.22), smoothstep(0.15, 0.65, t));
      col = mix(col, vec3(0.9), smoothstep(0.75, 0.95, t));
      float city = smoothstep(0.7, 0.86, snoise(p * 26.0)) * smoothstep(0.04, 0.14, h);
      emit = vec3(1.0, 0.72, 0.38) * city * 1.1 * (1.0 - day);
    }
    float ice = smoothstep(0.8, 0.88, abs(q.y) + h * 0.1);
    col = mix(col, uColC, ice);
    spec *= 1.0 - ice;
  } else if (uKind == 1) {
    // Rocky, airless: mottled regolith with dark maria and bright specks.
    float base = fbm(p * 2.6) * 0.5 + 0.5;
    col = mix(uColC, uColB, base);
    col = mix(col, uColA * 0.7, smoothstep(0.1, 0.45, fbm(p * 1.1)) * 0.7);
    col += smoothstep(0.82, 0.95, snoise(p * 9.0)) * 0.12;
  } else if (uKind == 2) {
    // Venus: a sealed deck of sulphuric clouds, streaked by fast winds.
    float w = fbm(p * vec3(1.6, 4.5, 1.6) + vec3(uTime * 0.01, 0.0, 0.0));
    col = mix(uColC, uColB, w * 0.5 + 0.5);
    col = mix(col, uColA, smoothstep(0.2, 0.7, fbm(p * 3.0)) * 0.4);
  } else if (uKind == 3) {
    // Mars: rust plains, dark basalt, white polar caps.
    float base = fbm(p * 2.0);
    col = mix(uColA, uColB, smoothstep(-0.1, 0.45, base));
    col = mix(col, uColA * 1.25, smoothstep(0.55, 0.9, snoise(p * 5.0)) * 0.3);
    col = mix(col, uColC, smoothstep(0.86, 0.92, abs(q.y) + base * 0.06));
  } else if (uKind == 4) {
    // Gas giant: latitude bands warped by turbulence, with an optional storm.
    float warp = fbm(p * vec3(1.6, 5.0, 1.6) + vec3(uTime * 0.012, 0.0, 0.0));
    float bands = sin(q.y * uBands + warp * 2.0);
    col = mix(uColA, uColB, bands * 0.5 + 0.5);
    col = mix(col, uColA * 0.75, smoothstep(0.6, 0.95, abs(sin(q.y * uBands * 0.37 + warp))) * 0.35);
    if (uStorm.y > 0.0) {
      vec3 sc = normalize(vec3(cos(uTime * 0.02), uStorm.x, sin(uTime * 0.02)));
      float storm = smoothstep(uStorm.y, 0.0, length((q - sc) * vec3(1.0, 2.0, 1.0)));
      col = mix(col, uColC, storm * uStorm.z);
    }
  } else {
    // Ice giant: hazy, nearly featureless, faint bands and an optional dark spot.
    float warp = fbm(p * vec3(1.2, 3.0, 1.2) + vec3(uTime * 0.008, 0.0, 0.0));
    col = mix(uColA, uColB, (sin(q.y * uBands + warp * 1.4) * 0.5 + 0.5) * 0.45);
    if (uStorm.y > 0.0) {
      vec3 sc = normalize(vec3(cos(uTime * 0.03 + 1.0), uStorm.x, sin(uTime * 0.03 + 1.0)));
      float storm = smoothstep(uStorm.y, 0.0, length((q - sc) * vec3(1.0, 1.8, 1.0)));
      col = mix(col, uColC, storm * uStorm.z);
    }
  }

  vec3 lit = col * (0.02 + day * max(ndl, 0.0) * 1.3 + day * 0.06);
  vec3 hv = normalize(L + v);
  lit += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, hv), 0.0), 48.0) * spec * day;
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  lit += uAtmo * fres * (0.12 + day * 0.88) * uAtmoStrength * 0.8;
  lit += emit;
  gl_FragColor = vec4(lit, 1.0);
}
`

/** The Sun: boiling granulation, limb darkening, bright enough to bloom. */
export const sunFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColC;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
${NOISE}
void main() {
  vec3 p = normalize(vObj);
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  float g = fbm(p * 5.0 + vec3(0.0, uTime * 0.04, uTime * 0.02));
  float cells = snoise(p * 18.0 + uTime * 0.08) * 0.5 + 0.5;
  vec3 col = mix(uColA, uColB, smoothstep(-0.3, 0.6, g) * 0.75 + cells * 0.25);
  col = mix(col, uColC, smoothstep(0.35, 0.8, -g) * 0.6);
  float mu = max(dot(n, v), 0.0);
  col *= 0.55 + 0.45 * pow(mu, 0.6);
  gl_FragColor = vec4(col * 1.7, 1.0);
}
`

export const cloudFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uSunPos;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
${NOISE}
void main() {
  vec3 p = normalize(vObj);
  vec3 n = normalize(vNormalW);
  float c = fbm(p * 2.6 + vec3(uTime * 0.012, 0.0, uTime * 0.006));
  float a = smoothstep(0.08, 0.55, c) * 0.85;
  float ndl = dot(n, normalize(uSunPos - vPosW));
  float day = smoothstep(-0.12, 0.3, ndl);
  gl_FragColor = vec4(vec3(0.02 + day * max(ndl, 0.0) * 1.1), a);
}
`

export const atmosphereVertex = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

/** Back faces of a slightly larger sphere: a halo brightest at the limb, lit side only. */
export const atmosphereFragment = /* glsl */ `
uniform vec3 uAtmo;
uniform vec3 uSunPos;
uniform float uStrength;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  float rim = pow(smoothstep(0.0, 0.45, -dot(n, v)), 1.6);
  float lit = smoothstep(-0.4, 0.5, dot(n, normalize(uSunPos - vPosW))) * 0.88 + 0.12;
  gl_FragColor = vec4(uAtmo * rim * lit * uStrength, 1.0);
}
`

export const ringVertex = /* glsl */ `
varying vec3 vLocal;
varying vec3 vPosW;
void main() {
  vLocal = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const ringFragment = /* glsl */ `
uniform vec3 uSunPos;
uniform vec3 uCenter;
uniform float uPlanetRadius;
uniform float uInner;
uniform float uOuter;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uBands;
varying vec3 vLocal;
varying vec3 vPosW;
${NOISE}
void main() {
  float r = length(vLocal.xy);
  float t = (r - uInner) / (uOuter - uInner);
  float bands = 0.6 + 0.4 * sin(t * uBands + snoise(vec3(t * 6.0, 0.0, 0.0)) * 1.6);
  bands *= 0.75 + 0.25 * snoise(vec3(t * 40.0, 1.7, 0.0));
  float gap = smoothstep(0.0, 0.02, abs(t - 0.62) - 0.025);
  float edge = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.85, t);
  float a = bands * gap * edge * uOpacity;
  // The planet's shadow falling on the ring.
  vec3 S = normalize(uSunPos - uCenter);
  vec3 q = vPosW - uCenter;
  float d = dot(q, S);
  float shadow = (d < 0.0 && length(q - S * d) < uPlanetRadius) ? 0.12 : 1.0;
  vec3 col = mix(uColor * 0.7, uColor * 1.1, bands) * shadow;
  gl_FragColor = vec4(col, a);
}
`
