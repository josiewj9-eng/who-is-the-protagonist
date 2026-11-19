/* =====================================================================
   WAYS OF WATCHING (2026-11-18, rev. 2). Specs: docs/视角与感知系统-v5.md, docs/幻想与梦境系统-v5.md.

   Rev. 2, by the user's request: everything about watching is index.html's own, moved over unchanged where it can be —
   - turning the eyes: index's look (drag right → the view turns right; LOOKR yaw ±2.6, pitch ±1.05, s 0.0042, no spring back) and
     its steady eye (camSmooth: the head's direction followed with a lag, the walking bob smoothed out, the horizon level);
     the cameras: index's ccLook (pan ±0.5, tilt ±0.2, eased; the wheel zooms 1–3.2×).
   - choosing: index's pick (the click bent by the lens like the picture, a ray to the first thing with a role, else the nearest
     one within 28 px (34 on a camera) that is in plain view), hover once a frame, the cursor (pointer / grab / crosshair), the
     hovered body lit a little; right click, Esc, ↑, Backspace and the wheel step back to the camera; ← → the next camera (or the
     next one in view), ↓ the nearest one in view; 1–0 the cameras.
   - the screen: index's REC frame (REC, CAM nn, the four corners, the centre cross), the folded face top right with everyone in it,
     the little sweet beside it (here: the inner world of whoever the eyes are), index's post pass (its modes: CCTV 14, cat & dog 1,
     the person 2, tree 3, lamp 5, barista 7, sitter 8, washer 10, birds 11, vehicles 12, the others 13; its dream grade) and its
     final blit (vignette, grain, the 40-level dither, the transitions: blink, fade, pupil, static).
   What is new here is only what the specs add: the map's cameras and people, and the inner worlds of K02, K07, K08.
   Nothing here changes the world.
   ===================================================================== */
export function createViews(C){
const { THREE, scene, renderer, cam, canvas, LIFE, WORLD } = C;
const clamp = C.clamp, lerp = C.lerp, smooth = C.smooth, wrapA = C.wrapA, ease = C.ease;
const L = LIFE, P_OF = (id) => L.BYID[id];
const LOG = [];
const $ = (s) => document.querySelector(s);
/* ---------------------------------------------------------------------
   CAMERAS
   --------------------------------------------------------------------- */
const CAMS = [];
const camModel = (x, y, z, yaw) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; scene.add(g);
  const m = (w, h, d, c, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color:c })); o.position.set(px, py, pz); g.add(o); return o; };
  m(0.2, 0.07, 0.2, '#3a3640', 0, 0.05, 0); m(0.14, 0.1, 0.14, '#26242c', 0, -0.05, 0); m(0.05, 0.05, 0.03, '#10141a', 0, -0.03, 0.08);   // index's housing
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


// cameras in numeric order: CAM 01 … (1–0 on the keyboard reach the first ten, ← → go round all of them)
CAMS.sort((a, b)=>+a.id.slice(1) - +b.id.slice(1));
// every clickable thing carries a role, as in index: people and animals by their groups, cameras by their housings, things by a small proxy
L.PEOPLE.forEach(P=>{ P.pp.g.traverse(o=>{ o.userData.role = 'person'; o.userData.pid = P.id; }); });
[[L.CAT, 'A01'], [L.DOG, 'A02'], [L.PIGEONS[0], 'A03']].forEach(([A, id])=>A.g.traverse(o=>{ o.userData.role = 'animal'; o.userData.pid = id; }));
CAMS.forEach(c=>{ if (c.model) c.model.traverse(o=>{ o.userData.role = 'camdev'; o.userData.pid = c.id; }); });
const PROXY_G = new THREE.SphereGeometry(1, 8, 6), PROXY_M = new THREE.MeshBasicMaterial({ visible:false });
THINGS.forEach(T=>{ const m = new THREE.Mesh(PROXY_G, PROXY_M); m.scale.setScalar(T.radius || 0.35); m.userData.role = 'thing'; m.userData.pid = T.id; m.userData.keep = true; m.userData.noCollide = true; scene.add(m); T.proxy = m; });

/* ---------------------------------------------------------------------
   VIEWS (index's table): a way of seeing (mode), a field of view, a way in (trans)
   --------------------------------------------------------------------- */
const KIND = {
  cctv:{ cctv:true, mode:14, fov:60, trans:'static' },
  cat:{ mode:1, fov:74, trans:'pupil' }, dog:{ mode:1, fov:74, trans:'pupil' }, pigeon:{ mode:11, fov:78, trans:'blink' },
  human:{ mode:2, fov:62, trans:'blink' }, barista:{ mode:7, fov:62, trans:'blink' }, sitter:{ mode:8, fov:58, trans:'blink' }, launderer:{ mode:2, fov:60, trans:'blink' },
  npc:{ mode:13, fov:62, trans:'blink' }, stranger:{ mode:13, fov:62, trans:'blink' },
  lamp:{ mode:5, fov:62, trans:'blink' }, washer:{ mode:10, fov:66, trans:'blink' }, plant:{ mode:3, fov:68, trans:'fade' }, tramlight:{ mode:12, fov:64, trans:'blink' }, radio:{ mode:12, fov:64, trans:'blink' } };
// index's people and what they were in index (K01 human, K06 barista, K07 sitter, K08 launderer, K02–K05 the npc family, the rest strangers)
const PERSON_KIND = { K01:'human', K06:'barista', K07:'sitter', K08:'launderer', K02:'npc', K03:'npc', K04:'npc', K05:'npc' };
const kindOf = (k, id) => k === 'cam' ? 'cctv' : k === 'person' ? (PERSON_KIND[id] || 'stranger') : k === 'animal' ? ({ A01:'cat', A02:'dog', A03:'pigeon' })[id] : THINGS.find(t=>t.id === id).kind;
const LOOKR = { yaw:2.6, pitch:1.05, s:0.0042 };
const TRANS = { blink:[0.14, 0.3, 0], fade:[0.5, 1.0, 0], pupil:[0.2, 0.9, 1], static:[0.12, 0.35, 3], none:[0.001, 0.001, 0] };

/* ---------------------------------------------------------------------
   THE CURRENT VIEW (index: cur / view / setP / applyView / goCam / stepBack / putDown / hop)
   --------------------------------------------------------------------- */
const V = { kind:null, id:null, dream:null, dreamK:0, dreamWant:false, token:0, hintShown:false };
const look = { yaw:0, pitch:0 }, ccLook = { yaw:0, pitch:0, ty:0, tp:0, zoom:1, tz:1 }, camSmooth = { init:false, yaw:0, pitch:0, y:0 };
const tr = { phase:'idle', t:0, open:0, mode:3, close:0.2, dur:0.3, next:null, nextMode:0 };
let lastCam = 'C12', pendingTarget = null;
const isCur = (k, id) => V.kind === k && V.id === id;
function setP(kind, id){ if (isCur(kind, id) && tr.phase !== 'close') return; if (tr.phase === 'close' && tr.next && tr.next.kind === kind && tr.next.id === id) return;
  if (V.kind === 'cam' && kind !== 'cam') lastCam = V.id;
  const [cl, op, md] = TRANS[KIND[kindOf(kind, id)].trans];
  tr.phase = 'close'; tr.t = 0; tr.close = cl; tr.dur = op; tr.nextMode = md; tr.next = { kind, id }; }
function applyView(next){ if (V.dream) dreamOff(true);
  V.token++; V.kind = next.kind; V.id = next.id; look.yaw = 0; look.pitch = 0; camSmooth.init = false;
  const v = KIND[kindOf(V.kind, V.id)];
  if (v.cctv){ const c = CAM(V.id); ccLook.yaw = ccLook.ty = ccLook.pitch = ccLook.tp = 0; ccLook.zoom = ccLook.tz = 1; lastCam = V.id; $('#camno').textContent = 'CAM ' + c.id.slice(1); }
  else { cam.fov = v.fov; cam.updateProjectionMatrix(); }
  $('#rec').classList.toggle('on', !!v.cctv); refreshWho();
  if (V.kind === 'person' && DREAM_OF[V.id] && !V.hintShown){ V.hintShown = true; tip.textContent = '按空格，看看' + P_OF(V.id).def.name + '眼里的世界'; tip.style.opacity = 1; setTimeout(()=>{ tip.style.opacity = 0; }, 3800); } }
const camIndex = () => Math.max(0, CAMS.findIndex(c=>c.id === (V.kind === 'cam' ? V.id : lastCam)));
function goCam(i){ setP('cam', CAMS[((i % CAMS.length) + CAMS.length) % CAMS.length].id); }
function stepBack(){ if (V.kind === 'cam') return; goCam(CAMS.findIndex(c=>c.id === nearestCam(eyeOf().clone()))); }
// someone walks out of the world (in through a door, out of town): the camera nearest to where they were
function nearestCam(pos){ const inR = pos.y < -20; let best = lastCam, bd = 1e9; CAMS.forEach(c=>{ if (c.follow || !!c.room !== inR) return; const d = c.pos.distanceTo(pos); if (d < bd){ bd = d; best = c.id; } }); return best; }
const shown = (o) => { while (o){ if (!o.visible) return false; o = o.parent; } return true; };
// everyone you could become, with where they are right now
function candidates(){ const out = [];
  L.PEOPLE.forEach(P=>{ if (!P.hidden && shown(P.pp.g)) out.push({ kind:'person', id:P.id, pos:P.pp.g.getWorldPosition(new THREE.Vector3()), body:true }); });
  [[L.CAT, 'A01'], [L.DOG, 'A02'], [L.PIGEONS[0], 'A03']].forEach(([A, id])=>{ if (shown(A.g)) out.push({ kind:'animal', id, pos:A.g.getWorldPosition(new THREE.Vector3()) }); });
  THINGS.forEach(T=>out.push({ kind:'thing', id:T.id, pos:T.pos() }));
  CAMS.forEach(c=>{ if (c.model) out.push({ kind:'cam', id:c.id, pos:c.pos.clone() }); });
  return out; }
const frus = new THREE.Frustum(), frusM = new THREE.Matrix4();
function hop(dir){ cam.updateMatrixWorld(); frusM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frus.setFromProjectionMatrix(frusM);
  const self = cam.getWorldPosition(new THREE.Vector3()), right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0); right.y = 0; right.normalize();
  const Lc = candidates().filter(c=>c.kind !== 'cam' && !isCur(c.kind, c.id) && frus.containsPoint(c.pos.clone().setY(c.pos.y + 0.5)) && c.pos.distanceTo(self) < 30);
  let best = null, bd = 1e9; for (const c of Lc){ const d = c.pos.clone().sub(self); d.y = 0; const side = d.dot(right)*dir; if (dir !== 0 && side < 0.2) continue;
    const score = dir === 0 ? d.length() : side + Math.abs(d.length() - side)*0.4; if (score < bd){ bd = score; best = c; } }
  if (best) setP(best.kind, best.id); }

/* ---------------------------------------------------------------------
   PICKING (index: clickNdc → pickRay → near miss with seenFrom)
   --------------------------------------------------------------------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const pickFrom = new THREE.Vector3(), pickTo = new THREE.Vector3();
// the picture on screen is bent by some lenses (the cameras, the birds, the cat) — and K07's page shows the world in one frame — so bend the click the same way
function clickNdc(e){ const r = canvas.getBoundingClientRect(); let x = (e.clientX - r.left)/r.width, y = 1 - (e.clientY - r.top)/r.height;
  const m = Math.round(post.uniforms.uMode.value), k = m === 14 ? post.uniforms.uBarrel.value : m === 1 ? 0.08 : m === 11 ? 0.1 : 0;
  if (k){ const cx = x - 0.5, cy = y - 0.5, f = 1 - k*(cx*cx + cy*cy); x = 0.5 + cx*f; y = 0.5 + cy*f; }
  if (V.dream === 'F07' && V.dreamK > 0.5){ const R = COMIC.rect; x = (x - R[0])/(R[2] - R[0]); y = (y - R[1])/(R[3] - R[1]); if (x < 0 || x > 1 || y < 0 || y > 1) return null; }
  ndc.set(x*2 - 1, y*2 - 1); return r; }
// nothing solid between the eye and this point. index cast a ray at every mesh with a role; the map's town is baked into a few huge
// meshes, so the same question is asked of the map's own solid boxes (glass does not count, as in index)
function seenFrom(pt){ cam.getWorldPosition(pickFrom); if (pickFrom.y < -20) return true; const d = pt.clone().sub(pickFrom), L2 = d.length(); d.normalize();
  for (let t = 0.5; t < L2 - 0.35; t += 0.25){ const x = pickFrom.x + d.x*t, y = pickFrom.y + d.y*t, z = pickFrom.z + d.z*t; let hit = false;
    WORLD.near(x, z, 0.2, c=>{ if (!hit && !c.glass && y > c.y0 + 0.02 && y < c.y1 - 0.02 && WORLD.distOBB(c, x, z).d < 0.02) hit = true; }); if (hit) return false; } return true; }
const pickables = () => { const o = []; L.PEOPLE.forEach(P=>{ if (!P.hidden && shown(P.pp.g)) o.push(P.pp.g); }); [L.CAT, L.DOG, L.PIGEONS[0]].forEach(A=>{ if (shown(A.g)) o.push(A.g); });
  CAMS.forEach(c=>{ if (c.model) o.push(c.model); }); THINGS.forEach(T=>{ T.proxy.position.copy(T.pos()); T.proxy.updateMatrixWorld(); o.push(T.proxy); }); return o; };
function pickRay(){ ray.setFromCamera(ndc, cam); const hits = ray.intersectObjects(pickables(), true);
  for (const h of hits){ const role = h.object.userData.role; if (!role) continue; const kind = role === 'camdev' ? 'cam' : role, id = h.object.userData.pid;
    if (isCur(kind, id)) continue; if (h.distance > (scene.fog ? scene.fog.far*0.85 : 400)) return null; if (!seenFrom(h.point)) return null; return { kind, id }; }
  return null; }
function pick(e){ const r = clickNdc(e); if (!r) return null; const first = pickRay(); if (first) return first;
  // a near miss: whoever is closest to the pointer on screen, if they are in plain view
  cam.updateMatrixWorld(); const q = new THREE.Vector3(); let best = null, bd = V.kind === 'cam' ? 34 : 28;
  for (const c of candidates()){ if (isCur(c.kind, c.id)) continue; pickTo.copy(c.pos); if (c.body) pickTo.y += 0.85; q.copy(pickTo).project(cam); if (q.z > 1 || q.z < -1) continue;
    if (pickTo.distanceTo(cam.position) > (scene.fog ? scene.fog.far*0.85 : 400)) continue;
    const d = Math.hypot((q.x - ndc.x)*r.width/2, (q.y - ndc.y)*r.height/2); if (d >= bd) continue;
    if (!seenFrom(pickTo)){ if (!c.body) continue; pickTo.y += 0.6; if (!seenFrom(pickTo)) continue; }
    best = c; bd = d; }
  return best ? { kind:best.kind, id:best.id } : null; }
let down = null, hoverAt = null, hover = null;
canvas.addEventListener('pointerdown', e=>{ if (C.view.mode !== 'life') return; down = { x:e.clientX, y:e.clientY, lx:e.clientX, ly:e.clientY, b:e.button }; });
addEventListener('pointerup', e=>{ if (C.view.mode !== 'life' || !down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), b = down.b; down = null;
  if (moved > 9 || e.target !== canvas) return;
  if (b === 2){ stepBack(); return; } if (b !== 0) return;
  const hit = pick(e); if (!hit) return; setP(hit.kind, hit.id); });
canvas.addEventListener('contextmenu', e=>e.preventDefault());
canvas.addEventListener('pointermove', e=>{ if (C.view.mode !== 'life') return;
  if (down){ const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
    if (V.kind === 'cam'){ ccLook.ty = clamp(ccLook.ty - dx*0.0026/ccLook.zoom, -0.5, 0.5); ccLook.tp = clamp(ccLook.tp - dy*0.0026/ccLook.zoom, -0.2, 0.2); }
    else { look.yaw = clamp(look.yaw - dx*LOOKR.s, -LOOKR.yaw, LOOKR.yaw); look.pitch = clamp(look.pitch - dy*LOOKR.s, -LOOKR.pitch, LOOKR.pitch); }
    down.lx = e.clientX; down.ly = e.clientY; return; }
  hoverAt = { clientX:e.clientX, clientY:e.clientY }; });          // looked at once per frame (see hoverPick), however fast the mouse sends moves
canvas.addEventListener('pointerleave', ()=>{ hoverAt = null; hover = null; });
function hoverPick(){ if (!hoverAt) return; const e = hoverAt; hoverAt = null; hover = pick(e);
  canvas.style.cursor = hover ? 'pointer' : (V.kind === 'cam' ? 'grab' : 'crosshair'); }
canvas.addEventListener('wheel', e=>{ if (C.view.mode !== 'life') return; e.preventDefault();
  if (V.kind === 'cam') ccLook.tz = clamp(ccLook.tz - e.deltaY*0.0022, 1, 3.2); else if (e.deltaY > 30) stepBack(); }, { passive:false });
addEventListener('keydown', e=>{ if (C.view.mode !== 'life') return;
  if (e.key === ' '){ e.preventDefault(); if (!e.repeat) toggleDream(); return; }
  if (/^[0-9]$/.test(e.key)){ goCam(e.key === '0' ? 9 : +e.key - 1); return; }
  if (e.key === 'Escape' || e.key === 'ArrowUp' || e.key === 'Backspace'){ stepBack(); e.preventDefault(); }
  else if (e.key === 'ArrowLeft'){ V.kind === 'cam' ? goCam(camIndex() - 1) : hop(-1); e.preventDefault(); }
  else if (e.key === 'ArrowRight'){ V.kind === 'cam' ? goCam(camIndex() + 1) : hop(1); e.preventDefault(); }
  else if (e.key === 'ArrowDown'){ if (V.kind !== 'cam') hop(0); e.preventDefault(); } });

/* ---------------------------------------------------------------------
   THE SCREEN (index's #rec, #who, #dream, as they are)
   --------------------------------------------------------------------- */
const css = document.createElement('style'); css.textContent = `
  #rec { position:fixed; inset:0; pointer-events:none; z-index:3; opacity:0; transition:opacity .25s; font:600 15px/1 ui-monospace,Menlo,monospace; color:#f4f1ea; letter-spacing:.08em; text-shadow:0 0 3px rgba(0,0,0,.6); }
  #rec.on { opacity:1; }
  #rec .tl { position:absolute; left:28px; top:24px; display:flex; gap:14px; align-items:center; }
  #rec .dot { width:11px; height:11px; border-radius:50%; background:#e8352b; box-shadow:0 0 8px #e8352b; animation:rec 1.2s steps(1) infinite; }
  @keyframes rec { 50% { opacity:0; } }
  #rec .c { position:absolute; width:26px; height:26px; border:2px solid rgba(244,241,234,.75); }
  #rec .c1 { left:14px; top:14px; border-right:0; border-bottom:0; } #rec .c2 { right:14px; top:14px; border-left:0; border-bottom:0; }
  #rec .c3 { left:14px; bottom:14px; border-right:0; border-top:0; } #rec .c4 { right:14px; bottom:14px; border-left:0; border-top:0; }
  #rec .x { position:absolute; left:50%; top:50%; width:18px; height:18px; margin:-9px; opacity:.5; }
  #rec .x::before, #rec .x::after { content:''; position:absolute; background:#f4f1ea; } #rec .x::before { left:8px; top:0; width:2px; height:18px; } #rec .x::after { top:8px; left:0; height:2px; width:18px; }
  #who { position:fixed; right:22px; top:20px; z-index:4; opacity:0; transition:opacity .6s; }
  #who.on { opacity:1; }
  #who button { width:34px; height:34px; padding:0; border:2px solid rgba(255,240,250,.35); border-radius:50%; overflow:hidden; background:#2a2440; cursor:pointer; transition:opacity .2s, border-color .2s, transform .2s; }
  #who canvas { width:100%; height:100%; image-rendering:pixelated; display:block; }
  #who .me { width:44px; height:44px; border-color:rgba(255,240,250,.85); box-shadow:0 4px 18px rgba(60,40,90,.35); }
  #who .me:hover { transform:scale(1.06); }
  #who .panel { position:absolute; right:0; top:54px; display:grid; grid-template-columns:repeat(5, 34px); gap:7px; padding:10px; border-radius:16px;
    background:rgba(52,42,82,.5); backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); box-shadow:0 8px 30px rgba(40,30,70,.3);
    opacity:0; transform:translateY(-6px) scale(.96); transform-origin:top right; pointer-events:none; transition:opacity .2s, transform .2s; }
  #who.open .panel { opacity:1; transform:none; pointer-events:auto; }
  #who .panel button:hover { transform:translateY(-1px); border-color:#fff; }
  #who .panel button.cur { border-color:#fff; }
  #who .panel button.away { opacity:.22; filter:grayscale(.5); cursor:default; pointer-events:none; }
  #dream { position:fixed; right:78px; top:25px; z-index:4; width:34px; height:34px; padding:0; border:2px solid rgba(255,240,250,.35); border-radius:50%; overflow:hidden; background:#2a2440; cursor:pointer;
    opacity:0; pointer-events:none; transition:opacity .4s, border-color .2s, transform .2s, box-shadow .3s, filter .3s; }
  #dream.show { opacity:1; pointer-events:auto; }
  #dream canvas { width:100%; height:100%; image-rendering:pixelated; display:block; }
  #dream:hover { transform:scale(1.08); border-color:#fff; }
  #dream.lit { border-color:#ffd0e4; box-shadow:0 0 16px 3px rgba(255,150,200,.6); background:#5a2f5a; }
  @media (max-width:600px){ #dream { right:58px; top:15px; width:30px; height:30px; } }
  @media (max-width:600px){ #who { right:10px; top:10px; } #who .panel { grid-template-columns:repeat(4, 30px); } #who button { width:30px; height:30px; } #who .me { width:40px; height:40px; } #rec .tl { left:20px; top:18px; } }`;
document.head.append(css);
document.body.insertAdjacentHTML('beforeend', `<div id="rec" aria-hidden="true"><div class="tl"><span class="dot"></span><span>REC</span><span id="camno">CAM 01</span><span id="camtc" style="opacity:.8"></span></div><i class="c c1"></i><i class="c c2"></i><i class="c c3"></i><i class="c c4"></i><i class="x"></i></div><nav id="who" aria-label="eyes"></nav><button id="dream" type="button" aria-label="dream"></button>`);
// index's faces: 12×12 portraits, no names
function face(o){ const c = document.createElement('canvas'); c.width = c.height = 12; const g = c.getContext('2d'); const R = (x, y, w, h, col)=>{ g.fillStyle = col; g.fillRect(x, y, w, h); };
  R(0, 0, 12, 12, o.bg || o.coat || '#555');
  if (o.kind === 'cam'){ R(0, 0, 12, 12, '#26282c'); R(2, 4, 7, 4, '#9aa0a8'); R(9, 5, 2, 2, '#9aa0a8'); R(3, 5, 2, 2, '#e8352b'); return c; }
  if (o.kind === 'cat'){ R(0, 0, 12, 12, '#3a4a5a'); R(2, 3, 8, 7, '#e8954a'); R(2, 1, 2, 3, '#e8954a'); R(8, 1, 2, 3, '#e8954a'); R(4, 6, 1, 1, '#222'); R(7, 6, 1, 1, '#222'); R(5, 8, 2, 1, '#c06a3a'); return c; }
  if (o.kind === 'dog'){ R(0, 0, 12, 12, '#4a5a4a'); R(3, 3, 6, 7, '#c8a070'); R(1, 3, 2, 5, '#8a6040'); R(9, 3, 2, 5, '#8a6040'); R(4, 6, 1, 1, '#222'); R(7, 6, 1, 1, '#222'); R(5, 8, 2, 1, '#3a2a20'); return c; }
  if (o.kind === 'pigeon'){ R(0, 0, 12, 12, '#5a6a8a'); R(3, 2, 6, 8, '#ffffff'); R(8, 4, 2, 1, '#d9b07a'); R(6, 4, 1, 1, '#222'); return c; }
  if (o.kind === 'thing'){ R(0, 0, 12, 12, '#3a3448'); R(4, 3, 4, 6, o.col || '#ffe2c8'); return c; }
  R(0, 9, 12, 3, o.coat || '#555'); const S = o.small ? 1 : 0; R(3 + S, 3 + S, 6 - 2*S, 7 - 2*S, o.skin); const hc = o.hair || '#2a2220';
  switch (o.hairT){ case 'long': R(2, 2, 8, 3, hc); R(2, 4, 1, 6, hc); R(9, 4, 1, 6, hc); break; case 'bun': R(3, 2, 6, 2, hc); R(5, 0, 2, 2, hc); break;
    case 'pigtails': R(3 + S, 2 + S, 6 - 2*S, 2, hc); R(1, 4, 2, 3, hc); R(9, 4, 2, 3, hc); break; case 'beanie': R(3, 1, 6, 3, o.hat || '#3f8f8a'); break;
    case 'cap': R(3, 2, 6, 2, o.capC || '#444'); R(8, 3, 3, 1, o.capC || '#444'); break; case 'whitecap': R(3, 0, 6, 3, '#fbfaf6'); break;
    case 'pony': R(3, 2, 6, 2, hc); R(9, 3, 2, 4, hc); break; case 'bald': R(3, 5, 1, 2, hc); R(8, 5, 1, 2, hc); break; default: R(3 + S, 2 + S, 6 - 2*S, 2, hc); }
  R(5, 6, 1, 1, '#222'); R(7, 6, 1, 1, '#222'); if (o.glasses){ R(4, 6, 3, 1, '#222'); R(6, 6, 3, 1, '#222'); } if (o.beard) R(4, 8, 4, 2, hc); return c; }
const faceOfP = (P) => { const Lk = P.def.look, O = { ...Lk.fixed, ...(Lk.outfits[P.pp.outfit] || Lk.outfits.casual) }; return { coat:O.coat, skin:O.skin, hair:O.hair, hairT:Lk.hair, capC:Lk.capC, glasses:Lk.glasses, beard:Lk.beard, small:(Lk.s || 1) < 0.8 }; };
const WHO = [ { kind:'cam', f:{ kind:'cam' }, here:()=>true },
  { kind:'animal', id:'A01', f:{ kind:'cat' }, here:()=>shown(L.CAT.g) }, { kind:'animal', id:'A02', f:{ kind:'dog' }, here:()=>shown(L.DOG.g) }, { kind:'animal', id:'A03', f:{ kind:'pigeon' }, here:()=>shown(L.PIGEONS[0].g) },
  ...L.PEOPLE.map(P=>({ kind:'person', id:P.id, P, here:()=>!P.hidden })),
  ...THINGS.map(T=>({ kind:'thing', id:T.id, f:{ kind:'thing', col:({ lamp:'#ffe2c8', washer:'#c8d8e8', plant:'#9ad0a8', tramlight:'#fff0dc', radio:'#ff6a8a' })[T.kind] }, here:()=>true })) ];
const whoEl = $('#who'), meBtn = document.createElement('button'); meBtn.type = 'button'; meBtn.className = 'me'; meBtn.setAttribute('aria-label', 'eyes');
const meCv = document.createElement('canvas'); meCv.width = meCv.height = 12; meBtn.appendChild(meCv); whoEl.appendChild(meBtn);
const panel = document.createElement('div'); panel.className = 'panel'; whoEl.appendChild(panel);
meBtn.addEventListener('click', e=>{ e.stopPropagation(); whoEl.classList.toggle('open'); });
addEventListener('pointerdown', e=>{ if (!whoEl.contains(e.target)) whoEl.classList.remove('open'); });
WHO.forEach(w=>{ const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', w.id || w.kind); w.cv = face(w.f || faceOfP(w.P)); b.appendChild(w.cv); panel.appendChild(b); w.el = b;
  b.addEventListener('click', ()=>{ whoEl.classList.remove('open'); if (w.kind === 'cam'){ if (V.kind === 'cam') goCam(camIndex() + 1); else setP('cam', lastCam); } else setP(w.kind, w.id); });
  b.addEventListener('pointerenter', ()=>{ if (w.kind !== 'cam') hover = { kind:w.kind, id:w.id }; }); b.addEventListener('pointerleave', ()=>{ hover = null; }); });
function refreshWho(){ let mine = null;
  for (const w of WHO){ const cur = w.kind === V.kind && (w.kind === 'cam' || w.id === V.id); if (cur) mine = w; w.el.classList.toggle('cur', cur); w.el.classList.toggle('away', !w.here());
    if (w.P && w.P.pp.outfit !== w.outfit){ w.outfit = w.P.pp.outfit; const c = face(faceOfP(w.P)); w.cv.getContext('2d').clearRect(0, 0, 12, 12); w.cv.getContext('2d').drawImage(c, 0, 0); } }
  if (mine){ const g = meCv.getContext('2d'); g.clearRect(0, 0, 12, 12); g.drawImage(mine.cv, 0, 0); }
  // the little sweet: only for someone whose inner world exists (index's K04 sweet, the others their own sign)
  const dId = V.kind === 'person' ? DREAM_OF[V.id] : null; dreamBtn.classList.toggle('show', !!dId); dreamBtn.classList.toggle('lit', !!V.dream);
  if (dId && dreamBtn.dataset.id !== dId){ dreamBtn.dataset.id = dId; dreamBtn.innerHTML = ''; dreamBtn.append(DREAM_ICON[dId]()); } }
whoEl.classList.add('on');
const dreamBtn = $('#dream'); dreamBtn.addEventListener('click', e=>{ e.stopPropagation(); toggleDream(); });
const pix12 = (art, col) => () => { const cv = document.createElement('canvas'); cv.width = cv.height = 12; const g = cv.getContext('2d'); art.forEach((row, y)=>[...row].forEach((ch, x)=>{ if (col[ch]){ g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } })); return cv; };
const DREAM_ICON = {
  F04:pix12(['............', '....pppp....', '...pwwppp...', '..pwppwwpp..', '..pwpwpwpp..', '..ppwppwpp..', '...ppwwpp...', '....pppp....', '.....ss.....', '.....ss.....', '.....ss.....', '............'], { p:'#ff8fb8', w:'#fff1dc', s:'#f4e8f0' }),
  F02:pix12(['............', '.........ww.', '........www.', '.......www..', '......www...', '.....www....', '....www.....', '...www......', '..ww........', '.w..........', '............', '............'], { w:'#fff1dc' }),
  F07:pix12(['............', '.kkkkkkkkkk.', '.kwwwwkwwwk.', '.kwwwwkwwwk.', '.kwwwwkkkkk.', '.kwwwwkwwwk.', '.kkkkkkwwwk.', '.kwwwwkwwwk.', '.kwwwwkkkkk.', '.kkkkkk.....', '............', '............'], { k:'#1a1828', w:'#fff8f0' }),
  F08:pix12(['............', '....bbbb....', '...b....b...', '...b....b...', '....bbbb....', '.....bb.....', '....b..b....', '...b....b...', '..b......b..', '............', '............', '............'], { b:'#7ea8f4' }) };
const DREAM_OF = { K04:'F04', K02:'F02', K07:'F07', K08:'F08' };
const ui = () => refreshWho();
const tip = document.createElement('div'); tip.style.cssText = 'position:fixed;right:22px;top:74px;z-index:4;padding:6px 10px;border-radius:10px;background:rgba(52,42,82,.55);color:#fff;font:12px/1.4 -apple-system,"PingFang SC",sans-serif;opacity:0;transition:opacity .4s;pointer-events:none'; document.body.append(tip);

/* ---------------------------------------------------------------------
   index's post pass (FS) and final blit (FSB), unchanged; then the inner worlds the specs add (K02, K07, K08)
   --------------------------------------------------------------------- */
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FS = `
precision highp float;
uniform sampler2D tCur; uniform sampler2D tPrevScene; uniform sampler2D tPrevOut; uniform sampler2D tDepth; uniform sampler2D tRaw, tSnapA, tSnapB;
uniform vec2 uRes; uniform float uTime, uMode, uNear, uFar, uFocus, uAperture, uWind, uAspect, uSpin, uIR, uZoom, uBarrel, uSignal, uWarm, uGrade, uDream;
uniform float uWarmK, uEmpty, uComic, uFlip, uSnapK; uniform vec4 uRect; uniform vec3 uBubble;
uniform vec3 uPal[16];
varying vec2 vUv;
float bay2(vec2 a){ a = floor(a); return fract(a.x/2.0 + a.y*a.y*0.75); }
float bay4(vec2 a){ return bay2(0.5*a)*0.25 + bay2(a); }
// the map's picture reaches this pass already in display colour (painted); index's tCur was linear (it did pow 1/2.2 here)
vec3 cur(vec2 uv){ return max(texture2D(tCur, uv).rgb, 0.0); }
vec3 prevS(vec2 uv){ return max(texture2D(tPrevScene, uv).rgb, 0.0); }
vec3 raw(vec2 uv){ return texture2D(tRaw, uv).rgb; }
float lin(vec2 uv){ float d = texture2D(tDepth, uv).x; float z = d*2.0-1.0; return 2.0*uNear*uFar/(uFar+uNear - z*(uFar-uNear)); }
vec3 blur(vec2 uv, float r){ vec3 c = vec3(0.0);
  for (int i=0;i<12;i++){ float fi=float(i); float a=fi*2.39996; float rr=sqrt(fi+0.5)/3.4641; c += cur(uv + vec2(cos(a),sin(a))*rr*r/uRes); }
  return c/12.0; }
float luma(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
vec3 dof(vec2 uv, float focus, float ap){ float d = lin(uv); float coc = clamp(abs(1.0/d - 1.0/focus)*ap, 0.0, 6.0);
  return coc < 0.5 ? cur(uv) : blur(uv, coc); }
// K07's page (new for the specs): ink from depth and light, two flat tones, a dot screen
vec3 comic(vec2 uv, vec2 px){ vec3 c = raw(uv); float z = lin(uv); vec2 e = 1.5/uRes;
  float zx = abs(lin(uv + vec2(e.x, 0.0)) - lin(uv - vec2(e.x, 0.0))), zy = abs(lin(uv + vec2(0.0, e.y)) - lin(uv - vec2(0.0, e.y)));
  float edge = step(0.035, max(zx, zy)/max(z, 0.1)); float cl = abs(luma(raw(uv + vec2(e.x, 0.0))) - luma(raw(uv - vec2(e.x, 0.0)))) + abs(luma(raw(uv + vec2(0.0, e.y))) - luma(raw(uv - vec2(0.0, e.y))));
  edge = max(edge, step(0.16, cl)); float l = luma(c); vec3 tone = l > 0.72 ? vec3(1.0, 0.98, 0.96) : l > 0.45 ? vec3(1.0, 0.86, 0.9) : vec3(0.72, 0.8, 0.98);
  float dots = length(fract(px/4.0) - 0.5); float shade = clamp((0.62 - l)*1.6, 0.0, 0.9); tone *= 1.0 - step(dots, shade*0.55)*0.55; return mix(tone, vec3(0.12, 0.1, 0.16), edge); }
vec3 still(sampler2D t, vec2 b, vec2 px){ vec3 c = texture2D(t, vec2(0.25 + b.x*0.5, b.y)).rgb; float l = luma(c); vec3 t2 = l > 0.6 ? vec3(1.0, 0.95, 0.96) : l > 0.38 ? vec3(0.96, 0.82, 0.88) : vec3(0.66, 0.74, 0.94);
  float dd = length(fract(px/4.0) - 0.5); return t2*(1.0 - step(dd, clamp((0.6 - l)*1.4, 0.0, 0.8)*0.5)*0.5); }
void main(){
  vec2 uv = vUv; vec3 col = vec3(0.0); float glow = 0.0;
  int m = int(uMode + 0.5);
  vec2 cc = (vUv-0.5)*vec2(uAspect,1.0); float r = length(cc);
  if (m == 14){                       // a security camera: plain, a little tired, sees in infrared at night
    vec2 c = uv-0.5; uv = 0.5 + c*(1.0 - uBarrel*dot(c,c));
    if (uZoom > 1.05){ vec2 px = uRes/(1.0 + (uZoom-1.0)*1.6); uv = (floor(uv*px)+0.5)/px; }
    col = cur(uv);
    float l = luma(col);
    col = mix(vec3(l), col, 0.9) * vec3(0.96,0.99,1.05);
    vec3 ir = vec3(pow(l*1.25, 0.62)) * vec3(1.0,0.86,0.97);
    col = mix(col, ir, uIR);
    if (mod(gl_FragCoord.y, 3.0) < 1.0) col *= 0.95;
    float roll = smoothstep(0.0, 0.02, abs(fract(vUv.y*0.6 - uTime*0.07) - 0.5));
    col *= 0.985 + 0.015*roll;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) col = vec3(0.0);
    if (uSignal < 0.5){ float n = hash(floor(gl_FragCoord.xy*0.5) + floor(uTime*24.0)); col = vec3(0.08 + n*0.32); }
  } else if (m == 1){                 // cat & dog: few colours, motion lingers
    vec2 c = uv-0.5; uv = 0.5 + c*(1.0 - 0.08*dot(c,c));
    col = cur(uv); vec3 pv = prevS(uv);
    float mo = smoothstep(0.06, 0.22, length(col-pv));
    float l = luma(col); float by = (col.r+col.g)*0.5 - col.b;
    vec3 di = vec3(l+by*0.4, l+by*0.32, l-by*0.7);
    col = mix(di, col, 0.35); col = pow(max(col, 0.0), vec3(0.7));
    glow = max(mo, texture2D(tPrevOut, vUv).a*0.88 - 0.008);
    col += vec3(1.0,0.72,0.3)*glow*0.22;
  } else if (m == 2){
    col = uAperture > 0.01 ? dof(uv, uFocus, uAperture) : cur(uv);
    col = mix(col, vec3(luma(col)), 0.08);
  } else if (m == 3){                 // the tree: soft greens, nothing more
    col = cur(uv); col = mix(col, vec3(luma(col)), 0.1) * vec3(0.98,1.03,0.98);
  } else if (m == 4){                 // the passerby: the edges quietly fade out of attention
    float a = smoothstep(0.5, 0.95, r)*0.6;
    col = mix(cur(uv), vec3(luma(cur(uv))), a);
  } else if (m == 5){
    col = cur(uv); col = floor(col*12.0+0.5)/12.0;
    col *= 0.97 + 0.03*sin(uTime*50.0);
  } else if (m == 6){
    vec2 dir = normalize(uv-0.5+0.0001); float k = 0.0015 + uWind*0.006;
    col = vec3(cur(uv+dir*k).r, cur(uv).g, cur(uv-dir*k).b);
  } else if (m == 7){
    col = cur(uv); col = mix(col, vec3(luma(col))*vec3(1.05,0.98,0.88), 0.18);
  } else if (m == 8){
    col = cur(uv) * vec3(1.04, 1.0, 0.95);
  } else if (m == 9){
    col = uAperture > 0.01 ? dof(uv, uFocus, uAperture) : cur(uv); col *= vec3(1.05,1.0,0.9);
  } else if (m == 10){
    col = cur(uv) * vec3(0.92,0.98,1.05);
    float rim = smoothstep(0.58, 0.61, r) - smoothstep(0.65, 0.68, r);
    col = mix(col, vec3(0.62,0.66,0.7), rim);
    col *= 1.0 - smoothstep(0.66, 0.7, r)*0.9;
  } else if (m == 11){
    vec2 c = uv-0.5; uv = 0.5 + c*(1.0 - 0.1*dot(c,c));
    col = cur(uv); float l = luma(col);
    col = mix(vec3(l), col, 1.3);
  } else if (m == 12){
    col = cur(uv);
  } else { col = cur(uv); }
  // a child's dream: big soft pixels, a box of sixteen sweets for colours, a dark-berry line round everything,
  // and it blows up from the middle of the eye like a bubble
  if (uDream > 0.001){
    vec2 px = floor(uRes/3.0), cell = floor(vUv*px), puv = (cell+0.5)/px;
    vec3 d = raw(puv);
    float z0 = lin(puv), zx = lin(puv + vec2(1.0/px.x, 0.0)), zy = lin(puv + vec2(0.0, 1.0/px.y));
    float edge = step(0.07, max(abs(zx-z0), abs(zy-z0))/max(z0, 0.05)) * step(z0, 60.0);
    d = clamp(pow(d, vec3(0.85))*1.08 + 0.03, 0.0, 1.0);
    vec3 c1 = uPal[0], c2 = uPal[0]; float d1 = 9.0, d2 = 9.0;
    for (int i = 0; i < 16; i++){ vec3 q = d - uPal[i]; float e = dot(q*q, vec3(0.3, 0.5, 0.2));
      if (e < d1){ d2 = d1; c2 = c1; d1 = e; c1 = uPal[i]; } else if (e < d2){ d2 = e; c2 = uPal[i]; } }
    float t = sqrt(d1)/(sqrt(d1)+sqrt(d2)+1e-5);
    d = bay4(cell) < t*1.1 ? c2 : c1;
    d = mix(d, uPal[0], edge*0.85);
    float sp = hash(cell + floor(uTime*4.0)*7.13);
    if (luma(d) > 0.78 && sp > 0.994) d = vec3(1.0, 0.98, 0.86);
    d = mix(d, vec3(1.0, 0.72, 0.86), smoothstep(0.5, 0.98, r)*0.4);
    float rr = r + 0.025*sin(atan(cc.y, cc.x)*7.0 + uTime*2.5);
    float R = uDream*1.3, mask = 1.0 - smoothstep(R-0.05, R, rr);
    float rim = (smoothstep(R-0.09, R-0.03, rr) - smoothstep(R-0.03, R+0.01, rr)) * step(uDream, 0.995);
    col = mix(col, d, mask);
    col = mix(col, vec3(1.0, 0.88, 0.97), rim*0.7);
  }
  // K02 (specs): warm paper, the light lifted, soft edges
  if (uWarmK > 0.001){ float l = luma(col); vec3 p = mix(vec3(l), col, 0.75)*vec3(1.06, 1.0, 0.86) + vec3(0.06, 0.04, 0.0); p += hash(floor(gl_FragCoord.xy/2.0))*0.04;
    p = mix(p, vec3(0.98, 0.93, 0.82), smoothstep(0.55, 1.05, r)*0.55); col = mix(col, p, uWarmK); }
  // K08 (specs): the town without its colour; only what is strongly coloured (his blue glove, a lamp) keeps some
  if (uEmpty > 0.001){ float l = luma(col), mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b)), sat = (mx - mn)/max(mx, 0.001);
    vec3 g2 = vec3(l)*vec3(0.94, 0.97, 1.02)*0.92 + 0.04; float keep = smoothstep(0.42, 0.62, sat); col = mix(col, mix(g2, col, keep*0.9), uEmpty); col = mix(col, col*0.82, smoothstep(0.5, 1.0, r)*uEmpty); }
  // the dream grade: lavender in the shadows, pink-white in the light, soft contrast
  float LL = luma(col);
  vec3 dg = mix(col, vec3(LL), 0.06)*0.86 + vec3(0.085,0.065,0.13)*(1.0-LL) + vec3(0.05,0.025,0.045)*LL;
  col = mix(col, dg, uGrade*(1.0 - uDream*0.9));
  col = mix(col, col*vec3(1.1,1.0,0.86) + vec3(0.03,0.015,0.0), uWarm);
  // K07 (specs): the page — one live frame, two still frames from earlier, an empty balloon, a page that turns by itself
  if (uComic > 0.001){ vec2 px2 = gl_FragCoord.xy; vec3 page = vec3(0.99, 0.97, 0.94); vec2 a = (vUv - uRect.xy)/(uRect.zw - uRect.xy); vec3 pc = page;
    bool inMain = a.x > 0.0 && a.x < 1.0 && a.y > 0.0 && a.y < 1.0;
    if (inMain){ pc = comic(a, a*uRes); if (uSnapK > 0.0){ vec3 g = texture2D(tSnapA, a).rgb; pc = mix(pc, mix(pc, g, 0.5), 0.18*uSnapK); } }
    vec4 s1 = vec4(uRect.z + 0.025, 0.53, 0.975, uRect.w), s2 = vec4(uRect.z + 0.025, uRect.y, 0.975, 0.47);
    vec2 b1 = (vUv - s1.xy)/(s1.zw - s1.xy), b2 = (vUv - s2.xy)/(s2.zw - s2.xy);
    if (b1.x > 0.0 && b1.x < 1.0 && b1.y > 0.0 && b1.y < 1.0) pc = mix(page, still(tSnapA, b1, px2), uSnapK);
    if (b2.x > 0.0 && b2.x < 1.0 && b2.y > 0.0 && b2.y < 1.0) pc = mix(page, still(tSnapB, b2, px2), step(0.5, uSnapK));
    float fl = 0.0; vec4 rs[3]; rs[0] = uRect; rs[1] = s1; rs[2] = s2;
    for (int i = 0; i < 3; i++){ vec4 q = rs[i]; vec2 p0 = (vUv - q.xy)*uRes, p1 = (q.zw - vUv)*uRes; float inside = step(0.0, p0.x)*step(0.0, p0.y)*step(0.0, p1.x)*step(0.0, p1.y); float bd = min(min(p0.x, p0.y), min(p1.x, p1.y)); fl = max(fl, inside*step(bd, 3.0)); }
    pc = mix(pc, vec3(0.1, 0.09, 0.14), fl);
    if (uBubble.z > 0.5 && inMain){ vec2 bp = uBubble.xy, d2 = (a - bp)*vec2(uAspect*(uRect.z - uRect.x)/(uRect.w - uRect.y), 1.0); float e2 = length(d2*vec2(1.0, 1.5));
      float tail = step(0.0, -(a.y - bp.y + 0.05))*step(abs(a.x - bp.x + (a.y - bp.y)*0.6 + 0.01), 0.012)*step(bp.y - 0.11, a.y);
      if (e2 < 0.075 || tail > 0.5) pc = vec3(1.0); if (abs(e2 - 0.075) < 0.004) pc = vec3(0.1, 0.09, 0.14); }
    float sweep = smoothstep(uFlip - 0.02, uFlip, 1.0 - vUv.x)*step(0.001, uFlip)*step(uFlip, 0.999); pc = mix(pc, page, sweep*0.9);
    col = mix(col, pc, uComic); }
  gl_FragColor = vec4(col, glow);
}`;
const FSB = `
precision highp float;
uniform sampler2D tOut; uniform float uTime, uAspect, uOpen, uTMode, uGrain; varying vec2 vUv;
float bayer2(vec2 a){ a = floor(a); return fract(a.x/2.0 + a.y*a.y*0.75); }
float bayer4(vec2 a){ return bayer2(0.5*a)*0.25 + bayer2(a); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 uv = vUv; vec3 col = texture2D(tOut, uv).rgb;
  vec2 c = (vUv-0.5)*vec2(uAspect,1.0); float r = length(c);
  col *= 1.0 - smoothstep(0.65, 1.15, r)*0.16;
  if (uTMode > 2.5){                  // a monitor switching feeds: a short tear of static
    float s = 1.0-uOpen, n = hash(floor(gl_FragCoord.xy*vec2(0.25,1.0)) + floor(uTime*30.0));
    float band = step(0.5, fract(vUv.y*6.0 + uTime*9.0));
    col = mix(col, vec3(n*0.55 + 0.05), clamp(s*1.4, 0.0, 1.0)) * (1.0 - s*0.35*band);
  } else if (uTMode > 0.5 && uTMode < 1.5){
    float w = 0.012 + pow(uOpen, 1.7)*1.3*uAspect, h = 0.18 + uOpen*0.95;
    float e = (c.x*c.x)/(w*w) + (c.y*c.y)/(h*h);
    col *= 1.0 - smoothstep(0.82, 1.0, e);
  } else col *= uOpen;
  col += (hash(gl_FragCoord.xy + fract(uTime)*91.0) - 0.5) * uGrain;
  float L = 40.0;
  col = floor(col*L + bayer4(gl_FragCoord.xy)) / L;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
const PAL = ['#3a1d44','#7a4436','#c47e5a','#f2bc84','#fff1dc','#ff8fb8','#ffc6de','#e0578e','#94e6cc','#4fb4a4','#a8d8ff','#6c8ce4','#c8a8f2','#fff08a','#ffb27a','#ffffff'].map(c=>{ const o = {}; new THREE.Color(c).getRGB(o, THREE.SRGBColorSpace); return new THREE.Vector3(o.r, o.g, o.b); });
const post = new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:FS, depthTest:false, depthWrite:false, uniforms:{
  tCur:{value:null}, tPrevScene:{value:null}, tPrevOut:{value:null}, tDepth:{value:null}, tRaw:{value:null}, tSnapA:{value:null}, tSnapB:{value:null}, uRes:{value:new THREE.Vector2(1,1)},
  uTime:{value:0}, uMode:{value:0}, uNear:{value:0.1}, uFar:{value:200}, uFocus:{value:1}, uAperture:{value:0},
  uWind:{value:0}, uAspect:{value:1}, uSpin:{value:0}, uIR:{value:0}, uZoom:{value:1}, uBarrel:{value:0.06}, uSignal:{value:1}, uWarm:{value:0}, uGrade:{value:1}, uDream:{value:0},
  uWarmK:{value:0}, uEmpty:{value:0}, uComic:{value:0}, uFlip:{value:0}, uSnapK:{value:0}, uRect:{value:new THREE.Vector4(0, 0, 1, 1)}, uBubble:{value:new THREE.Vector3(-1, -1, 0)}, uPal:{value:PAL} } });
const blit = new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:FSB, depthTest:false, depthWrite:false, uniforms:{ tOut:{value:null}, uTime:{value:0}, uAspect:{value:1}, uOpen:{value:0}, uTMode:{value:3}, uGrain:{value:0.012} } });
const copyM = new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:`uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }`, uniforms:{ t:{ value:null } }, depthTest:false, depthWrite:false });
const fxMat = post;                                            // (the inner worlds below set their uniforms on index's post pass)
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post), qScene = new THREE.Scene(), qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qScene.add(quad);
// index's double buffers: the last frame's picture (for the cat's and dog's lingering motion) and the last post output (its glow in alpha)
const RT = { w:0, h:0, scene:[null, null], out:[null, null], fi:0, oi:0 };
function rts(){ const v = renderer.getDrawingBufferSize(new THREE.Vector2()); if (RT.w === v.x && RT.h === v.y) return; RT.w = v.x; RT.h = v.y;
  [...RT.scene, ...RT.out].forEach(t=>t && t.dispose()); for (let i=0;i<2;i++){ RT.scene[i] = new THREE.WebGLRenderTarget(v.x, v.y); RT.out[i] = new THREE.WebGLRenderTarget(v.x, v.y, { type:THREE.HalfFloatType }); } }
const S = { fD:0.1, mode:2, barrel:0.06, ir:0, signal:1 };
function finalFn(shown, rawTex, depth, c){ rts(); const U = post.uniforms;
  U.tCur.value = shown; U.tRaw.value = rawTex; U.tDepth.value = depth; U.tPrevScene.value = RT.scene[1 - RT.fi].texture; U.tPrevOut.value = RT.out[1 - RT.oi].texture;
  U.uNear.value = c.near; U.uFar.value = c.far; U.uRes.value.set(RT.w, RT.h); U.uAspect.value = RT.w/Math.max(1, RT.h); U.uTime.value = performance.now()/1000;
  quad.material = post; renderer.setRenderTarget(RT.out[RT.oi]); renderer.render(qScene, qCam);
  if (Math.round(U.uMode.value) === 1){ copyM.uniforms.t.value = shown; quad.material = copyM; renderer.setRenderTarget(RT.scene[RT.fi]); renderer.render(qScene, qCam); }   // only the cat and the dog look back a frame
  blit.uniforms.tOut.value = RT.out[RT.oi].texture; blit.uniforms.uTime.value = U.uTime.value; blit.uniforms.uAspect.value = U.uAspect.value; blit.uniforms.uOpen.value = tr.open;
  blit.uniforms.uTMode.value = tr.phase === 'close' ? TRANS[KIND[kindOf(tr.next.kind, tr.next.id)].trans][2] : tr.mode; blit.uniforms.uGrain.value = V.kind === 'cam' ? 0.022 : 0.01;
  quad.material = blit; renderer.setRenderTarget(null); renderer.render(qScene, qCam); RT.fi = 1 - RT.fi; RT.oi = 1 - RT.oi; }
C.FINAL.fx = () => finalFn;

/* ---------------------------------------------------------------------
   EYES (index's camera code: a steady eye that follows the head with a lag; the CCTV's eased pan, tilt and zoom)
   --------------------------------------------------------------------- */
const animalOf = (id) => id === 'A01' ? L.CAT : id === 'A02' ? L.DOG : L.PIGEONS[0];
const _e = new THREE.Vector3(), _q = new THREE.Quaternion(), _f = new THREE.Vector3();
// the eye's place and the way it faces: people look along their head's +x, the cat along +z, the dog and the birds +x; a thing at its anchor toward what it watches
function eyeOf(){ if (V.kind === 'person'){ const P = P_OF(V.id), h = P.pp.head; h.updateWorldMatrix(true, false); h.getWorldPosition(_e); h.getWorldQuaternion(_q); _f.set(1, 0, 0).applyQuaternion(_q); _e.addScaledVector(_f, 0.1*P.pp.S); _e.y += 0.05*P.pp.S/0.82; return _e; }
  if (V.kind === 'animal'){ const A = animalOf(V.id); A.head.updateWorldMatrix(true, false); A.head.getWorldPosition(_e); A.head.getWorldQuaternion(_q); _f.set(A === L.CAT ? 0 : 1, 0, A === L.CAT ? 1 : 0).applyQuaternion(_q); _e.y += A === L.CAT ? 0.02 : 0.05; return _e; }
  if (V.kind === 'thing'){ const T = THINGS.find(t=>t.id === V.id); _e.copy(T.pos()); const l = typeof T.look === 'function' ? T.look() : T.look; _f.set(l[0] - _e.x, l[1] - _e.y, l[2] - _e.z).normalize(); return _e; }
  if (V.kind === 'cam') return _e.copy(CAM(V.id).pos);
  return _e.set(0, 5, 0); }
function camera(dt){
  hoverPick();
  // index's transitions: close, change the eyes, open
  if (tr.phase === 'close'){ tr.t += dt; tr.open = Math.max(0, 1 - tr.t/tr.close); if (tr.t >= tr.close){ applyView(tr.next); tr.phase = 'open'; tr.t = 0; tr.mode = tr.nextMode; } }
  else if (tr.phase === 'open'){ tr.t += dt; tr.open = Math.min(1, tr.t/tr.dur); if (tr.t >= tr.dur){ tr.phase = 'idle'; tr.open = 1; } }
  const v = KIND[kindOf(V.kind, V.id)]; let gone = null; S.barrel = 0.06; S.ir = 0; S.signal = 1;
  if (v.cctv){ const c = CAM(V.id), kk = 1 - Math.exp(-dt*3.2);
    ccLook.yaw += (ccLook.ty - ccLook.yaw)*kk; ccLook.pitch += (ccLook.tp - ccLook.pitch)*kk; ccLook.zoom += (ccLook.tz - ccLook.zoom)*kk;
    cam.fov = c.fov/ccLook.zoom; cam.near = 0.08; cam.updateProjectionMatrix();
    if (c.follow === 'tram'){ C.TRAM.updateWorldMatrix(true, false); cam.position.copy(C.TRAM.localToWorld(c.pos.clone())); cam.rotation.set(-0.12 + ccLook.pitch, C.TRAM.rotation.y + Math.PI + ccLook.yaw, 0, 'YXZ'); }
    else { cam.position.copy(c.pos); cam.rotation.set(c.pitch0 + ccLook.pitch, c.yaw0 + ccLook.yaw, 0, 'YXZ'); }
    S.ir = c.ir ? smooth(0.45, 0.8, C.night(C.hour())) : 0; }
  else { const e = eyeOf().clone(), kd = kindOf(V.kind, V.id), upright = V.kind === 'person' && !P_OF(V.id).seated && !P_OF(V.id).driving;
    if (V.kind === 'person' && P_OF(V.id).hidden) gone = e;
    let yaw0 = Math.atan2(-_f.x, -_f.z), pitch0 = Math.asin(clamp(_f.y, -1, 1));
    if (upright) pitch0 = clamp(pitch0, -0.22, 0.2);
    if (!camSmooth.init){ camSmooth.yaw = yaw0; camSmooth.pitch = pitch0; camSmooth.y = e.y; camSmooth.init = true; }
    const ks = 1 - Math.exp(-dt*(kd === 'radio' || kd === 'tramlight' || (V.kind === 'person' && (P_OF(V.id).driving || P_OF(V.id).w.ride)) ? 8 : upright ? 1.5 : 2.6));
    camSmooth.yaw += wrapA(yaw0 - camSmooth.yaw)*ks; camSmooth.pitch += (pitch0 - camSmooth.pitch)*ks; camSmooth.y += (e.y - camSmooth.y)*(1 - Math.exp(-dt*3));
    cam.position.set(e.x, camSmooth.y, e.z); cam.near = V.kind === 'animal' ? 0.03 : 0.05;
    cam.rotation.set(clamp(camSmooth.pitch + look.pitch, -1.45, 1.45), camSmooth.yaw + look.yaw, 0, 'YXZ'); cam.fov = v.fov; cam.updateProjectionMatrix(); }
  if (gone && tr.phase === 'idle') setP('cam', nearestCam(gone));
  S.mode = v.mode; const U = post.uniforms; U.uMode.value = S.mode; U.uBarrel.value = S.barrel; U.uIR.value = S.ir; U.uSignal.value = S.signal; U.uZoom.value = v.cctv ? ccLook.zoom : 1;
  U.uGrade.value = v.cctv ? 0.55 : 1; U.uAperture.value = 0; U.uFocus.value = 12;
  dreamTick(dt);
  const tc = $('#camtc'); if (tc && V.kind === 'cam'){ const h = C.hour(); tc.textContent = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1)*60)).padStart(2, '0'); }
  if ((window.__whoT = (window.__whoT || 0) + dt) > 0.5){ window.__whoT = 0; refreshWho(); } }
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
   render-local: just before the frame is drawn, undone right after (also on an error)
   --------------------------------------------------------------------- */
const HL = new Map();                // index lit what the pointer was over (emissive ≈ a quarter of its own colour): the hovered body, for this frame
function hlMat(m){ let h = HL.get(m); if (!h){ h = m.clone(); h.emissive = new THREE.Color('#ffffff'); h.emissiveIntensity = 0.16; h.userData.noDream = true; HL.set(m, h); } return h; }
function pre(dt){ SAVE.list.length = 0;
  if (C.view.mode !== 'life'){ const U = post.uniforms; U.uMode.value = 13; U.uIR.value = 0; U.uDream.value = 0; U.uWarmK.value = 0; U.uEmpty.value = 0; U.uComic.value = 0; U.uGrade.value = 0; tr.open = 1; tr.phase = 'idle'; $('#rec').classList.remove('on'); return; }   // the developer's free camera: the plain picture
  if (V.kind === 'cam') $('#rec').classList.add('on');
  if (V.kind === 'cam'){ const m = CAM(V.id).model; if (m){ const pl = m.userData.pole; m.visible = false; if (pl) pl.visible = false; later(()=>{ m.visible = true; if (pl) pl.visible = true; }); } }          // a camera does not see its own housing
  if (V.kind === 'person'){ const P = P_OF(V.id), h = P.pp.head, u = P.pp.umb, hv = h.visible, uv = u.visible; h.visible = false; u.visible = false; later(()=>{ h.visible = hv; u.visible = uv; }); }
  if (V.kind === 'animal'){ const A = animalOf(V.id), hv = A.head.visible; A.head.visible = false; later(()=>{ A.head.visible = hv; }); }
  if (hover && hover.kind !== 'cam' && hover.kind !== 'thing'){ const root = hover.kind === 'person' ? P_OF(hover.id).pp.g : animalOf(hover.id).g, sw = [];
    root.traverse(o=>{ if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.isMeshLambertMaterial){ sw.push([o, o.material]); o.material = hlMat(o.material); } });
    later(()=>sw.forEach(([o, m])=>{ o.material = m; })); }
  if (V.dream && DREAMS[V.dream].pre) DREAMS[V.dream].pre(V.dreamK);
  if (V.dream === 'F02'){ const off = DREAMS.F02.offset(); cam.position.add(off);
    // high up, the eyes keep her (and the dog) in the picture; the viewer's own turn is added on top
    const P = P_OF('K02'), k = smooth(0.5, 3, off.length()), d = P.pp.g.position.clone().sub(cam.position);
    const yT = Math.atan2(-d.x, -d.z) + look.yaw*0.6, pT = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z))*0.75 + look.pitch*0.5, -1.2, 0.3);
    cam.rotation.order = 'YXZ'; cam.rotation.set(lerp(cam.rotation.x, pT, k), cam.rotation.y + wrapA(yT - cam.rotation.y)*k, 0); } }
function post_(){ for (let i = SAVE.list.length - 1; i >= 0; i--){ try { SAVE.list[i](); } catch (e){ LOG.push('restore failed: ' + e.message); } } SAVE.list.length = 0; if (V.dream && DREAMS[V.dream].post) DREAMS[V.dream].post(); }
function focus(){ return V.kind === 'cam' ? 18 : 6; }
// the inner-world hint (once): index had a little sweet only; the specs ask for one short line the first time
const _toggle = toggleDream;

// start: a camera (index starts on CAM 01 with a static open); test pages may name the first eyes (?cam=C27, ?view=K04, &dream=1)
{ const q = C.URLQ, first = q.get('view'), c0 = q.get('cam');
  const target = first && P_OF(first) ? { kind:'person', id:first } : first && ['A01', 'A02', 'A03'].includes(first) ? { kind:'animal', id:first } : first && THINGS.find(t=>t.id === first) ? { kind:'thing', id:first } : { kind:'cam', id:c0 && CAM(c0) ? c0 : 'C12' };
  applyView(target); tr.phase = 'open'; tr.t = 0; tr.dur = 1.4; tr.mode = 3; tr.open = 0;
  if (q.get('dream') === '1' && target.kind === 'person') setTimeout(()=>toggleDream(), 600); }

window.__V = V; window.__look = look; window.__CAMS = CAMS;
return { camera, pre, post:post_, focus, V, CAMS, setView:(k, id)=>setP(k, id), pick:(x, y)=>pick({ clientX:x, clientY:y }), LOG, toggleDream, post_pass:post, fxMat:post, CANDY, look, ccLook, hop, goCam, stepBack };
}
