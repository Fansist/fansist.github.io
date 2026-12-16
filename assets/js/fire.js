// A volumetric fire in plain WebGL 2: each pixel marches a ray through a slab of
// rising noise and adds up the light it passes. No library: a few kilobytes
// instead of three.js's six hundred.

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime;
uniform float uLean;
uniform float uFlare;
uniform float uCenter;
uniform float uSpread;
uniform float uHeight;
uniform float uGain;

const int STEPS = 30;
const float SLAB = 0.55;

float hash(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * noise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    amp *= 0.5;
  }
  return sum;
}

// The site's heat ramp: blood, ember, flame, glow. Hotter means more.
vec3 ramp(float t) {
  vec3 c = mix(vec3(0.83, 0.16, 0.11), vec3(1.0, 0.35, 0.12), smoothstep(0.0, 0.35, t));
  c = mix(c, vec3(1.0, 0.71, 0.15), smoothstep(0.35, 0.7, t));
  return mix(c, vec3(1.0, 0.89, 0.64), smoothstep(0.7, 1.0, t));
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 ro = vec3(0.0, 0.42, -2.4);
  vec3 rd = normalize(vec3((uv.x - 0.5) * aspect * 0.86, (uv.y - 0.42) * 0.86, 1.0));

  float halfW = 2.4 * 0.5 * aspect * 0.86;
  float cx = (uCenter - 0.5) * 2.0 * halfW;
  float spread = uSpread * halfW;
  // The highest a tongue can reach (body > 0 needs h < tall * 2.12), so no flame gets a flat top.
  float tallest = uHeight * 1.2 * 2.12 * (1.0 + 0.8 * uFlare);

  float t0 = (-SLAB - ro.z) / rd.z;
  float t1 = (SLAB - ro.z) / rd.z;
  float dt = (t1 - t0) / float(STEPS);
  // Interleaved gradient noise spreads each pixel's start evenly, which reads as less grain than a random hash.
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float t = t0 + dt * ign;

  vec3 col = vec3(0.0);
  float trans = 1.0;
  for (int i = 0; i < STEPS; i++) {
    vec3 p = ro + rd * t;
    t += dt;
    float h = p.y + 0.5;
    float x = p.x - uLean * h * h * 0.55;
    float env = 1.0 - smoothstep(spread * 0.35, spread, abs(x - cx));
    if (env < 0.001 || h < 0.0 || h > tallest) continue;
    // Stretched upward (x and z finer than y), so the noise grows into tall, narrow tongues.
    vec3 q = vec3(x * 3.4, h * 1.05 - uTime * 1.5, p.z * 2.4 + uTime * 0.1);
    float n = fbm(q);
    float tall = uHeight * (0.45 + 0.75 * env) * (1.0 + 0.8 * uFlare);
    float body = tall * (0.12 + 2.0 * n * n) - h - abs(p.z) * 2.0;
    if (body <= 0.0) continue;
    float detail = noise(q * vec3(2.8, 1.7, 2.8) + vec3(0.0, -uTime * 2.2, 0.0));
    float d = smoothstep(0.0, 0.05, body) * env * (0.45 + 1.0 * detail);
    float heat = clamp(body / (tall * 0.55) + 0.15 * detail, 0.0, 1.0);
    col += trans * ramp(heat) * (0.35 + 1.4 * heat * heat) * d * dt * 5.5 * (1.0 + 0.6 * uFlare);
    trans *= 1.0 - clamp(d * dt * 1.6, 0.0, 1.0);
  }
  outColor = vec4(1.0 - exp(-col * 1.25 * uGain), 1.0);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || 'shader did not compile');
  }
  return shader;
}

function program(gl) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'program did not link');
  }
  return prog;
}

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

// Without a graphics chip the browser draws WebGL on the CPU, and every frame of this
// shader then blocks the page for over 100 ms. So ask for a hardware context only, and
// refuse a software renderer by name where the browser still hands one out.
function isSoftware(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  return SOFTWARE_RENDERER.test(String(name));
}

// Returns null where WebGL 2 is missing or slow, so the caller keeps the CSS glow.
// options.force skips the hardware check (used to test the fire on machines without a GPU).
export function createFire(canvas, options) {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: !options.force,
  });
  if (!gl) return null;
  if (!options.force && isSoftware(gl)) {
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return null;
  }
  const prog = program(gl);
  gl.useProgram(prog);

  // One triangle that covers the whole canvas.
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = Object.fromEntries(['uRes', 'uTime', 'uLean', 'uFlare', 'uCenter', 'uSpread', 'uHeight', 'uGain']
    .map((name) => [name, gl.getUniformLocation(prog, name)]));

  const look = { center: 0.5, spread: 0.9, height: 1, gain: 1, ...options };
  let scale = look.scale || 0.45;
  let lean = 0;
  let leanTarget = 0;
  let flare = 0;
  let flareHoldUntil = 0;
  let flareHoldLevel = 0;

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * scale));
    canvas.height = Math.max(1, Math.round(r.height * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const draw = (time, dt) => {
    lean += (leanTarget - lean) * Math.min(1, dt * 2.5);
    const held = performance.now() < flareHoldUntil ? flareHoldLevel : 0;
    flare = Math.max(held, flare - dt * 0.9);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uLean, lean);
    gl.uniform1f(u.uFlare, flare);
    gl.uniform1f(u.uCenter, look.center);
    gl.uniform1f(u.uSpread, look.spread);
    gl.uniform1f(u.uHeight, look.height);
    gl.uniform1f(u.uGain, look.gain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  resize();
  return {
    gl,
    draw,
    resize,
    get scale() { return scale; },
    setScale(next) { scale = next; resize(); },
    setLook(next) { Object.assign(look, next); },
    lean(value) { leanTarget = Math.max(-1, Math.min(1, value)); },
    // A burst decays on its own; a hold keeps it up until the time runs out.
    flare(level, holdMs = 0) {
      flare = Math.max(flare, level);
      if (holdMs > 0) { flareHoldLevel = level; flareHoldUntil = performance.now() + holdMs; }
    },
    destroy() {
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    },
  };
}
