/* =====================================================================
   WAYS OF WATCHING — phase 1 (2026-11-18). Specs: docs/视角与感知系统-v5.md, docs/幻想与梦境系统-v5.md.

   The viewer can only: turn their eyes (drag), switch to another view (click what they see, or a camera from the small camera map),
   and open / close the current person's inner world (Space or the button). Nothing here changes the world.
   - cameras: the map's 11 poles plus wall cameras where the life of phase 1 happens; each with its own lens and neighbours.
     The camera map (bottom left) is a still overview with the cameras on it; a few neighbour stills are taken only while it is open.
   - people: their eyes (the head hidden for this view only; hands and what they hold stay in the picture).
   - animals: the cat, the dog, the white pigeon (index's lenses, made a little more different).
   - things: the plaza lamp, a washing machine, the tram's ceiling light, R22's car radio, grandma's plant.
   - inner worlds (phase 1): K04 candy (index's dream, moved over), K02 flying, K07 comic page, K08 empty clothes.
   ===================================================================== */
export function createViews(C){
const { THREE, scene, renderer, cam, canvas, LIFE, WORLD } = C;
const clamp = C.clamp, lerp = C.lerp, smooth = C.smooth, wrapA = C.wrapA;
const L = LIFE, P_OF = (id) => L.BYID[id];
const LOG = [];

/* ---------------------------------------------------------------------
   CAMERAS
   --------------------------------------------------------------------- */
const CAMS = [];
const camModel = (x, y, z, yaw) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; scene.add(g);
  const m = (w, h, d, c, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color:c })); o.position.set(px, py, pz); g.add(o); return o; };
  m(0.08, 0.08, 0.3, '#8a8098', 0, 0.1, -0.15); m(0.2, 0.16, 0.34, '#e8e4ec', 0, 0, 0.05); m(0.12, 0.08, 0.04, '#3a3448', 0, 0, 0.23);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshBasicMaterial({ color:'#ff5a7a' })); led.position.set(0.07, 0.06, 0.2); g.add(led); g.userData.dyn = true;
  // a thin pole down to the floor under it (outdoors; the room's camera hangs from its ceiling), and the path-finder walks round it
  const roof = C.WX.coverAt(x, z);
  if (y > -20 && roof > y + 0.2 && roof < y + 4){ const rod = new THREE.Mesh(new THREE.BoxGeometry(0.06, roof - y, 0.06), new THREE.MeshLambertMaterial({ color:'#8a8098' })); rod.position.set(x, (roof + y)/2 + 0.05, z); scene.add(rod); return g; }   // under a roof: it hangs from it
  if (y > -20){ const f = C.WORLD.floorAt(x - Math.sin(yaw)*0.3, z - Math.cos(yaw)*0.3), h = y + 0.1 - f; const pole = new THREE.Mesh(new THREE.BoxGeometry(0.09, h, 0.09), new THREE.MeshLambertMaterial({ color:'#8a8098' }));
    pole.position.set(x - Math.sin(yaw + Math.PI)*0.0 - Math.sin(yaw)*0.3, f + h/2, z - Math.cos(yaw)*0.3); scene.add(pole); g.userData.pole = pole;
    C.WORLD.addCollider({ cx:pole.position.x, cz:pole.position.z, ux:1, uz:0, hx:0.06, hz:0.06, y0:f, y1:f + h, glass:false, owner:'cam pole', name:'cam pole' }); }
  return g; };
// a camera: where its lens is, where it looks at first, how wide, whether it sees in infrared at night
function addCam(id, pos, look, o = {}){ const v = new THREE.Vector3(...pos), t = new THREE.Vector3(...look), d = t.clone().sub(v);
  const c = { id, pos:v, yaw0:Math.atan2(-d.x, -d.z), pitch0:Math.atan2(d.y, Math.hypot(d.x, d.z)), fov:o.fov || 56, ir:!!o.ir, room:o.room || null, follow:o.follow || null, model:null, place:o.place || '', icon:o.icon || 'street', range:o.range || 30 };
  if (!o.noModel && !o.follow){ c.model = camModel(v.x, v.y, v.z, c.yaw0 + Math.PI); c.model.userData.camId = id; }
  CAMS.push(c); return c; }
// the map's own eleven: the lens on its arm, looking down the street the pole faces
C.CAMS.forEach((k, i)=>{ const f = [Math.sin(k.yaw), Math.cos(k.yaw)], p = [k.x + f[0]*0.57, C.G + 3.86, k.z + f[1]*0.57];
  addCam('C' + String(i + 1).padStart(2, '0'), p, [p[0] + f[0]*12, 0.6, p[2] + f[1]*12], { noModel:true, ir:i === 8, icon:'street' }); CAMS[CAMS.length - 1].legacy = k; });
// the cameras of phase 1 — each made for something that happens there (see the coverage list in the report)
addCam('C12', [8.8, 4.2, -6.8], [0, 0.4, 3.4], { fov:58, icon:'plaza' });                                 // the plaza: both benches, the pigeons
addCam('C13', [-19.0, 3.2, -16.6], [-22.4, 0.2, -14.8], { fov:62, ir:true, icon:'alley' });               // behind the café: the back door, the bowl
addCam('C14', [41.6, 2.55, -4.85], [39.5, 0.95, -6.9], { fov:62, ir:true, icon:'laundry', place:'laundry' });         // in the laundry: the folding table, the box, the machines
addCam('C17', [0, 2.35, 5.4], [0, 0.7, -2.5], { fov:70, follow:'tram', icon:'tram' });                    // in the tram
addCam('C18', [16.4, 3.0, -63.8], [9.6, 0.5, -60.6], { fov:56, icon:'clinic' });                           // the clinic's door and its bench
addCam('C24', [-51.6, 3.2, -31.4], [-56.0, 0.5, -27.4], { fov:58, ir:true, icon:'house' });               // grandma's porch: the two chairs
addCam('C51', [L.ROOM.ox + 2.3, L.ROOM.y0 + 2.45, L.ROOM.oz + 1.9], [L.ROOM.ox - 1.2, L.ROOM.y0 + 0.5, L.ROOM.oz - 0.3], { fov:72, room:'H01', icon:'room' });   // her living room
addCam('C27', [-17.4, 3.1, -0.4], [-21.4, 0.8, -3.3], { fov:58, icon:'cafe' });                          // the café's counter and the window table
addCam('C28', [27.9, 2.75, -5.2], [24.6, 0.9, -8.6], { fov:66, icon:'bakery', place:'bakery' });          // the bakery, inside
addCam('C16', [-24.2, 3.4, -55.2], [-27.2, 0.6, -50.2], { fov:52, ir:true, icon:'empty' });               // the lane to the empty house
addCam('C43', [-62.2, 3.6, 1.6], [-65.8, 0.8, 9.0], { fov:60, icon:'station' });                          // the station's platform
addCam('C42', [66.6, 3.6, 61.6], [73.6, 0.8, 65.0], { fov:60, icon:'quay' });                             // the quay platform
addCam('C37', [66.4, 4.0, -33.2], [71.4, 0.5, -42.0], { fov:58, icon:'harbour' });                        // the north shed: the car, the crates
addCam('C47', [36.0, 3.6, 37.4], [28.5, 0.5, 45.0], { fov:60, ir:true, icon:'carpark' });                // the car park by the flats
addCam('C44', [41.6, 3.4, -33.2], [48.0, 0.6, -38.0], { fov:58, icon:'school' });                         // the school gate
addCam('C46', [21.6, 3.2, -11.8], [18.4, 0.6, -15.4], { fov:58, icon:'office' });                         // the office's door, the bakery's back
addCam('C49', [62.6, 3.0, -31.0], [58.0, 0.5, -27.2], { fov:56, ir:true, icon:'house' });                 // the nurse's door
addCam('C55', [37.6, 3.0, -31.2], [42.2, 0.5, -27.0], { fov:56, ir:true, icon:'house' });                 // the launderer's door
addCam('C56', [-36.4, 3.4, -31.6], [-43.8, 0.4, -27.4], { fov:62, icon:'street' });                       // the west street: 3B, the sitter's door
addCam('C33', [C.wx(738) - 5.5, 4.0, C.wz(286) + 7.5], [C.wx(738), 0.4, C.wz(286) + 1.4], { fov:58, icon:'pier' });    // the ferry pier, where the visitors come in
addCam('C57', [30.0, 3.4, 47.6], [50.8, 0.6, 48.4], { fov:52, icon:'flats' });                           // the flats' doors
addCam('C60', [22.4, 3.3, -2.9], [16.8, 0.7, 1.2], { fov:58, icon:'arcade' });                         // the arcade's east gate: shelter in rain (grandma, the pigeons)
addCam('C61', [-13.6, 3.3, 3.6], [-17.6, 0.8, -1.8], { fov:58, icon:'arcade' });                       // the arcade's west gate: shelter in rain (the bench man)
C.WORLD.buildNav();
// neighbours: the four nearest of the street cameras; rooms and the tram link to the cameras by their doors; then the graph is checked
CAMS.forEach(c=>{ c.n = []; });
const link = (a, b) => { const A = CAMS.find(c=>c.id === a), B = CAMS.find(c=>c.id === b); if (!A || !B) return; if (!A.n.includes(b)) A.n.push(b); if (!B.n.includes(a)) B.n.push(a); };
const posOf = (c) => c.follow === 'tram' ? C.TRAM.position : c.room ? new THREE.Vector3(L.ROOM.ox, 0, L.ROOM.oz) : c.pos;
CAMS.forEach(c=>{ if (c.follow || c.room) return; CAMS.filter(o=>o !== c && !o.follow && !o.room).map(o=>[o, posOf(o).distanceTo(posOf(c))]).sort((a, b)=>a[1] - b[1]).slice(0, 3).forEach(([o])=>link(c.id, o.id)); });
link('C51', 'C24'); link('C17', 'C43'); link('C17', 'C42'); link('C14', 'C06'); link('C28', 'C46'); link('C28', 'C06'); link('C33', 'C08'); link('C42', 'C09'); link('C43', 'C01');
{ const seen = new Set(['C01']), q = ['C01']; while (q.length){ const id = q.shift(); CAMS.find(c=>c.id === id).n.forEach(n=>{ if (!seen.has(n)){ seen.add(n); q.push(n); } }); }
  CAMS.forEach(c=>{ if (!seen.has(c.id)){ const near = CAMS.filter(o=>seen.has(o.id) && !o.follow && !o.room).sort((a, b)=>posOf(a).distanceTo(posOf(c)) - posOf(b).distanceTo(posOf(c)))[0]; link(c.id, near.id); seen.add(c.id); LOG.push('linked ' + c.id + ' to ' + near.id); } }); }
const CAM = (id) => CAMS.find(c=>c.id === id);

/* ---------------------------------------------------------------------
   VIEW TARGETS: what can be clicked to look through it (people, animals, a few things, cameras)
   --------------------------------------------------------------------- */
const THINGS = [
  { id:'O01', name:'广场路灯', kind:'lamp', pos:()=>new THREE.Vector3(-9.2 + 0.5, C.G + 3.75, -9.2 + 0.5), look:[0, 0.5, -9] },
  { id:'O11', name:'洗衣机', kind:'washer', pos:()=>new THREE.Vector3(41.3, C.G + 0.75, -9.4), look:[40.0, 1.0, -6.4] },
  { id:'O15', name:'奶奶的盆栽', kind:'plant', pos:()=>{ const v = L.ROOM.W(1.15, -1.9); return new THREE.Vector3(v.x, L.ROOM.y0 + 1.15, v.z); }, look:()=>{ const v = L.ROOM.W(-1.2, 0.8); return [v.x, L.ROOM.y0 + 0.8, v.z]; }, room:'H01' },
  { id:'O19', name:'电车车灯', kind:'tramlight', pos:()=>C.TRAM.localToWorld(new THREE.Vector3(0, 2.45, -3.6)), look:()=>{ const v = C.TRAM.localToWorld(new THREE.Vector3(0, 0.9, 2.5)); return [v.x, v.y, v.z]; } },
  { id:'O21', name:'车里的收音机', kind:'radio', pos:()=>L.R22CAR.g.localToWorld(new THREE.Vector3(0.55, 0.92, 0.12)), look:()=>{ const v = L.R22CAR.g.localToWorld(new THREE.Vector3(6, 0.9, -0.2)); return [v.x, v.y, v.z]; }, radius:0.3 },
];
const targets = () => { const out = [];
  L.PEOPLE.forEach(P=>{ if (P.hidden || !P.pp.g.visible) return; const g = P.pp.g; out.push({ kind:'person', id:P.id, P, c:new THREE.Vector3(g.position.x, g.position.y + 0.85*P.pp.S/0.82*(P.seated || P.driving ? 0.75 : 1), g.position.z), r:0.42*P.pp.S/0.82, room:P.room }); });
  [L.CAT, L.DOG, L.PIGEONS[0]].forEach(A=>{ if (!A.g.visible) return; out.push({ kind:'animal', id:A.id, A, c:new THREE.Vector3(A.x, A.y + (A === L.PIGEONS[0] ? 0.15 : 0.3), A.z), r:A === L.PIGEONS[0] ? 0.3 : 0.38, room:A.room ? 'H01' : null }); });
  THINGS.forEach(T=>out.push({ kind:'thing', id:T.id, T, c:T.pos(), r:T.radius || 0.4, room:T.room || null }));
  CAMS.forEach(c=>{ if (c.model) out.push({ kind:'cam', id:c.id, c:c.pos.clone(), r:0.45, room:c.room }); });
  return out; };

/* ---------------------------------------------------------------------
   THE CURRENT VIEW
   --------------------------------------------------------------------- */
const V = { kind:null, id:null, yaw:0, pitch:0, zoom:1, open:0, trans:0, dream:null, dreamK:0, dreamWant:false, token:0, hintShown:false, from:null, eye:new THREE.Vector3(), eyeY:null, lastCam:'C12' };
const START_CAM = C.URLQ.get('cam') || 'C12';
function setView(kind, id, o = {}){ if (V.kind === kind && V.id === id) return;
  if (V.dream) dreamOff(true);
  V.token++; V.from = { kind:V.kind, id:V.id }; V.kind = kind; V.id = id; V.yaw = 0; V.pitch = 0; V.zoom = 1; V.open = 0; V.eyeY = null;
  if (kind === 'cam') V.lastCam = id;
  // the first look: toward what the person, animal or thing is about (their own look target), then free
  if (kind === 'person'){ const P = P_OF(id); const t = lookTargetOf(P); if (t){ const e = eyeOf(); const by = bodyYaw(); const d = t.clone().sub(e); V.yaw = clamp(wrapA(Math.atan2(-d.x, -d.z) - (by - Math.PI/2)), -1.2, 1.2); V.pitch = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.6, 0.18); } else V.pitch = -0.12; }
  if (kind === 'animal') V.pitch = id === 'A03' ? -0.25 : -0.05;
  ui(); }
const subjectP = () => V.kind === 'person' ? P_OF(V.id) : null;
const animalOf = (id) => id === 'A01' ? L.CAT : id === 'A02' ? L.DOG : L.PIGEONS[0];
function lookTargetOf(P){ const e = P.variant, at = e && e.at ? L.PL[e.at] : null;
  if (P.id === 'K07') return new THREE.Vector3(-12, 1.1, -5.5);                    // along the arcade to the plaza, where the bench man sits
  if (P.id === 'K02' && P.room) return new THREE.Vector3(L.ROOM.ox + 0.75, L.ROOM.y0 + 0.9, L.ROOM.oz + 0.9);
  const held = Object.values(P.hold)[0]; if (held) return held.m.getWorldPosition(new THREE.Vector3());
  if (P.id === 'K04') return P_OF('K03').pp.g.position.clone().add(new THREE.Vector3(0, 1.3, 0));
  if (P.id === 'K03') return P_OF('K04').pp.g.position.clone().add(new THREE.Vector3(0, 0.7, 0));
  return null; }
// the eye of the person: at the head, but steadier than the head (the walk's bounce is mostly taken out)
const _e = new THREE.Vector3();
function eyeOf(){ if (V.kind === 'person'){ const P = subjectP(); P.pp.head.updateWorldMatrix(true, false); const h = P.pp.head.getWorldPosition(_e); const f = bodyYaw(); h.x += Math.cos(f)*0.1*P.pp.S; h.z -= Math.sin(f)*0.1*P.pp.S; h.y += 0.06*P.pp.S/0.82; return h; }
  if (V.kind === 'animal'){ const A = animalOf(V.id); A.head.updateWorldMatrix(true, false); const h = A.head.getWorldPosition(_e); if (A === L.CAT){ h.y += 0.02; } else h.y += 0.06; return h; }
  if (V.kind === 'thing'){ const T = THINGS.find(t=>t.id === V.id); return _e.copy(T.pos()); }
  return _e.set(0, 5, 0); }
function bodyYaw(){ if (V.kind === 'person'){ const P = subjectP(); return P.pp.g.rotation.y; } if (V.kind === 'animal'){ const A = animalOf(V.id); return A === L.CAT ? A.g.rotation.y - Math.PI/2 : A.g.rotation.y; } return 0; }
// turning the eyes: drag. Limits: a person turns the head ±150°, a camera pans ±60° and tilts ±30° on its mount
let drag = null, moved = 0;
canvas.addEventListener('pointerdown', e=>{ if (C.view.mode !== 'life') return; drag = { x:e.clientX, y:e.clientY }; moved = 0; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e=>{ if (C.view.mode !== 'life'){ return; } hoverAt(e.clientX, e.clientY); if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x:e.clientX, y:e.clientY }; moved += Math.abs(dx) + Math.abs(dy);
  const k = V.kind === 'cam' ? 0.0035/V.zoom : 0.005; V.yaw = V.yaw + dx*k; V.pitch = V.pitch - dy*k*0.8;
  if (V.kind === 'cam'){ V.yaw = clamp(V.yaw, -1.05, 1.05); V.pitch = clamp(V.pitch, -0.55, 0.45); } else { V.yaw = clamp(V.yaw, -2.6, 2.6); V.pitch = clamp(V.pitch, -1.2, 1.0); } });
canvas.addEventListener('pointerup', e=>{ if (C.view.mode !== 'life'){ drag = null; return; } if (drag && moved < 6) clickAt(e.clientX, e.clientY); drag = null; });
canvas.addEventListener('wheel', e=>{ if (C.view.mode !== 'life') return; e.preventDefault(); if (V.kind === 'cam') V.zoom = clamp(V.zoom*(1 - Math.sign(e.deltaY)*0.1), 1, 2.4); }, { passive:false });

/* ---------------------------------------------------------------------
   PICKING: the click goes through the same lens as the picture (the camera's barrel, the comic page's frame)
   --------------------------------------------------------------------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function screenToNdc(px, py){ const r = canvas.getBoundingClientRect(); let u = (px - r.left)/r.width, v = 1 - (py - r.top)/r.height;
  if (FX.mode === 1 || FX.mode === 5){ const cx = u - 0.5, cy = v - 0.5, k = FX.barrel*(cx*cx + cy*cy); u = 0.5 + cx*(1 - k); v = 0.5 + cy*(1 - k); }
  if (V.dream === 'F07' && V.dreamK > 0.5){ const R = COMIC.rect; u = (u - R[0])/(R[2] - R[0]); v = (v - R[1])/(R[3] - R[1]); if (u < 0 || u > 1 || v < 0 || v > 1) return null; }
  return [u*2 - 1, v*2 - 1]; }
function occluded(o, p){ const d = p.clone().sub(o), L2 = d.length(); if (o.y < -20) return false; d.normalize();
  for (let t = 0.6; t < L2 - 0.5; t += 0.3){ const x = o.x + d.x*t, y = o.y + d.y*t, z = o.z + d.z*t; let hit = false;
    WORLD.near(x, z, 0.2, c=>{ if (!hit && !c.glass && y > c.y0 + 0.02 && y < c.y1 - 0.02 && WORLD.distOBB(c, x, z).d < 0.02) hit = true; }); if (hit) return true; } return false; }
function pickAt(px, py){ const n = screenToNdc(px, py); if (!n) return null; ndc.set(n[0], n[1]); ray.setFromCamera(ndc, cam); const o = cam.position, r = canvas.getBoundingClientRect();
  const inRoom = o.y < -20, fogFar = scene.fog ? scene.fog.far*0.8 : 400; let best = null, bd = 1e9;
  const list = targets().filter(t=>!(V.kind === t.kind && V.id === t.id) && !!t.room === inRoom && !(V.kind === 'person' && t.kind === 'thing' && t.id === 'O21' && V.id === 'R22'));
  list.forEach(t=>{ const dist = t.c.distanceTo(o); if (dist > Math.min(fogFar, t.kind === 'cam' ? 80 : 70) || dist < 0.3) return;
    const s = ray.ray.distanceSqToPoint(t.c), rr = t.r + dist*0.004; if (s < rr*rr && dist < bd && !occluded(o, t.c)){ bd = dist; best = t; } });
  if (best) return best;
  // a near miss: the nearest target within ~26 screen pixels of the click (not through a wall)
  let bp = 26; list.forEach(t=>{ const dist = t.c.distanceTo(o); if (dist > Math.min(fogFar, 60)) return; const q = t.c.clone().project(cam); if (q.z > 1) return;
    const sx = (q.x*0.5 + 0.5)*r.width, sy = (1 - (q.y*0.5 + 0.5))*r.height, mx = (n[0]*0.5 + 0.5)*r.width, my = (1 - (n[1]*0.5 + 0.5))*r.height, d = Math.hypot(sx - mx, sy - my);
    if (d < bp && !occluded(o, t.c)){ bp = d; best = t; } });
  return best; }
function clickAt(px, py){ const t = pickAt(px, py); if (!t) return; blinkTo(t.kind, t.id); }
let hoverT = 0; const HOVER = document.createElement('div'); HOVER.style.cssText = 'position:fixed;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:1.5px solid rgba(255,255,255,.55);pointer-events:none;display:none;z-index:20;transition:opacity .2s';
document.body.append(HOVER);
function hoverAt(px, py){ const now = performance.now(); if (now - hoverT < 90) return; hoverT = now; if (drag && moved > 6){ HOVER.style.display = 'none'; return; }
  const t = pickAt(px, py); canvas.style.cursor = t ? 'pointer' : 'grab'; if (!t){ HOVER.style.display = 'none'; return; }
  const q = t.c.clone().project(cam), r = canvas.getBoundingClientRect(); let u = q.x*0.5 + 0.5, v = q.y*0.5 + 0.5;
  if (V.dream === 'F07' && V.dreamK > 0.5){ const R = COMIC.rect; u = R[0] + u*(R[2] - R[0]); v = R[1] + v*(R[3] - R[1]); }
  HOVER.style.display = 'block'; HOVER.style.left = (r.left + u*r.width) + 'px'; HOVER.style.top = (r.top + (1 - v)*r.height) + 'px'; }
// a switch: the eye closes for a moment (a camera: a short tear of static), the new view opens
let pending = null;
function blinkTo(kind, id){ pending = { kind, id, t:0 }; FX.trans = V.kind === 'cam' || kind === 'cam' ? 3 : 1; }

/* ---------------------------------------------------------------------
   THE LENS PASS (after the oil paint): CCTV, cat & dog, pigeon, lamp, washer, the inner worlds; the blink between views
   --------------------------------------------------------------------- */
const FX = { mode:0, barrel:0.06, trans:1 };
const PAL = ['#3a1d44','#7a4436','#c47e5a','#f2bc84','#fff1dc','#ff8fb8','#ffc6de','#e0578e','#94e6cc','#4fb4a4','#a8d8ff','#6c8ce4','#c8a8f2','#fff08a','#ffb27a','#ffffff'].map(c=>{ const o = {}; new THREE.Color(c).getRGB(o, THREE.SRGBColorSpace); return new THREE.Vector3(o.r, o.g, o.b); });
const fxMat = new THREE.ShaderMaterial({ depthTest:false, depthWrite:false,
  uniforms:{ tOut:{ value:null }, tRaw:{ value:null }, tDepth:{ value:null }, tSnapA:{ value:null }, tSnapB:{ value:null }, uRes:{ value:new THREE.Vector2(1, 1) }, uTime:{ value:0 }, uMode:{ value:0 }, uBarrel:{ value:0.06 }, uIR:{ value:0 },
    uOpen:{ value:1 }, uTMode:{ value:1 }, uNear:{ value:0.1 }, uFar:{ value:1000 }, uAspect:{ value:1 }, uDream:{ value:0 }, uPal:{ value:PAL }, uRect:{ value:new THREE.Vector4(0, 0, 1, 1) }, uFlip:{ value:0 }, uSnapK:{ value:0 },
    uBubble:{ value:new THREE.Vector3(-1, -1, 0) }, uWarmK:{ value:0 }, uEmpty:{ value:0 }, uComic:{ value:0 } },
  vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader:`precision highp float;
  uniform sampler2D tOut, tRaw, tDepth, tSnapA, tSnapB; uniform vec2 uRes; uniform float uTime, uMode, uBarrel, uIR, uOpen, uTMode, uNear, uFar, uAspect, uDream, uFlip, uSnapK, uWarmK, uEmpty, uComic;
  uniform vec3 uPal[16]; uniform vec4 uRect; uniform vec3 uBubble; varying vec2 vUv;
  float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
  float bay2(vec2 a){ a = floor(a); return fract(a.x/2.0 + a.y*a.y*0.75); } float bay4(vec2 a){ return bay2(0.5*a)*0.25 + bay2(a); }
  float lin(vec2 uv){ float d = texture2D(tDepth, uv).x; float z = d*2.0 - 1.0; return 2.0*uNear*uFar/(uFar + uNear - z*(uFar - uNear)); }
  vec3 cur(vec2 uv){ return texture2D(tOut, uv).rgb; } vec3 raw(vec2 uv){ return texture2D(tRaw, uv).rgb; }
  // the comic page: ink from depth, flat tones with a dot screen, pink and blue for the light and the shade
  vec3 comic(vec2 uv, vec2 px){ vec3 c = raw(uv); float z = lin(uv); vec2 e = 1.5/uRes;
    float zx = abs(lin(uv + vec2(e.x, 0.0)) - lin(uv - vec2(e.x, 0.0))), zy = abs(lin(uv + vec2(0.0, e.y)) - lin(uv - vec2(0.0, e.y)));
    float edge = step(0.035, max(zx, zy)/max(z, 0.1)); float cl = abs(luma(raw(uv + vec2(e.x, 0.0))) - luma(raw(uv - vec2(e.x, 0.0)))) + abs(luma(raw(uv + vec2(0.0, e.y))) - luma(raw(uv - vec2(0.0, e.y))));
    edge = max(edge, step(0.16, cl));
    float l = luma(c); vec3 tone = l > 0.72 ? vec3(1.0, 0.98, 0.96) : l > 0.45 ? vec3(1.0, 0.86, 0.9) : vec3(0.72, 0.8, 0.98);
    vec2 g = px/4.0; float dots = length(fract(g) - 0.5); float shade = clamp((0.62 - l)*1.6, 0.0, 0.9); tone *= 1.0 - step(dots, shade*0.55)*0.55;
    return mix(tone, vec3(0.12, 0.1, 0.16), edge); }
  void main(){ vec2 uv = vUv; vec3 col; int m = int(uMode + 0.5); vec2 cc = (vUv - 0.5)*vec2(uAspect, 1.0); float r = length(cc);
    if (m == 1 || m == 5){ vec2 c = uv - 0.5; uv = 0.5 + c*(1.0 - uBarrel*dot(c, c)); }
    col = cur(uv);
    if (m == 1){ float l = luma(col); col = mix(vec3(l), col, 0.82)*vec3(0.96, 0.99, 1.05);                   // CCTV: plain, a little tired; infrared at night
      vec3 ir = vec3(pow(l*1.25, 0.62))*vec3(1.0, 0.92, 0.97); col = mix(col, ir, uIR);
      if (mod(gl_FragCoord.y, 3.0) < 1.0) col *= 0.95; float roll = smoothstep(0.0, 0.02, abs(fract(vUv.y*0.6 - uTime*0.07) - 0.5)); col *= 0.985 + 0.015*roll;
      col += (hash(gl_FragCoord.xy + fract(uTime)*91.0) - 0.5)*0.05; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) col = vec3(0.0); }
    else if (m == 2){ float l = luma(col), by = (col.r + col.g)*0.5 - col.b; col = mix(vec3(l + by*0.35, l + by*0.3, l - by*0.65), col, 0.25); col = pow(max(col, 0.0), vec3(0.85)); col = mix(col, vec3(luma(col)), 0.15); }   // cat: red and green pressed together, blue and yellow kept
    else if (m == 3){ float l = luma(col), by = (col.r + col.g)*0.5 - col.b; col = mix(vec3(l + by*0.5, l + by*0.46, l - by*0.8), col, 0.15); }                                                           // dog: blue / yellow
    else if (m == 4){ float l = luma(col); col = mix(vec3(l), col, 1.35); col = (col - 0.5)*1.12 + 0.5; }                                                                                                    // pigeon: bright, sharp, wide
    else if (m == 5){ col *= vec3(0.92, 0.98, 1.05); float rim = smoothstep(0.58, 0.61, r) - smoothstep(0.65, 0.68, r); col = mix(col, vec3(0.62, 0.66, 0.7), rim); col *= 1.0 - smoothstep(0.66, 0.7, r)*0.9; }   // washer
    else if (m == 6){ float l = luma(col); col = mix(col, col*vec3(1.08, 1.0, 0.86), 0.6); col = mix(col, vec3(1.0, 0.85, 0.6), smoothstep(0.35, 0.9, r)*0.25); col = floor(col*16.0 + 0.5)/16.0; }               // lamp
    else if (m == 7){ col = col*vec3(1.04, 1.0, 0.93); }
    else if (m == 8){ col = mix(col, vec3(luma(col))*vec3(1.0, 0.97, 0.92), 0.35)*vec3(0.95, 0.97, 1.0); col *= 1.0 - smoothstep(0.55, 1.0, r)*0.35; }      // car radio: a dim cabin
    // K04 (index's dream, moved over): big soft pixels, sixteen sweets, a dark-berry line round everything, a bubble from the eye
    if (uDream > 0.001){ vec2 px = floor(uRes/3.0), cell = floor(vUv*px), puv = (cell + 0.5)/px; vec3 d = raw(puv);
      float z0 = lin(puv), zx = lin(puv + vec2(1.0/px.x, 0.0)), zy = lin(puv + vec2(0.0, 1.0/px.y));
      float edge = step(0.07, max(abs(zx - z0), abs(zy - z0))/max(z0, 0.05))*step(z0, 60.0);
      d = clamp(pow(d, vec3(0.85))*1.08 + 0.03, 0.0, 1.0);
      vec3 c1 = uPal[0], c2 = uPal[0]; float d1 = 9.0, d2 = 9.0;
      for (int i = 0; i < 16; i++){ vec3 q = d - uPal[i]; float e = dot(q*q, vec3(0.3, 0.5, 0.2)); if (e < d1){ d2 = d1; c2 = c1; d1 = e; c1 = uPal[i]; } else if (e < d2){ d2 = e; c2 = uPal[i]; } }
      float t = sqrt(d1)/(sqrt(d1) + sqrt(d2) + 1e-5); d = bay4(cell) < t*1.1 ? c2 : c1; d = mix(d, uPal[0], edge*0.85);
      float sp = hash(cell + floor(uTime*4.0)*7.13); if (luma(d) > 0.78 && sp > 0.994) d = vec3(1.0, 0.98, 0.86);
      d = mix(d, vec3(1.0, 0.72, 0.86), smoothstep(0.5, 0.98, r)*0.4);
      float rr = r + 0.025*sin(atan(cc.y, cc.x)*7.0 + uTime*2.5), R = uDream*1.3, mask = 1.0 - smoothstep(R - 0.05, R, rr);
      float rim = (smoothstep(R - 0.09, R - 0.03, rr) - smoothstep(R - 0.03, R + 0.01, rr))*step(uDream, 0.995);
      col = mix(col, d, mask); col = mix(col, vec3(1.0, 0.88, 0.97), rim*0.7); }
    // K02: warm paper, the light lifted, soft edges
    if (uWarmK > 0.001){ float l = luma(col); vec3 p = mix(vec3(l), col, 0.75)*vec3(1.06, 1.0, 0.86) + vec3(0.06, 0.04, 0.0); float fib = hash(floor(gl_FragCoord.xy/2.0))*0.04 + sin(gl_FragCoord.x*0.31 + sin(gl_FragCoord.y*0.07)*3.0)*0.004;
      p += fib; p = mix(p, vec3(0.98, 0.93, 0.82), smoothstep(0.55, 1.05, r)*0.55); col = mix(col, p, uWarmK); }
    // K08: the town without its colour; only what is strongly coloured (his blue glove, a lamp) keeps a little of it
    if (uEmpty > 0.001){ float l = luma(col), mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b)), sat = (mx - mn)/max(mx, 0.001);
      vec3 g2 = vec3(l)*vec3(0.94, 0.97, 1.02)*0.92 + 0.04; float keep = smoothstep(0.42, 0.62, sat); col = mix(col, mix(g2, col, keep*0.9), uEmpty); col = mix(col, col*0.82, smoothstep(0.5, 1.0, r)*uEmpty); }
    // K07: the page — one live frame and two still frames from earlier today
    if (uComic > 0.001){ vec2 px = gl_FragCoord.xy; vec3 page = vec3(0.99, 0.97, 0.94);
      vec2 a = (vUv - uRect.xy)/(uRect.zw - uRect.xy); vec3 pc = page;
      bool inMain = a.x > 0.0 && a.x < 1.0 && a.y > 0.0 && a.y < 1.0;
      if (inMain){ vec3 live = comic(a, a*uRes); vec3 ghost = comic(a, a*uRes); pc = live; if (uSnapK > 0.0){ vec3 g = texture2D(tSnapA, a).rgb; pc = mix(pc, mix(pc, g, 0.5), 0.18*uSnapK); } }
      vec4 s1 = vec4(uRect.z + 0.025, 0.53, 0.975, uRect.w), s2 = vec4(uRect.z + 0.025, uRect.y, 0.975, 0.47);
      vec2 b1 = (vUv - s1.xy)/(s1.zw - s1.xy), b2 = (vUv - s2.xy)/(s2.zw - s2.xy);
      if (b1.x > 0.0 && b1.x < 1.0 && b1.y > 0.0 && b1.y < 1.0){ vec3 c = texture2D(tSnapA, vec2(0.25 + b1.x*0.5, b1.y)).rgb; float l = luma(c); vec3 t2 = l > 0.6 ? vec3(1.0, 0.95, 0.96) : l > 0.38 ? vec3(0.96, 0.82, 0.88) : vec3(0.66, 0.74, 0.94); float dd = length(fract(px/4.0) - 0.5); t2 *= 1.0 - step(dd, clamp((0.6 - l)*1.4, 0.0, 0.8)*0.5)*0.5; pc = mix(page, t2, uSnapK); }
      if (b2.x > 0.0 && b2.x < 1.0 && b2.y > 0.0 && b2.y < 1.0){ vec3 c = texture2D(tSnapB, vec2(0.25 + b2.x*0.5, b2.y)).rgb; float l = luma(c); vec3 t2 = l > 0.6 ? vec3(1.0, 0.95, 0.96) : l > 0.38 ? vec3(0.96, 0.82, 0.88) : vec3(0.66, 0.74, 0.94); float dd = length(fract(px/4.0) - 0.5); t2 *= 1.0 - step(dd, clamp((0.6 - l)*1.4, 0.0, 0.8)*0.5)*0.5; pc = mix(page, t2, step(0.5, uSnapK)); }
      // frame lines
      float fl = 0.0; vec4 rs[3]; rs[0] = uRect; rs[1] = s1; rs[2] = s2;
      for (int i = 0; i < 3; i++){ vec4 q = rs[i]; vec2 p0 = (vUv - q.xy)*uRes, p1 = (q.zw - vUv)*uRes; float inside = step(0.0, p0.x)*step(0.0, p0.y)*step(0.0, p1.x)*step(0.0, p1.y);
        float bd = min(min(p0.x, p0.y), min(p1.x, p1.y)); fl = max(fl, inside*step(bd, 3.0)); }
      pc = mix(pc, vec3(0.1, 0.09, 0.14), fl);
      // an empty speech balloon by the person the frame is about (no words)
      if (uBubble.z > 0.5 && inMain){ vec2 bp = uBubble.xy, d2 = (a - bp)*vec2(uAspect*(uRect.z - uRect.x)/(uRect.w - uRect.y), 1.0); float e2 = length(d2*vec2(1.0, 1.5));
        float tail = step(0.0, -(a.y - bp.y + 0.05))*step(abs(a.x - bp.x + (a.y - bp.y)*0.6 + 0.01), 0.012)*step(bp.y - 0.11, a.y);
        if (e2 < 0.075 || tail > 0.5) pc = vec3(1.0); if (abs(e2 - 0.075) < 0.004) pc = vec3(0.1, 0.09, 0.14); }
      // a page turn: a white sweep from the right
      float sweep = smoothstep(uFlip - 0.02, uFlip, 1.0 - vUv.x)*step(0.001, uFlip)*step(uFlip, 0.999); pc = mix(pc, page, sweep*0.9);
      col = mix(col, pc, uComic); }
    // the blink between views (index: the eye closes as an ellipse; a camera feed tears with static)
    if (uTMode > 2.5){ float s = 1.0 - uOpen, n = hash(floor(gl_FragCoord.xy*vec2(0.25, 1.0)) + floor(uTime*30.0)); float band = step(0.5, fract(vUv.y*6.0 + uTime*9.0)); col = mix(col, vec3(n*0.55 + 0.05), clamp(s*1.4, 0.0, 1.0))*(1.0 - s*0.35*band); }
    else { vec2 c2 = (vUv - 0.5)*vec2(uAspect, 1.0); float w = 0.012 + pow(uOpen, 1.7)*1.3*uAspect, h = 0.18 + uOpen*0.95; float e = (c2.x*c2.x)/(w*w) + (c2.y*c2.y)/(h*h); col *= 1.0 - smoothstep(0.82, 1.0, e); }
    col *= 1.0 - smoothstep(0.7, 1.2, r)*0.12;
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0); }` });
C.FINAL.fx = () => fxMat;

/* ---------------------------------------------------------------------
   THE UI: one badge (who / which camera), one inner-world button when the person has one, the camera map, a way back
   --------------------------------------------------------------------- */
const css = document.createElement('style'); css.textContent = `
  .lv-ui{position:fixed;left:14px;top:14px;display:flex;gap:8px;align-items:center;z-index:30;font:11px/1 ui-monospace,Menlo,monospace;color:#fff;user-select:none}
  .lv-badge{height:30px;min-width:30px;padding:0 9px;border-radius:15px;background:rgba(20,16,28,.5);display:flex;align-items:center;gap:7px;backdrop-filter:blur(3px)}
  .lv-badge canvas{width:18px;height:18px;image-rendering:pixelated;border-radius:3px}
  .lv-rec{color:#ff6a8a} .lv-dot{width:7px;height:7px;border-radius:50%;background:#ff4a6a;display:inline-block;animation:lvb 1.6s steps(2) infinite}
  @keyframes lvb{50%{opacity:.15}}
  .lv-btn{width:30px;height:30px;border-radius:15px;border:1.5px solid rgba(255,255,255,.7);background:rgba(20,16,28,.35);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}
  .lv-btn.on{background:rgba(255,232,244,.92);border-color:#fff} .lv-btn canvas{width:16px;height:16px;image-rendering:pixelated}
  .lv-tip{position:fixed;left:14px;top:52px;z-index:30;padding:6px 10px;border-radius:8px;background:rgba(20,16,28,.6);color:#fff;font:12px/1.4 -apple-system,'PingFang SC',sans-serif;opacity:0;transition:opacity .4s;pointer-events:none}
  .lv-nav{position:fixed;left:14px;bottom:14px;z-index:30;display:flex;gap:8px;align-items:flex-end}
  .lv-map{position:fixed;left:14px;bottom:54px;z-index:31;padding:8px;border-radius:12px;background:rgba(20,16,28,.72);display:none;gap:8px}
  .lv-map.open{display:flex} .lv-map .ov{position:relative;width:300px;height:300px;border-radius:8px;overflow:hidden;background:#cfd8e4}
  .lv-map .ov canvas{width:100%;height:100%} .lv-map .ov i{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#fff;border:2px solid #3a3448;cursor:pointer;box-sizing:border-box}
  .lv-map .ov i.cur{background:#ff4a6a;border-color:#fff} .lv-map .ov i.nb{background:#ffd8e4} .lv-map .ov i.sub{width:9px;height:9px;margin:-4.5px 0 0 -4.5px;background:#fff6c8;border-color:#7a6a40}
  .lv-map .nbs{display:flex;flex-direction:column;gap:6px;max-height:300px;overflow:auto}
  .lv-map .nbs canvas{width:140px;height:79px;border-radius:6px;cursor:pointer;border:2px solid transparent;background:#2a2638} .lv-map .nbs canvas:hover{border-color:#fff}`;
document.head.append(css);
const UI = document.createElement('div'); UI.className = 'lv-ui'; document.body.append(UI);
const badge = document.createElement('div'); badge.className = 'lv-badge'; UI.append(badge);
const dreamBtn = document.createElement('button'); dreamBtn.className = 'lv-btn'; dreamBtn.title = '内心世界'; UI.append(dreamBtn);
const tip = document.createElement('div'); tip.className = 'lv-tip'; document.body.append(tip);
const nav = document.createElement('div'); nav.className = 'lv-nav'; document.body.append(nav);
const camBtn = document.createElement('button'); camBtn.className = 'lv-btn'; camBtn.title = '摄像头'; nav.append(camBtn);
const backBtn = document.createElement('button'); backBtn.className = 'lv-btn'; backBtn.title = '回到摄像头'; nav.append(backBtn);
const map = document.createElement('div'); map.className = 'lv-map'; document.body.append(map);
const ov = document.createElement('div'); ov.className = 'ov'; map.append(ov); const ovCanvas = document.createElement('canvas'); ovCanvas.width = ovCanvas.height = 300; ov.append(ovCanvas);
const nbs = document.createElement('div'); nbs.className = 'nbs'; map.append(nbs);
// little pixel icons (no words)
function pix(rows, pal, n = 12){ const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); rows.forEach((r, y)=>[...r].forEach((ch, x)=>{ if (pal[ch]){ g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } })); return c; }
const ICON_CAM = ['............', '............', '..wwwwwww...', '..wwwwwwwrr.', '..wwbbbwwrr.', '..wwbbbwww..', '..wwwwwww...', '....w.......', '....w.......', '...www......', '............', '............'];
camBtn.append(pix(ICON_CAM, { w:'#ffffff', b:'#3a3448', r:'#ff6a8a' }));
backBtn.append(pix(['............', '.....w......', '....ww......', '...wwwwwww..', '..wwwwwwww..', '...wwwwwww..', '....ww...w..', '.....w...w..', '.........w..', '.....wwwww..', '............', '............'], { w:'#ffffff' }));
const DREAM_ICON = {
  F04:['............', '....pppp....', '...pwwppp...', '..pwppwwpp..', '..pwpwpwpp..', '..ppwppwpp..', '...ppwwpp...', '....pppp....', '.....ss.....', '.....ss.....', '.....ss.....', '............'],
  F02:['............', '.........ww.', '........www.', '.......www..', '......www...', '.....www....', '....www.....', '...www......', '..ww........', '.w..........', '............', '............'],
  F07:['............', '.kkkkkkkkkk.', '.kwwwwkwwwk.', '.kwwwwkwwwk.', '.kwwwwkkkkk.', '.kwwwwkwwwk.', '.kkkkkkwwwk.', '.kwwwwkwwwk.', '.kwwwwkkkkk.', '.kkkkkk.....', '............', '............'],
  F08:['............', '....bbbb....', '...b....b...', '...b....b...', '....bbbb....', '.....bb.....', '....b..b....', '...b....b...', '..b......b..', '............', '............', '............'] };
const DREAM_OF = { K04:'F04', K02:'F02', K07:'F07', K08:'F08' };
function face(P){ const c = document.createElement('canvas'); c.width = c.height = 12; const g = c.getContext('2d'), L2 = P.def.look, O = { ...L2.fixed, ...(L2.outfits[P.pp.outfit] || L2.outfits.casual) };
  g.fillStyle = O.coat; g.fillRect(2, 9, 8, 3); g.fillStyle = O.skin; g.fillRect(3, 3, 6, 6); g.fillStyle = O.hair; g.fillRect(3, 2, 6, 2);
  if (['long', 'pigtails'].includes(L2.hair)){ g.fillRect(2, 3, 1, 5); g.fillRect(9, 3, 1, 5); } if (L2.hair === 'bun') g.fillRect(5, 0, 2, 2); if (L2.hair === 'pigtails'){ g.fillRect(1, 4, 1, 3); g.fillRect(10, 4, 1, 3); }
  if (L2.hair === 'whitecap'){ g.fillStyle = '#fbfaf6'; g.fillRect(3, 0, 6, 3); } g.fillStyle = '#2a2430'; g.fillRect(4, 5, 1, 1); g.fillRect(7, 5, 1, 1); if (L2.glasses){ g.fillRect(3, 5, 6, 1); } if (L2.beard){ g.fillStyle = O.hair; g.fillRect(4, 7, 4, 2); } return c; }
const ANIMAL_FACE = { A01:pix(['............', '..o......o..', '..oo....oo..', '..oooooooo..', '..okooookoo.', '..oooooooo..', '...oooppo...', '....oooo....', '............', '............', '............', '............'], { o:'#e8964a', k:'#2b2b2b', p:'#f4a8b8' }),
  A02:pix(['............', '..bb....bb..', '..bccccccb..', '...cckcckc..', '...cccccc...', '....cddc....', '.....cc.....', '............', '............', '............', '............', '............'], { b:'#8a6040', c:'#c8a070', k:'#2b2b2b', d:'#3a2a20' }),
  A03:pix(['............', '.....ww.....', '....wwwy....', '....ww......', '...wwww.....', '..wwwwww....', '..wwwwww....', '...wwww.....', '....y.y.....', '............', '............', '............'], { w:'#ffffff', y:'#d9b07a' }) };
function ui(){ badge.innerHTML = '';
  if (V.kind === 'cam'){ const c = CAM(V.id); const rec = document.createElement('span'); rec.className = 'lv-rec'; rec.innerHTML = '<span class="lv-dot"></span>'; badge.append(rec); const s = document.createElement('span'); s.textContent = 'CAM ' + c.id.slice(1); badge.append(s); const tc = document.createElement('span'); tc.className = 'lv-tc'; badge.append(tc); }
  else if (V.kind === 'person') badge.append(face(subjectP()));
  else if (V.kind === 'animal') badge.append(ANIMAL_FACE[V.id]);
  else { const s = document.createElement('span'); s.textContent = '·'; badge.append(s); }
  const dId = V.kind === 'person' ? DREAM_OF[V.id] : null; dreamBtn.style.display = dId ? 'flex' : 'none'; dreamBtn.innerHTML = '';
  if (dId) dreamBtn.append(pix(DREAM_ICON[dId], { p:'#ff8fb8', w:dId === 'F07' ? '#ffffff' : '#fff1dc', s:'#f4e8f0', k:'#2a2430', b:'#9ec8f4' }));
  dreamBtn.classList.toggle('on', !!V.dream || V.dreamWant);
  backBtn.style.display = V.kind === 'cam' ? 'none' : 'flex';
  if (dId && !V.hintShown){ V.hintShown = true; tip.textContent = '按空格，看看' + (subjectP().def.name) + '眼里的世界'; tip.style.opacity = 1; setTimeout(()=>{ tip.style.opacity = 0; }, 3800); } }
dreamBtn.addEventListener('click', e=>{ e.stopPropagation(); toggleDream(); });
backBtn.addEventListener('click', e=>{ e.stopPropagation(); const best = bestCamFor(); blinkTo('cam', best); });
camBtn.addEventListener('click', e=>{ e.stopPropagation(); toggleMap(); });
addEventListener('keydown', e=>{ if (C.view.mode !== 'life') return; if (e.code === 'Space'){ e.preventDefault(); if (!e.repeat) toggleDream(); } if (e.key === 'Escape' && map.classList.contains('open')) toggleMap(); });
// the camera that best sees the current subject (the last one used if it still does)
function bestCamFor(){ const p = V.kind === 'cam' ? CAM(V.id).pos : eyeOf().clone(), inRoom = p.y < -20;
  const ok = CAMS.filter(c=>!!c.room === inRoom && !c.follow && c.pos.distanceTo(p) < (c.range || 30) + 10);
  const sees = ok.filter(c=>{ const v = p.clone().sub(c.pos); const d = v.length(); if (d < 0.5) return false; const ang = Math.atan2(-v.x, -v.z); return Math.abs(wrapA(ang - c.yaw0)) < 1.2 && !occluded(c.pos, p); });
  const last = sees.find(c=>c.id === V.lastCam); if (last) return last.id;
  const list = (sees.length ? sees : ok.length ? ok : CAMS.filter(c=>!c.follow && !c.room)).sort((a, b)=>a.pos.distanceTo(p) - b.pos.distanceTo(p)); return list[0].id; }

/* ---------- the camera map: a still overview drawn once (not live), the cameras on it; the neighbours as small stills ---------- */
const OV = { done:false, x0:-90, x1:96, z0:-82, z1:84 };
function drawOverview(){ const rt = new THREE.WebGLRenderTarget(300, 300), oc = new THREE.OrthographicCamera(OV.x0, OV.x1, -OV.z0, -OV.z1, 1, 600); oc.position.set(0, 300, 0); oc.up.set(0, 0, -1); oc.lookAt(0, 0, 0);
  oc.left = OV.x0; oc.right = OV.x1; oc.top = -OV.z0; oc.bottom = -OV.z1; oc.updateProjectionMatrix();
  const fog = scene.fog; scene.fog = null; renderer.setRenderTarget(rt); renderer.render(scene, oc); renderer.setRenderTarget(null); scene.fog = fog;
  const px = new Uint8Array(300*300*4); renderer.readRenderTargetPixels(rt, 0, 0, 300, 300, px); rt.dispose();
  const g = ovCanvas.getContext('2d'), im = g.createImageData(300, 300); for (let y=0;y<300;y++) for (let x=0;x<300;x++){ const s = ((299 - y)*300 + x)*4, d = (y*300 + x)*4; for (let k=0;k<3;k++) im.data[d + k] = Math.min(255, Math.pow(px[s + k]/255, 0.4545)*255*1.02); im.data[d + 3] = 255; }
  g.putImageData(im, 0, 0); OV.done = true; }
const ovXY = (x, z) => [(x - OV.x0)/(OV.x1 - OV.x0)*100, (z - OV.z0)/(OV.z1 - OV.z0)*100];
function toggleMap(){ const open = !map.classList.contains('open'); map.classList.toggle('open', open); if (!open){ SNAP.queue = []; return; } if (!OV.done) drawOverview();
  [...ov.querySelectorAll('i')].forEach(i=>i.remove()); const cur = V.kind === 'cam' ? CAM(V.id) : null;
  CAMS.forEach(c=>{ const p = c.follow === 'tram' ? C.TRAM.position : c.room ? new THREE.Vector3(L.ROOM.ox, 0, L.ROOM.oz) : c.pos; const [u, v] = ovXY(p.x, p.z); const i = document.createElement('i'); i.style.left = u + '%'; i.style.top = v + '%';
    if (c.room || c.follow) i.className = 'sub'; if (cur && cur.n.includes(c.id)) i.className += ' nb'; if (cur && c === cur) i.className = 'cur'; i.title = ''; i.onclick = (e)=>{ e.stopPropagation(); toggleMap(); blinkTo('cam', c.id); }; ov.append(i); });
  // the neighbours: a small still each, taken one per frame while the map is open
  nbs.innerHTML = ''; const list = (cur ? cur.n : [bestCamFor()]).slice(0, 5); SNAP.queue = list.map(id=>{ const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90; cv.onclick = (e)=>{ e.stopPropagation(); toggleMap(); blinkTo('cam', id); }; nbs.append(cv); return { id, cv }; }); }
const SNAP = { queue:[], rt:new THREE.WebGLRenderTarget(160, 90), cam:new THREE.PerspectiveCamera(56, 16/9, 0.1, 600), px:new Uint8Array(160*90*4) };
function snapTick(){ if (!SNAP.queue.length) return; const { id, cv } = SNAP.queue.shift(), c = CAM(id); camPose(c, SNAP.cam, 0, 0, 1); SNAP.cam.aspect = 16/9; SNAP.cam.updateProjectionMatrix();
  renderer.setRenderTarget(SNAP.rt); renderer.render(scene, SNAP.cam); renderer.setRenderTarget(null); renderer.readRenderTargetPixels(SNAP.rt, 0, 0, 160, 90, SNAP.px);
  const g = cv.getContext('2d'), im = g.createImageData(160, 90); for (let y=0;y<90;y++) for (let x=0;x<160;x++){ const s = ((89 - y)*160 + x)*4, d = (y*160 + x)*4; for (let k=0;k<3;k++) im.data[d + k] = Math.pow(SNAP.px[s + k]/255, 0.4545)*255; im.data[d + 3] = 255; } g.putImageData(im, 0, 0); }

/* ---------------------------------------------------------------------
   CAMERA POSES
   --------------------------------------------------------------------- */
function camPose(c, out, yaw, pitch, zoom){ if (c.follow === 'tram'){ const p = C.TRAM.localToWorld(new THREE.Vector3(...c.pos.toArray())); out.position.copy(p); const t = C.TRAM.localToWorld(new THREE.Vector3(0, 0.7, -2.5)); out.lookAt(t); out.rotateY(yaw); out.rotateX(pitch); }
  else { out.position.copy(c.pos); out.rotation.order = 'YXZ'; out.rotation.set(c.pitch0 + pitch, c.yaw0 + yaw, 0); }
  out.fov = c.fov/zoom; out.near = 0.08; out.updateProjectionMatrix(); }
const _q = new THREE.Vector3();
function camera(dt){
  // a switch in progress: close, change, open
  if (pending){ pending.t += dt; V.open = Math.max(0, 1 - pending.t/0.22); if (pending.t > 0.24){ setView(pending.kind, pending.id); pending = null; V.open = 0; } }
  else V.open = Math.min(1, V.open + dt/0.35);
  // the subject went where it can't be followed (in through a door with no inside, out of town): to the camera that sees that door
  if (V.kind === 'person'){ const P = subjectP(); if (P.hidden && !pending){ V.lostT = (V.lostT || 0) + dt; if (V.lostT > 0.6){ V.lostT = 0; blinkTo('cam', bestCamFor()); } } else V.lostT = 0; }
  if (V.kind === 'thing' && V.id === 'O21' && !pending){ /* the radio is always in its car */ }
  if (V.kind === 'cam'){ const c = CAM(V.id); camPose(c, cam, V.yaw, V.pitch, V.zoom); FX.mode = 1; FX.barrel = 0.06; }
  else { const e = eyeOf(); if (V.eyeY == null) V.eyeY = e.y; V.eyeY += (e.y - V.eyeY)*Math.min(1, dt*8); cam.position.set(e.x, V.eyeY, e.z);
    const by = V.kind === 'thing' ? thingYaw() : bodyYaw() - Math.PI/2; cam.rotation.order = 'YXZ'; cam.rotation.set(V.pitch + (V.kind === 'thing' ? thingPitch() : 0), by + V.yaw, 0);
    cam.fov = V.kind === 'animal' ? (V.id === 'A03' ? 84 : 74) : V.kind === 'thing' ? 62 : 60; cam.near = V.kind === 'animal' ? 0.04 : 0.06; cam.updateProjectionMatrix();
    FX.mode = V.kind === 'animal' ? (V.id === 'A01' ? 2 : V.id === 'A02' ? 3 : 4) : V.kind === 'thing' ? ({ lamp:6, washer:5, radio:8, tramlight:7, plant:7 })[THINGS.find(t=>t.id === V.id).kind] : 0; }
  dreamTick(dt);
  if (V.kind === 'cam'){ const c = CAM(V.id), n = C.night(C.hour()); fxMat.uniforms.uIR.value = c.ir ? smooth(0.4, 0.9, n) : 0; }
  else fxMat.uniforms.uIR.value = 0;
  const tc = badge.querySelector('.lv-tc'); if (tc){ const h = C.hour(), d = C.day(); tc.textContent = 'D' + d + ' ' + String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1)*60)).padStart(2, '0') + ':' + String(Math.floor(((h*60) % 1)*60)).padStart(2, '0'); }
  snapTick(); }
function thingYaw(){ const T = THINGS.find(t=>t.id === V.id); const p = T.pos(), l = typeof T.look === 'function' ? T.look() : T.look; const d = new THREE.Vector3(l[0] - p.x, l[1] - p.y, l[2] - p.z); return Math.atan2(-d.x, -d.z); }
function thingPitch(){ const T = THINGS.find(t=>t.id === V.id); const p = T.pos(), l = typeof T.look === 'function' ? T.look() : T.look; return Math.atan2(l[1] - p.y, Math.hypot(l[0] - p.x, l[2] - p.z)); }

/* ---------------------------------------------------------------------
   INNER WORLDS (F02, F04, F07, F08): REAL → ENTERING → ACTIVE → EXITING → REAL; render-local only
   --------------------------------------------------------------------- */
const COMIC = { rect:[0.03, 0.12, 0.72, 0.88], snapA:null, snapB:null, t:0, flip:0, n:0 };
function toggleDream(){ if (V.kind !== 'person') return; const id = DREAM_OF[V.id]; if (!id) return;
  if (V.dream){ V.dreamWant = false; dreamOff(false); } else { V.dreamWant = true; V.dream = id; V.dreamToken = ++V.token; DREAMS[id].enter(); } ui(); }
function dreamOff(now){ const id = V.dream; if (!id) return; V.dreamExit = id; if (now){ V.dreamK = 0; DREAMS[id].exit(); V.dream = null; V.dreamExit = null; } else V.dreamWant = false; ui(); }
function dreamTick(dt){ const id = V.dream; if (!id){ setU(0); return; } const want = V.dreamWant ? 1 : 0, sp = id === 'F04' ? 1/1.3 : 1/0.6;
  V.dreamK = clamp(V.dreamK + (want ? 1 : -1)*dt*sp, 0, 1); DREAMS[id].tick(dt, V.dreamK);
  if (!want && V.dreamK <= 0){ DREAMS[id].exit(); V.dream = null; setU(0); ui(); } }
function setU(k){ const U = fxMat.uniforms; U.uDream.value = 0; U.uWarmK.value = 0; U.uEmpty.value = 0; U.uComic.value = 0; }
const DREAMS = {};
const SAVE = { list:[] };                      // render-local changes made in pre(), undone in post() (also on an error)
const later = (fn) => SAVE.list.push(fn);

// F04 — K04, the candy world (index's dream): her picture through the sweets' palette, the town as she sees it for this frame only
const CANDY = { u:{ value:0 }, built:false, clouds:[], canes:null, beans:[], ears:null, mons:[] };
{ // every Lambert surface gets the sweets' colours when uCandy > 0 (one shared uniform; nothing is recompiled to switch)
  const patched = new WeakSet(); const GLSL = `uniform float uCandy;
    vec3 c_rgb2hsl(vec3 c){ float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), l = (mx + mn)*0.5, h = 0.0, s = 0.0; if (mx > mn){ float d = mx - mn; s = l > 0.5 ? d/(2.0 - mx - mn) : d/(mx + mn);
      if (mx == c.r) h = (c.g - c.b)/d + (c.g < c.b ? 6.0 : 0.0); else if (mx == c.g) h = (c.b - c.r)/d + 2.0; else h = (c.r - c.g)/d + 4.0; h /= 6.0; } return vec3(h, s, l); }
    float c_h2(float p, float q, float t){ t = fract(t); if (t < 1.0/6.0) return p + (q - p)*6.0*t; if (t < 0.5) return q; if (t < 2.0/3.0) return p + (q - p)*(2.0/3.0 - t)*6.0; return p; }
    vec3 c_hsl2rgb(vec3 x){ float h = x.x, s = x.y, l = x.z; if (s < 1e-4) return vec3(l); float q = l < 0.5 ? l*(1.0 + s) : l + s - l*s, p = 2.0*l - q; return vec3(c_h2(p, q, h + 1.0/3.0), c_h2(p, q, h), c_h2(p, q, h - 1.0/3.0)); }
    vec3 candyOf(vec3 lin, float id){ vec3 c = pow(max(lin, 0.0), vec3(0.4545)); vec3 x = c_rgb2hsl(c); vec3 o;
      if (x.y < 0.3){ if (x.z < 0.58) o = c_hsl2rgb(vec3(0.03, 0.45, 0.2 + (x.z - 0.3)*0.5)); else if (x.z < 0.74) o = c_hsl2rgb(vec3(0.08, 0.7, 0.55 + (x.z - 0.58)*0.8));
        else { float k = floor(fract(id)*6.0); o = k < 1.0 ? vec3(1.0, 0.945, 0.863) : k < 2.0 ? vec3(1.0, 0.776, 0.871) : k < 3.0 ? vec3(0.784, 0.941, 0.878) : k < 4.0 ? vec3(1.0, 0.957, 0.659) : k < 5.0 ? vec3(0.812, 0.902, 1.0) : vec3(0.902, 0.831, 1.0); } }
      else if (x.x > 0.2 && x.x < 0.47) o = fract(id*7.0) < 0.7 ? c_hsl2rgb(vec3(0.93, 0.85, 0.8)) : c_hsl2rgb(vec3(0.43, 0.65, 0.74));
      else { float bd = 9.0; float H[6]; H[0] = 0.95; H[1] = 0.42; H[2] = 0.13; H[3] = 0.55; H[4] = 0.76; H[5] = 0.06; for (int i = 0; i < 6; i++){ float d = H[i] - x.x; d -= floor(d + 0.5); if (abs(d) < abs(bd)) bd = d; } o = c_hsl2rgb(vec3(fract(x.x + bd), 0.65 + x.y*0.3, 0.48 + x.z*0.4)); }
      return pow(o, vec3(2.2)); }`;
  const patch = (mt) => { if (!mt || patched.has(mt) || !mt.isMeshLambertMaterial || mt.userData.noDream) return; patched.add(mt); const prev = mt.onBeforeCompile;
    mt.onBeforeCompile = (sh, r) => { prev && prev.call(mt, sh, r); sh.uniforms.uCandy = CANDY.u;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <color_fragment>', `#include <color_fragment>
        if (uCandy > 0.001){ float cid = fract(sin(dot(floor(vViewPosition.xy*0.0 + gl_FragCoord.xy*0.0) + vec2(diffuseColor.r*91.0, diffuseColor.g*37.0 + diffuseColor.b*13.0), vec2(12.9898, 78.233)))*43758.5453); diffuseColor.rgb = mix(diffuseColor.rgb, candyOf(diffuseColor.rgb, cid), uCandy); }`); };
    const pk = mt.customProgramCacheKey; mt.customProgramCacheKey = () => (pk ? pk.call(mt) : '') + '|candy1'; mt.needsUpdate = true; };
  scene.traverse(o=>{ const m = o.material; if (!m) return; (Array.isArray(m) ? m : [m]).forEach(patch); });
  CANDY.patch = patch; }
function buildCandy(){ if (CANDY.built) return; CANDY.built = true;
  const dmat = (o) => { const m = new THREE.MeshLambertMaterial(o); m.userData.noDream = true; return m; };
  // houses of cloud (index's buildTown): a heap of puffs on each building, an overhang along the eaves, not at the doors
  const puff = new THREE.SphereGeometry(1, 10, 7), tones = ['#ffffff', '#ffe8f2', '#f0e8ff', '#e8f4ff', '#fff4e4', '#ffe0ec'].map(c=>new THREE.Color(c));
  let q = 31; const R = () => (q = (q*16807) % 2147483647)/2147483647;
  C.BUILD.forEach((b, bi)=>{ const bx = b.box; if (!bx || bx.isEmpty()) return; const sz = bx.getSize(new THREE.Vector3()); if (sz.x < 2 || sz.z < 2 || sz.x > 40 || sz.z > 40) return;
    const x0 = bx.min.x, x1 = bx.max.x, z0 = bx.min.z, z1 = bx.max.z, y0 = bx.min.y, T = bx.max.y, xc = (x0 + x1)/2, zc = (z0 + z1)/2, P = [], add = (x, y, z, r) => P.push([x - xc, y - y0, z - zc, r]);
    for (let x = x0 - 0.2; x <= x1 + 0.21; x += 1.6) for (let z = z0 - 0.2; z <= z1 + 0.21; z += 1.6){ const inner = Math.min(x - x0, x1 - x, z - z0, z1 - z)/Math.max(1, Math.min(sz.x, sz.z)/2); add(x + (R() - 0.5)*0.4, T - 0.5 + inner*1.4 + R()*0.4, z + (R() - 0.5)*0.4, 0.95 + R()*0.6 + inner*0.5); }
    for (let a = 0; a <= sz.x; a += 1.3){ add(x0 + a, T - 1.0 - R()*0.3, z0 - 0.25, 0.75 + R()*0.35); add(x0 + a, T - 1.0 - R()*0.3, z1 + 0.25, 0.75 + R()*0.35); }
    for (let a = 0; a <= sz.z; a += 1.3){ add(x0 - 0.25, T - 1.0 - R()*0.3, z0 + a, 0.75 + R()*0.35); add(x1 + 0.25, T - 1.0 - R()*0.3, z0 + a, 0.75 + R()*0.35); }
    const im = new THREE.InstancedMesh(puff, dmat({ color:'#ffffff', emissive:'#fff0f8', emissiveIntensity:0.18 }), P.length), M4 = new THREE.Matrix4(), c = new THREE.Color();
    P.forEach(([x, y, z, r], i)=>{ M4.makeScale(r, r*0.86, r).setPosition(x, y, z); im.setMatrixAt(i, M4); im.setColorAt(i, c.copy(tones[bi % tones.length]).offsetHSL(0, 0, (R() - 0.5)*0.05)); });
    im.position.set(xc, y0, zc); im.visible = false; im.frustumCulled = false; im.raycast = () => {}; scene.add(im); CANDY.clouds.push({ im, b, ph:R()*6 }); });
  // lamps are candy canes: a striped stick over each lamp post
  const stripe = (()=>{ const c = document.createElement('canvas'); c.width = 8; c.height = 8; const g = c.getContext('2d'); g.fillStyle = '#fff4f0'; g.fillRect(0, 0, 8, 8); g.fillStyle = '#ff4f7a'; for (let i = -8; i < 8; i += 4){ g.beginPath(); g.moveTo(i, 8); g.lineTo(i + 8, 0); g.lineTo(i + 9.5, 0); g.lineTo(i + 1.5, 8); g.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 7); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const caneG = new THREE.CylinderGeometry(0.11, 0.11, 4.0, 8); caneG.translate(0, 2.0 + C.G, 0); CANDY.canes = new THREE.InstancedMesh(caneG, dmat({ color:'#ffffff', map:stripe }), C.LAMP_AT.length);
  C.LAMP_AT.forEach(([x, z], i)=>{ CANDY.canes.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z)); }); CANDY.canes.visible = false; CANDY.canes.frustumCulled = false; scene.add(CANDY.canes);
  // cars are jelly beans that hop
  const BEAN = new THREE.CapsuleGeometry(0.78, 2.0, 4, 12); BEAN.rotateZ(Math.PI/2); const BC = ['#ff6fa4', '#6fd6b0', '#ffd65a', '#8fb8ff', '#b98cf2', '#ff9a5a', '#7ee07e', '#ff5a6a'];
  C.CARS.forEach((c, i)=>{ const g = new THREE.Group(); const body = new THREE.Mesh(BEAN, dmat({ color:BC[i % BC.length], emissive:BC[i % BC.length], emissiveIntensity:0.12 })); body.position.y = 0.85; g.add(body);
    [-0.32, 0.32].forEach(z=>{ const w = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.24), dmat({ color:'#fffaf2' })); w.position.set(1.72, 1.08, z); g.add(w); const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.12), dmat({ color:'#2a1838' })); p.position.set(1.75, 1.04, z); g.add(p); });
    g.visible = false; c.g.add(g); CANDY.beans.push({ c, g, i }); });
  // the father: a big soft bear (ears on his head); others: little monster parts on their heads
  const bearM = dmat({ color:'#8a5a3a' }), bearIn = dmat({ color:'#e8b48a' }), F = P_OF('K03').pp, HD = F.HD; CANDY.ears = new THREE.Group(); CANDY.ears.position.y = HD*1.18; F.head.add(CANDY.ears); CANDY.ears.visible = false;
  [-1, 1].forEach(sg=>{ const e = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.17, 0.17), bearM); e.position.set(-0.02, 0.1, sg*HD*0.46); CANDY.ears.add(e); const e2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.09), bearIn); e2.position.set(0.04, 0.09, sg*HD*0.46); CANDY.ears.add(e2); });
  const MC = ['#9ce6c8', '#c8a8f2', '#a8d8ff', '#ffb27a', '#fff08a', '#ff9ec4', '#b4f0a0'];
  L.PEOPLE.forEach((P, n)=>{ if (P.id === 'K04' || P.id === 'K03') return; const g = new THREE.Group(); g.position.y = P.pp.HD*1.18; g.scale.setScalar(1.7); P.pp.head.add(g); g.visible = false; const m = dmat({ color:MC[n % MC.length] });
    const kind = n % 4; if (kind === 0) [-1, 1].forEach(sg=>{ const a = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.26, 0.025), dmat({ color:'#2a1838' })); a.position.set(-0.02, 0.1, sg*P.pp.HD*0.25); g.add(a); const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), m); b2.position.set(-0.02, 0.25, sg*P.pp.HD*0.25); g.add(b2); });
    if (kind === 1) [-1, 1].forEach(sg=>{ const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 5), dmat({ color:'#fff1dc' })); c2.position.set(0, 0.06, sg*P.pp.HD*0.32); c2.rotation.x = sg*0.35; g.add(c2); });
    if (kind === 2) [-1, 1].forEach(sg=>{ const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), m); c2.position.set(-0.02, 0.08, sg*P.pp.HD*0.3); c2.rotation.x = sg*0.2; g.add(c2); });
    if (kind === 3) [0, 1, 2].forEach(j=>{ const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 5), dmat({ color:'#fff1dc' })); c2.position.set(-P.pp.HD*0.2 + j*P.pp.HD*0.22, 0.05, 0); g.add(c2); });
    CANDY.mons.push(g); });
  L.CAT.base = L.CAT.s; }
const CANDY_TOP = new THREE.Color('#ffa8d0'), CANDY_HOR = new THREE.Color('#fff0d4'), CANDY_SUN = new THREE.Color('#fff08a');
DREAMS.F04 = { enter(){ buildCandy(); }, exit(){}, tick(dt, k){ fxMat.uniforms.uDream.value = C.ease ? C.ease(k) : k; },
  pre(k){ const e = C.ease ? C.ease(k) : k; CANDY.u.value = e; const on = e > 0.4;
    CANDY.clouds.forEach(c=>{ const inside = c.b.box.containsPoint(cam.position); c.im.visible = on && !inside; if (c.im.visible){ const s = smooth(0.4, 1, e), br = Math.sin(performance.now()/1000*0.7 + c.ph)*0.02; c.im.scale.set(lerp(0.85, 1, s)*(1 + br*0.5), lerp(0.6, 1, s)*(1 + br), lerp(0.85, 1, s)*(1 + br*0.5)); } });
    CANDY.canes.visible = on; CANDY.ears.visible = e > 0.05; CANDY.mons.forEach(m=>{ m.visible = e > 0.05; m.scale.setScalar(1.7*Math.max(0.01, e)); });
    const dad = P_OF('K03').pp.g, s0 = dad.scale.x; dad.scale.setScalar(s0*lerp(1, 1.4, e)); later(()=>dad.scale.setScalar(s0));
    const cat = L.CAT.g, cs = cat.scale.clone(); cat.scale.multiplyScalar(lerp(1, 3.1, e)); later(()=>cat.scale.copy(cs));
    CANDY.beans.forEach(B=>{ const ch = B.c.g.children; const vis = ch.map(x=>x.visible); if (on){ ch.forEach(x=>{ if (x !== B.g) x.visible = false; }); B.g.visible = true; B.g.position.y = Math.abs(Math.sin(performance.now()/1000*6 + B.i*1.7))*0.14; } later(()=>{ ch.forEach((x, i)=>x.visible = vis[i]); B.g.visible = false; }); });
    L.PIGEONS.forEach(B=>{ const s = B.g.scale.x; B.g.scale.setScalar(s*lerp(1, 3, e)); later(()=>B.g.scale.setScalar(s)); });
    const U = C.WX.SKYU, top = U.uTop.value.clone(), hor = U.uHor.value.clone(), bg = scene.background.clone(), fog = scene.fog.color.clone(), rc = C.WX.RU.uCol.value.clone();
    U.uTop.value.lerp(CANDY_TOP, e); U.uHor.value.lerp(CANDY_HOR, e); scene.background.lerp(CANDY_HOR, e); scene.fog.color.lerp(CANDY_HOR, e); C.WX.RU.uCol.value.lerp(new THREE.Color('#ff8fb8'), e);   // rain is sprinkles
    const hi = C.hemi.intensity, si = C.sun.intensity; C.hemi.intensity *= 1 + 0.25*e; C.sun.intensity *= 1 - 0.25*e;
    later(()=>{ U.uTop.value.copy(top); U.uHor.value.copy(hor); scene.background.copy(bg); scene.fog.color.copy(fog); C.WX.RU.uCol.value.copy(rc); C.hemi.intensity = hi; C.sun.intensity = si; CANDY.u.value = 0;
      CANDY.clouds.forEach(c=>c.im.visible = false); CANDY.canes.visible = false; CANDY.ears.visible = false; CANDY.mons.forEach(m=>m.visible = false); }); } };

// F02 — K02 flying: her eyes drift up and round on a fixed curve (the body stays on the bench); warm paper; chairs, pots and passers-by lift
const FLY = { k:0, t:0, props:null, prints:null };
function buildFly(){ if (FLY.props) return; FLY.props = new THREE.Group(); scene.add(FLY.props); const m = (c) => { const x = new THREE.MeshLambertMaterial({ color:c, flatShading:true }); x.userData.noDream = true; return x; };
  const mk = (kind, i) => { const g = new THREE.Group(); if (kind === 'chair'){ const s = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), m('#d8c0d0')); s.position.y = 0.45; g.add(s); const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.44), m('#d8c0d0')); b2.position.set(-0.2, 0.7, 0); g.add(b2); [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([a, b3])=>{ const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), m('#7a7088')); l.position.set(a, 0.22, b3); g.add(l); }); }
    else { const p = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.34), m(['#e4c0cc', '#c8d8e8', '#f4e4c8'][i % 3])); p.position.y = 0.15; g.add(p); const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), m('#9ad0a8')); l.position.y = 0.45; g.add(l); }
    g.userData.ph = i*1.3; g.userData.r = 3 + (i % 4)*1.6; g.userData.a = i*1.05; FLY.props.add(g); return g; };
  for (let i=0;i<8;i++) mk(i % 2 ? 'chair' : 'pot', i); FLY.props.visible = false;
  // young footsteps where her cane's shadow falls (pale prints ahead of her, fading)
  FLY.prints = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.01, 0.24), new THREE.MeshBasicMaterial({ color:'#fff2c8', transparent:true, opacity:0.75, depthWrite:false }), 10); FLY.prints.frustumCulled = false; FLY.prints.visible = false; scene.add(FLY.prints);
  FLY.ground = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color:'#ffe6b8', transparent:true, opacity:0.5, depthWrite:false })); FLY.ground.rotation.x = -Math.PI/2; FLY.ground.visible = false; scene.add(FLY.ground);
  FLY.ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.45, 32), new THREE.MeshBasicMaterial({ color:'#fff4d0', transparent:true, opacity:0.6, depthWrite:false, side:THREE.DoubleSide })); FLY.ring.rotation.x = -Math.PI/2; FLY.ring.visible = false; scene.add(FLY.ring); }
DREAMS.F02 = { enter(){ buildFly(); FLY.t = 0; }, exit(){}, tick(dt, k){ FLY.k = k; FLY.t += dt; fxMat.uniforms.uWarmK.value = smooth(0, 1, k); },
  // the float: up to ~8 m over her head and out to ~12 m on a slow curve; held low under a roof or in the room (no flying through ceilings)
  offset(){ const P = P_OF('K02'), e = smooth(0, 1, FLY.k), roofed = P.room || C.WX.coverAt(P.w.x, P.w.z) > P.w.y + 2.0 || P.w.ride, up = roofed ? 0.25 : 1;
    const u = Math.min(1, FLY.t/9), ang = FLY.t*0.06, h = (1.5 + 6.5*smooth(0, 1, u))*up, rad = (3 + 9*smooth(0.1, 1, u))*up;
    return new THREE.Vector3(Math.cos(ang)*rad, h, Math.sin(ang)*rad).multiplyScalar(e); },
  pre(k){ const e = smooth(0, 1, k), P = P_OF('K02'); if (!FLY.props) return; FLY.props.visible = e > 0.02 && !P.room; const base = P.pp.g.position, tt = performance.now()/1000;
    FLY.props.children.forEach(g=>{ const a = g.userData.a + tt*0.05, r = g.userData.r; g.position.set(base.x + Math.cos(a)*r, base.y + e*(0.6 + 1.2*(0.5 + 0.5*Math.sin(tt*0.6 + g.userData.ph))), base.z + Math.sin(a)*r); g.rotation.set(Math.sin(tt*0.4 + g.userData.ph)*0.3, a, Math.cos(tt*0.5 + g.userData.ph)*0.2); });
    // passers-by lift a little and sway (not her, not the dog)
    L.PEOPLE.forEach(Q=>{ if (Q.id === 'K02' || Q.hidden) return; const g = Q.pp.g, d = g.position.distanceTo(base); if (d > 30) return; const y = g.position.y; g.position.y += e*(0.35 + 0.35*Math.sin(tt*0.8 + Q.pp.seed)); later(()=>{ g.position.y = y; }); });
    // her steps as they were: prints ahead of her on the ground; the dog's patch of ground that does not float; the pigeons' spot
    FLY.prints.visible = e > 0.1 && !P.room; if (FLY.prints.visible){ const f = P.w.yaw; for (let i=0;i<10;i++){ const s = (i % 2 ? 1 : -1)*0.13, d = 0.6 + i*0.42, x = base.x + Math.cos(f)*d - Math.sin(f)*s, z = base.z - Math.sin(f)*d - Math.cos(f)*s;
        FLY.prints.setMatrixAt(i, new THREE.Matrix4().makeRotationY(f - Math.PI/2).setPosition(x, C.WORLD.floorAt(x, z) + 0.02, z)); } FLY.prints.instanceMatrix.needsUpdate = true; FLY.prints.material.opacity = 0.65*e; }
    FLY.ground.visible = e > 0.1 && !L.DOG.room; FLY.ground.position.set(L.DOG.x, L.DOG.y + 0.02, L.DOG.z); FLY.ground.material.opacity = 0.5*e;
    FLY.ring.visible = e > 0.1 && !P.room; FLY.ring.position.set(L.PL.PLAZA_FEED.x, C.G + 0.03, L.PL.PLAZA_FEED.z); FLY.ring.material.opacity = 0.55*e;
    later(()=>{ FLY.props.visible = false; FLY.prints.visible = false; FLY.ground.visible = false; FLY.ring.visible = false; }); } };

// F07 — K07 the comic page: the live frame in the middle, two still frames of what he saw earlier today; the page turns by itself
DREAMS.F07 = { enter(){ if (!COMIC.snapA){ COMIC.snapA = new THREE.WebGLRenderTarget(320, 180); COMIC.snapB = new THREE.WebGLRenderTarget(320, 180); COMIC.copy = new THREE.ShaderMaterial({ uniforms:{ t:{ value:null } }, vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader:`uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }`, depthTest:false, depthWrite:false }); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), COMIC.copy); q.frustumCulled = false; COMIC.scene = new THREE.Scene(); COMIC.scene.add(q); COMIC.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); }
    COMIC.t = 0; COMIC.flip = 0; COMIC.n = 0; COMIC.wantSnap = 2; },
  exit(){}, tick(dt, k){ COMIC.t += dt; const U = fxMat.uniforms; U.uComic.value = smooth(0, 1, k); U.uRect.value.set(...COMIC.rect);
    // every 11 s the page turns: the frame he was looking at becomes the first still, the old first the second
    if (COMIC.t > 11){ COMIC.t = 0; COMIC.flip = 0.0001; COMIC.wantSnap = 1; }
    if (COMIC.flip > 0){ COMIC.flip += dt/0.6; if (COMIC.flip >= 1) COMIC.flip = 0; } U.uFlip.value = COMIC.flip; U.uSnapK.value = COMIC.n > 0 ? 1 : 0;
    // an empty balloon by the person he draws: the nearest person in the frame, else none
    let best = null, bd = 30; L.PEOPLE.forEach(Q=>{ if (Q.id === 'K07' || Q.hidden) return; const p = Q.pp.g.position.clone(); p.y += 1.9*Q.pp.S/0.82; const d = p.distanceTo(cam.position); const q = p.clone().project(cam); if (q.z > 1 || Math.abs(q.x) > 0.9 || Math.abs(q.y) > 0.85) return; if (d < bd){ bd = d; best = q; } });
    U.uBubble.value.set(best ? best.x*0.5 + 0.5 + 0.06 : -1, best ? best.y*0.5 + 0.5 + 0.08 : -1, best ? 1 : 0); },
  post(){ if (!COMIC.wantSnap) return; const T = C.OILF.targets(); if (!T.outRT) return; // keep the frame just drawn (raw picture) as a still
    const a = COMIC.snapA; COMIC.snapA = COMIC.snapB; COMIC.snapB = a; COMIC.copy.uniforms.t.value = T.outRT.texture; renderer.setRenderTarget(COMIC.snapA); renderer.render(COMIC.scene, COMIC.oc); renderer.setRenderTarget(null);
    if (COMIC.wantSnap === 2){ renderer.setRenderTarget(COMIC.snapB); renderer.render(COMIC.scene, COMIC.oc); renderer.setRenderTarget(null); }
    COMIC.wantSnap = 0; COMIC.n++; fxMat.uniforms.tSnapA.value = COMIC.snapA.texture; fxMat.uniforms.tSnapB.value = COMIC.snapB.texture; } };

// F08 — K08 empty clothes: the people near him are clothes without anyone in them (no head, no hands); the town greys; his glove keeps its blue
DREAMS.F08 = { enter(){}, exit(){}, tick(dt, k){ fxMat.uniforms.uEmpty.value = smooth(0, 1, k); },
  pre(k){ if (k < 0.3) return; const me = P_OF('K08'), base = me.pp.g.position, tt = performance.now()/1000;
    L.PEOPLE.forEach(Q=>{ if (Q.id === 'K08' || Q.hidden) return; const d = Q.pp.g.position.distanceTo(base); if (d > 28) return; const h = Q.pp.head, hv = h.visible; h.visible = false; const hands = Q.pp.comps.hands || []; const hv2 = hands.map(m=>m.visible); hands.forEach(m=>m.visible = false);
      const y = Q.pp.g.position.y; Q.pp.g.position.y += 0.04*Math.sin(tt*1.3 + Q.pp.seed); later(()=>{ h.visible = hv; hands.forEach((m, i)=>m.visible = hv2[i]); Q.pp.g.position.y = y; }); });
    const g = L.ITEMS.mitten_blue.m; const ms = []; g.traverse(o=>{ if (o.isMesh && o.material.emissive){ ms.push([o.material, o.material.emissive.clone(), o.material.emissiveIntensity]); o.material.emissive.set('#2a4ad0'); o.material.emissiveIntensity = 0.5; } });
    later(()=>ms.forEach(([m, e, i])=>{ m.emissive.copy(e); m.emissiveIntensity = i; })); } };

/* ---------------------------------------------------------------------
   render-local: before the frame is drawn (the head of the one we look through, the inner world), undone right after
   --------------------------------------------------------------------- */
function pre(dt){ SAVE.list.length = 0;
  if (V.kind === 'cam'){ const m = CAM(V.id).model; if (m){ m.visible = false; later(()=>{ m.visible = true; }); } }      // a camera does not see its own housing
  if (V.kind === 'person'){ const P = subjectP(), h = P.pp.head, u = P.pp.umb, hv = h.visible, uv = u.visible; h.visible = false; u.visible = false; later(()=>{ h.visible = hv; u.visible = uv; }); }
  if (V.kind === 'animal'){ const A = animalOf(V.id), hv = A.head.visible; A.head.visible = false; later(()=>{ A.head.visible = hv; }); }
  if (V.dream && DREAMS[V.dream].pre) DREAMS[V.dream].pre(V.dreamK);
  if (V.dream === 'F02'){ const off = DREAMS.F02.offset(); cam.position.add(off);
    // high up, the eyes keep her (and the dog) in the picture: the look turns toward her, the viewer's own turn is added on top
    const P = P_OF('K02'), k = smooth(0.5, 3, off.length()), tgt = P.pp.g.position.clone(), d = tgt.sub(cam.position);
    const yT = Math.atan2(-d.x, -d.z) + V.yaw*0.6, pT = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z))*0.75 + V.pitch*0.5, -1.2, 0.3);
    cam.rotation.order = 'YXZ'; cam.rotation.set(lerp(cam.rotation.x, pT, k), cam.rotation.y + wrapA(yT - cam.rotation.y)*k, 0); }
  const U = fxMat.uniforms, sz = renderer.getDrawingBufferSize(new THREE.Vector2()); U.uRes.value.copy(sz); U.uAspect.value = sz.x/Math.max(1, sz.y); U.uTime.value = performance.now()/1000;
  U.uMode.value = FX.mode; U.uBarrel.value = FX.barrel; U.uOpen.value = V.open; U.uTMode.value = FX.trans;
  if (V.open >= 1) FX.trans = V.kind === 'cam' ? 3 : 1; }
function post(){ for (let i = SAVE.list.length - 1; i >= 0; i--){ try { SAVE.list[i](); } catch (e){ LOG.push('restore failed: ' + e.message); } } SAVE.list.length = 0; if (V.dream && DREAMS[V.dream].post) DREAMS[V.dream].post(); }
function focus(){ return V.kind === 'cam' ? 18 : 6; }

setView('cam', CAM(START_CAM) ? START_CAM : 'C12');
// a person to start with, for the test pages (?view=K04)
if (C.URLQ.get('view')){ const id = C.URLQ.get('view'); if (P_OF(id)) setView('person', id); else if (['A01', 'A02', 'A03'].includes(id)) setView('animal', id); else if (THINGS.find(t=>t.id === id)) setView('thing', id); else if (CAM(id)) setView('cam', id); }
if (C.URLQ.get('dream') === '1' && V.kind === 'person') setTimeout(()=>{ toggleDream(); }, 600);

window.__V = V; window.__CAMS = CAMS;
return { camera, pre, post, focus, V, CAMS, setView:(k, id)=>blinkTo(k, id), pick:pickAt, LOG, targets, bestCamFor, toggleDream, FX, fxMat, CANDY };
}
