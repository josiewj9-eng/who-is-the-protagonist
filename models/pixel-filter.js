/* =====================================================================
   Pixel filter (test, 2026-12-16) — the town in the girl's-dream language, one step quieter.
   Big soft pixels, a small fixed town palette that changes with the hour (day / dusk / night / dawn), ordered dither only
   where colours fall between two palette entries, and a thin coloured outline on near silhouettes.

   Runs after views.js's post pass (CCTV, inner worlds, grade) and before its final blit; it fades out while the girl's
   candy dream or the comic page is on, so those keep their own look.
   Use: const PIX = createPixelFilter({ THREE, renderer, hour:()=>HOUR });  pass PIX in the context as C.PIX.
        views.js calls PIX.run(tex, depth, cam, info) → the texture to blit (or tex itself when off).
   Levels (keys 1/2/3 on the test page): 1 fine, 2 medium, 3 strong.
   ===================================================================== */
export function createPixelFilter({ THREE, renderer, hour = () => 12 }){
const R = 9, STEP = 5, N = R*STEP;
// the town palette: nine ramps of five steps (dark → light). A pixel picks its ramp by colour (OKLab a/b; greys go to the two
// neutral ramps) and its step by lightness; only right at the border between two steps is there a Bayer mix, so flat areas stay flat.
const DAY = [
  '#262238','#4a4664','#7c7898','#b8b4cc','#f2f0f4',     // 0 cool neutral (lilac-grey ink → paper)
  '#3a302e','#6a5c56','#9c8c82','#cbbcae','#f2e8dc',     // 1 warm neutral (stone, plaster)
  '#2c406c','#46689e','#7096cc','#a6c2e8','#dde9f8',     // 2 blue (west walls, sky)
  '#6a3048','#a05670','#cc8299','#e8b0c0','#f8dfe6',     // 3 rose (east walls)
  '#263e34','#3e6448','#5e8c5a','#90b678','#cde2a8',     // 4 green (trees, grass)
  '#5a4030','#8c6a4c','#bc9870','#dcc29a','#f4e6c8',     // 5 sand / ochre (ground, roofs, wood)
  '#1e3e48','#2e6670','#4e9696','#86c0b8','#c6e6dc',     // 6 teal (sea, glass)
  '#6a2028','#a83a36','#d8644a','#f09a66','#fcd0a0',     // 7 red / orange
  '#6a5420','#a8882c','#dcba4c','#f4dc80','#fff4c8',     // 8 yellow / cream (lamps)
];
const hex = (c) => new THREE.Color(c);
const BASE = DAY.map(hex);
// each hour's palette = the day palette moved by one rule: a tint for the light, a tint for the shade, a value curve; lamps stay lit
const LAMP = new Set([38, 39, 42, 43, 44]);
function makePal(o){ return BASE.map((c, i) => { const h = { }; c.getHSL(h); const L = h.l;
  if (o.lampKeep && LAMP.has(i)) return c.clone().lerp(new THREE.Color(o.lampKeep), 0.2);
  const lit = new THREE.Color(o.light), dark = new THREE.Color(o.shade);
  const out = c.clone().multiply(lit.clone().lerp(new THREE.Color(1,1,1), 1 - o.k));
  out.lerp(dark, (1 - L)*o.shadeK); const s = {}; out.getHSL(s); out.setHSL(s.h, Math.min(1, s.s*o.sat), Math.min(1, s.l*o.val + o.lift)); return out; }); }
const PALS = {
  day:  makePal({ light:'#ffffff', shade:'#4a4468', k:0, shadeK:0, sat:1.0, val:1.0, lift:0 }),
  dusk: makePal({ light:'#ffb888', shade:'#5a2c6a', k:0.5, shadeK:0.12, sat:1.15, val:0.95, lift:0.0 }),
  night:makePal({ light:'#7a8ad8', shade:'#141a3c', k:0.75, shadeK:0.2, sat:0.9, val:0.8, lift:0.0, lampKeep:'#ffe08a' }),
  dawn: makePal({ light:'#ffd4e4', shade:'#4a5a8a', k:0.4, shadeK:0.1, sat:0.95, val:1.0, lift:0.02 }),
};
// keys over the day: which palettes, mixed how
const KEYS = [[0,'night'],[4.5,'night'],[6,'dawn'],[8,'day'],[16.5,'day'],[18.3,'dusk'],[19.6,'night'],[24,'night']];
const palU = Array.from({ length:N }, () => new THREE.Vector3()), labU = Array.from({ length:N }, () => new THREE.Vector3()), rampU = Array.from({ length:R }, () => new THREE.Vector2());
const _a = new THREE.Color(), _o = {};
const lab = (r, g, b) => { const l = 0.4122214708*r + 0.5363325363*g + 0.0514459929*b, m = 0.2119034982*r + 0.6806995451*g + 0.1073969566*b, s = 0.0883024619*r + 0.2817188376*g + 0.6299787005*b;
  const L = Math.cbrt(l), M = Math.cbrt(m), S = Math.cbrt(s); return [0.2104542553*L + 0.7936177850*M - 0.0040720468*S, 1.9779984951*L - 2.4285922050*M + 0.4505937099*S, 0.0259040371*L + 0.7827717662*M - 0.8086757660*S]; };
function palAt(h){ let i = 0; while (i < KEYS.length - 2 && KEYS[i+1][0] <= h) i++; const [h0, a] = KEYS[i], [h1, b] = KEYS[i+1];
  const t = h1 > h0 ? Math.min(1, Math.max(0, (h - h0)/(h1 - h0))) : 0, s = t*t*(3 - 2*t);
  for (let r = 0; r < R; r++){ const E = [];
    for (let k = 0; k < STEP; k++){ const j = r*STEP + k; _a.copy(PALS[a][j]).lerp(PALS[b][j], s); if (P.mood < 1) _a.lerp(PALS.day[j], 1 - P.mood); /* (round 2: mood 0 = the day palette all day) */ _a.getRGB(_o, THREE.SRGBColorSpace); const lin = { r:_a.r, g:_a.g, b:_a.b }; E.push({ d:[_o.r, _o.g, _o.b], L:lab(lin.r, lin.g, lin.b) }); }
    E.sort((x, y) => x.L[0] - y.L[0]); let ma = 0, mb = 0;
    E.forEach((e, k) => { const j = r*STEP + k; palU[j].set(...e.d); labU[j].set(...e.L); ma += e.L[1]; mb += e.L[2]; });
    rampU[r].set(ma/STEP, mb/STEP); } }

const LEVELS = {
  1:{ cell:2, dither:0.45, line:0.45, sat:1.25, contrast:1.1, scan:0.05 },
  2:{ cell:3, dither:0.1, line:0.75, sat:1.4, contrast:1.18, scan:0.07 },
  3:{ cell:4, dither:0.0, line:1.0, sat:1.7, contrast:1.3, scan:0.09 },
};
// site preset (the user's, 2026-12-16): over / quantK / autoTgtDay / hue / warm / aspX / grid / farD / lineT / bloom
const P = { on:true, level:2, k:1, lineNear:30, lineFar:90, gradeCut:0.85,
  // debug (pixel-panel.js, the \\ key): over = this level's numbers replaced; hour = a fixed palette hour; split = x of the A/B line (−1 off, left = before);
  // grey = paint the near-grey pixels magenta; nb = how much harder it is for a coloured pixel to fall into the two grey ramps; quant 0 = no palette
  over:{ cell:3, dither:0.06, line:0.88 }, hour:null, split:-1, grey:0, nb:0.005, quant:1,
  // round 2 (pixel-panel.js): colour — steps per ramp (2–5), hue turn (rad), warm/cool, shadow lift, highlight, palette mood (0 day palette … 1 the hour's),
  // ramps on/off (9 bits); pixels — aspect (cell width ×), grid lines, coarser far pixels (from farD m, ×farK); dither — pattern (0 Bayer 4, 1 Bayer 2,
  // 2 noise, 3 rows), only in the dark; outline — colour (0 ink, 1 its ramp's darkest, 2 one step darker), width (1–2), threshold, inner lines; light — bloom,
  // vignette, grain, colour fringe
  // auto (default on): the preset adapts by itself — exposure from the frame's own lightness, more colour at night, and at night the outline turns
  // to a light edge (dark ink on a dark night drew nothing: the buildings ran into the sky) with the inner lines on. autoK 0–1: how much.
  quantK:0.4,   // how strongly colours are pulled onto the palette (the user: weaker overall)
  auto:1, autoK:1, autoTgtDay:0.65, autoTgtNight:0.5,
  steps:5, hue:0.48, warm:-0.88, lift:0, gain:1, mood:1, ramps:511, aspX:1.25, grid:0.02, farD:68, farK:2, pat:0, dShadow:0, inkMode:0, lineW:1, lineT:0.125, inner:0, bloom:0.18, vig:0, grain:0, ca:0 };
// (v6: nb 0 left a third of the daytime frame in the grey ramps — pale pastel walls and paving; 0.005 brings it to about 6%, truly neutral
//  pixels — chroma under 0.012, asphalt, white trim — still go grey)   // gradeCut: how much of views.js's lavender grade to take out (the hour palettes carry the mood instead)

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FS = `
precision highp float;
uniform sampler2D tIn, tDepth; uniform vec2 uRes; uniform float uCell, uK, uDither, uLine, uSat, uCon, uNear, uFar, uLN, uLF, uScan, uCctv, uSplit, uGrey, uNB, uQuant;
uniform vec3 uPal[${N}], uLab[${N}]; uniform vec2 uRamp[${R}];
uniform float uGam, uEdgeLight, uQK; uniform float uUse[${N}], uRampOn[${R}], uHue, uWarm, uLift, uGain, uAspX, uGrid, uFarD, uFarK, uPat, uDShadow, uInkMode, uLineW, uLineT, uInner, uBloom, uVig, uGrain, uCA, uTime;
varying vec2 vUv;
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float bay2(vec2 a){ a = floor(a); return fract(a.x/2.0 + a.y*a.y*0.75); }
float bay4(vec2 a){ return bay2(0.5*a)*0.25 + bay2(a); }
float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
float lin(vec2 uv){ float z = texture2D(tDepth, uv).x*2.0 - 1.0; return 2.0*uNear*uFar/(uFar + uNear - z*(uFar - uNear)); }
vec3 unoklab(vec3 q){ vec3 l = vec3(q.x + 0.3963377774*q.y + 0.2158037573*q.z, q.x - 0.1055613458*q.y - 0.0638541728*q.z, q.x - 0.0894841775*q.y - 1.2914855480*q.z); l = l*l*l;
  vec3 c = vec3(4.0767416621*l.x - 3.3077115913*l.y + 0.2309699292*l.z, -1.2684380046*l.x + 2.6097574011*l.y - 0.3413193965*l.z, -0.0041960863*l.x - 0.7034186147*l.y + 1.7076147010*l.z);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2)); }
vec3 oklab(vec3 c){ c = pow(max(c, 0.0), vec3(2.2));
  vec3 lms = vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)), dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  lms = pow(lms, vec3(1.0/3.0));
  return vec3(dot(lms, vec3(0.2104542553, 0.7936177850, -0.0040720468)), dot(lms, vec3(1.9779984951, -2.4285922050, 0.4505937099)), dot(lms, vec3(0.0259040371, 0.7827717662, -0.8086757660))); }
void main(){
  vec3 src = texture2D(tIn, vUv).rgb;
  if (uK < 0.002){ gl_FragColor = vec4(src, 1.0); return; }
  vec2 px = uRes/(uCell*vec2(uAspX, 1.0)), cell = floor(vUv*px), cuv = (cell + 0.5)/px, h = 0.25/px;
  if (uFarD > 0.5 && lin(cuv) > uFarD){ px /= uFarK; cell = floor(vUv*px); cuv = (cell + 0.5)/px; h = 0.25/px; }   // far away: bigger pixels
  // the cell's colour: four taps inside it, so thin things don't flicker in and out
  vec3 c = (texture2D(tIn, cuv + vec2(-h.x,-h.y)).rgb + texture2D(tIn, cuv + vec2(h.x,-h.y)).rgb + texture2D(tIn, cuv + vec2(-h.x,h.y)).rgb + texture2D(tIn, cuv + vec2(h.x,h.y)).rgb)*0.25;
  if (uCA > 0.001){ vec2 ca = (cuv - 0.5)*uCA*0.02; c.r = texture2D(tIn, cuv + ca).r; c.b = texture2D(tIn, cuv - ca).b; }
  if (uBloom > 0.001){ vec3 bl = vec3(0.0); for (int i = 0; i < 8; i++){ float a = float(i)*0.785; bl += max(texture2D(tIn, cuv + vec2(cos(a), sin(a))*6.0/px).rgb - 0.72, 0.0); } c += bl*uBloom*0.5; }
  vec3 q = oklab(c); q.yz *= uSat; q.x = clamp((q.x - 0.62)*uCon + 0.62, 0.0, 1.0);
  q.yz = mat2(cos(uHue), sin(uHue), -sin(uHue), cos(uHue))*q.yz; q.y += uWarm*0.012; q.z += uWarm*0.03;
  q.x = clamp(uLift + pow(max(q.x, 0.0), uGam)*(uGain - uLift), 0.0, 1.0);
  // the ramp: nearest in colour (a/b); a grey sits nearest one of the two neutral ramps
  int rb = 0; float db = 9.0;
  // (uNB: a pixel with some colour is pushed away from the two grey ramps, so a pale lilac wall stays lilac instead of turning grey)
  float ch = length(q.yz);
  for (int r = 0; r < ${R}; r++){ if (uRampOn[r] < 0.5) continue; vec2 d = q.yz - uRamp[r]; float e = dot(d, d); if (r < 2) e += uNB*smoothstep(0.012, 0.04, ch); if (e < db){ db = e; rb = r; } }
  // the step: the two ramp entries around this lightness, Bayer between them
  vec3 o = uPal[0]; float L0 = -1.0; vec3 lo = uPal[0], hi = uPal[0]; float Llo = -1.0, Lhi = 2.0;
  for (int i = 0; i < ${N}; i++){ if (i/${STEP} != rb || uUse[i] < 0.5) continue; float Li = uLab[i].x;
    if (Li <= q.x && Li > Llo){ Llo = Li; lo = uPal[i]; } if (Li >= q.x && Li < Lhi){ Lhi = Li; hi = uPal[i]; } }
  if (Llo < 0.0){ o = hi; } else if (Lhi > 1.5){ o = lo; }
  else { float t = (q.x - Llo)/max(Lhi - Llo, 1e-4); float dk = uDither*(1.0 - uDShadow*smoothstep(0.35, 0.6, q.x));
    t = clamp((t - 0.5)*mix(16.0, 1.5, dk) + 0.5, 0.0, 1.0);
    float th = uPat < 0.5 ? bay4(cell) : uPat < 1.5 ? bay2(cell) : uPat < 2.5 ? hsh(cell + floor(uTime*6.0)*0.0) : fract(cell.y*0.5)*2.0*0.5 + 0.25;
    o = th < t ? hi : lo; }
  // outline: this cell is in front of a much farther neighbour (a silhouette), drawn in the palette's ink, only near the eye
  o = mix(unoklab(q), o, uQK);   // quantization strength: 1 = only the palette, 0 = the cell's own (graded) colour
  vec2 lw = uLineW/px; float z0 = lin(cuv), zx = lin(cuv + vec2(lw.x, 0.0)), zxm = lin(cuv - vec2(lw.x, 0.0)), zy = lin(cuv + vec2(0.0, lw.y)), zym = lin(cuv - vec2(0.0, lw.y));
  float far = max(max(zx, zxm), max(zy, zym));
  float edge = step(uLineT, (far - z0)/max(z0, 0.05)) * (1.0 - smoothstep(uLN, uLF, z0)) * step(z0, uFar*0.9);
  if (uInner > 0.001){ float cl = abs(luma(texture2D(tIn, cuv + vec2(lw.x, 0.0)).rgb) - luma(c)) + abs(luma(texture2D(tIn, cuv + vec2(0.0, lw.y)).rgb) - luma(c));
    edge = max(edge, step(0.5 - uInner*0.4, cl*3.0)*0.7*(1.0 - smoothstep(uLN, uLF, z0))); }
  vec3 ink = mix(uPal[0], uPal[1], 0.35);
  if (uInkMode > 0.5 && uInkMode < 1.5) ink = uPal[rb*${STEP}]; else if (uInkMode > 1.5) ink = lo*0.72;
  ink = mix(ink, mix(uPal[rb*${STEP} + ${STEP} - 2], vec3(1.0, 0.94, 0.86), 0.12), uEdgeLight);   // auto at night: a light edge
  o = mix(o, ink, edge*uLine);
  if (uGrid > 0.001){ vec2 f = fract(vUv*px); o *= 1.0 - uGrid*0.35*max(step(f.x, 1.0/(uCell*uAspX)), step(f.y, 1.0/uCell)); }
  // CCTV: every other pixel row a little darker, like a monitor
  o *= 1.0 - uCctv*uScan*step(0.5, fract(cell.y*0.5));
  if (uVig > 0.001) o *= 1.0 - uVig*smoothstep(0.35, 0.85, length((vUv - 0.5)*vec2(uRes.x/uRes.y, 1.0)));
  if (uGrain > 0.001) o += (hsh(cell + fract(uTime)*91.0) - 0.5)*uGrain*0.12;
  if (uQuant < 0.5) o = c;
  vec3 outc = mix(src, o, uK);
  if (uSplit >= 0.0 && vUv.x < uSplit) outc = src;
  if (uGrey > 0.5){ vec3 g = oklab(outc); if (length(g.yz) < 0.03 && g.x > 0.3 && g.x < 0.92) outc = mix(outc, vec3(1.0, 0.0, 0.85), 0.55*step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y)/6.0)) + 0.25); }
  if (uSplit >= 0.0 && abs(vUv.x - uSplit)*uRes.x < 1.0) outc = vec3(1.0, 0.9, 0.2);
  gl_FragColor = vec4(outc, 1.0);
}`;
const mat = new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:FS, depthTest:false, depthWrite:false, uniforms:{
  tIn:{value:null}, tDepth:{value:null}, uRes:{value:new THREE.Vector2(1,1)}, uCell:{value:3}, uK:{value:1}, uDither:{value:1}, uLine:{value:0.8}, uSat:{value:1.1}, uCon:{value:1.05},
  uNear:{value:0.1}, uFar:{value:200}, uLN:{value:30}, uLF:{value:90}, uScan:{value:0.07}, uCctv:{value:0}, uSplit:{value:-1}, uGrey:{value:0}, uNB:{value:0}, uQuant:{value:1}, uGam:{value:1}, uQK:{value:1}, uEdgeLight:{value:0}, uUse:{value:new Array(N).fill(1)}, uRampOn:{value:new Array(R).fill(1)}, uHue:{value:0}, uWarm:{value:0}, uLift:{value:0}, uGain:{value:1}, uAspX:{value:1}, uGrid:{value:0}, uFarD:{value:0}, uFarK:{value:2}, uPat:{value:0}, uDShadow:{value:0}, uInkMode:{value:0}, uLineW:{value:1}, uLineT:{value:0.12}, uInner:{value:0}, uBloom:{value:0}, uVig:{value:0}, uGrain:{value:0}, uCA:{value:0}, uTime:{value:0}, uPal:{value:palU}, uLab:{value:labU}, uRamp:{value:rampU} } });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
// auto exposure: the input frame read small (32×18) every 8th frame; its median lightness (OKLab L) pulls a gamma toward the target
const aRT = new THREE.WebGLRenderTarget(32, 18), aBuf = new Uint8Array(32*18*4), aMat = new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }', uniforms:{ t:{ value:null } }, depthTest:false, depthWrite:false });
const aQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), aMat), aScene = new THREE.Scene(); aQuad.frustumCulled = false; aScene.add(aQuad);
const AE = { n:0, med:0.6, gam:1 };
const lin8 = (c) => { c /= 255; return c <= 0.04045 ? c/12.92 : Math.pow((c + 0.055)/1.055, 2.4); };
function measure(tex){ aMat.uniforms.t.value = tex; renderer.setRenderTarget(aRT); renderer.render(aScene, qc); renderer.readRenderTargetPixels(aRT, 0, 0, 32, 18, aBuf);
  const A = []; for (let i = 0; i < aBuf.length; i += 4) A.push(Math.cbrt(0.2126*lin8(aBuf[i]) + 0.7152*lin8(aBuf[i+1]) + 0.0722*lin8(aBuf[i+2])));
  A.sort((a, b)=>a - b); return A[A.length >> 1]; }
let rt = null; const _u = {}; const sz = new THREE.Vector2(); let last = performance.now(); const _L = {};
function run(tex, depth, cam, info = {}){
  const now = performance.now(), dt = Math.min(0.1, (now - last)/1000); last = now;
  const want = P.on ? 1 - Math.max(info.dream || 0, info.comic || 0, info.away || 0) : 0;   // (v6: an inner world may ask it to step aside, or for another level)
  P.k += (want - P.k)*Math.min(1, dt*8); if (P.k < 0.002 && !P.on) return tex;
  renderer.getDrawingBufferSize(sz); if (!rt || rt.width !== sz.x || rt.height !== sz.y){ if (rt) rt.dispose(); rt = new THREE.WebGLRenderTarget(sz.x, sz.y, { magFilter:THREE.NearestFilter, minFilter:THREE.NearestFilter, depthBuffer:false }); }
  const L0 = LEVELS[info.level || P.level] || LEVELS[2], L = P.over ? Object.assign(_L, L0, P.over) : L0, U = mat.uniforms; palAt(P.hour != null ? P.hour : hour());
  U.tIn.value = tex; U.tDepth.value = depth; U.uRes.value.copy(sz); U.uCell.value = L.cell*renderer.getPixelRatio(); U.uK.value = P.k;
  U.uDither.value = L.dither; U.uLine.value = P.noLine ? 0 : L.line; U.uSat.value = L.sat; U.uCon.value = L.contrast; U.uScan.value = L.scan; U.uCctv.value = info.cctv ? 1 : 0;
  U.uNear.value = cam.near; U.uFar.value = cam.far; U.uLN.value = P.lineNear; U.uLF.value = P.lineFar;
  const hh = P.hour != null ? P.hour : hour(), day = Math.min(1, Math.max(0, Math.min((hh - 5.5)/1.5, (19.5 - hh)/2)));   // 0 at night, 1 from 7:00 to 17:30
  U.uSplit.value = P.split; U.uGrey.value = P.grey; U.uNB.value = P.nb*day; U.uQuant.value = P.quant;   // (v6: at night the blue-greys are meant; pushing them out of the grey ramps turned the plaza red)
  // auto: exposure, colour and edges from the hour and from the frame itself (the hand-set values stay and are added to)
  let gam = 1, edgeL = 0, satK = 1, lift = P.lift, inner = P.inner, lineK = 1;
  if (P.auto && !info.inner && !info.dream && !info.comic && !info.away && !info.level){ const night = 1 - day, k = P.autoK;   // (never in an inner world / dream: those keep their own look)
    if (AE.n++ % 8 === 0) AE.med = AE.med*0.6 + measure(tex)*0.4;
    const tgt = P.autoTgtNight + (P.autoTgtDay - P.autoTgtNight)*day, want = Math.min(1.0, Math.max(0.42, Math.log(tgt)/Math.log(Math.min(0.97, Math.max(0.05, AE.med)))));
    AE.gam += (want - AE.gam)*Math.min(1, dt*2); gam = 1 + (AE.gam - 1)*k;
    satK = 1 + 0.3*night*k; lift = P.lift + 0.03*night*k; edgeL = Math.min(0.8, night*1.1)*k; inner = Math.max(P.inner, 0.18*night*k); lineK = 1 + 0.2*night*k;
    U.uLF.value = P.lineFar*(1 + 0.5*night); }
  U.uQK.value = P.quantK; U.uGam.value = gam; U.uEdgeLight.value = edgeL; U.uSat.value = L.sat*satK; U.uLine.value = (P.noLine ? 0 : L.line)*lineK;
  // round 2: the panel's extra controls
  const st = Math.max(2, Math.min(STEP, Math.round(P.steps))), keep = new Set(Array.from({ length:st }, (_, i)=>Math.round(i*(STEP - 1)/(st - 1))));
  for (let i = 0; i < N; i++) U.uUse.value[i] = keep.has(i % STEP) ? 1 : 0;
  for (let r = 0; r < R; r++) U.uRampOn.value[r] = (P.ramps >> r) & 1 ? 1 : 0; if (!(P.ramps & 511)) U.uRampOn.value[0] = 1;
  Object.assign(_u, { uHue:P.hue, uWarm:P.warm, uLift:lift, uGain:P.gain, uAspX:P.aspX, uGrid:P.grid, uFarD:P.farD, uFarK:P.farK, uPat:P.pat, uDShadow:P.dShadow, uInkMode:P.inkMode, uLineW:P.lineW, uLineT:P.lineT, uInner:inner, uBloom:P.bloom, uVig:P.vig, uGrain:P.grain, uCA:P.ca, uTime:now/1000 % 1000 });
  for (const k in _u) U[k].value = _u[k];
  renderer.setRenderTarget(rt); renderer.render(qs, qc); return rt.texture;
}
return { P, LEVELS, PALS, DAY, KEYS, run, mat, AE };
}
