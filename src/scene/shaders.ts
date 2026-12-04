// GLSL for the hologram. Style follows brainiact's glow point shaders: soft round
// additive sprites, a twinkle, and a scan band sweeping the figure.

export const bodyVert = /* glsl */ `
  attribute vec3 aStart;
  attribute float aRand;
  uniform float uTime;
  uniform float uIntro;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uScale;
  uniform float uScanY;
  uniform float uPulse;
  uniform float uSkin;
  uniform vec3 uBase;
  uniform vec3 uScan;
  uniform vec3 uPulseColor;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float t = smoothstep(aRand * 0.55, aRand * 0.55 + 0.45, uIntro);
    t = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(aStart, position, t);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float scan = exp(-pow((p.y - uScanY) / 2.2, 2.0));
    float tw = 0.55 + 0.45 * sin(uTime * 1.7 + aRand * 60.0);
    float wave = 0.5 + 0.5 * sin(uTime * 3.2 - p.y * 0.12);

    vColor = mix(uBase, uScan, scan);
    vColor = mix(vColor, uPulseColor, uPulse * wave * 0.85);
    vColor = mix(vColor, vec3(1.0), uSkin * 0.55 * wave);
    vAlpha = (0.16 + 0.22 * tw + scan * 0.8 + (uPulse + uSkin) * wave * 0.35) * (0.35 + 0.65 * t);

    gl_PointSize = uSize * uPixelRatio * (1.0 + scan * 1.2 + (uPulse + uSkin) * wave * 0.6) * (uScale / -mv.z);
  }
`;

export const organVert = /* glsl */ `
  attribute float aRand;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uScale;
  uniform float uActive;
  uniform float uInvolved;
  uniform float uReveal;
  uniform vec3 uColor;
  uniform vec3 uCenter;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // active organs breathe around their anchor
    float breathe = 1.0 + uActive * 0.04 * sin(uTime * 3.0);
    vec3 p = uCenter + (position - uCenter) * breathe;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float tw = 0.5 + 0.5 * sin(uTime * 2.3 + aRand * 50.0);
    float base = 0.14 + 0.22 * uInvolved;
    vAlpha = (base + uActive * (0.55 + 0.35 * tw)) * uReveal;
    vColor = mix(uColor * 0.8, vec3(1.0), uActive * 0.25 * tw);
    gl_PointSize = uSize * uPixelRatio * (0.8 + uActive * 0.9 + uInvolved * 0.2) * (uScale / -mv.z);
  }
`;

export const streamVert = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uPixelRatio;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = aAlpha;
    gl_PointSize = aSize * uPixelRatio * (uScale / -mv.z);
  }
`;

export const streamFrag = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    float core = 1.0 - smoothstep(0.0, 0.5, d);
    float hot = 1.0 - smoothstep(0.0, 0.18, d);
    vec3 col = mix(uColor, vec3(1.0), hot * 0.7);
    gl_FragColor = vec4(col, core * vAlpha);
  }
`;

export const pathVert = /* glsl */ `
  attribute float aU;
  uniform float uHead;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float shown = step(aU, uHead);
    float dash = 0.5 + 0.5 * sin(aU * 900.0 - uTime * 6.0);
    vAlpha = mix(0.06, 0.32 + 0.3 * dash, shown);
    gl_PointSize = (0.28 + shown * 0.3) * uPixelRatio * (uScale / -mv.z);
  }
`;

export const softFrag = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    float a = 1.0 - smoothstep(0.05, 0.5, d);
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;

export const tintFrag = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    float a = 1.0 - smoothstep(0.05, 0.5, d);
    gl_FragColor = vec4(uColor, a * vAlpha);
  }
`;

export const padVert = /* glsl */ `
  attribute float aRing;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float ang = uTime * (0.08 + aRing * 0.02) * (mod(aRing, 2.0) < 1.0 ? 1.0 : -1.0);
    p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float pulse = 0.5 + 0.5 * sin(uTime * 2.0 - length(position.xz) * 0.08);
    vAlpha = 0.12 + 0.25 * pulse;
    gl_PointSize = 0.5 * uPixelRatio * (uScale / -mv.z);
  }
`;
