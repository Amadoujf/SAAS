/**
 * Shaders de l'objet 3D du hero (WebGL 1, GLSL ES 1.0). Un triangle couvre l'écran ;
 * le fragment shader lance un rayon par pixel vers une forme implicite (deux sphères
 * fusionnées, déformées par une onde), l'éclaire (diffus, spéculaire, reflet de Fresnel
 * irisé) et ajoute un halo lumineux autour. Fond transparent : la forme flotte sur le
 * hero de l'entreprise.
 */
export const ORB_VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const ORB_FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform float uScroll;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float map(vec3 p) {
  float t = uTime;
  p.yz *= rot(0.35 * t + uPointer.y * 0.6);
  p.xz *= rot(0.27 * t + uPointer.x * 0.8);
  float wave = 0.14 + 0.1 * uScroll;
  float core = length(p) - 1.0;
  core += wave * sin(2.6 * p.x + 1.3 * t) * sin(2.9 * p.y + 1.1 * t) * sin(2.4 * p.z + 0.9 * t);
  vec3 q = p - vec3(1.25 * sin(0.55 * t), 0.7 * cos(0.43 * t), 0.5 * sin(0.31 * t));
  float moon = length(q) - 0.42;
  return smin(core, moon, 0.55);
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  vec3 ro = vec3(0.0, 0.0, 5.0);
  vec3 rd = normalize(vec3(uv * 1.05, -1.6));

  float d = 0.0;
  float glow = 0.0;
  bool hit = false;
  vec3 p = ro;
  for (int i = 0; i < 64; i++) {
    p = ro + rd * d;
    float h = map(p);
    glow += 0.012 / (0.02 + h * h);
    if (h < 0.001) { hit = true; break; }
    d += h * 0.9;
    if (d > 9.0) break;
  }

  vec3 col = vec3(0.0);
  float alpha = 0.0;
  if (hit) {
    vec3 n = normalAt(p);
    vec3 l = normalize(vec3(0.6, 0.8, 0.9));
    float diff = max(dot(n, l), 0.0);
    float spec = pow(max(dot(reflect(-l, n), -rd), 0.0), 48.0);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 2.5);
    // Teinte en couche mince (arc-en-ciel discret) mêlée aux couleurs de la marque.
    float k = 0.5 + 0.5 * sin(3.0 * n.y + 2.0 * n.x + uTime * 0.6);
    vec3 film = 0.5 + 0.5 * cos(6.2831 * (fres * 1.4 + k * 0.6 + vec3(0.0, 0.33, 0.67)));
    vec3 iris = mix(mix(uA, uB, k), film, 0.45);
    // Corps presque transparent (bulle de verre) : opacité portée par le liseré et les
    // reflets, lisible sur fond clair comme sur fond sombre.
    col = iris * (0.25 + 0.35 * diff) + iris * fres * 1.6 + vec3(1.0) * spec * 1.2;
    alpha = clamp(0.1 + 0.18 * diff + fres * 0.95 + spec, 0.0, 1.0);
  }
  // Halo autour de la forme (additif), plus fort au contact de sa surface.
  vec3 halo = mix(uA, uB, 0.5 + 0.5 * uv.y) * glow * 0.011;
  col += halo;
  alpha = max(alpha, clamp(length(halo) * 1.6, 0.0, 0.85));
  gl_FragColor = vec4(min(col, vec3(1.0)) * alpha, alpha);
}
`;

/** Couleur CSS (#rgb, #rrggbb, rgb(...)) en triplet 0..1 ; `fallback` si illisible. */
export function readColor(value: string, fallback: [number, number, number]): [number, number, number] {
  const v = value.trim();
  let m = /^#([0-9a-f]{3})$/i.exec(v);
  if (m) {
    const h = m[1]!;
    return [0, 1, 2].map((i) => parseInt(h[i]! + h[i]!, 16) / 255) as [number, number, number];
  }
  m = /^#([0-9a-f]{6})/i.exec(v);
  if (m) {
    const h = m[1]!;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  }
  const rgb = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(v);
  if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255];
  return fallback;
}
