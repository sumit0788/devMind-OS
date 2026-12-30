/** Shared by every material: where a file is right now, and how a shockwave pushes things around. */
const COMMON = /* glsl */ `
  uniform float uTime;
  uniform float uForm;      // 0 burst, 1 layers, 2 ripple, 3 tunnel
  uniform float uIntro;     // 0 scattered, 1 assembled
  uniform float uBlast;     // seconds since the last change
  uniform float uForce;     // 0 when people prefer less motion
  uniform float uFocus;     // 1 while a change has everybody's attention
  uniform float uScale;     // pixels per unit, one unit away from the camera
  uniform vec3 uOrigin;
  uniform highp sampler2D uFiles;

  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  vec3 hash3(float n) { return vec3(hash(n), hash(n + 17.1), hash(n + 41.7)) * 2.0 - 1.0; }
  mat2 rotate(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

  /** Progress between two shapes. Every particle leaves at its own moment. */
  float stagger(float seed) { return smoothstep(0.0, 1.0, clamp(fract(uForm) * 1.7 - seed * 0.7, 0.0, 1.0)); }

  vec3 assemble(vec3 p, float seed) {
    float k = clamp(uIntro * 1.6 - seed * 0.6, 0.0, 1.0);
    k = 1.0 - pow(1.0 - k, 4.0);
    p.xz = rotate((1.0 - k) * 4.0) * p.xz;
    return mix(p * 4.0 + hash3(seed * 311.0) * 26.0, p, k);
  }

  /** A shell of pressure that runs outwards and lets everything fall back into place. */
  vec3 shock(vec3 p) {
    vec3 away = p - uOrigin;
    float d = length(away) + 0.001;
    float shell = exp(-pow((d - uBlast * 10.0) / 1.9, 2.0)) * exp(-uBlast * 1.1);
    float crater = exp(-d * 0.6) * (1.0 - exp(-uBlast * 9.0)) * exp(-uBlast * 1.2) * 2.2;
    return p + (away / d) * (shell * 1.9 + crater) * uForce;
  }

  vec4 fileInfo(int i) { return texelFetch(uFiles, ivec2(i, 4), 0); }  // hop, layer, size, seed

  vec3 filePosition(int i) {
    int from = int(min(floor(uForm), 3.0));
    float seed = fileInfo(i).w;
    vec3 p = mix(texelFetch(uFiles, ivec2(i, from), 0).xyz, texelFetch(uFiles, ivec2(i, min(from + 1, 3)), 0).xyz, stagger(seed));
    return shock(assemble(p, seed));
  }

  /** How strongly a file burns: the change reaches it one import at a time. */
  float heatAt(float hop) {
    if (hop > 90.0) return 0.0;
    float since = uBlast - 0.12 - hop * 0.26;
    return smoothstep(0.0, 0.16, since) * exp(-max(since - 1.2, 0.0) * 0.95);
  }

  /** Violet where data is stored, ice blue where people look. */
  vec3 layerColor(float layer) {
    return mix(vec3(0.10, 0.52, 0.86), vec3(0.34, 0.16, 0.86), smoothstep(0.0, 9.0, layer));
  }
`;

/** Colour of glowing matter, from dull red to nearly white. */
const EMBER = /* glsl */ `
  vec3 ember(float heat) {
    return vec3(1.0, 0.075, 0.012) * smoothstep(0.0, 0.5, heat) * 1.5
      + vec3(1.0, 0.33, 0.04) * smoothstep(0.35, 0.9, heat) * 2.2
      + vec3(1.0, 0.72, 0.38) * smoothstep(0.8, 1.5, heat) * 3.5;
  }
`;

/** The room the crystals reflect: one warm lamp above, a cold strip on the left, a faint glow from below. */
const STUDIO = /* glsl */ `
  vec3 studio(vec3 d) {
    vec3 light = mix(vec3(0.004, 0.006, 0.014), vec3(0.035, 0.06, 0.11), smoothstep(-0.5, 1.0, d.y));
    light += vec3(1.0, 0.96, 0.9) * 4.2 * smoothstep(0.84, 0.93, dot(d, normalize(vec3(0.55, 0.75, 0.42))));
    light += vec3(0.32, 0.68, 1.0) * 1.9 * smoothstep(0.17, 0.06, abs(d.x + 0.74)) * smoothstep(0.75, 0.35, abs(d.y));
    light += vec3(0.4, 0.2, 0.9) * 0.45 * smoothstep(-0.35, -0.95, d.y);
    return light;
  }
`;

const FIRELIGHT = /* glsl */ `
  uniform float uFlash;
  /** Light the explosion throws on a surface. */
  vec3 firelight(vec3 view, vec3 normal, vec3 fire) {
    vec3 to = fire - view;
    float d2 = dot(to, to);
    vec3 l = to / sqrt(d2 + 0.0001);
    float shine = pow(max(dot(reflect(-l, normal), normalize(-view)), 0.0), 24.0);
    return vec3(1.0, 0.42, 0.13) * uFlash * (max(dot(normal, l), 0.0) + shine * 2.5) * 4.5 / (1.0 + d2 * 0.7);
  }
`;

const FINISH = /* glsl */ `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

export const fileVertex = /* glsl */ `
  attribute float aIndex;
  uniform float uHover;
  varying vec3 vView;
  varying vec3 vFire;
  varying vec3 vTint;
  varying float vHeat;
  varying float vHover;
  varying float vQuiet;
  ${COMMON}
  void main() {
    int i = int(aIndex + 0.5);
    vec4 info = fileInfo(i);
    vHeat = heatAt(info.x);
    vHover = abs(uHover - aIndex) < 0.5 ? 1.0 : 0.0;
    vQuiet = info.x > 90.0 ? uFocus : 0.0;
    vTint = mix(vec3(0.75, 0.86, 1.0), layerColor(info.y), 0.72);

    // Each crystal hangs at its own angle, turns slowly, and tumbles when it is hit.
    float turn = uTime * (0.12 + info.w * 0.25) + info.w * 20.0 + vHeat * 1.6 * uForce;
    vec3 p = position;
    p.xz = rotate(turn) * p.xz;
    p.xy = rotate((info.w - 0.5) * 1.6 + vHeat * 0.9 * uForce) * p.xy;
    p *= info.z * (1.0 + vHeat * 0.3 + vHover * 0.45) * smoothstep(0.0, 0.25, uIntro);

    vec4 view = modelViewMatrix * vec4(filePosition(i) + p, 1.0);
    vView = view.xyz;
    vFire = (modelViewMatrix * vec4(uOrigin, 1.0)).xyz;
    gl_Position = projectionMatrix * view;
  }
`;

export const fileFragment = /* glsl */ `
  uniform float uDim;
  varying vec3 vView;
  varying vec3 vFire;
  varying vec3 vTint;
  varying float vHeat;
  varying float vHover;
  varying float vQuiet;
  ${EMBER}
  ${STUDIO}
  ${FIRELIGHT}
  void main() {
    vec3 normal = normalize(cross(dFdx(vView), dFdy(vView)));
    vec3 eye = normalize(vView);
    float facing = clamp(dot(normal, -eye), 0.0, 1.0);
    float fresnel = 0.05 + 0.95 * pow(1.0 - facing, 5.0);

    // Glass: the room seen through it, split a little by colour, and the room mirrored on it.
    vec3 through = vec3(studio(refract(eye, normal, 0.70)).r, studio(refract(eye, normal, 0.67)).g, studio(refract(eye, normal, 0.64)).b);
    vec3 color = through * vTint * 2.2 + vTint * vTint * (0.05 + 0.5 * facing * facing) + studio(reflect(eye, normal)) * (fresnel + 0.13);
    color *= 1.0 + vHover * 2.2;
    color *= mix(1.0, 0.2, vQuiet);
    color += firelight(vView, normal, vFire) * mix(vec3(1.0), vTint, 0.35);

    // Burning files glow from the inside.
    color = mix(color, color * 0.35, min(vHeat, 1.0)) + ember(vHeat * (0.72 + facing * 0.5)) * 0.7;

    float haze = exp(-max(-vView.z - 17.0, 0.0) * 0.085);
    gl_FragColor = vec4(color * haze * uDim, 1.0);
    ${FINISH}
  }
`;

/** Imports are thin ribbons that always face the camera. */
export const linkVertex = /* glsl */ `
  attribute vec2 aPair;
  attribute float aAlong;
  attribute float aSide;
  attribute float aSeed;
  varying float vAlong;
  varying float vSide;
  varying float vSeed;
  varying float vHeat;
  varying float vStrength;
  varying vec3 vColor;
  ${COMMON}
  void main() {
    int from = int(aPair.x + 0.5), to = int(aPair.y + 0.5);
    vec4 a = fileInfo(from), b = fileInfo(to);
    vec3 start = filePosition(from), end = filePosition(to);
    vec3 middle = (start + end) * 0.5;
    float bow = 0.13 * distance(start, end) * (1.0 - smoothstep(2.4, 3.0, uForm));
    middle += normalize(middle + hash3(aSeed) * 0.6) * bow;
    float t = aAlong;
    vec3 p = mix(mix(start, middle, t), mix(middle, end, t), t);
    vec3 along = mix(middle - start, end - middle, t);

    // Only imports the change really travels along burn.
    bool carries = a.x < 90.0 && b.x < 90.0 && a.x > b.x + 0.5;
    vHeat = carries ? heatAt(mix(a.x, b.x, t)) : 0.0;
    vColor = mix(layerColor(a.y), layerColor(b.y), t);
    vAlong = t;
    vSide = aSide;
    vSeed = aSeed;

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vec3 tangent = (modelViewMatrix * vec4(along, 0.0)).xyz;
    vec3 across = normalize(cross(tangent, view.xyz) + 0.00001);
    float wanted = 0.014 + vHeat * 0.03;
    float width = max(wanted, 1.1 * -view.z / uScale);  // never thinner than the screen can show
    view.xyz += across * aSide * width;

    vStrength = wanted / width * uIntro * uIntro
      * exp(-max(-view.z - 17.0, 0.0) * 0.09)
      * mix(1.0, 0.3, smoothstep(2.3, 3.0, uForm))
      * mix(1.0, carries ? 1.0 : 0.22, uFocus);
    gl_Position = projectionMatrix * view;
  }
`;

export const linkFragment = /* glsl */ `
  uniform float uTime;
  uniform float uDim;
  varying float vAlong;
  varying float vSide;
  varying float vSeed;
  varying float vHeat;
  varying float vStrength;
  varying vec3 vColor;
  ${EMBER}
  void main() {
    float profile = 1.0 - vSide * vSide;
    float pulse = pow(fract(vAlong + uTime * (0.1 + fract(vSeed * 7.7) * 0.16) + vSeed), 40.0);
    vec3 color = vColor * 0.24 + mix(vColor, vec3(0.8, 0.92, 1.0), 0.6) * pulse * 2.2 + ember(vHeat) * 0.5;
    gl_FragColor = vec4(color * profile * vStrength * uDim, 1.0);
    ${FINISH}
  }
`;

/** Dust floats around the files. What is out of focus turns into soft, faint discs, as in a photograph. */
export const dustVertex = /* glsl */ `
  attribute vec3 aShape1;
  attribute vec3 aShape2;
  attribute vec3 aShape3;
  attribute float aSeed;
  uniform float uFlash;
  uniform float uFocusDistance;
  varying vec3 vColor;
  varying float vBlur;
  ${COMMON}
  vec3 shape(int i) { return i == 0 ? position : i == 1 ? aShape1 : i == 2 ? aShape2 : aShape3; }
  void main() {
    int from = int(min(floor(uForm), 3.0));
    vec3 p = mix(shape(from), shape(min(from + 1, 3)), stagger(aSeed));

    float spiral = 1.0 - smoothstep(0.0, 0.8, uForm);
    p.xz = rotate(uTime * 0.35 / (1.0 + length(p.xz) * 0.2) * spiral) * p.xz;
    p += sin(uTime * 0.4 + hash3(aSeed * 19.0) * 6.0) * 0.18;
    p.z = mix(p.z, mod(p.z + 56.0 + uTime * 7.0, 70.0) - 56.0, smoothstep(2.5, 3.0, uForm));
    p.y += sin(length(p.xz) * 1.4 - uTime * 1.6) * 0.35 * (1.0 - abs(clamp(uForm, 1.0, 3.0) - 2.0));
    p = shock(assemble(p, aSeed));

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    float distanceToFire = distance(p, uOrigin);
    vec3 lit = vec3(1.0, 0.4, 0.12) * uFlash * 4.0 / (1.0 + distanceToFire * distanceToFire * 0.45);

    float sharp = (0.014 + 0.026 * pow(hash(aSeed * 97.0), 4.0)) * uScale / -view.z;
    float blur = abs(1.0 / -view.z - 1.0 / uFocusDistance) * uScale * 0.42;
    float size = clamp(sharp + blur, 1.5, 46.0);
    vBlur = clamp(blur / 6.0, 0.0, 1.0);
    float spreadOut = min(1.0, (sharp * sharp + 2.0) / (size * size) * 1.7);
    vColor = (mix(vec3(0.45, 0.62, 0.9), layerColor(hash(aSeed * 53.0) * 9.0), 0.6) * mix(0.34, 0.12, uFocus) + lit)
      * spreadOut * smoothstep(1.0, 4.0, -view.z) * exp(-max(-view.z - 20.0, 0.0) * 0.05);
    gl_PointSize = size;
    gl_Position = projectionMatrix * view;
  }
`;

export const dustFragment = /* glsl */ `
  uniform float uDim;
  varying vec3 vColor;
  varying float vBlur;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float disc = smoothstep(1.0, 0.82, d) * (0.75 + 0.25 * d * d);
    float point = pow(max(1.0 - d, 0.0), 1.5) * 1.6;
    gl_FragColor = vec4(vColor * mix(point, disc, vBlur) * uDim, 1.0);
    ${FINISH}
  }
`;

/** Sparks are streaks: a line from where one is to where it was a moment ago. */
export const sparkVertex = /* glsl */ `
  attribute float aSeed;
  attribute float aTail;
  varying float vHeat;
  varying float vFade;
  ${COMMON}
  vec3 flight(float t, vec3 direction, float speed) {
    vec3 p = direction * speed * (1.0 - exp(-t * 2.6)) / 2.6;
    p += sin(vec3(7.0, 9.0, 8.0) * t + aSeed * 60.0) * 0.12 * t;
    p.y -= t * t * 0.55;
    return p;
  }
  void main() {
    vec3 direction = normalize(hash3(aSeed * 977.0) + 0.001);
    float speed = 3.0 + 21.0 * pow(hash(aSeed * 71.0), 2.2);
    float life = 0.45 + hash(aSeed * 13.0) * 1.5;
    float t = max(uBlast - aTail * 0.055, 0.0);
    vec3 p = uOrigin + flight(t, direction, speed);
    float left = clamp(1.0 - uBlast / life, 0.0, 1.0);
    vHeat = left * 1.5;
    vFade = (1.0 - aTail) * uForce * step(0.001, left) * mix(0.12, 1.2, smoothstep(0.0, 0.3, uBlast));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

export const sparkFragment = /* glsl */ `
  uniform float uDim;
  varying float vHeat;
  varying float vFade;
  ${EMBER}
  void main() {
    gl_FragColor = vec4(ember(vHeat) * vFade * uDim, 1.0);
    ${FINISH}
  }
`;

/** Splinters of glass: thrown out fast, slowed by drag, tumbling, still glowing where they broke off. */
export const shardVertex = /* glsl */ `
  attribute float aSeed;
  varying vec3 vView;
  varying vec3 vFire;
  varying float vHeat;
  ${COMMON}
  void main() {
    vec3 direction = normalize(hash3(aSeed * 613.0) + 0.001);
    float speed = 3.0 + 9.0 * hash(aSeed * 29.0);
    float life = 1.6 + hash(aSeed * 47.0) * 2.4;
    float left = clamp(1.0 - uBlast / life, 0.0, 1.0);
    vec3 centre = uOrigin + direction * (0.15 + speed * (1.0 - exp(-uBlast * 1.5)) / 1.5);
    centre.y -= uBlast * uBlast * 0.16;

    float spin = uBlast * (3.0 + 9.0 * hash(aSeed * 83.0)) * exp(-uBlast * 0.25) + aSeed * 30.0;
    vec3 p = position * vec3(0.45, 1.5, 0.3);
    p.xy = rotate(spin) * p.xy;
    p.yz = rotate(spin * 0.7) * p.yz;
    p *= (0.035 + 0.1 * pow(hash(aSeed * 7.0), 3.0)) * smoothstep(0.0, 0.35, left) * uForce;

    vec4 view = modelViewMatrix * vec4(centre + p, 1.0);
    vView = view.xyz;
    vFire = (modelViewMatrix * vec4(uOrigin, 1.0)).xyz;
    vHeat = exp(-uBlast * (1.6 + hash(aSeed * 5.0) * 2.0)) * 1.3;
    gl_Position = projectionMatrix * view;
  }
`;

export const shardFragment = /* glsl */ `
  uniform float uDim;
  varying vec3 vView;
  varying vec3 vFire;
  varying float vHeat;
  ${EMBER}
  ${STUDIO}
  ${FIRELIGHT}
  void main() {
    vec3 normal = normalize(cross(dFdx(vView), dFdy(vView)));
    vec3 color = studio(reflect(normalize(vView), normal)) * 0.55 + vec3(0.02, 0.025, 0.04);
    color += firelight(vView, normal, vFire) + ember(vHeat);
    gl_FragColor = vec4(color * uDim, 1.0);
    ${FINISH}
  }
`;

/** The explosion itself: a ball of burning gas, followed step by step along each line of sight. */
export const fireVertex = /* glsl */ `
  uniform vec3 uOrigin;
  uniform float uFireSize;
  varying vec3 vPoint;
  varying vec3 vCamera;
  void main() {
    vPoint = position;
    vCamera = ((inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - uOrigin) / uFireSize;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(uOrigin + position * uFireSize, 1.0);
  }
`;

export const fireFragment = /* glsl */ `
  uniform float uBlast;
  uniform float uDim;
  uniform float uSeed;
  varying vec3 vPoint;
  varying vec3 vCamera;
  ${EMBER}

  float hash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float billow(vec3 p) {
    float sum = noise(p) * 0.5;
    sum += noise(p * 2.07 + 5.0) * 0.26;
    sum += noise(p * 4.3 + 11.0) * 0.15;
    sum += noise(p * 8.9 + 3.0) * 0.09;
    return sum;
  }

  const int STEPS = 26;
  void main() {
    vec3 ray = normalize(vPoint - vCamera);
    float b = dot(vCamera, ray);
    float inside = b * b - dot(vCamera, vCamera) + 1.0;
    if (inside <= 0.0) discard;
    float near = max(-b - sqrt(inside), 0.0), far = -b + sqrt(inside);
    float stride = (far - near) / float(STEPS);
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

    float age = uBlast;
    float worn = smoothstep(0.2, 2.2, age) * 0.62;       // holes eat their way in
    vec3 light = vec3(0.0);
    float clear = 1.0;
    for (int s = 0; s < STEPS; s++) {
      vec3 p = vCamera + ray * (near + (float(s) + jitter) * stride);
      float r = length(p);
      // The gas rolls outwards and rises, and swirls carry smaller swirls along.
      vec3 q = p * 2.7 + vec3(uSeed, uSeed * 0.7 - age * 0.5, 0.0) - p / (r + 0.25) * age * 0.5;
      q += (vec3(noise(q * 1.3), noise(q * 1.3 + 9.0), noise(q * 1.3 + 21.0)) - 0.5) * 1.3;
      float n = billow(q);
      float density = clamp((n - 0.2 - r * r * 0.42 - worn) * 7.0, 0.0, 1.0) * smoothstep(1.0, 0.78, r);
      if (density > 0.01) {
        // Hot in the folds and at the heart, soot everywhere the gas has cooled down.
        float folds = smoothstep(0.44, 0.7, n);
        float heat = folds * folds * 1.5 * exp(-age * 1.05) * (1.1 - r * 0.6) + (1.0 - r * 0.8) * 1.15 * exp(-age * 4.2);
        // Soot catches the lamp from above, so the smoke has a lit and a dark side.
        float lit = clamp(0.45 + (n - billow(q + vec3(0.25, 0.4, 0.2))) * 3.5, 0.0, 1.0);
        vec3 soot = vec3(0.050, 0.047, 0.056) * lit * lit + vec3(0.11, 0.026, 0.006) * exp(-age * 2.4);
        float absorbed = 1.0 - exp(-density * stride * 11.0);
        light += clear * absorbed * (ember(max(heat, 0.0)) * 0.55 + soot);
        clear *= 1.0 - absorbed;
        if (clear < 0.03) break;
      }
    }
    float fade = 1.0 - smoothstep(1.9, 2.7, age);
    gl_FragColor = vec4(light * fade * uDim, (1.0 - clear) * fade);
    ${FINISH}
  }
`;

/** Last look through the lens: the pressure wave bends light, corners fall off, and fine grain hides banding. */
export const lensVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const lensFragment = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uCentre;
  uniform float uAspect;
  uniform float uRadius;
  uniform float uBend;
  uniform float uGrain;
  varying vec2 vUv;
  void main() {
    vec2 away = (vUv - uCentre) * vec2(uAspect, 1.0);
    float d = length(away) + 0.0001;
    float wide = 0.028 + uRadius * 0.09;
    float x = (d - uRadius) / wide;
    float ring = x * exp(-x * x) * 2.2;                 // pushes on one side of the front, pulls on the other
    vec2 shift = away / d * ring * uBend / vec2(uAspect, 1.0);
    vec3 color = vec3(texture2D(tDiffuse, vUv - shift * 0.8).r, texture2D(tDiffuse, vUv - shift).g, texture2D(tDiffuse, vUv - shift * 1.25).b);
    color += vec3(0.5, 0.62, 0.85) * exp(-x * x * 5.0) * uBend * 0.16;

    vec2 corner = vUv - 0.5;
    color *= 1.0 - dot(corner, corner) * 0.75;
    float grain = fract(sin(dot(gl_FragCoord.xy + uGrain * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    color += grain * (0.0035 + 0.03 * sqrt(max(color, 0.0)) * 0.6);
    gl_FragColor = vec4(max(color, 0.0), 1.0);
  }
`;
