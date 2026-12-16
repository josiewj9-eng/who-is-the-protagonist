/* =====================================================================
   THE LIFE OF THE TOWN — phase 1 (2026-11-18). Specs: docs/人物作息与关系网-v5.md, docs/人物系统实施与验收-v5.md.

   A world that runs by itself. Nobody here is steered by the viewer: every walk, sit, hand-over, change of clothes, ride and drive
   comes from a person's own day (a list of anchors: where to be and what to do from what time), the weather and small scripted
   events between people. The viewer only borrows eyes (models/views.js).

   - people: index's blocky bodies (makePerson: hair styles, glasses, beard, cane, hunch), rebuilt so that each joint is one mesh whose
     vertex colours are grouped by part (coat, trousers, sleeves, collar, shoes ...): a change of clothes rewrites a few colours, never the
     body. Aprons, scarves, a blanket, an umbrella, a raincoat, hands, the head are their own pieces (shown, hidden, hidden for one view).
   - days: anchors are arrival times; the departure is worked back from the real path length (WORLD.path) at the person's own speed.
   - items: one instance each, always atPlace / heldBy; a hand-over moves it from one hand to the other at the moment the hands meet.
   - events: E01 pigeons, E04 bread, cup to the window table, E05 the empty house, E06 care, E08 the cat's bowl, E09 the glove, the glove
     at the school gate, E10 the nurse at night; each has a rain variant.
   - transport: R05 and the visiting father and daughter ride the tram (the map's own car, seats, doors); R22 drives a car of the
     town's traffic from the car park to the harbour and back.
   - animals: the cat, grandma's dog (on its lead), the white pigeon and four grey ones.
   - one interior: grandma's living room (H01), built below her house as its own room instance.
   ===================================================================== */
export async function createLife(C){   // (round 2: async — the build gives the page a frame now and then, see C.YIELD)
const Y = C.YIELD || (() => Promise.resolve());
const { THREE, scene, WORLD, WX, G } = C;
const clamp = C.clamp, lerp = C.lerp, smooth = C.smooth, wrapA = C.wrapA;
const STEP_H = C.SIM.hourSec || 25;                         // real seconds per world hour (the page's clock)
const hm = (s) => { const [h, m] = s.split(':').map(Number); return h*60 + (m || 0); };
const hash = (a, b = 0) => { const x = Math.sin(a*127.1 + b*311.7)*43758.5453; return x - Math.floor(x); };
const yawTo = (fx, fz) => Math.atan2(-fz, fx);              // a person faces +x: the yaw that faces (fx, fz)
const LOG = []; const log = (...a) => { LOG.push(a.join(' ')); if (LOG.length > 400) LOG.shift(); };

/* ---------------------------------------------------------------------
   PEOPLE: index's makePerson, parts kept apart by colour group
   --------------------------------------------------------------------- */
const PERSON_MAT = new THREE.MeshLambertMaterial({ vertexColors:true, flatShading:true });
const MATS = new Map(); const matOf = (c) => { let m = MATS.get(c); if (!m){ m = new THREE.MeshLambertMaterial({ color:c, flatShading:true }); MATS.set(c, m); } return m; };
const RBOX = new Map(); const rbox = (w, h, d, r) => { const k = [w, h, d, r].map(v=>v.toFixed(3)).join(','); let g = RBOX.get(k); if (!g){ g = new C.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w/2, h/2, d/2)); RBOX.set(k, g); } return g; };
function buildPersonX(L){
  const PS = 0.82, S = (L.s || 1)*PS, Hm = L.h || 1, Wm = L.w || 1, HS = L.head || 1;
  const LL = 0.85*Hm, TH = 0.75*Hm, TW = 0.5*Wm, HD = 0.38*HS, AL = 0.62*Hm;
  const O0 = { ...L.fixed, ...(L.outfits[L.outfit0 || 'casual'] || Object.values(L.outfits)[0]) };   // (someone with no casual clothes is built in their first outfit)
  const p = new THREE.Group(); p.scale.setScalar(S); p.userData.person = true; p.userData.dyn = true; scene.add(p);
  const grp = (par, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); par.add(g); return g; };
  const comps = {};
  // slot: which colour group it belongs to; comp: a piece of its own (not merged)
  const b = (par, w, h, d, slot, x, y, z, r = 0.05, comp) => { const col = slot[0] === '#' ? slot : (O0[slot] || '#ff00ff');
    const m = new THREE.Mesh(rbox(w, h, d, r), comp ? matOf(col) : PERSON_MAT); m.position.set(x, y + h/2, z); m.castShadow = true; m.userData.slot = slot; m.userData.col = col;
    if (comp){ m.userData.comp = comp; (comps[comp] = comps[comp] || []).push(m); } par.add(m); return m; };
  const UL = LL*0.52, LO = LL - UL, legs = [], shins = [], feet = [];
  [-1, 1].forEach(sg=>{ const l = grp(p, 0, LL, sg*0.12*Wm); b(l, 0.2, UL + 0.04, 0.2, 'pants', 0, -UL - 0.02, 0, 0.06);
    const sh = grp(l, 0, -UL, 0); b(sh, 0.17, LO, 0.17, L.skirt ? 'skin' : 'pants', 0, -LO, 0, 0.05);
    const ft = grp(sh, 0, -LO, 0); b(ft, 0.3, 0.1, 0.19, 'shoes', 0.05, -0.02, 0, 0.04); b(ft, 0.31, 0.03, 0.2, 'sole', 0.05, -0.03, 0, 0.01);
    legs.push(l); shins.push(sh); feet.push(ft); });
  const up = grp(p, 0, LL, 0);
  b(up, 0.3*Wm, 0.22, TW*0.92, 'pants', 0, -0.08, 0, 0.06); b(up, 0.34*Wm, TH*0.62, TW, 'coat', 0, 0.1, 0, 0.08); b(up, 0.38*Wm, TH*0.42, TW + 0.06, 'coat', 0, TH*0.56, 0, 0.09);
  b(up, 0.2, 0.06, 0.22, 'collar', 0.1*Wm, TH*0.94, 0, 0.02);
  if (L.skirt) b(up, 0.5*Wm, 0.55, TW + 0.14, 'skirt', 0, -0.5, 0, 0.06);
  // pieces of their own: shown by the outfit (apron, scarf, vest), by the weather (raincoat) or by the day (blanket)
  if (L.apron) b(up, 0.04, TH*0.95, TW*0.86, L.apron, 0.19*Wm, -0.05, 0, 0.01, 'apron');
  if (L.scarf) b(up, 0.4*Wm, 0.13, TW + 0.08, L.scarf, 0, TH*0.92, 0, 0.05, 'scarf');
  if (L.vest) b(up, 0.36*Wm, TH*0.6, TW + 0.04, L.vest, 0, TH*0.3, 0, 0.08, 'vest');
  if (L.raincoat){ b(up, 0.42*Wm, TH*1.05, TW + 0.12, L.raincoat, 0, -0.12, 0, 0.1, 'raincoat'); }
  b(up, 0.46*Wm, 0.1, TW + 0.2, '#e8dcc8', -0.03, TH*0.86, 0, 0.05, 'blanket'); b(up, 0.1, TH*0.9, TW + 0.2, '#e8dcc8', -0.2*Wm, 0.0, 0, 0.04, 'blanket');
  if (L.pack){ b(up, 0.24, 0.48*Hm, TW*0.8, L.pack, -0.29*Wm, TH*0.25, 0, 0.07, 'pack'); }
  const arms = [], fores = [], hands = [];
  [-1, 1].forEach(sg=>{ const a = grp(up, 0, TH - 0.06, sg*(TW/2 + 0.08)); b(a, 0.15, AL*0.52, 0.15, 'sleeve', 0, -AL*0.52, 0, 0.06);
    const fa = grp(a, 0, -AL*0.5, 0); b(fa, 0.13, AL*0.5, 0.13, 'sleeve', 0, -AL*0.5, 0, 0.05);
    const hd = b(fa, 0.12, 0.14, 0.11, O0.skin, 0.01, -AL*0.5 - 0.14, 0, 0.05, 'hands');
    const sock = grp(fa, 0.06, -AL*0.5 - 0.1, 0); sock.userData.hand = sg;                          // where a held thing sits
    arms.push(a); fores.push(fa); hands.push(sock); });
  if (L.cane) b(arms[1], 0.05, LL + TH - AL - 0.2, 0.05, '#5a3a24', 0.1, -(LL + TH - 0.05), 0, 0.02, 'cane');
  if (L.bag) b(fores[0], 0.12, 0.32, 0.3, L.bag, 0, -AL*0.5 - 0.42, 0, 0.04, 'bag');
  const head = grp(up, 0, TH + 0.08, 0); head.rotation.order = 'YXZ';
  b(head, 0.14, 0.12, 0.14, 'skin', 0, -0.1, 0, 0.04);                                                  // the neck goes with the head (an empty-clothes view hides both)
  b(head, HD, HD*1.08, HD*0.94, 'skin', 0, 0, 0, 0.1);
  [-1, 1].forEach(sg=>b(head, 0.06, 0.1, 0.04, 'skin', -0.01, HD*0.4, sg*HD*0.5, 0.015));
  b(head, 0.05, 0.07, 0.06, 'skin', HD/2 + 0.02, HD*0.38, 0, 0.015); b(head, 0.02, 0.02, 0.1, '#b0606a', HD/2 + 0.002, HD*0.18, 0, 0.005);
  const cap = () => b(head, HD + 0.05, HD*0.4, HD*0.98 + 0.04, 'hair', -0.02, HD*0.82, 0, 0.08);
  switch (L.hair){
    case 'long': cap(); b(head, 0.13, HD*1.55, HD + 0.06, 'hair', -HD/2 - 0.03, 0, 0, 0.05); break;
    case 'pony': cap(); b(head, 0.12, 0.4, 0.12, 'hair', -HD/2 - 0.08, HD*0.25, 0, 0.05); break;
    case 'bun':  cap(); b(head, 0.2, 0.2, 0.2, 'hair', -HD/2 - 0.02, HD*0.95, 0, 0.09); break;
    case 'pigtails': cap(); [-1, 1].forEach(sg=>b(head, 0.12, 0.28, 0.12, 'hair', -0.05, HD*0.3, sg*(HD/2 + 0.08), 0.05)); break;
    case 'cap':  b(head, HD + 0.07, HD*0.38, HD + 0.07, L.capC || '#444', 0, HD*0.86, 0, 0.08); b(head, 0.22, 0.04, HD*0.9, L.capC || '#444', HD/2 + 0.09, HD*0.72, 0, 0.015); break;
    case 'beanie': b(head, HD + 0.06, HD*0.5, HD + 0.06, L.hatC || '#3f8f8a', 0, HD*0.8, 0, 0.1); b(head, 0.1, 0.1, 0.1, L.hatC || '#3f8f8a', 0, HD*1.12, 0, 0.05); break;
    case 'whitecap': cap(); b(head, HD + 0.08, HD*0.55, HD + 0.08, '#fbfaf6', -0.01, HD*0.9, 0, 0.12, 'workcap'); break;
    case 'bald': b(head, HD*0.6, HD*0.28, HD + 0.04, 'hair', -HD*0.22, HD*0.4, 0, 0.05); break;
    default: cap();
  }
  if (L.beard) b(head, 0.07, HD*0.42, HD*0.8, 'hair', HD/2 + 0.02, -HD*0.08, 0, 0.03);
  if (L.glasses){ [-1, 1].forEach(sg=>b(head, 0.03, 0.08, 0.12, '#2a2630', HD/2 + 0.02, HD*0.6, sg*HD*0.22, 0.01)); b(head, 0.02, 0.02, HD*0.9, '#2a2630', HD/2 + 0.02, HD*0.62, 0, 0.005); }
  [-1, 1].forEach(sg=>{ b(head, 0.02, 0.06, 0.05, '#2a2430', HD/2 + 0.005, HD*0.6, sg*HD*0.22, 0.01); b(head, 0.02, 0.02, 0.07, 'hair', HD/2 + 0.005, HD*0.72, sg*HD*0.22, 0.005); });
  if (L.hunch) up.rotation.z = -L.hunch;
  // the umbrella (index): on the shoulder, opened and closed by scale
  const umb = grp(up, 0.12, TH + HD + 0.2, 0.18); umb.userData.comp = 'umbrella';
  b(umb, 0.03, 0.75, 0.03, '#333333', 0, -0.75, 0, 0.01, 'umbrella'); b(umb, 1.15, 0.07, 1.15, L.umb || '#2f3a52', 0, 0, 0, 0.03, 'umbrella'); b(umb, 0.6, 0.12, 0.6, '#222222', 0, 0.07, 0, 0.04, 'umbrella');
  umb.visible = false; umb.scale.set(0.25, 1, 0.25);
  // merge each joint's plain boxes into one mesh; remember which vertices are which colour group
  p.updateMatrixWorld(true); const merged = [];
  const groups = []; p.traverse(o=>{ if (o.isGroup || o === p) groups.push(o); });
  groups.forEach(gr=>{ const ms = gr.children.filter(c=>c.isMesh && !c.userData.comp); if (!ms.length) return;
    let start = 0; const ranges = [];
    const geos = ms.map(c=>{ const gg = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); c.updateMatrix(); gg.applyMatrix4(c.matrix);
      for (const k of Object.keys(gg.attributes)) if (!['position', 'normal'].includes(k)) gg.deleteAttribute(k);
      const n = gg.attributes.position.count, col = new THREE.Color(c.userData.col), arr = new Float32Array(n*3); for (let i=0;i<n;i++){ arr[i*3] = col.r; arr[i*3+1] = col.g; arr[i*3+2] = col.b; }
      gg.setAttribute('color', new THREE.BufferAttribute(arr, 3)); ranges.push({ slot:c.userData.slot, start, n }); start += n; return gg; });
    ms.forEach(c=>gr.remove(c)); const mm = new THREE.Mesh(C.mergeGeometries(geos, false), PERSON_MAT); mm.castShadow = true; gr.add(mm); geos.forEach(g2=>g2.dispose());
    merged.push({ mesh:mm, ranges }); });
  const pp = { g:p, legs, shins, feet, arms, fores, hands, head, up, umb, comps, merged, LL, S, HD, TH, AL, mv:0, seed:hash(L.id.charCodeAt(1)*7 + L.id.charCodeAt(2), 3)*9,
    freq:L.freq || 6.5, swing:L.swing ?? 0.5, bounce:L.bounce ?? 0.035, stride:L.stride ?? 0.55, hunch:L.hunch || 0, outfit:null, look:L };
  showComp(pp, 'blanket', false); showComp(pp, 'raincoat', false);
  setOutfit(pp, L.outfit0 || 'casual'); return pp;
}
const _c = new THREE.Color();
function setOutfit(pp, name){ const L = pp.look, O = { ...L.fixed, ...(L.outfits[name] || L.outfits.casual || Object.values(L.outfits)[0]) }; if (pp.outfit === name) return; pp.outfit = name;
  pp.merged.forEach(({ mesh, ranges })=>{ const a = mesh.geometry.attributes.color;
    ranges.forEach(r=>{ if (r.slot[0] === '#' || !O[r.slot]) return; _c.set(O[r.slot]); for (let i=r.start;i<r.start + r.n;i++) a.setXYZ(i, _c.r, _c.g, _c.b); }); a.needsUpdate = true; });
  const on = new Set(O.comps || []); ['apron', 'scarf', 'vest', 'pack', 'bag', 'workcap'].forEach(k=>{ (pp.comps[k] || []).forEach(m=>m.visible = on.has(k)); }); }
const showComp = (pp, k, on) => { (pp.comps[k] || []).forEach(m=>m.visible = on); };

/* ---------------------------------------------------------------------
   ITEMS: one of each; atPlace (a socket in the world) or heldBy (a hand)
   --------------------------------------------------------------------- */
await Y();
const ITEMS = {};
function itemMesh(kind){ const g = new THREE.Group(); const bx = (w, h, d, c, x = 0, y = 0, z = 0, r = 0.01) => { const m = new THREE.Mesh(rbox(w, h, d, r), matOf(c)); m.position.set(x, y + h/2, z); m.castShadow = true; g.add(m); return m; };
  if (kind === 'basket'){ bx(0.5, 0.18, 0.34, '#c8a078', 0, 0, 0, 0.04); bx(0.44, 0.08, 0.28, '#f2d29a', 0, 0.16, 0, 0.03); bx(0.18, 0.06, 0.12, '#d8a070', 0.1, 0.2, 0.05, 0.03); bx(0.04, 0.22, 0.04, '#a88058', 0, 0.18, 0, 0.01); }
  else if (kind === 'cup'){ bx(0.16, 0.012, 0.16, '#f4eef4'); bx(0.09, 0.1, 0.09, '#fbf4f6', 0, 0.012, 0, 0.02); bx(0.07, 0.01, 0.07, '#8a5a3a', 0, 0.108, 0); bx(0.03, 0.05, 0.015, '#fbf4f6', 0.06, 0.04, 0, 0.007); }
  else if (kind === 'bowl'){ bx(0.26, 0.07, 0.26, '#e88aa0', 0, 0, 0, 0.03); bx(0.2, 0.02, 0.2, '#c8945a', 0, 0.06, 0); }
  else if (kind === 'glove'){ bx(0.16, 0.2, 0.06, '#3a6ad0', 0, 0, 0, 0.03); bx(0.06, 0.09, 0.05, '#3a6ad0', 0.09, 0.07, 0, 0.02); const st = bx(0.17, 0.025, 0.065, '#ffffff', 0, 0.08, 0, 0.005); st.visible = false; g.userData.stitch = st; }
  else if (kind === 'paper'){ const m = bx(0.3, 0.004, 0.22, '#fffaf0'); const d = bx(0.16, 0.006, 0.1, '#f48ab0', -0.03, 0, 0.02); g.userData.sheet = m; }
  else if (kind === 'water'){ bx(0.07, 0.16, 0.07, '#d8ecf8', 0, 0, 0, 0.02); bx(0.05, 0.03, 0.05, '#4a8ad0', 0, 0.16, 0, 0.01); }
  else if (kind === 'carebag'){ bx(0.36, 0.26, 0.16, '#3a3e58', 0, 0, 0, 0.04); bx(0.1, 0.06, 0.01, '#ffffff', 0, 0.14, 0.085); }
  else if (kind === 'foodbag'){ bx(0.16, 0.2, 0.1, '#e8d4b0', 0, 0, 0, 0.02); }
  else if (kind === 'crate'){ bx(0.5, 0.36, 0.4, '#c8a888', 0, 0, 0, 0.02); bx(0.52, 0.04, 0.42, '#a88a6a', 0, 0.32, 0); }
  else if (kind === 'phone'){ bx(0.075, 0.14, 0.012, '#2a2838', 0, 0, 0, 0.006); bx(0.06, 0.11, 0.004, '#9ec8f4', 0, 0.015, 0.008); }
  else if (kind === 'notebook'){ bx(0.22, 0.03, 0.28, '#7a5a8a'); bx(0.2, 0.012, 0.26, '#fffaf0', 0, 0.03, 0); }
  else if (kind === 'bouquet'){ bx(0.16, 0.3, 0.16, '#f4ecd8', 0, 0, 0, 0.05); bx(0.12, 0.1, 0.12, '#f48ab0', -0.04, 0.28, 0.02, 0.05); bx(0.11, 0.1, 0.11, '#fff0a0', 0.05, 0.3, -0.03, 0.05); bx(0.1, 0.09, 0.1, '#ff9a7a', 0.02, 0.33, 0.05, 0.05); bx(0.05, 0.08, 0.05, '#6a9a5a', 0, 0.22, 0, 0.02); }
  else if (kind === 'folder'){ bx(0.26, 0.34, 0.03, '#f4c83a', 0, 0, 0, 0.01); bx(0.2, 0.02, 0.031, '#c89a2a', 0, 0.28, 0, 0.005); }
  else if (kind === 'briefcase'){ bx(0.36, 0.26, 0.09, '#6a4a32', 0, -0.26, 0, 0.02); }
  g.userData.kind = kind; g.userData.dyn = true; return g; }
function makeItem(id, kind, at){ const m = itemMesh(kind); scene.add(m); const it = { id, kind, m, state:'atPlace', place:null, holder:null, log:[] }; ITEMS[id] = it; placeItem(it, at); return it; }
function placeItem(it, at){ if (it.m.parent) it.m.parent.remove(it.m); scene.add(it.m); it.m.scale.setScalar(1); it.m.position.set(at.x, at.y, at.z); it.m.rotation.set(0, at.yaw || 0, 0); it.state = 'atPlace'; it.place = at; it.holder = null; it.m.visible = at.hidden ? false : true; it.log.push([nowMin(), 'at', at.name || '']); }
function holdItem(it, P, hand = 1, opts = {}){ const s = P.pp.hands[hand]; if (it.m.parent) it.m.parent.remove(it.m); s.add(it.m); it.m.scale.setScalar(1/P.pp.S); it.m.position.set(opts.x || 0, opts.y ?? -0.02, opts.z || 0); it.m.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz ?? Math.PI/2*0); it.state = 'heldBy'; it.holder = P.id; it.place = null; it.m.visible = !opts.hidden; it.log.push([nowMin(), 'held', P.id]); }
const handWorld = (P, hand = 1) => P.pp.hands[hand].getWorldPosition(new THREE.Vector3());

/* ---------------------------------------------------------------------
   PLACES: real doors, seats and spots of the v5 map (checked against the walkable grid at load)
   --------------------------------------------------------------------- */
/* ---------------------------------------------------------------------
   PLACES (v6, the small town): every spot the days use, on the v6 map (checked against the walkable grid at load).
   Spots tied to a building both maps share (the café, the bakery, the laundry, the flower shop, the store, the clock shop, the arcade's
   shops, every home's door) are carried over in that building's own frame: MV(k, x, z) takes v5 metres to v6 metres, MY(k, yaw) turns
   a facing the same way. The rest are set by hand on the v6 plan (map-plan-v6.html): the plaza, school, office, clinic, station, shore.
   --------------------------------------------------------------------- */
const D = (b) => WORLD.DOORS.find(d=>d.building === b);
// H_n is house-(19+n) (the spec's selector table); H21 lived over the arcade's grocer in v5 (no door in v6: nobody kept lives there); H22 → h2
const HOUSE = { B3:'b3-19', H22:'h2' }; for (let n = 1; n <= 20; n++) HOUSE['H' + String(n).padStart(2, '0')] = 'house-' + (19 + n);
HOUSE.H03 = 'house-25'; HOUSE.H06 = 'house-22';   // (v6: R01 and R19 live next door to grandma again; the nurse across the lane from the clinic)
// v5's doors of the same homes (front point, outward normal), for carrying their door-side spots over
const V5DOOR = { H01:[-55.8, -27.6, 0, -1], H02:[-43.8, -27.6, 0, -1], H03:[-29.9, -27.6, 0, -1], H04:[-9.7, -27.6, 0, -1], H05:[42.1, -27.6, 0, -1], H06:[58.9, -27.6, 0, -1],
  H07:[9.4, -37.2, 0, 1], H08:[14, -37.2, 0, 1], H09:[24.8, -37.2, 0, 1], H10:[28.6, -37.2, 0, 1], H11:[25.3, -60, 0, -1], H12:[-55.8, 27.6, 0, 1], H13:[-32.4, 27.6, 0, 1],
  H14:[-28.2, 27.6, 0, 1], H15:[-14, 27.6, 0, 1], H16:[-9.2, 27.6, 0, 1], H17:[9, 27.6, 0, 1], H18:[13.7, 27.6, 0, 1], H19:[24.5, 27.6, 0, 1], H20:[28.9, 27.6, 0, 1], H22:[55.2, 27.6, 0, 1], B3:[-20.3, -27.6, 0, -1] };
// frames: [v5 origin, v5 outward normal] → [v6 origin, v6 outward normal]. Buildings by their centre and the side their front looks to.
const FR = {};
const fr = (k, o5, n5, o6, n6) => { FR[k] = { o5, n5, o6, n6 }; };
const FACE = { s:[0, 1], n:[0, -1], w:[-1, 0], e:[1, 0] };
fr('cafe', [-22.81, -9.07], FACE.s, [14.25, -23.75], FACE.s);
fr('bakery', [24.12, -9.07], FACE.s, [0.5, -23.75], FACE.s);
fr('laundry', [42.88, -9.07], FACE.s, [23.75, -6.5], FACE.w);
fr('flowers', [-29.51, -9.07], FACE.s, [23.75, 5.25], FACE.w);
fr('store', [8.35, 46.1], FACE.w, [0, 23.75], FACE.n);
fr('clock', [31.16, -8.32], FACE.s, [-37.0, -3.25], FACE.w);
fr('deli', [21.14, 8.57], FACE.n, [14.4, 23.75], FACE.n);
fr('grocer', [-27.89, 8.57], FACE.n, [-14.5, 23.75], FACE.n);
fr('books', [-21.62, 8.32], FACE.n, [9.5, 23.75], FACE.n);
fr('stationer', [59.02, 8.32], FACE.n, [9.5, 23.75], FACE.n);          // the stationer keeps shop in the arcade's bookshop now
fr('bikerep', [33.58, 8.32], FACE.n, [-9.25, 23.75], FACE.n);
Object.entries(V5DOOR).forEach(([k, v])=>{ const d = D(HOUSE[k]); if (!d){ log('no door', k, HOUSE[k]); return; } fr(k, [v[0], v[1]], [v[2], v[3]], [d.front[0], d.front[1]], [Math.round(d.nx), Math.round(d.nz)]); });
const MV = (k, x, z) => { const F = FR[k]; if (!F){ log('no frame', k); return [x, z]; } const dx = x - F.o5[0], dz = z - F.o5[1], a = dx*F.n5[0] + dz*F.n5[1], b = dx*-F.n5[1] + dz*F.n5[0];
  return [F.o6[0] + a*F.n6[0] - b*F.n6[1], F.o6[1] + a*F.n6[1] + b*F.n6[0]]; };
const MD = (k, fx, fz) => { const F = FR[k]; if (!F) return [fx, fz]; const a = fx*F.n5[0] + fz*F.n5[1], b = fx*-F.n5[1] + fz*F.n5[0]; return [a*F.n6[0] - b*F.n6[1], a*F.n6[1] + b*F.n6[0]]; };
const MY = (k, yaw) => yawTo(...MD(k, Math.cos(yaw), -Math.sin(yaw)));
const KV = (k, x, z) => { const [a, b] = MV(k, x, z); return { x:a, z:b }; };
const PN = (x, z) => ({ x:x - 4.4, z:z + 0.96 });                                  // v5's north plaza bench (0, −9.36) → v6's (−4.4, −8.4)
const free = (x, z, r = 0.28) => { const f = WORLD.floorAt(x, z); if (WORLD.freeAt(x, z, r, f)) return [x, z];
  for (let k=1;k<=14;k++) for (let a=0;a<12;a++){ const xx = x + Math.cos(a/12*Math.PI*2)*k*0.15, zz = z + Math.sin(a/12*Math.PI*2)*k*0.15; if (WORLD.freeAt(xx, zz, r, WORLD.floorAt(xx, zz)) && Math.abs(WORLD.floorAt(xx, zz) - f) < 0.4) return [xx, zz]; } return [x, z]; };
const PL = {};
const reach = (x, z) => { const p = WORLD.path(0, 5, x, z); if (p && Math.hypot(p[p.length - 1].x - x, p[p.length - 1].z - z) < 0.45) return [x, z];
  for (let k=1;k<=10;k++) for (let a=0;a<16;a++){ const xx = x + Math.cos(a/16*Math.PI*2)*k*0.2, zz = z + Math.sin(a/16*Math.PI*2)*k*0.2; if (!WORLD.freeAt(xx, zz, 0.26)) continue; const q = WORLD.path(0, 5, xx, zz); if (q && Math.hypot(q[q.length - 1].x - xx, q[q.length - 1].z - zz) < 0.45) return [xx, zz]; } return [x, z]; };
const spot = (name, x, z, yaw = 0, o = {}) => { const [sx, sz] = o.exact ? [x, z] : reach(...free(x, z)); if (Math.hypot(sx - x, sz - z) > 0.05) log('place moved', name, x.toFixed(2), z.toFixed(2), '→', sx.toFixed(2), sz.toFixed(2)); PL[name] = { name, x:sx, z:sz, yaw, ...o }; return PL[name]; };
const spotK = (name, k, x, z, yaw = 0, o = {}) => spot(name, ...MV(k, x, z), MY(k, yaw), o);
// a door of a house with no inside: the person stands at its front, opens it, steps in and is hidden
Object.entries(HOUSE).forEach(([k, b])=>{ const d = D(b); if (!d){ log('no door', k, b); return; } PL[k] = { name:k, door:d, x:d.front[0], z:d.front[1], yaw:yawTo(-d.nx, -d.nz) }; });
// places with no door in the world (shells): one goes in at the threshold and is hidden; comes out at the same spot
const shellIn = (name, x, z, fx, fz) => spot(name, x, z, yawTo(fx, fz), { shell:true });
const shellK = (name, k, x, z, fx, fz) => spot(name, ...MV(k, x, z), yawTo(...MD(k, fx, fz)), { shell:true });
// seats: a bench (index's: seat 0.47 m over the ground, sitters face the bench's +z)
const seat = (name, x, z, fx, fz, top = 0.47, o = {}) => spot(name, x, z, yawTo(fx, fz), { seat:true, top, exact:true, ...o });
const seatK = (name, k, x, z, fx, fz, top = 0.47, o = {}) => seat(name, ...MV(k, x, z), ...MD(k, fx, fz), top, o);
const approachOf = (pl) => { if (pl.ap) return pl.ap; if (!pl.seat) return [pl.x, pl.z]; if (pl.room) return [pl.x + Math.cos(pl.yaw)*0.5, pl.z - Math.sin(pl.yaw)*0.5];
  pl.ap = reach(pl.x + Math.cos(pl.yaw)*0.6, pl.z - Math.sin(pl.yaw)*0.6); return pl.ap; };

// ---- the shared buildings, carried over in their own frames
spot('CAFE_IN', ...MV('cafe', -19.75, -4.3), MY('cafe', yawTo(-1, 0)), { shell:true, exact:true });   // her side door, right behind the counter
shellK('CAFE_BACK', 'cafe', -22.6, -14.5, 0, 1);
shellK('LAUNDRY_UP', 'laundry', 47.6, -10.6, 0, -1); shellK('BAKERY_UP', 'bakery', 27.9, -14.6, 0, 1); shellK('STORE', 'store', 9.0, 46.1, 1, 0); shellK('CLOCKSHOP_UP', 'clock', 31.2, -3.7, 0, -1);
spotK('CAFE_COUNTER', 'cafe', -19.4, -4.15, yawTo(0, 1)); spotK('CAFE_FRONT', 'cafe', -19.4, -2.4, yawTo(0, -1));
spotK('CAFE_DOOR_F', 'cafe', -21.0, -2.3, yawTo(0, -1)); spotK('CAFE_DOOR_K', 'cafe', -20.2, -2.0, yawTo(-1, 0));
spotK('CAT_BOWL_STAND', 'cafe', -22.0, -14.6, yawTo(0, 1)); spotK('CAT_WATCH', 'cafe', -21.2, -14.6, yawTo(-0.3, -1));
spot('BAKERY_COUNTER', 1.6, -23.5, yawTo(0, 1), { exact:true });   // (behind the counter, mid-way in the narrow gap)
spot('BAKERY_TILL', 3.7, -20.9, yawTo(0, 1));   // (v6: D22 helps at the till by the door; the gap behind the counter takes one)
spotK('BAKERY_DOOR_OUT', 'bakery', 26.0, -2.9, yawTo(-1, 0)); spotK('BAKERY_C', 'bakery', 26.0, -1.6, yawTo(0, -1));
spotK('LAUNDRY_TABLE', 'laundry', 40.05, -6.5, yawTo(-1, 0)); spotK('LAUNDRY_MACH', 'laundry', 42.0, -8.85, yawTo(0, -1)); spotK('LAUNDRY_MACH2', 'laundry', 44.5, -8.85, yawTo(0, -1)); spotK('LAUNDRY_CHANGER', 'laundry', 45.7, -8.2, yawTo(1, 0));
await Y();
seatK('LAUNDRY_BENCH', 'laundry', 42.78, -7.05 + 0.02, 0, -1, 0.47);
spotK('STORE_COUNTER', 'store', 9.0, 44.6, yawTo(-1, 0)); spotK('STORE_COUNTER2', 'store', 9.0, 45.7, yawTo(-1, 0)); spotK('STORE_OUT', 'store', 6.4, 44.0, yawTo(1, 0));
{ const d = D('flowers-1'); PL.FLOWERS_UP = { name:'FLOWERS_UP', door:d, x:d.front[0], z:d.front[1], yaw:yawTo(-d.nx, -d.nz) }; }   // the shop's own door (she lives upstairs)
spotK('FLOWERS_STAND', 'flowers', -28.4, -2.55, yawTo(0, 1)); spotK('FLOWERS_PICK', 'flowers', -28.4, -1.35, yawTo(0, -1));
spotK('CLOCKSHOP_STAND', 'clock', 32.5, -2.6, yawTo(0, 1)); spotK('CLOCKSHOP_C', 'clock', 32.5, -1.4, yawTo(0, -1));
spotK('STATIONER_STAND', 'stationer', 60.3, 2.6, yawTo(0, -1)); spotK('STATIONER_C', 'stationer', 60.3, 1.4, yawTo(0, 1));
spotK('BIKE_REPAIR_STAND', 'bikerep', 34.9, 2.6, yawTo(0, -1)); spotK('BIKE_REPAIR_C', 'bikerep', 34.9, 1.3, yawTo(0, 1));
// the homes' doorsteps: 3B's stoop, grandma's two chairs, the nurse's chair, R01/R19's step, K10's vase, grandma's step
spotK('B3_STOOP', 'B3', -21.8, -27.6, yawTo(0, -1), { seat:true, top:0.42 });
seatK('H01_CHAIR_W', 'H01', -57.35, -27.3, 1, 0, 0.44); seatK('H01_CHAIR_E', 'H01', -54.4, -27.3, -1, 0, 0.44);
seatK('H06_CHAIR', 'H06', 57.6, -27.35, 0, -1, 0.44);
spotK('H01_STEP', 'H01', -55.0, -28.5, yawTo(0, -1)); spotK('H01_C', 'H01', -55.0, -29.5, yawTo(0, 1));
await Y();
spotK('H03_STEP', 'H03', -29.1, -28.4, yawTo(0, 1)); spotK('H03_C', 'H03', -29.1, -29.3, yawTo(0, 1));
spotK('H17_VASE', 'H17', 10.2, 28.4, yawTo(0, -1));

// ---- by hand on the v6 plan
// the plaza (index's): the north bench (−4.4, −8.4) faces the fountain (+z), the south one (4.4, 8.4) faces −z
seat('PLAZA_N', -4.05, -8.34, 0, 1); seat('PLAZA_S', 4.05, 8.34, 0, -1);
spot('PLAZA_N_C', -4.05, -7.19, yawTo(0, -1)); spot('PLAZA_FEED', 4.05, 6.3, yawTo(0, -1)); spot('PLAZA_NE', 12.9, -11.2, yawTo(0, -1));
// the arcade (south row, z 17.7–19.1): two covered places between its columns, a shop window
spot('ARCADE_COVER_W', -5.0, 18.5, yawTo(0, -1)); spot('ARCADE_COVER_E', 5.0, 18.5, yawTo(0, -1)); spot('ARC_W_SHOP', -12.0, 17.4, yawTo(0, 1));
// the meeting bench at the lane's south-west corner (E07), and the way away from it along the lane
seat('E07_BENCH', -15.4, 15.6, 0, -1, 0.47); spot('E07_A', -16.35, 14.6, yawTo(1, 0)); spot('E07_B', -14.45, 14.6, yawTo(-1, 0)); spot('E07_AWAY', -15.4, 5.5, yawTo(0, 1));
// the school (north back row, door at (−10.25, −41) to the north): the gate between its two pillars at z −42.6
shellIn('SCHOOL', -10.25, -41.6, 0, 1);
spot('SCHOOL_STEPS', -10.25, -42.0, yawTo(0, -1)); spot('SCHOOL_GATE', -11.0, -43.9, yawTo(0, 1)); spot('SCHOOL_GATE_OUT', -11.0, -42.8, yawTo(0, -1)); spot('SCHOOL_GATE2', -9.3, -42.8, yawTo(0, -1));
spot('SCHOOL_WAIT', -7.9, -43.3, yawTo(0, -1)); spot('SCHOOL_WAIT2', -7.3, -44.5, yawTo(0, 1));
// the office (door (0.25, −41), a porch of two columns), the clinic (door (9.2, −41.5), its bench faces the pavement)
shellIn('OFFICE', 0.25, -41.6, 0, 1); spot('OFFICE_DOOR_A', 0.25, -42.0, yawTo(0, -1)); spot('OFFICE_DOOR_B', 0.25, -43.15, yawTo(0, 1)); spot('OFFICE_COL', -2.4, -43.4, yawTo(0, 1));
await Y();
seat('OFFICE_STEP', -1.0, -41.85, 0, -1, 0.42); seat('OFFICE_STEP_R', 1.5, -41.85, 0, -1, 0.42);
shellIn('CLINIC', 9.2, -41.7, 0, 1); seat('CLINIC_BENCH', 12.75, -42.46, 0, -1); seat('CLINIC_BENCH2', 12.0, -42.46, 0, -1);
// the flats: APT_N (north-east, one door), APT_S (south-east, two doors: H08 and H09 live behind them; the rest go in between)
shellIn('APT_N', 30.0, -31.3, 0, -1); shellIn('APT_S', 25.0, 32.2, 0, 1); spot('APT_N_DOOR', 30.0, -29.9, yawTo(0, 1)); spot('APT_S_DOOR', 25.0, 30.9, yawTo(0, -1));
// the bar on the quiet alley behind the store (door (2, 33)); a skewer cart in the gap east of it
shellIn('BAR_UP', 2.0, 32.4, 0, 1); spot('BAR_STAND', 3.6, 31.7, yawTo(0, -1));
shellIn('SKEWERS_UP', 9.3, 33.0, 0, 1); spot('SKEWERS_STAND', 9.3, 32.2, yawTo(0, -1)); spot('SKEWERS_C', 9.3, 30.2, yawTo(0, 1));
// the empty house (east back row, its boarded door at (41, −2.0) to the east)
spot('EMPTY_FRONT', 42.3, -2.0, yawTo(-1, 0)); spot('EMPTY_KID', 41.95, -1.25, yawTo(-1, -0.3));
// the pocket park (north-west): the tower in its round bed at (−30, −30)
spot('TOWER_BASE', -30.0, -25.9, yawTo(0, -1)); spot('TOWER_DOOR', -25.9, -30.0, yawTo(-1, 0));
// the station square (south-west) and the platforms on the tram line (north side of the track)
spot('STATION_DESK', -34.4, 39.6, yawTo(1, 0)); spot('STATION_DESK2', -34.4, 38.4, yawTo(1, 0)); spot('STATION_TREE', -29.0, 30.2, yawTo(0, -1));
const stP = C.PLATFORMS.find(p=>p.id === 'station'), qP = C.PLATFORMS.find(p=>p.id === 'quay'), pz = (P) => (P.z0 + P.z1)/2, pxm = (P) => (P.x0 + P.x1)/2;
spot('STATION_WAIT', pxm(stP) + 0.2, pz(stP), yawTo(0, 1), { platform:'station' }); spot('STATION_WAIT2', pxm(stP) + 1.4, pz(stP), yawTo(0, 1), { platform:'station' }); spot('STATION_WAIT3', pxm(stP) - 1.0, pz(stP), yawTo(0, 1), { platform:'station' });
spot('QUAY_WAIT', pxm(qP) - 3, pz(qP), yawTo(0, 1), { platform:'quay' }); spot('QUAY_WAIT2', pxm(qP) - 4.2, pz(qP), yawTo(0, 1), { platform:'quay' });
await Y();
spot('QUAY_EXIT', qP.x1 + 1.0, qP.z0 - 0.6, yawTo(1, 0));                                         // past the quay platform's east end: where the visitors' day ends
// the shore: the promenade (56.7–60) with its three stalls and the ferry booth; the sand beyond the fence; the pier at z 0
spot('PIER', 58.8, 0.6, yawTo(-1, 0)); spot('FERRY_GANGWAY', 86.6, 0, yawTo(-1, 0)); spot('MARKET', 55.3, -9.5, yawTo(1, 0)); spot('MARKET2', 58.5, -20.5, yawTo(-1, 0)); spot('MARKET_LUNCH', 59.0, -25.0, yawTo(1, 0));
spot('GREENGROCER', 55.3, -15.0, yawTo(1, 0));
spot('FERRY_BOOTH', 58.7, 4.0, yawTo(1, 0)); spot('WHARF_LOOK', 59.6, 0.6, yawTo(1, 0));
seat('FISH_SEAT', 73.0, -8.0, 1, 0, 0.4); spot('FISH_HELP', 72.2, -8.9, yawTo(0.6, 0.8));
spot('HARB_S', 62.2, 5.2, yawTo(1, 0)); spot('HARBOUR_CRATES', 58.6, -36.0, yawTo(1, 0)); spot('HARBOUR_DROP', 58.6, -41.0, yawTo(1, 0));
seat('SEA_SEAT_A', 59.15, 21.6, 1, 0, 0.47); seat('SEA_SEAT_B', 59.15, 22.4, 1, 0, 0.47); spot('SEA_APPROACH', 57.8, 22.6, yawTo(1, 0));

// ---- the rest of the names the days use (v6, by hand)
// the arcade's shops (south row, fronts to −z behind the arcade): a keeper's stand under the arcade, a customer's place between its columns
[['GROCER', -14.94], ['REPAIR', -8.3], ['BOOKS_S', 8.3], ['BOOKS_W', 11.62], ['DELI', 14.94]].forEach(([k, x])=>{ spot(k + '_STAND', x, 19.0, yawTo(0, -1)); spot(k + '_C', x, 17.4, yawTo(0, 1)); });
spot('GREENS_STAND', 58.4, -15.0, yawTo(-1, 0)); spot('GREENS_C', 55.6, -15.6, yawTo(1, 0));             // the greengrocer keeps the middle market stall
spot('SWEETS_STAND', -8.5, 3.6, yawTo(1, 0)); spot('SWEETS_C', -7.2, 3.6, yawTo(-1, 0));                  // sweets from the plaza kiosk
spot('ARC_MID_N', -8.3, 17.5, yawTo(0, 1)); spot('ARC_MID_S', -8.3, 18.8, yawTo(0, -1)); spot('ARC_PILLARS', 11.62, 17.3, yawTo(0, 1)); spot('ARC_E', 14.6, 0.2, yawTo(1, 0)); spot('PLAZA_E', 10.0, -3.0, yawTo(-1, 0));
spotK('CAFE_OUT', 'cafe', -16.4, -0.6, yawTo(0, -1));
spot('TAVERN_STAND', 0.6, 31.7, yawTo(0, 1)); spot('ALLEY_MOUTH', -1.2, 30.4, yawTo(0, 1));
await Y();
seat('CLINIC_EAVES', 7.6, -42.0, 0, -1, 0.44);
spot('SCHOOL_LANE', -4.6, -43.6, yawTo(-1, 0)); spot('SCHOOL_PAVE', -3.0, -44.4, yawTo(-1, 0)); spot('STEPS_TOP', -9.4, -42.0, yawTo(0, 1));
spot('NORTH_CURB', -2.0, -44.6, yawTo(0, -1)); spot('NORTH_CURB2', 5.0, -44.6, yawTo(0, -1));
spot('RES_NW', -44.0, -16.0, yawTo(1, 0)); spot('RES_NW2', -43.0, -16.0, yawTo(-1, 0)); spot('RES_S', -20.5, 27.0, yawTo(0, 1));
spot('STATION_CLOCK', -34.4, 37.2, yawTo(1, 0)); spot('FERRY_BOOTH2', 58.7, 5.2, yawTo(1, 0));
spot('CRATES_B', 58.0, -35.2, yawTo(1, 0)); spot('CRATES_D', 57.6, -37.4, yawTo(1, 0)); spot('SHED_SHADE', 57.4, -44.0, yawTo(1, 0));
seat('PARK_SEAT_A', -28.35, -23.14, 0, 1, 0.47); seat('PARK_SEAT_B', -27.65, -23.14, 0, 1, 0.47);
[['H05', 42.9, -1], ['H17', 8.2, 1], ['H19', 23.6, 1], ['H20', 28.0, 1]].forEach(([k, x, sd])=>{ spotK(k + '_STEP', k, x, sd*28.4, yawTo(0, -sd)); spotK(k + '_C', k, x, sd*29.3, yawTo(0, -sd)); });
// walking loops
const LOOP_CLEAN = [[4, 17.4], [-4, 17.4], [-10, 16.2], [-15.4, 10], [-15.4, -10], [-6, -12.6], [-4.0, -7.6]];
const LOOPS = { nightSchool:[[-15, -44.4], [-10.25, -42.0], [-5.5, -44.4], [-10.25, -45.4], [-15, -44.4]], harbourNight:[[62, 5], [59, -4], [62, 5]], parkCheck:[[-22, -22], [-38, -22.6], [-22.6, -38], [-22, -22]],
  lamps:[[-13.4, -13.4], [13.4, -13.4], [13.4, 13.4], [-13.4, 13.4], [-13.4, -13.4]], seaRunN:[[59.0, -46], [59.0, -12], [59.0, -3], [59.0, -12], [59.0, -46]], seaRun:[[59.0, -46], [59.0, -4], [59.0, 30], [59.0, -4], [59.0, -46]], clean:LOOP_CLEAN,
  dogMorning:[MV('H01', -55.8, -28.3), MV('H01', -48, -28.2), MV('H01', -40.5, -28.2), MV('H01', -48, -28.4), MV('H01', -55.8, -28.4)],
  dogEvening:[MV('H01', -55.8, -28.3), MV('H01', -50, -28.3), MV('H01', -44.5, -28.3), MV('H01', -50, -28.4), MV('H01', -55.8, -28.3)] };
// props that make a place readable: the café's take-away counter, a chair at grandma's door and at the nurse's, the stoop by 3B,
// the lost-and-found box on the laundry's folding table, the slot by the empty house's boarded door, a stack of crates at the harbour
const PROPS = new THREE.Group(); scene.add(PROPS);
const pbox = (w, h, d, c, x, y, z, r = 0.03, yaw = 0, par = PROPS) => { const m = new THREE.Mesh(rbox(w, h, d, r), matOf(c)); m.position.set(x, y + h/2, z); m.rotation.y = yaw; m.castShadow = true; m.receiveShadow = true; par.add(m); return m; };
function chairAt(x, z, yaw, c = '#d8c0d0'){ const g = new THREE.Group(); g.position.set(x, G, z); g.rotation.y = yaw; PROPS.add(g);
  pbox(0.44, 0.05, 0.44, c, 0, 0.44, 0, 0.03, 0, g); pbox(0.05, 0.48, 0.44, c, -0.2, 0.47, 0, 0.02, 0, g); [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([a, b2])=>pbox(0.04, 0.44, 0.04, '#5a5470', a, 0, b2, 0.01, 0, g));
  WORLD.addCollider({ cx:x, cz:z, ux:1, uz:0, hx:0.24, hz:0.24, y0:G, y1:G + 0.9, glass:false, owner:'chair', name:'chair' }); return g; }
// a group set down in a shared building's frame (v5 position and turn), for the props made of several boxes
const groupK = (k, x, z, yaw = 0, y = G) => { const g = new THREE.Group(); const [gx, gz] = MV(k, x, z); g.position.set(gx, y, gz); g.rotation.y = MY(k, yaw); PROPS.add(g); return g; };
const colK = (k, x, z, hx, hz, y1, name) => { const [cx, cz] = MV(k, x, z), [ux, uz] = MD(k, 1, 0); WORLD.addCollider({ cx, cz, ux, uz, hx, hz, y0:G, y1:G + y1, glass:false, owner:name, name }); };
const topK = (k, x, y, z, name) => { const [px, pz2] = MV(k, x, z); return { x:px, y, z:pz2, name }; };
{ const g = groupK('cafe', -19.4, -3.35); pbox(1.0, 1.0, 0.45, '#9ad0b8', 0, 0, 0, 0.04, 0, g); pbox(1.1, 0.06, 0.55, '#f4eef0', 0, 1.0, 0, 0.02, 0, g); pbox(0.2, 0.26, 0.2, '#d8d0dc', 0.4, 1.06, -0.1, 0.03, 0, g); pbox(0.06, 0.04, 0.12, '#5a5470', 0.4, 1.18, 0.03, 0.01, 0, g);   // the counter and its little espresso machine
  colK('cafe', -19.4, -3.35, 0.5, 0.23, 1.06, 'cafe counter'); }
PL.CAFE_COUNTER_TOP = topK('cafe', -19.72, G + 1.06, -3.3, 'cafe counter'); PL.CAFE_COUNTER_TOP2 = topK('cafe', -19.38, G + 1.06, -3.25, 'cafe counter');
PL.K07_TABLE_TOP = topK('cafe', -24.3, G + 0.77, -3.32, 'window table');
chairAt(...MV('H01', -57.35, -27.3), MY('H01', 0)); chairAt(...MV('H01', -54.4, -27.3), MY('H01', Math.PI)); chairAt(...MV('H06', 57.6, -27.35), MY('H06', Math.PI/2), '#c8d8e8'); chairAt(7.6, -42.0, Math.PI/2, '#c8e8d0');   // the registrar's chair under the clinic eaves
// the flower rack by the shop door (the reserved bouquet waits on its top shelf)
{ const g = groupK('flowers', -27.5, -2.95); pbox(1.1, 0.75, 0.4, '#7a9a6a', 0, 0, 0, 0.03, 0, g); pbox(1.0, 0.05, 0.36, '#e8dcc8', 0, 0.75, 0, 0.02, 0, g); pbox(1.0, 0.35, 0.05, '#5a7a4a', 0, 0.75, -0.17, 0.02, 0, g);
  [[-0.35, '#f48ab0'], [-0.1, '#fff0a0'], [0.15, '#c8a8f2'], [0.38, '#ff9a7a']].forEach(([dx, c])=>{ pbox(0.18, 0.22, 0.18, '#6a8a5a', dx, 0.45, 0.08, 0.04, 0, g); pbox(0.16, 0.12, 0.16, c, dx, 0.66, 0.08, 0.06, 0, g); });
  colK('flowers', -27.5, -2.95, 0.56, 0.21, 1.1, 'flower rack');
  PL.FLOWERS_SHELF = topK('flowers', -27.2, G + 0.8, -2.95, 'reserved shelf'); }
// the meeting bench at the lane's corner (index's bench, its sitters face −z)
{ const bx0 = -15.4, bz0 = 15.6, g = new THREE.Group(); g.position.set(bx0, G, bz0); g.rotation.y = Math.PI; PROPS.add(g);
  for (let i=0;i<3;i++) pbox(1.6, 0.05, 0.13, '#c8b8d8', 0, 0.42, -0.16 + i*0.16, 0.02, 0, g); for (let i=0;i<2;i++) pbox(1.6, 0.12, 0.05, '#c8b8d8', 0, 0.6 + i*0.17, -0.27, 0.02, 0, g);
  [-0.68, 0.68].forEach(sx=>{ pbox(0.08, 0.44, 0.48, '#5a5470', sx, 0, -0.02, 0.01, 0, g); pbox(0.08, 0.45, 0.06, '#5a5470', sx, 0.44, -0.28, 0.01, 0, g); });
  WORLD.addCollider({ cx:bx0, cz:bz0 - 0.05, ux:1, uz:0, hx:0.85, hz:0.3, y0:G, y1:G + 0.9, glass:false, owner:'bench', name:'lane bench' });
  PL.E07_BENCH_TOP = { x:bx0 + 0.45, y:G + 0.47, z:bz0, name:'meeting bench' }; }
// the bench by the sea (on the promenade, facing the water), the angler's stool on the sand
{ const g = new THREE.Group(); g.position.set(59.15, G, 22.0); g.rotation.y = Math.PI/2; PROPS.add(g);
  for (let i=0;i<3;i++) pbox(1.6, 0.05, 0.13, '#c8b8d8', 0, 0.42, -0.16 + i*0.16, 0.02, 0, g); for (let i=0;i<2;i++) pbox(1.6, 0.12, 0.05, '#c8b8d8', 0, 0.6 + i*0.17, -0.27, 0.02, 0, g);
  [-0.68, 0.68].forEach(sx=>pbox(0.08, 0.44, 0.48, '#5a5470', sx, 0, -0.02, 0.01, 0, g)); WORLD.addCollider({ cx:59.1, cz:22.0, ux:0, uz:1, hx:0.85, hz:0.3, y0:G, y1:G + 0.9, glass:false, owner:'bench', name:'sea bench' }); }
pbox(0.36, 0.38, 0.36, '#7a6a5a', 73.0, WORLD.floorAt(73.0, -8.0), -8.0, 0.04);
// the courier's bicycle at the repair shop, the stationer's shelf, K10's vase stand
{ const g = groupK('bikerep', 36.3, 2.2); pbox(1.5, 0.06, 0.06, '#d83a4a', 0, 0.6, 0, 0.02, 0, g); [-0.6, 0.6].forEach(sx=>pbox(0.6, 0.6, 0.05, '#2a2a30', sx, 0.02, 0, 0.28, 0, g));
  pbox(0.24, 0.06, 0.12, '#2a2a30', -0.35, 0.86, 0, 0.02, 0, g); pbox(0.06, 0.06, 0.5, '#5a5470', 0.62, 0.95, 0, 0.02, 0, g); const bell = pbox(0.08, 0.08, 0.08, '#f4d24a', 0.62, 1.0, 0.18, 0.03, 0, g); PL.BIKE_BELL = bell;
  colK('bikerep', 36.3, 2.2, 0.8, 0.2, 1, 'courier bicycle'); }
{ const g = groupK('stationer', 61.4, 2.2); pbox(0.6, 0.9, 0.4, '#c8b8a8', 0, 0, 0, 0.03, 0, g); colK('stationer', 61.4, 2.2, 0.32, 0.22, 0.95, 'stationer shelf'); }
{ const [vx, vz] = MV('H17', 10.2, 27.95); pbox(0.32, 0.8, 0.32, '#d8c8d8', vx, G, vz, 0.03); pbox(0.16, 0.24, 0.16, '#a8d8f0', vx, G + 0.8, vz, 0.05);
  WORLD.addCollider({ cx:vx, cz:vz, ux:1, uz:0, hx:0.17, hz:0.17, y0:G, y1:G + 1.05, glass:false, owner:'vase stand', name:'vase stand' });
  PL.H17_VASE_TOP = { x:vx, y:G + 0.9, z:vz, name:'vase' }; }
const POTS = [];                                                                                          // (v5's pots at H19's door: nobody kept waters them)
// the stoop by 3B's door
{ const g = groupK('B3', -21.8, -27.55); pbox(0.9, 0.42, 0.42, '#d8c8b8', 0, 0, 0, 0.04, 0, g); colK('B3', -21.8, -27.55, 0.45, 0.21, 0.42, 'stoop'); }
// the lost-and-found box on the laundry's folding table
{ const g = groupK('laundry', 39.38, -7.4, 0, G + 0.85); pbox(0.42, 0.24, 0.32, '#f4f0e8', 0, 0, 0, 0.02, 0, g); pbox(0.44, 0.02, 0.34, '#c8d8e8', 0, 0.24, 0, 0.005, 0, g); }
PL.LOST_BOX = topK('laundry', 39.38, G + 1.0, -7.42, 'lost box'); PL.LAUNDRY_TABLE_TOP = topK('laundry', 39.4, G + 0.86, -6.4, 'folding table');
// the slot by the empty house's boarded door (its door looks east)
pbox(0.12, 0.08, 0.5, '#5a5060', 41.07, G + 0.9, -1.25, 0.01); PL.EMPTY_SLOT = { x:41.12, y:G + 0.98, z:-1.25, name:'door slot' };
// the skewer cart in the alley, east of the bar
{ const g = new THREE.Group(); g.position.set(9.3, G, 31.4); PROPS.add(g); pbox(1.4, 0.85, 0.6, '#c8785a', 0, 0, 0, 0.04, 0, g); pbox(1.5, 0.05, 0.7, '#3a3440', 0, 0.85, 0, 0.02, 0, g);
  [-0.5, 0, 0.5].forEach(dx=>pbox(0.3, 0.04, 0.05, '#f4a050', dx, 0.92, 0, 0.01, 0, g)); [-0.66, 0.66].forEach(dx=>pbox(0.05, 1.3, 0.05, '#5a5470', dx, 0.85, -0.28, 0.01, 0, g)); pbox(1.6, 0.06, 0.8, '#f4d8a8', 0, 2.15, 0, 0.02, 0, g);
  WORLD.addCollider({ cx:9.3, cz:31.4, ux:1, uz:0, hx:0.72, hz:0.32, y0:G, y1:G + 1.0, glass:false, owner:'cart', name:'skewer cart' }); }
// the harbour's crates: a stack on the promenade's south end
for (let i=0;i<3;i++) pbox(0.5, 0.36, 0.4, '#c8a888', 59.5, G + i*0.37, -36.2 + (i%2)*0.1, 0.02); pbox(0.5, 0.36, 0.4, '#c8a888', 59.5, G, -35.6, 0.02);
WORLD.addCollider({ cx:59.5, cz:-35.9, ux:1, uz:0, hx:0.27, hz:0.55, y0:G, y1:G + 1.1, glass:false, owner:'crates', name:'crates' });
PL.CRATE_PICK = { x:58.9, y:G + 0.75, z:-35.9 }; PL.CRATE_DROP = { x:58.9, y:G, z:-41.2 };
// v6 (2026-12-16): the office porch is only 0.16 m up, so the two who sit "on the step" sat in the air: a low stone ledge each side
[[-1.0, -41.85], [1.5, -41.85]].forEach(([x, z])=>{ const f = WORLD.floorAt(x, z); pbox(0.95, 0.42, 0.4, '#dcd3dc', x, f, z + 0.08, 0.03);
  WORLD.addCollider({ cx:x, cz:z + 0.08, ux:1, uz:0, hx:0.475, hz:0.2, y0:f, y1:f + 0.42, glass:false, owner:'office ledge', name:'office ledge' }); });
WORLD.buildNav();                                               // the path-finder learns the counter, the chairs, the stoop
// v6 fix (2026-12-16): a shell whose threshold is right by a real door of the town goes in and out through that door (it opens;
// nobody walks through a shut one). Shells with no door keep their threshold.
Object.values(PL).forEach(pl=>{ if (!pl || !pl.shell || pl.door || pl.x == null) return; const d = WORLD.nearestDoor(pl.x, pl.z, 1.6); if (d) pl.door = d; });
const CRUMBS = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.02, 0.04), matOf('#e8c890'), 40); CRUMBS.count = 0; CRUMBS.userData.dyn = true; CRUMBS.frustumCulled = false; scene.add(CRUMBS);

/* ---------------------------------------------------------------------
   GRANDMA'S LIVING ROOM (H01): a room instance 40 m under her house (no sky, no rain there). Her body and the dog are moved to it
   while she is home; the street sees a shut door. Bound to the house: a viewer reaches it through her, the dog, or its own camera.
   --------------------------------------------------------------------- */
const ROOM = (()=>{ const d = PL.H01.door, ox = d.cx, oz = d.cz + 2.6, y0 = -40, R = new THREE.Group(); R.position.set(ox, y0, oz); scene.add(R);
  const wm = (c) => { const m = new THREE.MeshLambertMaterial({ color:c, emissive:c, emissiveIntensity:0.35, flatShading:true }); return m; };
  const rb = (w, h, d2, c, x, y, z, r = 0.02) => { const m = new THREE.Mesh(rbox(w, h, d2, r), wm(c)); m.position.set(x, y + h/2, z); m.receiveShadow = true; R.add(m); return m; };
  rb(5.2, 0.1, 4.4, '#c8a890', 0, -0.1, 0); rb(5.2, 2.7, 0.12, '#f2e4dc', 0, 0, -2.2); rb(5.2, 2.7, 0.12, '#f2e4dc', 0, 0, 2.2); rb(0.12, 2.7, 4.4, '#ecdcd8', -2.6, 0, 0); rb(0.12, 2.7, 4.4, '#ecdcd8', 2.6, 0, 0); rb(5.2, 0.1, 4.4, '#f8f0ec', 0, 2.7, 0);
  rb(2.6, 0.01, 1.8, '#c88a9a', 0.2, 0.0, 0.3);                                                        // the rug
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshBasicMaterial({ color:'#cfe0f0' })); win.position.set(-0.8, 1.55, -2.13); R.add(win); rb(1.6, 0.06, 0.16, '#e8dcd4', -0.8, 0.98, -2.1);
  rb(0.9, 0.08, 0.04, '#8a7a8a', 1.4, 2.0, -2.13); const photo = rb(0.3, 0.38, 0.03, '#d8a8b8', 1.4, 1.55, -2.13);              // a photo over the cabinet
  rb(1.0, 0.8, 0.4, '#a8806a', 1.4, 0, -1.9); rb(0.2, 0.3, 0.2, '#e4c0cc', 1.15, 0.8, -1.9); rb(0.3, 0.32, 0.3, '#9ad0a8', 1.15, 1.1, -1.9, 0.1);   // cabinet with a plant
  // the armchair, a side table with a cup, the lamp, a chair for a visitor, the dog's bed, the door
  rb(0.8, 0.42, 0.75, '#8a5a7a', -1.4, 0, 0.6, 0.08); rb(0.18, 0.75, 0.75, '#8a5a7a', -1.8, 0.42, 0.6, 0.06); [-1, 1].forEach(s=>rb(0.8, 0.22, 0.14, '#8a5a7a', -1.4, 0.42, 0.6 + s*0.32, 0.05));
  rb(0.45, 0.6, 0.45, '#c8a090', -0.6, 0, 1.3); const lamp = rb(0.3, 0.3, 0.3, '#fff0c8', -2.2, 1.4, 1.6, 0.12); rb(0.05, 1.4, 0.05, '#5a5470', -2.2, 0, 1.6);
  rb(0.5, 0.45, 0.5, '#d8c0d0', 0.8, 0, 0.9, 0.04); rb(0.06, 0.45, 0.5, '#d8c0d0', 1.03, 0.45, 0.9);
  rb(0.9, 0.12, 0.6, '#c8b090', -1.6, 0, -1.3, 0.05); rb(0.8, 0.04, 0.5, '#e8dcc8', -1.6, 0.12, -1.3);
  rb(0.9, 2.1, 0.06, '#a88a7a', 1.6, 0, 2.15); rb(0.6, 0.5, 0.8, '#f4eef0', 1.9, 0, 0.2);             // the door to the street, a little desk for the grandchild
  R.updateMatrixWorld(true); const W = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(R.matrixWorld);
  const at = (name, x, z, yaw, o = {}) => { const v = W(x, z); PL[name] = { name, x:v.x, z:v.z, y:y0, yaw, room:'H01', ...o }; };
  at('H01_DOOR', 1.6, 1.7, yawTo(0, 1)); at('H01_ARMCHAIR', -1.35, 0.6, yawTo(1, 0), { seat:true, top:0.42 }); at('H01_VISITOR', 0.75, 0.9, yawTo(-1, 0), { seat:true, top:0.45 });
  at('H01_DESK', 1.5, 0.2, yawTo(1, 0), { seat:false }); at('H01_DOGBED', -1.6, -1.3, 0); at('H01_WINDOW', -0.8, -1.5, yawTo(0, -1));
  PL.H01_TABLE_TOP = { ...(()=>{ const v = W(-0.6, 1.3); return { x:v.x, z:v.z }; })(), y:y0 + 0.62, name:'side table' };
  PL.H01_ARMCHAIR_TOP = { ...(()=>{ const v = W(-1.35, 0.6); return { x:v.x, z:v.z }; })(), y:y0 + 0.46, name:'armchair' };
  return { g:R, ox, oz, y0, x0:ox - 2.45, x1:ox + 2.45, z0:oz - 2.05, z1:oz + 2.05, win, lamp, photo, W }; })();

/* ---------------------------------------------------------------------
   THE CAST (phase 1: 15 of the 102). Looks: the spec's colours, index's shapes. Outfits: casual / work / home.
   --------------------------------------------------------------------- */
const SKIN = ['#F0C8AA', '#DFAC86', '#C68F69', '#AB7453', '#89583F', '#684430'];
// residents (batch 8+): a look from a few values — the spec's colours and the one piece that tells them apart; work / casual / home outfits
const lightC = (c, k) => { const o = new THREE.Color(c); o.lerp(new THREE.Color('#ffffff'), k); return '#' + o.getHexString(); };
function RL(hair, h, w, skin, hairC, coat, pants, x = {}){ const piece = x.piece || null, comps = piece ? [piece[0]] : [];
  const casual = { coat, sleeve:x.sleeve || coat, pants, collar:x.collar || lightC(coat, 0.4), comps };
  return { hair, h, w, glasses:x.glasses, beard:x.beard, cane:x.cane, hunch:x.hunch, capC:x.capC, hatC:x.hatC, s:x.s, head:x.head, freq:x.freq, ...(piece ? { [piece[0]]:piece[1] } : {}),
    fixed:{ skin:SKIN[skin], hair:hairC, shoes:x.shoes || '#2a2a30', sole:'#e8e2ea' }, outfits:{ casual, work:{ ...casual }, home:{ coat:lightC(coat, 0.45), sleeve:lightC(coat, 0.45), pants, collar:lightC(coat, 0.45), comps:[] } } }; }
await Y();
const CAST = [
  { id:'K01', name:'长椅上的人', home:'B3', speed:1.3, look:{ hair:'long', h:1.0, w:1.0, fixed:{ skin:'#F0C8AA', hair:'#5a3424', shoes:'#2a2a30', sole:'#e8e2ea' },
      outfits:{ casual:{ coat:'#E0A24A', sleeve:'#E0A24A', pants:'#3a4a7a', collar:'#f2eef4' }, home:{ coat:'#efe6d6', sleeve:'#efe6d6', pants:'#3a4a7a', collar:'#efe6d6' } } } },
  { id:'K02', name:'奶奶', home:'H01', room:'H01', speed:0.95, look:{ hair:'bun', h:0.92, w:1.06, hunch:0.3, cane:true, skirt:true, freq:3.8, swing:0.15, bounce:0.015, scarf:'#e8d8b8',
      fixed:{ skin:'#efd0b6', hair:'#e8e4e0', shoes:'#4a3a40', sole:'#e8e2ea' }, outfits:{ casual:{ coat:'#8A5A7A', sleeve:'#8A5A7A', pants:'#4a4448', skirt:'#4a4448', collar:'#f2eef4' },
      evening:{ coat:'#8A5A7A', sleeve:'#8A5A7A', pants:'#4a4448', skirt:'#4a4448', collar:'#f2eef4', comps:['scarf'] }, home:{ coat:'#b8a8ac', sleeve:'#b8a8ac', pants:'#5a5458', skirt:'#5a5458', collar:'#ece4e4' } } } },
  { id:'K03', name:'父亲', home:'OFF', speed:1.2, visitor:true, look:{ hair:'short', h:1.08, w:1.1, beard:true, glasses:true, pack:'#7a5a3a', freq:6,
      fixed:{ skin:'#c9946a', hair:'#2a2018', shoes:'#2a2a30', sole:'#e8e2ea' }, outfits:{ casual:{ coat:'#4A6A8A', sleeve:'#4A6A8A', pants:'#3a3a3a', collar:'#e8eef4', comps:['pack'] } } } },
  { id:'K04', name:'女儿', home:'OFF', speed:1.2, visitor:true, look:{ hair:'pigtails', s:0.58, head:1.4, skirt:true, freq:9, bounce:0.07, umb:'#f48ab0',
      fixed:{ skin:'#f0c8a0', hair:'#5a3a24', shoes:'#d83a4a', sole:'#f4e8e8' }, outfits:{ casual:{ coat:'#E88AA8', sleeve:'#E88AA8', pants:'#E88AA8', skirt:'#E88AA8', collar:'#fff4f8' } } } },
  { id:'K05', name:'护士', home:'H06', speed:1.4, look:{ hair:'pony', h:1.0, w:0.96, bag:'#2a2e40',
      fixed:{ skin:'#DFAC86', hair:'#141016', shoes:'#f4f4f6', sole:'#e8e2ea' }, outfits:{ work:{ coat:'#5AA0A8', sleeve:'#5AA0A8', pants:'#4a8a92', collar:'#ffffff', comps:['bag'] },
      casual:{ coat:'#e4d4bc', sleeve:'#e4d4bc', pants:'#4a5060', collar:'#f2eef4', comps:['bag'] }, home:{ coat:'#8a9ab8', sleeve:'#8a9ab8', pants:'#7a88a8', collar:'#8a9ab8' } } } },
  { id:'K06', name:'咖啡师', home:'CAFE_IN', speed:1.3, look:{ hair:'bun', h:0.98, w:1.0, apron:'#2E5A4A',
      fixed:{ skin:'#F0C8AA', hair:'#7a4a2a', shoes:'#7a5a40', sole:'#e8e2ea' }, outfits:{ work:{ coat:'#efe6d6', sleeve:'#efe6d6', pants:'#4a4a52', collar:'#ffffff', comps:['apron'] },
      casual:{ coat:'#8a9e8a', sleeve:'#8a9e8a', pants:'#4a4a52', collar:'#8a9e8a' }, home:{ coat:'#8a9e8a', sleeve:'#8a9e8a', pants:'#4a4a52', collar:'#8a9e8a' } } } },
  { id:'K07', name:'窗边记录者', home:'H02', speed:0.95, look:{ hair:'short', glasses:true, h:0.98, w:0.94, hunch:0.12, freq:5, swing:0.3, vest:'#9a9aa8',
      fixed:{ skin:'#e8c4a4', hair:'#b8b8bc', shoes:'#3a3440', sole:'#e8e2ea' }, outfits:{ casual:{ coat:'#7AA0B8', sleeve:'#7AA0B8', pants:'#4a4a58', collar:'#f2eef4', comps:['vest'] },
      home:{ coat:'#7AA0B8', sleeve:'#7AA0B8', pants:'#4a4a58', collar:'#f2eef4' } } } },
  { id:'K08', name:'洗衣房的人', home:'H05', speed:1.25, look:{ hair:'short', h:0.98, w:1.15, freq:6,
      fixed:{ skin:'#684430', hair:'#141016', shoes:'#e8e4ec', sole:'#c8c4cc' }, outfits:{ casual:{ coat:'#5A6A8A', sleeve:'#5A6A8A', pants:'#3a3a44', collar:'#5A6A8A' },
      work:{ coat:'#5A6A8A', sleeve:'#684430', pants:'#3a3a44', collar:'#5A6A8A' }, home:{ coat:'#9a9aa2', sleeve:'#9a9aa2', pants:'#3a3a44', collar:'#9a9aa2' } } } },
  { id:'R02', name:'面包师', home:'BAKERY_UP', speed:1.35, look:{ hair:'whitecap', h:1.04, w:1.12, apron:'#f2e4cc', scarf:'#c83a3a',
      fixed:{ skin:'#e8b890', hair:'#4a3020', shoes:'#3a3030', sole:'#e8e2ea' }, outfits:{ work:{ coat:'#fbf6ee', sleeve:'#fbf6ee', pants:'#6a5a50', collar:'#fbf6ee', comps:['apron', 'workcap'] },
      casual:{ coat:'#8a5a3a', sleeve:'#8a5a3a', pants:'#4a4040', collar:'#c83a3a', comps:['scarf'] }, home:{ coat:'#8a5a3a', sleeve:'#8a5a3a', pants:'#4a4040', collar:'#c83a3a' } } } },
  { id:'R05', name:'公寓通勤者', home:'APT_N', speed:1.5, look:{ hair:'short', h:1.04, w:1.12, freq:7,
      fixed:{ skin:'#C68F69', hair:'#1a1416', shoes:'#2a2420', sole:'#3a3430' }, outfits:{ casual:{ coat:'#4a4a52', sleeve:'#4a4a52', pants:'#3a3a42', collar:'#e8eef4' }, home:{ coat:'#a8b0b8', sleeve:'#a8b0b8', pants:'#5a5a62', collar:'#a8b0b8' } } } },
  { id:'R06', name:'奶奶家的学生', home:'H01', room:'H01', speed:1.55, look:{ hair:'short', s:0.7, head:1.25, pack:'#f4c84a', freq:8.5, bounce:0.06,
      fixed:{ skin:'#efd0b6', hair:'#3a2a22', shoes:'#e8e4ec', sole:'#e8e2ea' }, outfits:{ casual:{ coat:'#3a5aa8', sleeve:'#3a5aa8', pants:'#2a3050', collar:'#ffffff', shoes:'#d83a4a', comps:['pack'] },
      home:{ coat:'#d8e0ec', sleeve:'#d8e0ec', pants:'#5a6078', collar:'#d8e0ec' } } } },
  { id:'R13', name:'诊所医生', home:'H07', speed:1.3, look:{ hair:'short', h:1.02, w:1.0,
      fixed:{ skin:'#89583F', hair:'#d8d8d8', shoes:'#8a5a3a', sole:'#e8e2ea' }, outfits:{ work:{ coat:'#fbfbfb', sleeve:'#fbfbfb', pants:'#4a4a58', collar:'#9ac8e0' }, casual:{ coat:'#6a7a6a', sleeve:'#6a7a6a', pants:'#4a4a58', collar:'#e8eef4' } } } },
  { id:'R15', name:'洗衣房值守', home:'LAUNDRY_UP', speed:1.25, look:{ hair:'short', h:0.96, w:1.02, vest:'#3a6ab0',
      fixed:{ skin:'#F0C8AA', hair:'#a8a8b0', shoes:'#3a3440', sole:'#e8e2ea' }, outfits:{ work:{ coat:'#e4e4ec', sleeve:'#e4e4ec', pants:'#4a4a58', collar:'#e4e4ec', comps:['vest'] }, home:{ coat:'#c8c0d0', sleeve:'#c8c0d0', pants:'#4a4a58', collar:'#c8c0d0' } } } },
  { id:'R22', name:'港口搬运者', home:'APT_N', speed:1.35, look:{ hair:'short', h:1.04, w:1.2, raincoat:'#f4d24a', freq:6,
      fixed:{ skin:'#AB7453', hair:'#1a1416', shoes:'#f4c83a', sole:'#c8a83a' }, outfits:{ work:{ coat:'#2a6a9a', sleeve:'#2a6a9a', pants:'#3a3a48', collar:'#2a6a9a' }, casual:{ coat:'#efe4d0', sleeve:'#efe4d0', pants:'#3a3a48', collar:'#efe4d0', shoes:'#3a3440', sole:'#e8e2ea' } } } },
  // batch 2
  { id:'K09', name:'情侣A', home:'H16', speed:1.25, look:{ hair:'long', h:1.0, w:0.94, fixed:{ skin:'#e8c0a0', hair:'#4a2a1e', shoes:'#2a2a30', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#8a8a96', sleeve:'#3A3A48', pants:'#3a3a44', collar:'#8a8a96' }, date:{ coat:'#1e1c24', sleeve:'#1e1c24', pants:'#2a2a32', collar:'#3A3A48' }, home:{ coat:'#c8c8d0', sleeve:'#c8c8d0', pants:'#5a5a64', collar:'#c8c8d0' } } } },
  { id:'K10', name:'情侣B', home:'H17', speed:1.35, look:{ hair:'short', h:1.06, w:1.03, fixed:{ skin:'#C68F69', hair:'#141016', shoes:'#2a2420', sole:'#3a3430' },
      outfits:{ work:{ coat:'#8a8a90', sleeve:'#8a8a90', pants:'#2e2e36', collar:'#8A3A3A' }, date:{ coat:'#8A3A3A', sleeve:'#8A3A3A', pants:'#2e2e36', collar:'#8A3A3A' }, home:{ coat:'#c8b0b0', sleeve:'#c8b0b0', pants:'#4a4a52', collar:'#8A3A3A' } } } },
  { id:'R14', name:'花店主', home:'FLOWERS_UP', speed:1.2, look:{ hair:'bun', h:0.96, w:0.98, apron:'#5a7a4a', fixed:{ skin:'#F0C8AA', hair:'#b06a3a', shoes:'#6a5a4a', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#f2ecdc', sleeve:'#f2ecdc', pants:'#5a5a50', collar:'#c8a060', comps:['apron'] }, home:{ coat:'#a8b8a0', sleeve:'#a8b8a0', pants:'#5a5a50', collar:'#c8a060' } } } },
  { id:'R25', name:'镇公所职员', home:'H18', speed:1.3, look:{ hair:'short', h:1.0, w:1.02, glasses:true, fixed:{ skin:'#DFAC86', hair:'#a8a8ac', shoes:'#3a3440', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#c8c8d0', sleeve:'#c8c8d0', pants:'#4a4a58', collar:'#f4f4f8' }, home:{ coat:'#9aa0b0', sleeve:'#9aa0b0', pants:'#4a4a58', collar:'#9aa0b0' } } } },
  // batch 5: the two neighbours the core people's stories need
  { id:'R01', name:'戴帽子的买面包居民', home:'H03', speed:1.25, look:{ hair:'beanie', h:1.0, w:1.0, hatC:'#3f8f8a', scarf:'#f4c83a', fixed:{ skin:'#c98e68', hair:'#2a2018', shoes:'#2a2a30', sole:'#e8e2ea' },
      outfits:{ casual:{ coat:'#7d5aa0', sleeve:'#7d5aa0', pants:'#4a4a58', collar:'#c8a8e0', comps:['scarf'] }, home:{ coat:'#b8a8c8', sleeve:'#b8a8c8', pants:'#4a4a58', collar:'#b8a8c8' } } } },
  { id:'R19', name:'奶奶的邻居', home:'H03', speed:1.0, look:{ hair:'bun', h:0.94, w:1.18, hunch:0.12, bag:'#c8a060', fixed:{ skin:'#DFAC86', hair:'#a8a8ac', shoes:'#5a4a3a', sole:'#e8e2ea' },
      outfits:{ casual:{ coat:'#c8784a', sleeve:'#c8784a', pants:'#5a4a48', collar:'#f2e4cc', comps:['bag'] }, home:{ coat:'#e0b898', sleeve:'#e0b898', pants:'#5a4a48', collar:'#e0b898' } } } },
  // batch 6: the store's chain (R03 night, R04 morning, D22 afternoon) and the morning cleaner who gets the night clerk's warm drink
  { id:'R03', name:'便利店夜班店员', home:'APT_S', speed:1.2, look:{ hair:'bun', h:0.98, w:0.98, vest:'#f4a8c8', fixed:{ skin:'#c99a78', hair:'#2a2030', shoes:'#e8e4ec', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#f2eef4', sleeve:'#f2eef4', pants:'#4a4a58', collar:'#f4a8c8', comps:['vest'] }, home:{ coat:'#a8a8b0', sleeve:'#a8a8b0', pants:'#4a4a58', collar:'#f4a8c8' } } } },
  { id:'R04', name:'便利店白班店员', home:'APT_S', speed:1.3, look:{ hair:'bun', h:1.0, w:1.02, vest:'#8ab8e0', fixed:{ skin:'#C68F69', hair:'#3a2418', shoes:'#2a2a30', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#f4f6fb', sleeve:'#f49a4a', pants:'#4a4a58', collar:'#8ab8e0', comps:['vest'] }, home:{ coat:'#c8d8e8', sleeve:'#c8d8e8', pants:'#4a4a58', collar:'#c8d8e8' } } } },
  { id:'R20', name:'清晨清洁工', home:'APT_S', speed:1.1, look:{ hair:'cap', capC:'#7a9a7a', h:1.0, w:1.04, vest:'#f49a3a', fixed:{ skin:'#89583F', hair:'#2a2018', shoes:'#3a3a40', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#7a9a7a', sleeve:'#7a9a7a', pants:'#4a5a4a', collar:'#7a9a7a', comps:['vest'] }, home:{ coat:'#b8c8b8', sleeve:'#b8c8b8', pants:'#4a5a4a', collar:'#b8c8b8' } } } },
  // batch 7: the rest of the relationship people (and the caregiver and child the teacher waits with)
  { id:'R07', name:'海岸慢跑者', home:'APT_N', speed:1.7, look:{ hair:'pony', h:1.0, w:0.92, fixed:{ skin:'#F0C8AA', hair:'#5a3424', shoes:'#ffffff', sole:'#e8e2ea' },
      outfits:{ casual:{ coat:'#d83a4a', sleeve:'#d83a4a', pants:'#3a3a48', collar:'#ffffff' }, home:{ coat:'#e8c8c8', sleeve:'#e8c8c8', pants:'#4a4a58', collar:'#e8c8c8' } } } },
  { id:'R08', name:'老钓鱼者', home:'H11', speed:0.95, look:{ hair:'cap', capC:'#4a6a4a', h:0.96, w:1.0, beard:true, hunch:0.25, scarf:'#c83a3a', freq:4.5, fixed:{ skin:'#DFAC86', hair:'#b8b8bc', shoes:'#3a3440', sole:'#e8e2ea' },
      outfits:{ casual:{ coat:'#6a7a6a', sleeve:'#6a7a6a', pants:'#4a4a50', collar:'#8a9a8a', comps:['scarf'] }, home:{ coat:'#a8b0a8', sleeve:'#a8b0a8', pants:'#4a4a50', collar:'#a8b0a8' } } } },
  { id:'R09', name:'帽衫居民', home:'H08', speed:1.25, look:{ hair:'beanie', hatC:'#1e1c24', h:1.02, w:1.0, fixed:{ skin:'#89583F', hair:'#141016', shoes:'#2a2a30', sole:'#d8d8dc' },
      outfits:{ casual:{ coat:'#1e1c24', sleeve:'#1e1c24', pants:'#2a2a30', collar:'#1e1c24' }, home:{ coat:'#5a5a62', sleeve:'#5a5a62', pants:'#2a2a30', collar:'#5a5a62' } } } },
  { id:'R10', name:'骑车送货员', home:'APT_N', speed:1.5, look:{ hair:'cap', capC:'#d83a4a', h:1.0, w:1.0, pack:'#d83a4a', fixed:{ skin:'#AB7453', hair:'#1a1416', shoes:'#2a2a30', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#3a3a48', sleeve:'#3a3a48', pants:'#2a2a30', collar:'#d83a4a', comps:['pack'] }, home:{ coat:'#8a8a98', sleeve:'#d83a4a', pants:'#2a2a30', collar:'#8a8a98' } } } },
  { id:'R11', name:'看海的人A', home:'H22', speed:1.1, look:{ hair:'long', h:0.98, w:0.94, scarf:'#c8c8d0', fixed:{ skin:'#F0C8AA', hair:'#7a4a2a', shoes:'#8a6a5a', sole:'#e8e2ea' },
      outfits:{ casual:{ coat:'#f4c8d8', sleeve:'#f4c8d8', pants:'#8a7a88', collar:'#fff0f4', comps:['scarf'] }, home:{ coat:'#f2e4ea', sleeve:'#f2e4ea', pants:'#8a7a88', collar:'#f2e4ea' } } } },
  { id:'R12', name:'文具店主', home:'H10', speed:1.2, look:{ hair:'short', glasses:true, h:1.0, w:0.98, bag:'#3a8a9a', fixed:{ skin:'#DFAC86', hair:'#4a3020', shoes:'#3a3440', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#e8e4ec', sleeve:'#3a8a9a', pants:'#4a4a58', collar:'#e8e4ec', comps:['bag'] }, home:{ coat:'#b8c8d0', sleeve:'#b8c8d0', pants:'#4a4a58', collar:'#b8c8d0' } } } },
  { id:'R16', name:'钟表店主', home:'CLOCKSHOP_UP', speed:1.0, look:{ hair:'short', glasses:true, h:0.98, w:0.96, apron:'#5a4a40', fixed:{ skin:'#F0C8AA', hair:'#d8d8dc', shoes:'#4a3a30', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#d8d0c8', sleeve:'#5a4a40', pants:'#4a4048', collar:'#d8d0c8', comps:['apron'] }, home:{ coat:'#c8c0b8', sleeve:'#c8c0b8', pants:'#4a4048', collar:'#c8c0b8' } } } },
  { id:'R17', name:'酒吧工作人员', home:'BAR_UP', speed:1.3, look:{ hair:'short', h:1.02, w:0.98, vest:'#1e1c24', fixed:{ skin:'#AB7453', hair:'#1a1416', shoes:'#1a1820', sole:'#3a3640' },
      outfits:{ work:{ coat:'#fbfbfb', sleeve:'#fbfbfb', pants:'#1e1c24', collar:'#1e1c24', comps:['vest'] }, home:{ coat:'#2a3a5a', sleeve:'#2a3a5a', pants:'#1e1c24', collar:'#2a3a5a' } } } },
  { id:'R18', name:'学校老师', home:'H09', speed:1.25, look:{ hair:'pony', h:1.0, w:0.96, scarf:'#2e5a4a', fixed:{ skin:'#e8c4a4', hair:'#5a3424', shoes:'#5a4a3a', sole:'#e8e2ea' },
      outfits:{ casual:{ coat:'#efe4d0', sleeve:'#efe4d0', pants:'#5a5a64', collar:'#f8f2e8', comps:['scarf'] }, home:{ coat:'#d8d0e0', sleeve:'#d8d0e0', pants:'#5a5a64', collar:'#d8d0e0' } } } },
  { id:'R21', name:'车站值勤员', home:'APT_S', speed:1.2, look:{ hair:'cap', capC:'#3a4a8a', h:1.02, w:1.0, beard:true, fixed:{ skin:'#DFAC86', hair:'#a8a8ac', shoes:'#2a2a30', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#3a4a8a', sleeve:'#3a4a8a', pants:'#2a3050', collar:'#e8eef4' }, home:{ coat:'#9aa0b8', sleeve:'#9aa0b8', pants:'#2a3050', collar:'#9aa0b8' } } } },
  { id:'R23', name:'看海的人B', home:'H22', speed:1.35, look:{ hair:'short', h:1.06, w:0.98, fixed:{ skin:'#C68F69', hair:'#141016', shoes:'#2a2a30', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#6a7a98', sleeve:'#6a7a98', pants:'#3a3a48', collar:'#e8eef4' }, casual:{ coat:'#7a8aa8', sleeve:'#7a8aa8', pants:'#3a3a48', collar:'#7a8aa8' }, home:{ coat:'#a8b4c8', sleeve:'#a8b4c8', pants:'#3a3a48', collar:'#a8b4c8' } } } },
  { id:'R24', name:'自行车修理者', home:'H15', speed:1.15, look:{ hair:'short', h:0.94, w:1.18, apron:'#2a3a6a', fixed:{ skin:'#89583F', hair:'#2a2018', shoes:'#2a2a30', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#3a4a7a', sleeve:'#d83a4a', pants:'#2a2a30', collar:'#3a4a7a', comps:['apron'] }, home:{ coat:'#8a98b8', sleeve:'#8a98b8', pants:'#2a2a30', collar:'#8a98b8' } } } },
  { id:'R26', name:'串烧摊主', home:'SKEWERS_UP', speed:1.2, look:{ hair:'beanie', hatC:'#a83a2a', h:1.0, w:1.08, apron:'#f2e4cc', fixed:{ skin:'#C68F69', hair:'#2a2018', shoes:'#3a3030', sole:'#e8e2ea' },
      outfits:{ work:{ coat:'#e8dcc8', sleeve:'#e8dcc8', pants:'#4a3a38', collar:'#e8dcc8', comps:['apron'] }, home:{ coat:'#b89880', sleeve:'#b89880', pants:'#4a3a38', collar:'#b89880' } } } },
  { id:'D27', name:'等家长学生', home:'H07', speed:1.45, look:{ hair:'pigtails', s:0.7, head:1.25, freq:8.5, bounce:0.06, fixed:{ skin:'#efd0b6', hair:'#3a2418', shoes:'#d83a4a', sole:'#e8e2ea' },
      outfits:{ casual:{ coat:'#f4b8c8', sleeve:'#f4b8c8', pants:'#5a4a58', collar:'#ffffff' }, home:{ coat:'#f2e4ea', sleeve:'#f2e4ea', pants:'#5a4a58', collar:'#f2e4ea' } } } },
  { id:'D46', name:'接送照顾者', home:'H07', speed:1.05, look:{ hair:'bun', h:0.96, w:1.04, hunch:0.1, umb:'#f49a3a', fixed:{ skin:'#C68F69', hair:'#a8a8ac', shoes:'#4a3a40', sole:'#e8e2ea' },
      outfits:{ casual:{ coat:'#c8a890', sleeve:'#c8a890', pants:'#4a4048', collar:'#f2e4cc' }, home:{ coat:'#e0ccc0', sleeve:'#e0ccc0', pants:'#4a4048', collar:'#e0ccc0' } } } },
  // batch 8: residents — the office, the clinic, the school, the station, the harbour
  { id:'D01', name:'档案员', home:'H04', speed:1.2, look:RL('short', 1.0, 1.0, 0, '#5a3424', '#8a8a7a', '#4a4a50', { piece:['bag', '#8a5a3a'] }) },
  { id:'D02', name:'窗口办事员', home:'H06', speed:1.2, look:RL('bun', 0.98, 0.96, 1, '#2a2018', '#c8b8d8', '#4a4a58', { glasses:true }) },
  { id:'D03', name:'测绘员', home:'H07', speed:1.3, look:RL('cap', 1.04, 1.0, 2, '#1a1416', '#8a9a6a', '#4a4a48', { piece:['bag', '#f4c83a'], capC:'#5a6a3a' }) },
  { id:'D04', name:'制图助理', home:'H08', speed:1.25, look:RL('pony', 0.96, 0.94, 0, '#7a4a2a', '#e8d8a8', '#5a5a64', { shoes:'#f4e08a' }) },
  { id:'D06', name:'接待员', home:'H10', speed:1.2, look:RL('long', 0.98, 0.94, 2, '#2a1a14', '#f2e8f0', '#4a4a58', { piece:['scarf', '#3a6ad0'] }) },
  { id:'D08', name:'校务管理员', home:'H02', speed:1.1, look:RL('bald', 1.0, 1.06, 1, '#a8a8ac', '#8a7a6a', '#3a3a40', { piece:['vest', '#5a5a50'] }) },
  { id:'D09', name:'诊所登记员', home:'H05', speed:1.2, look:RL('pony', 0.98, 0.98, 2, '#141016', '#c8e8d0', '#4a5a50', { piece:['bag', '#8ac8a0'] }) },
  { id:'D10', name:'港口记账员', home:'APT_N', speed:1.25, look:RL('short', 1.02, 1.04, 3, '#1a1416', '#efe4d0', '#3a3a48', { piece:['vest', '#2a3a6a'], sleeve:'#2a3a6a' }) },
  { id:'D11', name:'车站票务员', home:'H12', speed:1.2, look:RL('cap', 0.98, 0.96, 0, '#4a3020', '#5a4a8a', '#3a3a48', { capC:'#7a4aa0' }) },
  { id:'D56', name:'北仓理货员', home:'APT_N', speed:1.3, look:RL('short', 1.02, 1.1, 3, '#141016', '#efe4d0', '#3a3a48', { piece:['vest', '#3a6ab0'] }) },
  { id:'D57', name:'市场摊主', home:'APT_N', speed:1.15, look:RL('short', 1.0, 1.06, 2, '#5a3424', '#d8d0c8', '#4a4048', { piece:['apron', '#c8a0c8'] }) },
  // batch 9: the shops and those who come to them
  { id:'D05', name:'财务员', home:'H09', speed:1.25, look:RL('short', 1.0, 1.04, 1, '#2a2018', '#6a7a8a', '#3a3a44', { shoes:'#5a4a3a' }) },
  { id:'D07', name:'学校助教', home:'H11', speed:1.25, look:RL('short', 0.98, 0.96, 3, '#1a1416', '#d8c8b8', '#4a4a58', { piece:['scarf', '#f49a3a'] }) },
  { id:'D12', name:'蔬果店员', home:'H13', speed:1.35, look:RL('short', 1.0, 1.0, 1, '#4a3020', '#e8e0c8', '#4a5a40', { piece:['apron', '#5a9a4a'] }) },
  { id:'D13', name:'杂货店员', home:'H14', speed:1.2, look:RL('beanie', 0.98, 1.0, 2, '#2a1a14', '#d8d0c0', '#4a4a50', { hatC:'#c83a3a' }) },
  { id:'D14', name:'熟食店主', home:'H15', speed:1.15, look:RL('short', 1.02, 1.1, 2, '#1a1416', '#f4f0ea', '#4a4a50', { piece:['apron', '#ffffff'] }) },
  { id:'D15', name:'糖果店员', home:'H16', speed:1.2, look:RL('cap', 0.96, 0.96, 0, '#7a4a2a', '#f4c8d8', '#5a4a58', { capC:'#f4c83a' }) },
  { id:'D16', name:'西角书店员', home:'H17', speed:1.1, look:RL('short', 0.98, 0.96, 0, '#a8a8ac', '#9a8a7a', '#4a4a50', { piece:['bag', '#7a5a8a'] }) },
  { id:'D17', name:'南书店员', home:'H18', speed:1.15, look:RL('long', 0.98, 0.96, 1, '#2a2018', '#d8d0e0', '#4a4a58', { piece:['scarf', '#2a3a6a'] }) },
  { id:'D18', name:'电器修理员', home:'H19', speed:1.2, look:RL('short', 1.0, 1.06, 3, '#141016', '#8a7a9a', '#5a5068', { piece:['bag', '#5a5068'] }) },
  { id:'D19', name:'自行车学徒', home:'H20', speed:1.4, look:RL('cap', 1.0, 0.98, 2, '#2a1a14', '#d8c8b8', '#3a3a48', { capC:'#d83a4a' }) },
  { id:'D20', name:'文具店助手', home:'H21', speed:1.3, look:RL('pony', 0.96, 0.94, 1, '#5a3424', '#f2eef4', '#4a4a58', { sleeve:'#a8c8e8' }) },
  { id:'D21', name:'小酒馆店员', home:'APT_S', speed:1.25, look:RL('short', 1.0, 1.0, 4, '#141016', '#e8e0e8', '#3a3040', { piece:['apron', '#5a3a6a'] }) },
  { id:'D25', name:'爱看橱窗的学生', home:'H04', speed:1.4, look:RL('pigtails', 1, 1, 2, '#3a2418', '#a8d8f0', '#5a5a68', { s:0.7, head:1.25, freq:8.5, shoes:'#f4d24a' }) },
  { id:'D31', name:'带餐盒学生', home:'H11', speed:1.45, look:RL('pony', 1, 1, 2, '#2a1a14', '#f4c8a8', '#4a4a58', { s:0.7, head:1.25, freq:8.5, piece:['bag', '#e88a5a'] }) },
  { id:'D35', name:'翻译者', home:'H13', speed:1.2, look:RL('bun', 0.98, 0.96, 0, '#5a3424', '#a8b8d8', '#4a4a58', { piece:['scarf', '#3a6ad0'] }) },
  { id:'D40', name:'食谱记录者', home:'H18', speed:1.1, look:RL('bun', 0.98, 1.06, 2, '#2a2018', '#f4c8d8', '#5a5050', { piece:['apron', '#f48ab0'] }) },
  { id:'D42', name:'模型制作者', home:'H20', speed:1.2, look:RL('short', 1.0, 0.98, 0, '#4a3020', '#c8b098', '#4a4a50', { piece:['bag', '#a8805a'] }) },
  // batch 10: students, people working at home, the retired
  { id:'D23', name:'跳格子学生', home:'H01', speed:1.45, look:RL('short', 1, 1, 1, '#3a2a22', '#e8a8c8', '#4a5a8a', { s:0.7, head:1.25, freq:8.5, piece:['pack', '#a8d8f0'] }) },
  { id:'D24', name:'捡叶子学生', home:'H02', speed:1.45, look:RL('cap', 1, 1, 0, '#5a3424', '#f4e8c8', '#4a4a58', { s:0.7, head:1.25, freq:8.5, capC:'#5a9a4a' }) },
  { id:'D26', name:'修车学生', home:'H06', speed:1.5, look:RL('short', 1, 1, 3, '#141016', '#7aa0b8', '#3a3a48', { s:0.72, head:1.25, freq:8.5, piece:['pack', '#a83a3a'] }) },
  { id:'D28', name:'画画学生', home:'H08', speed:1.45, look:RL('short', 1, 1, 2, '#2a1a14', '#f4e0a0', '#4a5a8a', { s:0.7, head:1.25, freq:8.5, sleeve:'#5a7ae0' }) },
  { id:'D29', name:'绕水坑学生', home:'H09', speed:1.45, look:RL('beanie', 1, 1, 4, '#141016', '#c8d8e8', '#3a3a48', { s:0.7, head:1.25, freq:8.5, hatC:'#3a4a8a' }) },
  { id:'D30', name:'看钟学生', home:'H10', speed:1.45, look:RL('short', 1, 1, 0, '#4a3020', '#d8e8c8', '#4a4a58', { s:0.7, head:1.25, freq:8.5, glasses:true }) },
  { id:'D32', name:'爱数台阶学生', home:'H05', speed:1.45, look:RL('short', 1, 1, 5, '#141016', '#e8c8e8', '#4a4a58', { s:0.7, head:1.25, freq:8.5 }) },
  { id:'D33', name:'安静读书学生', home:'H03', speed:1.4, look:RL('long', 1, 1, 1, '#3a2418', '#efe6d6', '#5a5a68', { s:0.7, head:1.25, freq:8.5, piece:['pack', '#e8dcc8'] }) },
  { id:'D34', name:'插画者', home:'H12', speed:1.15, look:RL('long', 1.0, 0.96, 1, '#5a3424', '#c8a8d8', '#4a4a58', { sleeve:'#b898c8' }) },
  { id:'D36', name:'远程职员', home:'H14', speed:1.15, look:RL('short', 1.02, 1.02, 2, '#1a1416', '#f4f4f8', '#8a8a96') },
  { id:'D37', name:'缝纫者', home:'H15', speed:1.1, look:RL('bun', 0.96, 1.0, 3, '#2a1a14', '#d8a8a8', '#4a4048', { piece:['bag', '#f49a3a'] }) },
  { id:'D38', name:'陶器修补者', home:'H16', speed:1.15, look:RL('short', 1.0, 1.0, 1, '#4a3020', '#f2ecdc', '#5a5a50', { collar:'#a8a8a0' }) },
  { id:'D39', name:'音乐练习者', home:'H17', speed:1.2, look:RL('long', 1.0, 0.94, 4, '#141016', '#4a4a58', '#2a2a30', { piece:['scarf', '#e8e4ec'] }) },
  { id:'D41', name:'植物照顾者', home:'H19', speed:1.1, look:RL('short', 0.98, 1.0, 1, '#5a3424', '#a8c8a0', '#4a5a48', { piece:['apron', '#6a9a5a'] }) },
  { id:'D43', name:'自由摄影者', home:'H21', speed:1.25, look:RL('short', 1.0, 0.98, 2, '#2a2018', '#5a5a6a', '#3a3a44', { piece:['bag', '#2a2a30'] }) },
  { id:'D44', name:'居家校对者', home:'H22', speed:1.2, look:RL('pony', 0.98, 0.96, 1, '#2a1a14', '#e8e0e8', '#4a4a58', { piece:['scarf', '#c83a3a'] }) },
  { id:'D45', name:'晨间买菜者', home:'H12', speed:0.95, look:RL('bun', 0.94, 1.04, 1, '#d8d4d0', '#9a7aa8', '#4a4048', { hunch:0.15, piece:['bag', '#8a5aa8'] }) },
  { id:'D47', name:'修伞老人', home:'H14', speed:0.9, look:RL('cap', 0.98, 1.0, 0, '#d8d4d0', '#8a8a7a', '#4a4a48', { hunch:0.2, capC:'#5a5a50', cane:true }) },
  { id:'D48', name:'看船居民', home:'H19', speed:0.95, look:RL('cap', 0.98, 0.98, 1, '#a8a8ac', '#9a9aa8', '#4a4a50', { hunch:0.12, capC:'#7a7a80', piece:['scarf', '#8a8a98'] }) },
  { id:'D49', name:'交换盆栽邻居', home:'H20', speed:0.95, look:RL('bun', 0.96, 1.08, 3, '#d8d4d0', '#a8b0c8', '#4a4a58', { hunch:0.12 }) },
  { id:'D50', name:'公园棋友A', home:'H16', speed:0.95, look:RL('cap', 1.0, 1.0, 2, '#a8a8ac', '#7a6a5a', '#3a3a40', { hunch:0.15, capC:'#3a3a40' }) },
  { id:'D51', name:'公园棋友B', home:'H17', speed:0.95, look:RL('beanie', 0.98, 1.02, 4, '#d8d4d0', '#6a7a8a', '#3a3a40', { hunch:0.15, hatC:'#6a5a4a' }) },
  { id:'D52', name:'散步居民', home:'H08', speed:0.85, look:RL('short', 0.96, 1.0, 1, '#d8d4d0', '#a8b8c8', '#4a4a58', { hunch:0.2, cane:true }) },
  { id:'D53', name:'照顾伴侣者', home:'H21', speed:1.0, look:RL('short', 0.98, 1.0, 2, '#a8a8ac', '#b8a8c8', '#4a4a58', { hunch:0.1 }) },
  { id:'D54', name:'晒太阳居民', home:'H21', speed:0.8, look:RL('bun', 0.94, 1.0, 1, '#d8d4d0', '#d8c8b8', '#5a4a48', { hunch:0.3, piece:['scarf', '#a83a3a'] }) },
  { id:'D55', name:'邻里烘焙者', home:'H03', speed:1.0, look:RL('bun', 0.96, 1.06, 1, '#a8a8ac', '#f4d88a', '#5a5050', { hunch:0.1, piece:['scarf', '#f4c83a'] }) },
  // batch 11: the night and the early shifts
  { id:'D58', name:'车站晚班值勤', home:'APT_S', speed:1.2, look:RL('cap', 1.0, 1.0, 1, '#2a2018', '#5a6a8a', '#2a3050', { capC:'#5a6a8a' }) },
  { id:'D59', name:'渡轮售票者', home:'APT_N', speed:1.2, look:RL('short', 0.98, 0.98, 0, '#5a3424', '#e8f0f4', '#3a4a5a', { sleeve:'#7ac0d8' }) },
  { id:'D60', name:'学校夜间值守', home:'H06', speed:1.15, look:RL('short', 1.0, 1.04, 4, '#141016', '#4a4a58', '#2a2a30', { piece:['bag', '#f4d24a'] }) },
  { id:'D61', name:'路灯维护者', home:'APT_S', speed:1.2, look:RL('cap', 1.0, 1.0, 2, '#1a1416', '#d8c88a', '#4a4a48', { capC:'#d8c88a', piece:['vest', '#e8d27a'] }) },
  { id:'D62', name:'港口晚班值守', home:'APT_N', speed:1.2, look:RL('cap', 1.02, 1.04, 3, '#141016', '#2a3a5a', '#2a2a30', { capC:'#2a3a5a' }) },
  { id:'D63', name:'夜间送餐者', home:'APT_S', speed:1.6, look:RL('cap', 1.0, 0.98, 1, '#2a2018', '#8a8a90', '#3a3a40', { capC:'#7a7a80', piece:['pack', '#f49a3a'] }) },
  { id:'D64', name:'公园早班维护', home:'APT_S', speed:1.2, look:RL('cap', 0.98, 1.0, 0, '#5a3424', '#a8d8a8', '#4a5a48', { capC:'#a8d8a8' }) },
  { id:'D65', name:'公寓保洁者', home:'APT_S', speed:1.15, look:RL('bun', 0.98, 1.0, 3, '#141016', '#a898a8', '#4a4048', { piece:['apron', '#8a7a8a'] }) },
  { id:'D66', name:'钟塔维护者', home:'H04', speed:1.2, look:RL('short', 1.02, 1.02, 2, '#2a1a14', '#6a7a8a', '#3a3a48', { piece:['bag', '#8a5a3a'] }) },
  { id:'D22', name:'便利店中班', home:'APT_S', speed:1.45, look:{ hair:'pony', h:0.98, w:0.96,
      fixed:{ skin:'#DFAC86', hair:'#2a1a14', shoes:'#e8e4ec', sole:'#e8e2ea' }, outfits:{ work:{ coat:'#f4f6fb', sleeve:'#3a6ab0', pants:'#3a4058', collar:'#3a6ab0' }, casual:{ coat:'#c8a8c8', sleeve:'#c8a8c8', pants:'#3a4058', collar:'#f2eef4' } } } },
];

/* ---------------------------------------------------------------------
   DAYS. Each entry: the time to BE there (world HH:MM), what to do there. Departures are worked back from the real path.
   act: home (hidden behind the door; K02/R06 into the room), shell (into a building with no inside), stand, sit, work, wander,
   event (a part in a scripted event), tram {from, to}, drive {to}, off (a visitor out of town). rain: what to do instead in rain.
   --------------------------------------------------------------------- */
let DAYS = null; function days(){ return {
  K01:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['13:00', { act:'sit', at:'PLAZA_N', hold:'phone', anim:'phone', rain:{ act:'stand', at:'ARCADE_COVER_W', hold:'phone', anim:'phone' } }],
        ['18:30', { act:'home', outfit:'home' }], ['20:00', { act:'sit', at:'B3_STOOP', anim:'idle', outfit:'home', rain:{ act:'home', outfit:'home' } }], ['22:00', { act:'home', outfit:'home' }] ],
  // her morning walk with the dog is the way to the plaza (at her pace it takes ~3 world hours: out at ~06:00)
  K02:[ ['00:00', { act:'home', outfit:'home', spot:'H01_ARMCHAIR' }],
        ['09:00', { act:'sit', at:'PLAZA_S', outfit:'casual', rain:{ act:'stand', at:'ARCADE_COVER_E' } }], ['09:15', { act:'event', ev:'E01', role:'feeder', at:'PLAZA_S', rain:{ act:'event', ev:'E01', role:'feeder', at:'ARCADE_COVER_E' } }],
        ['09:50', { act:'sit', at:'PLAZA_S', rain:{ act:'stand', at:'ARCADE_COVER_E' } }],
        ['14:30', { act:'home', outfit:'home', spot:'H01_ARMCHAIR' }], ['16:00', { act:'event', ev:'E06', role:'patient', at:'H01_CHAIR_W', outfit:'casual', rain:{ act:'event', ev:'E06', role:'patient', at:'H01_ARMCHAIR' } }],
        ['16:40', { act:'home', outfit:'home', spot:'H01_ARMCHAIR' }], ['17:30', { act:'wander', loop:'dogEvening', outfit:'evening', laps:1, rain:{ act:'home', spot:'H01_WINDOW' } }],
        ['18:40', { act:'home', outfit:'home', spot:'H01_ARMCHAIR' }] ],
  // the visitors (phase-1 timing, see the report): in by the pier at 9, the market, lunch by the harbour, then across town on foot to the
  // empty house (the morning tram from the quay goes round its sea loop first and would reach the station too late for 15:20), the last
  // tram of their day from the station, out at the quay's waiting hall
  K03:[ ['00:00', { act:'off' }], ['09:00', { act:'stand', at:'PIER', enterFrom:'FERRY_GANGWAY' }], ['09:20', { act:'stand', at:'MARKET', anim:'look' }],
        ['15:20', { act:'event', ev:'E05', role:'father', at:'EMPTY_FRONT' }],
        ['15:58', { act:'stand', at:'EMPTY_FRONT' }], ['22:40', { act:'leave', at:'FERRY_GANGWAY' }] ],   // (later since batch 5: the café door and the red mitten are on their way)
  K05:[ ['00:00', { act:'home', outfit:'home' }], ['02:15', { act:'event', ev:'E10', role:'nurse', at:'H06_CHAIR', outfit:'home' }], ['02:50', { act:'home', outfit:'home' }],
        ['08:30', { act:'shell', at:'CLINIC', outfit:'work' }], ['12:05', { act:'sit', at:'CLINIC_BENCH', hold:'water', rain:{ act:'shell', at:'CLINIC' } }], ['12:50', { act:'shell', at:'CLINIC' }],
        ['16:00', { act:'event', ev:'E06', role:'nurse', at:'H01_CHAIR_E', rain:{ act:'event', ev:'E06', role:'nurse', at:'H01_DOOR' } }], ['20:00', { act:'home', outfit:'home' }] ],
  K06:[ ['00:00', { act:'shell', at:'CAFE_IN', outfit:'home' }], ['06:30', { act:'work', at:'CAFE_COUNTER', outfit:'work', anim:'wipe' }], ['07:20', { act:'event', ev:'E04', role:'receiver', at:'CAFE_COUNTER' }],
        ['08:00', { act:'work', at:'CAFE_COUNTER', anim:'wipe' }], ['09:10', { act:'event', ev:'ECUP', role:'server', at:'CAFE_COUNTER' }], ['09:40', { act:'work', at:'CAFE_COUNTER', anim:'align' }],
        ['16:20', { act:'event', ev:'ECUP2', role:'server', at:'CAFE_COUNTER' }], ['16:50', { act:'work', at:'CAFE_COUNTER', anim:'wipe' }],
        ['18:30', { act:'shell', at:'CAFE_IN' }], ['18:50', { act:'event', ev:'E08', role:'feeder', at:'CAT_BOWL_STAND', via:'CAFE_BACK' }], ['19:25', { act:'shell', at:'CAFE_BACK', outfit:'casual' }] ],
  K07:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'sit', at:'K07_SEAT', hold:'notebook', anim:'read', outfit:'casual' }], ['13:00', { act:'sit', at:'K07_SEAT', hold:'notebook', anim:'draw' }],
        ['18:00', { act:'home', outfit:'home' }] ],
  K08:[ ['00:00', { act:'work', at:'LAUNDRY_TABLE', anim:'fold', outfit:'work' }], ['01:00', { act:'sit', at:'LAUNDRY_BENCH', anim:'idle' }], ['02:00', { act:'event', ev:'E09', role:'mender', at:'LAUNDRY_TABLE' }],
        ['02:40', { act:'work', at:'LAUNDRY_TABLE', anim:'fold' }], ['04:00', { act:'home', outfit:'home' }], ['16:30', { act:'stand', at:'GREENGROCER', anim:'look', outfit:'casual' }],
        ['18:00', { act:'home', outfit:'home' }], ['20:00', { act:'work', at:'LAUNDRY_MACH', anim:'load', outfit:'work' }], ['21:00', { act:'work', at:'LAUNDRY_TABLE', anim:'fold' }], ['23:00', { act:'sit', at:'LAUNDRY_BENCH', anim:'idle' }] ],
  R02:[ ['00:00', { act:'shell', at:'BAKERY_UP', outfit:'home' }], ['04:30', { act:'work', at:'BAKERY_COUNTER', outfit:'work', anim:'arrange' }], ['07:20', { act:'event', ev:'E04', role:'giver', at:'CAFE_FRONT', carry:'basket' }],
        ['09:20', { act:'work', at:'BAKERY_COUNTER', anim:'arrange' }], ['16:00', { act:'shell', at:'BAKERY_UP', outfit:'home' }] ],
  D22:[ ['00:00', { act:'shell', at:'APT_S', outfit:'casual' }], ['06:00', { act:'work', at:'BAKERY_TILL', anim:'look' }], ['09:30', { act:'shell', at:'APT_S' }],
        ['14:00', { act:'work', at:'STORE_COUNTER', anim:'look', outfit:'work' }], ['21:00', { act:'shell', at:'APT_S', outfit:'casual' }] ],
  R05:[ ['00:00', { act:'shell', at:'APT_N', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'casual', hold:'briefcase' }],
        ['17:20', { act:'tram', from:'station', to:'quay', wait:'STATION_WAIT2', hold:'briefcase' }], ['21:00', { act:'shell', at:'APT_N', outfit:'home' }] ],
  R06:[ ['00:00', { act:'home', outfit:'home', spot:'H01_DESK' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['15:00', { act:'event', ev:'EGLOVE', role:'child', at:'SCHOOL_GATE_OUT' }],
        ['15:25', { act:'stand', at:'SCHOOL_GATE_OUT', anim:'look' }], ['18:30', { act:'home', outfit:'home', spot:'H01_DESK' }] ],
  R13:[ ['00:00', { act:'home', outfit:'casual' }], ['09:00', { act:'shell', at:'CLINIC', outfit:'work' }], ['12:20', { act:'sit', at:'CLINIC_BENCH2', rain:{ act:'shell', at:'CLINIC' } }], ['13:00', { act:'shell', at:'CLINIC' }], ['18:40', { act:'home', outfit:'casual' }] ],
  R15:[ ['00:00', { act:'shell', at:'LAUNDRY_UP', outfit:'home' }], ['12:50', { act:'event', ev:'EGLOVE_PICK', role:'carrier', at:'LAUNDRY_TABLE', outfit:'work' }], ['15:00', { act:'event', ev:'EGLOVE', role:'carrier', at:'SCHOOL_GATE' }],
        ['16:30', { act:'work', at:'LAUNDRY_MACH2', anim:'wipe' }], ['19:00', { act:'work', at:'LAUNDRY_CHANGER', anim:'look' }], ['23:00', { act:'shell', at:'LAUNDRY_UP', outfit:'home' }] ],
  // batch 2. K10's 16:00 hand-over is moved to 14:30 (office → flowers → avenue corner is ~2 h + ~2 h on foot); R14 keeps the flowers at 17:00
  K09:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'work' }], ['12:30', { act:'sit', at:'PLAZA_S', hold:'phone_k09', anim:'phone', rain:{ act:'home' } }], ['14:00', { act:'home', outfit:'work' }],
        ['19:00', { act:'event', ev:'E07', role:'a', at:'E07_A', outfit:'date' }], ['20:20', { act:'home', outfit:'home' }] ],
  K10:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'work' }], ['12:10', { act:'sit', at:'OFFICE_STEP', rain:{ act:'shell', at:'OFFICE' } }], ['13:00', { act:'shell', at:'OFFICE' }],
        ['14:30', { act:'event', ev:'EFILE', role:'giver', at:'OFFICE_DOOR_A' }], ['17:00', { act:'event', ev:'EFLOWER', role:'buyer', at:'FLOWERS_PICK', outfit:'date' }],
        ['19:00', { act:'event', ev:'E07', role:'b', at:'E07_B' }], ['20:45', { act:'stand', at:'E07_AWAY', anim:'look' }],                 // away from her, along the avenue …
        ['21:15', { act:'event', ev:'E07B', role:'b', at:'E07_B' }], ['22:20', { act:'event', ev:'EVASE', role:'b', at:'H17_VASE' }], ['22:55', { act:'home', outfit:'home' }] ],   // … and back for the flowers
  R14:[ ['00:00', { act:'shell', at:'FLOWERS_UP', outfit:'home' }], ['08:30', { act:'work', at:'FLOWERS_STAND', outfit:'work', anim:'arrange' }], ['17:00', { act:'event', ev:'EFLOWER', role:'florist', at:'FLOWERS_STAND' }],
        ['17:30', { act:'work', at:'FLOWERS_STAND', anim:'arrange' }], ['18:00', { act:'shell', at:'FLOWERS_UP', outfit:'home' }] ],
  R25:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'work' }], ['12:30', { act:'stand', at:'OFFICE_DOOR_B', anim:'look' }], ['13:10', { act:'shell', at:'OFFICE' }],
        ['14:30', { act:'event', ev:'EFILE', role:'taker', at:'OFFICE_DOOR_B' }], ['14:55', { act:'shell', at:'OFFICE' }], ['17:00', { act:'home', outfit:'home' }] ],
  // batch 5: E13 (R01: two portions at the bakery, one for K01 on his bench), E17 (R19: oranges for grandma, biscuits back)
  R01:[ ['00:00', { act:'home', outfit:'home' }], ['10:30', { act:'home', outfit:'casual' }], ['12:00', { act:'event', ev:'E13A', role:'taker', at:'BAKERY_C' }],
        ['13:40', { act:'event', ev:'E13B', role:'giver', at:'PLAZA_N_C' }], ['15:30', { act:'shell', at:'OFFICE' }], ['17:30', { act:'home', outfit:'home' }] ],
  R19:[ ['00:00', { act:'home', outfit:'home' }], ['10:00', { act:'stand', at:'ARC_W_SHOP', anim:'look', outfit:'casual' }], ['12:00', { act:'home', outfit:'casual' }],
        ['16:50', { act:'event', ev:'E17', role:'giver', at:'H01_C' }], ['18:00', { act:'home', outfit:'home' }] ],
  R03:[ ['00:00', { act:'work', at:'STORE_COUNTER', anim:'look', outfit:'work' }], ['05:40', { act:'event', ev:'E11A', role:'clerk', at:'STORE_COUNTER2' }], ['06:00', { act:'work', at:'STORE_COUNTER', anim:'look' }],
        ['06:20', { act:'shell', at:'APT_S', outfit:'home' }], ['21:00', { act:'work', at:'STORE_COUNTER', anim:'look', outfit:'work' }] ],
  R04:[ ['00:00', { act:'shell', at:'APT_S', outfit:'home' }], ['06:05', { act:'work', at:'STORE_COUNTER2', anim:'look', outfit:'work' }], ['13:30', { act:'event', ev:'R04M', role:'clerk', at:'STORE_COUNTER2' }],
        ['14:00', { act:'event', ev:'R04H', role:'giver', at:'STORE_COUNTER2' }], ['15:00', { act:'shell', at:'APT_S', outfit:'home' }] ],
  R20:[ ['00:00', { act:'shell', at:'APT_S', outfit:'home' }], ['05:30', { act:'stand', at:'STORE_OUT', anim:'look', outfit:'work' }], ['06:05', { act:'event', ev:'E11B', role:'cleaner', at:'STORE_OUT' }],
        ['06:30', { act:'wander', loop:'clean', laps:1 }], ['10:20', { act:'event', ev:'E11C', role:'cleaner', at:'PLAZA_N_C' }], ['12:00', { act:'shell', at:'APT_S', outfit:'home' }] ],
  // batch 7 days (arrival anchors; the spec's, moved only where the walk could not make them — see the report)
  R07:[ ['00:00', { act:'shell', at:'APT_N', outfit:'home' }], ['06:40', { act:'wander', loop:'seaRunN', laps:1, outfit:'casual' }], ['07:40', { act:'event', ev:'R07HAT', role:'runner', at:'FISH_HELP' }],
        ['08:10', { act:'wander', loop:'seaRun', laps:1 }], ['09:40', { act:'shell', at:'APT_N', outfit:'home' }], ['17:00', { act:'wander', loop:'seaRun', laps:1, outfit:'casual', rain:{ act:'stand', at:'APT_N', anim:'look' } }], ['18:50', { act:'shell', at:'APT_N', outfit:'home' }] ],
  R08:[ ['00:00', { act:'home', outfit:'home' }], ['07:00', { act:'sit', at:'FISH_SEAT', anim:'idle', outfit:'casual' }], ['07:40', { act:'event', ev:'R07HAT', role:'angler', at:'FISH_SEAT' }],
        ['08:30', { act:'event', ev:'R08FISH', role:'angler', at:'FISH_SEAT' }], ['09:40', { act:'sit', at:'FISH_SEAT', anim:'idle' }], ['10:30', { act:'event', ev:'R22ROD', role:'owner', at:'FISH_SEAT' }],
        ['11:20', { act:'sit', at:'FISH_SEAT', anim:'idle' }], ['14:00', { act:'home', outfit:'home' }] ],
  R09:[ ['00:00', { act:'home', outfit:'home' }], ['21:40', { act:'event', ev:'R09BOWL', role:'p', at:'CAT_WATCH', outfit:'casual' }], ['23:00', { act:'home', outfit:'home' }] ],
  R10:[ ['00:00', { act:'shell', at:'APT_N', outfit:'home' }], ['08:00', { act:'work', at:'HARB_S', anim:'carryBox', outfit:'work' }], ['10:00', { act:'stand', at:'DELI_C', anim:'hold' }],
        ['14:30', { act:'event', ev:'E14', role:'rider', at:'BIKE_REPAIR_C' }], ['16:30', { act:'stand', at:'SCHOOL_GATE', anim:'hold' }], ['18:40', { act:'work', at:'HARB_S', anim:'carryBox' }], ['20:30', { act:'shell', at:'APT_N', outfit:'home' }] ],
  R11:[ ['00:00', { act:'home', outfit:'home' }], ['17:30', { act:'event', ev:'ESEA0', role:'p', at:'SEA_SEAT_A', outfit:'casual' }], ['17:50', { act:'event', ev:'ESEA', role:'waiter', at:'SEA_SEAT_A' }],
        ['18:15', { act:'sit', at:'SEA_SEAT_A', anim:'idle' }], ['19:30', { act:'home', outfit:'home' }] ],
  R23:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'work' }], ['17:50', { act:'event', ev:'ESEA', role:'arriver', at:'SEA_APPROACH', outfit:'casual' }],
        ['18:15', { act:'sit', at:'SEA_SEAT_B', anim:'idle' }], ['19:30', { act:'home', outfit:'home' }] ],
  R12:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'STATIONER_STAND', anim:'arrange', outfit:'work' }], ['14:00', { act:'event', ev:'R12CHALK', role:'p', at:'STATIONER_STAND' }],
        ['14:25', { act:'work', at:'STATIONER_STAND', anim:'arrange' }], ['18:30', { act:'home', outfit:'home' }] ],
  R16:[ ['00:00', { act:'shell', at:'CLOCKSHOP_UP', outfit:'home' }], ['09:00', { act:'work', at:'CLOCKSHOP_STAND', anim:'arrange', outfit:'work' }], ['10:30', { act:'event', ev:'E15A', role:'taker', at:'CLOCKSHOP_STAND' }],
        ['11:10', { act:'work', at:'CLOCKSHOP_STAND', anim:'mend' }], ['13:30', { act:'event', ev:'E15B', role:'p', at:'CLOCKSHOP_STAND' }], ['14:00', { act:'work', at:'CLOCKSHOP_STAND', anim:'arrange' }], ['18:00', { act:'shell', at:'CLOCKSHOP_UP', outfit:'home' }] ],
  R17:[ ['00:00', { act:'work', at:'BAR_STAND', anim:'wipe', outfit:'work' }], ['00:30', { act:'event', ev:'E16', role:'barkeep', at:'SKEWERS_C' }], ['01:00', { act:'work', at:'BAR_STAND', anim:'wipe' }],
        ['02:10', { act:'shell', at:'BAR_UP', outfit:'home' }], ['16:00', { act:'work', at:'BAR_STAND', anim:'carryBox', outfit:'work' }], ['18:00', { act:'work', at:'BAR_STAND', anim:'wipe' }] ],
  R26:[ ['00:00', { act:'work', at:'SKEWERS_STAND', anim:'wipe', outfit:'work' }], ['00:30', { act:'event', ev:'E16', role:'cook', at:'SKEWERS_STAND' }], ['01:00', { act:'work', at:'SKEWERS_STAND', anim:'wipe' }],
        ['02:00', { act:'shell', at:'SKEWERS_UP', outfit:'home' }], ['16:00', { act:'work', at:'SKEWERS_STAND', anim:'arrange', outfit:'work' }] ],
  R18:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['15:00', { act:'event', ev:'R18GATE', role:'teacher', at:'SCHOOL_STEPS' }],
        ['15:45', { act:'shell', at:'SCHOOL' }], ['17:30', { act:'home', outfit:'home' }] ],
  // the station's spare clock: from the station at eight to the clock shop by half past ten (the walk across town), back to the desk
  R21:[ ['00:00', { act:'shell', at:'APT_S', outfit:'home' }], ['06:00', { act:'work', at:'STATION_DESK', anim:'look', outfit:'work' }], ['10:30', { act:'event', ev:'E15A', role:'giver', at:'CLOCKSHOP_C' }],
        ['13:10', { act:'work', at:'STATION_DESK', anim:'look' }], ['15:00', { act:'shell', at:'APT_S', outfit:'home' }] ],
  R24:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'BIKE_REPAIR_STAND', anim:'crouch', outfit:'work' }], ['14:30', { act:'event', ev:'E14', role:'mender', at:'BIKE_REPAIR_STAND' }],
        ['15:10', { act:'work', at:'BIKE_REPAIR_STAND', anim:'crouch' }], ['18:30', { act:'home', outfit:'home' }] ],
  D27:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['15:05', { act:'event', ev:'D46P', role:'child', at:'SCHOOL_WAIT' }], ['16:20', { act:'home', outfit:'home' }] ],
  D46:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['15:05', { act:'event', ev:'D46P', role:'carer', at:'SCHOOL_WAIT2' }], ['16:20', { act:'home', outfit:'home' }] ],
  // batch 8 days (office hours 09–17 with each one's noon; the harbour from six; staggered home times)
  D01:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'work' }], ['12:20', { act:'event', ev:'D01P', role:'p', at:'OFFICE_COL' }], ['13:15', { act:'shell', at:'OFFICE' }], ['17:40', { act:'home', outfit:'home' }] ],
  D02:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'work' }], ['12:25', { act:'event', ev:'D02S', role:'p', at:'OFFICE_STEP_R' }], ['13:20', { act:'shell', at:'OFFICE' }], ['17:48', { act:'home', outfit:'home' }] ],
  D03:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'work' }], ['17:50', { act:'event', ev:'D03C', role:'p', at:'NORTH_CURB2' }], ['19:20', { act:'home', outfit:'home' }] ],
  D04:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'work' }], ['12:30', { act:'event', ev:'D04M', role:'p', at:'PLAZA_E' }], ['13:30', { act:'shell', at:'OFFICE' }], ['18:04', { act:'home', outfit:'home' }] ],
  D06:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'work' }], ['12:20', { act:'event', ev:'D06R', role:'p', at:'ARC_E' }], ['13:10', { act:'shell', at:'OFFICE' }], ['18:20', { act:'home', outfit:'home' }] ],
  D08:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'shell', at:'SCHOOL', outfit:'work' }], ['17:30', { act:'event', ev:'D08L', role:'p', at:'SCHOOL_LANE' }], ['18:30', { act:'home', outfit:'home' }] ],
  D09:[ ['00:00', { act:'home', outfit:'home' }], ['08:40', { act:'shell', at:'CLINIC', outfit:'work' }], ['12:10', { act:'event', ev:'D09E', role:'p', at:'CLINIC_EAVES' }], ['13:00', { act:'shell', at:'CLINIC' }], ['17:40', { act:'home', outfit:'home' }] ],
  D10:[ ['00:00', { act:'shell', at:'APT_N', outfit:'home' }], ['06:30', { act:'work', at:'CRATES_B', anim:'carryBox', outfit:'work' }], ['08:30', { act:'event', ev:'D10C', role:'p', at:'CRATES_B' }],
        ['09:10', { act:'work', at:'CRATES_B', anim:'carryBox' }], ['10:30', { act:'stand', at:'SHED_SHADE', anim:'idle' }], ['11:30', { act:'work', at:'CRATES_B', anim:'carryBox' }], ['15:00', { act:'shell', at:'APT_N', outfit:'home' }] ],
  D11:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'STATION_DESK2', anim:'look', outfit:'work' }], ['14:30', { act:'event', ev:'D11T', role:'p', at:'STATION_TREE' }],
        ['15:00', { act:'work', at:'STATION_DESK2', anim:'look' }], ['17:40', { act:'home', outfit:'home' }] ],
  D56:[ ['00:00', { act:'shell', at:'APT_N', outfit:'home' }], ['06:00', { act:'work', at:'CRATES_D', anim:'carryBox', outfit:'work' }], ['06:30', { act:'event', ev:'D56O', role:'p', at:'CRATES_D' }],
        ['07:15', { act:'work', at:'CRATES_D', anim:'carryBox' }], ['12:00', { act:'shell', at:'APT_N', outfit:'home' }] ],
  D57:[ ['00:00', { act:'shell', at:'APT_N', outfit:'home' }], ['06:10', { act:'work', at:'MARKET2', anim:'arrange', outfit:'work' }], ['11:00', { act:'event', ev:'D57M', role:'p', at:'MARKET2' }],
        ['11:40', { act:'stand', at:'MARKET_LUNCH', anim:'idle' }], ['12:40', { act:'shell', at:'APT_N', outfit:'home' }] ],
  // batch 9 days. Shops 09–18 (the greengrocer opens 10:30: the flowers first); each one's single act in its anchor
  D12:[ ['00:00', { act:'home', outfit:'home' }], ['07:40', { act:'event', ev:'D12F', role:'p', at:'FLOWERS_PICK', outfit:'work' }], ['10:30', { act:'work', at:'GREENS_STAND', anim:'arrange' }], ['18:30', { act:'home', outfit:'home' }] ],
  D13:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'GROCER_STAND', anim:'arrange', outfit:'work' }], ['18:00', { act:'event', ev:'D13N', role:'giver', at:'GROCER_STAND' }], ['19:00', { act:'home', outfit:'home' }] ],
  D14:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'DELI_STAND', anim:'arrange', outfit:'work' }], ['12:20', { act:'event', ev:'D14L', role:'giver', at:'DELI_STAND' }], ['13:00', { act:'work', at:'DELI_STAND', anim:'arrange' }],
        ['16:10', { act:'event', ev:'D31B', role:'taker', at:'DELI_STAND' }], ['17:15', { act:'work', at:'DELI_STAND', anim:'wipe' }], ['18:40', { act:'home', outfit:'home' }] ],
  D15:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'SWEETS_STAND', anim:'arrange', outfit:'work' }], ['15:30', { act:'event', ev:'D15S', role:'p', at:'SWEETS_STAND' }], ['16:45', { act:'work', at:'SWEETS_STAND', anim:'arrange' }], ['18:30', { act:'home', outfit:'home' }] ],
  D16:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'BOOKS_W_STAND', anim:'arrange', outfit:'work' }], ['12:10', { act:'event', ev:'D35R', role:'taker', at:'BOOKS_W_STAND' }], ['13:00', { act:'work', at:'BOOKS_W_STAND', anim:'arrange' }],
        ['14:30', { act:'event', ev:'D16X', role:'a', at:'ARC_MID_N' }], ['15:00', { act:'work', at:'BOOKS_W_STAND', anim:'arrange' }], ['18:20', { act:'home', outfit:'home' }] ],
  D17:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'BOOKS_S_STAND', anim:'arrange', outfit:'work' }], ['14:30', { act:'event', ev:'D16X', role:'b', at:'ARC_MID_S' }], ['15:00', { act:'work', at:'BOOKS_S_STAND', anim:'arrange' }], ['18:30', { act:'home', outfit:'home' }] ],
  D18:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'REPAIR_STAND', anim:'mend', outfit:'work' }], ['18:30', { act:'event', ev:'D18S', role:'giver', at:'REPAIR_STAND' }], ['19:30', { act:'home', outfit:'home' }] ],
  D19:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'BIKE_REPAIR_C', anim:'crouch', outfit:'work' }], ['17:30', { act:'event', ev:'D19W', role:'p', at:'BIKE_REPAIR_C' }], ['18:30', { act:'home', outfit:'home' }] ],
  D20:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'STATIONER_C', anim:'arrange', outfit:'work' }], ['13:50', { act:'event', ev:'D20K', role:'giver', at:'SCHOOL_GATE2' }], ['17:00', { act:'work', at:'STATIONER_C', anim:'arrange' }], ['18:40', { act:'home', outfit:'home' }] ],
  D21:[ ['00:00', { act:'work', at:'TAVERN_STAND', anim:'wipe', outfit:'work' }], ['02:00', { act:'shell', at:'APT_S', outfit:'home' }], ['16:00', { act:'work', at:'TAVERN_STAND', anim:'arrange', outfit:'work' }],
        ['17:40', { act:'event', ev:'D21C', role:'p', at:'TAVERN_STAND' }], ['18:20', { act:'event', ev:'D21W', role:'p', at:'ALLEY_MOUTH' }], ['18:50', { act:'work', at:'TAVERN_STAND', anim:'wipe' }] ],
  D05:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'shell', at:'OFFICE', outfit:'work' }], ['18:15', { act:'event', ev:'D13N', role:'taker', at:'GROCER_C' }], ['19:40', { act:'home', outfit:'home' }] ],
  D07:[ ['00:00', { act:'home', outfit:'home' }], ['08:20', { act:'shell', at:'SCHOOL', outfit:'work' }], ['13:50', { act:'event', ev:'D20K', role:'taker', at:'SCHOOL_GATE' }], ['15:00', { act:'event', ev:'D07B', role:'p', at:'SCHOOL_GATE2' }],
        ['15:45', { act:'shell', at:'SCHOOL' }], ['17:30', { act:'home', outfit:'home' }] ],
  D25:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['16:00', { act:'event', ev:'D15S', role:'child', at:'SWEETS_C' }], ['17:30', { act:'home', outfit:'home' }] ],
  D31:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['16:20', { act:'event', ev:'D31B', role:'giver', at:'DELI_C' }], ['18:00', { act:'home', outfit:'home' }] ],
  D35:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['12:10', { act:'event', ev:'D35R', role:'giver', at:'BOOKS_W_C' }], ['13:40', { act:'home', outfit:'home' }] ],
  D40:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['12:20', { act:'event', ev:'D14L', role:'taker', at:'DELI_C' }], ['13:40', { act:'home', outfit:'home' }] ],
  D42:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['18:40', { act:'event', ev:'D18S', role:'taker', at:'REPAIR_C' }], ['20:20', { act:'home', outfit:'home' }] ],
  // batch 10 days: school 08:30–15:00 and each child's own way home; one way out for those working at home; the retired keep near home
  D23:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['15:20', { act:'event', ev:'D23H', role:'p', at:'SCHOOL_PAVE' }], ['17:00', { act:'home', outfit:'home' }] ],
  D24:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['15:50', { act:'event', ev:'D24L', role:'p', at:'NORTH_CURB2' }], ['17:20', { act:'home', outfit:'home' }] ],
  D26:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['16:50', { act:'event', ev:'D26W', role:'p', at:'BIKE_REPAIR_C' }], ['19:00', { act:'home', outfit:'home' }] ],
  D28:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['15:30', { act:'event', ev:'D28D', role:'p', at:'SCHOOL_PAVE' }], ['17:00', { act:'home', outfit:'home' }] ],
  D29:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['16:20', { act:'event', ev:'D29P', role:'p', at:'ARC_PILLARS' }], ['18:20', { act:'home', outfit:'home' }] ],
  D30:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['16:30', { act:'event', ev:'D30C', role:'p', at:'CLOCKSHOP_C' }], ['18:00', { act:'home', outfit:'home' }] ],
  D32:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['15:10', { act:'event', ev:'D32S', role:'p', at:'STEPS_TOP' }], ['16:40', { act:'home', outfit:'home' }] ],
  D33:[ ['00:00', { act:'home', outfit:'home' }], ['08:30', { act:'shell', at:'SCHOOL', outfit:'casual' }], ['16:40', { act:'event', ev:'D33R', role:'giver', at:'BOOKS_S_C' }], ['18:30', { act:'home', outfit:'home' }] ],
  D34:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['12:40', { act:'event', ev:'D34L', role:'p', at:'CAFE_OUT' }], ['14:30', { act:'home', outfit:'home' }] ],
  D36:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['17:40', { act:'event', ev:'D36S', role:'p', at:'RES_S' }], ['18:30', { act:'home', outfit:'home' }] ],
  D37:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['15:40', { act:'event', ev:'D37C', role:'giver', at:'H05_C' }], ['17:30', { act:'home', outfit:'home' }] ],
  D38:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['17:30', { act:'event', ev:'D38C', role:'giver', at:'CAFE_FRONT' }], ['19:00', { act:'home', outfit:'home' }] ],
  D39:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['18:00', { act:'event', ev:'D39M', role:'p', at:'H17_STEP' }], ['18:40', { act:'home', outfit:'home' }] ],
  D41:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['15:00', { act:'event', ev:'D49X', role:'a', at:'H19_STEP' }], ['15:40', { act:'home', outfit:'casual' }],
        ['17:40', { act:'event', ev:'D41W', role:'p', at:'H19_C' }], ['18:30', { act:'home', outfit:'home' }] ],
  D43:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['12:30', { act:'event', ev:'D43P', role:'p', at:'ARC_PILLARS' }], ['14:30', { act:'home', outfit:'home' }] ],
  D44:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'home', outfit:'casual' }], ['18:50', { act:'event', ev:'D44B', role:'b', at:'RES_NW2' }], ['21:00', { act:'home', outfit:'home' }] ],
  D45:[ ['00:00', { act:'home', outfit:'home' }], ['10:20', { act:'event', ev:'D45B', role:'p', at:'GREENS_C', outfit:'casual' }], ['12:30', { act:'home', outfit:'home' }] ],
  D47:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'home', outfit:'casual' }], ['10:00', { act:'event', ev:'D47U', role:'p', at:'RES_S' }], ['11:00', { act:'home', outfit:'home' }] ],
  D48:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'home', outfit:'casual' }], ['10:30', { act:'event', ev:'D48F', role:'p', at:'WHARF_LOOK' }], ['13:30', { act:'home', outfit:'home' }] ],
  D49:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'home', outfit:'casual' }], ['15:00', { act:'event', ev:'D49X', role:'b', at:'H19_C' }], ['15:50', { act:'home', outfit:'home' }] ],
  D50:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'home', outfit:'casual' }], ['14:30', { act:'event', ev:'D50C', role:'a', at:'PARK_SEAT_A' }], ['16:30', { act:'home', outfit:'home' }] ],
  D51:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'home', outfit:'casual' }], ['14:38', { act:'event', ev:'D50C', role:'b', at:'PARK_SEAT_B' }], ['16:30', { act:'home', outfit:'home' }] ],
  D52:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'home', outfit:'casual' }], ['09:40', { act:'event', ev:'D52W', role:'p', at:'NORTH_CURB' }], ['10:40', { act:'home', outfit:'home' }] ],
  D53:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'home', outfit:'casual' }], ['17:00', { act:'event', ev:'D53S', role:'carer', at:'H21_SEAT_A' }], ['18:20', { act:'home', outfit:'home' }] ],
  D54:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'home', outfit:'casual' }], ['17:00', { act:'event', ev:'D53S', role:'sunny', at:'H21_SEAT_B' }], ['18:20', { act:'home', outfit:'home' }] ],
  D55:[ ['00:00', { act:'home', outfit:'home' }], ['08:00', { act:'home', outfit:'casual' }], ['17:40', { act:'event', ev:'D55P', role:'p', at:'H03_C' }], ['18:20', { act:'home', outfit:'home' }] ],
  // batch 11 days
  D58:[ ['00:00', { act:'work', at:'STATION_DESK', anim:'look', outfit:'work' }], ['00:30', { act:'shell', at:'APT_S', outfit:'home' }], ['14:00', { act:'event', ev:'D58S', role:'p', at:'STATION_CLOCK', outfit:'work' }],
        ['14:40', { act:'work', at:'STATION_DESK', anim:'look' }] ],
  D59:[ ['00:00', { act:'shell', at:'APT_N', outfit:'home' }], ['06:20', { act:'work', at:'FERRY_BOOTH', anim:'look', outfit:'work' }], ['14:00', { act:'event', ev:'D59R', role:'a', at:'FERRY_BOOTH' }],
        ['14:20', { act:'stand', at:'WHARF_LOOK', anim:'idle' }], ['15:00', { act:'work', at:'FERRY_BOOTH', anim:'look' }], ['17:00', { act:'shell', at:'APT_N', outfit:'home' }] ],
  D60:[ ['00:00', { act:'wander', loop:'nightSchool', laps:4, outfit:'work' }], ['05:40', { act:'home', outfit:'home' }], ['21:30', { act:'wander', loop:'nightSchool', laps:1, outfit:'work' }],
        ['22:30', { act:'event', ev:'D60N', role:'p', at:'SCHOOL_STEPS' }], ['23:00', { act:'wander', loop:'nightSchool', laps:3 }] ],
  D61:[ ['00:00', { act:'shell', at:'APT_S', outfit:'home' }], ['17:40', { act:'work', at:'PLAZA_NE', anim:'look', outfit:'work' }], ['18:30', { act:'event', ev:'D61L', role:'p', at:'PLAZA_NE' }],
        ['19:00', { act:'wander', loop:'lamps', laps:2 }], ['22:40', { act:'shell', at:'APT_S', outfit:'home' }] ],
  D62:[ ['00:00', { act:'wander', loop:'harbourNight', laps:6, outfit:'work' }], ['06:00', { act:'shell', at:'APT_N', outfit:'home' }], ['14:00', { act:'event', ev:'D59R', role:'b', at:'FERRY_BOOTH2', outfit:'work' }],
        ['14:20', { act:'work', at:'FERRY_BOOTH2', anim:'look' }], ['15:10', { act:'shell', at:'APT_N', outfit:'home' }], ['21:00', { act:'wander', loop:'harbourNight', laps:6, outfit:'work' }] ],
  D63:[ ['00:00', { act:'shell', at:'APT_S', outfit:'home' }], ['17:30', { act:'event', ev:'D63D', role:'taker', at:'DELI_C', outfit:'work' }], ['19:30', { act:'event', ev:'D63G', role:'p', at:'APT_N_DOOR' }], ['22:30', { act:'shell', at:'APT_S', outfit:'home' }] ],
  D64:[ ['00:00', { act:'shell', at:'APT_S', outfit:'home' }], ['05:00', { act:'wander', loop:'parkCheck', laps:1, outfit:'work' }], ['07:30', { act:'event', ev:'D64K', role:'p', at:'SCHOOL_PAVE' }],
        ['08:30', { act:'wander', loop:'parkCheck', laps:1 }], ['11:00', { act:'shell', at:'APT_S', outfit:'home' }] ],
  D65:[ ['00:00', { act:'shell', at:'APT_S', outfit:'home' }], ['07:00', { act:'event', ev:'D65A', role:'p', at:'APT_N_DOOR', outfit:'work' }], ['09:00', { act:'event', ev:'D65B', role:'p', at:'APT_S_DOOR' }], ['12:00', { act:'shell', at:'APT_S', outfit:'home' }] ],
  D66:[ ['00:00', { act:'home', outfit:'home' }], ['09:00', { act:'work', at:'TOWER_BASE', anim:'arrange', outfit:'work' }], ['10:30', { act:'event', ev:'D66U', role:'p', at:'TOWER_DOOR' }],
        ['11:00', { act:'work', at:'TOWER_BASE', anim:'arrange' }], ['17:00', { act:'home', outfit:'home' }] ],
  R22:[ ['00:00', { act:'shell', at:'APT_N', outfit:'casual' }], ['06:10', { act:'work', at:'HARBOUR_CRATES', anim:'carry', outfit:'work' }],
        ['12:30', { act:'shell', at:'APT_N', outfit:'casual' }] ],
}; }
// K04 lives the same day as her father: she follows him, with her own part in E05
function k04(){ DAYS.K04 = DAYS.K03.map(([t, e])=>[t, e.act === 'event' ? { ...e, role:'daughter', at:'EMPTY_KID', follow:'K03' } : e.act === 'tram' ? { ...e, wait:e.from === 'quay' ? 'QUAY_WAIT2' : 'STATION_WAIT3', follow:'K03' } : { ...e, follow:'K03' }]); }
spot('K07_SEAT', ...MV('cafe', -24.96, -3.32), MY('cafe', yawTo(1, 0)), { seat:true, top:0.47, exact:true }); PL.K07_SEAT.ap = reach(...MV('cafe', -24.96, -2.45)); PL.K07_SERVE = (()=>{ const [x, z] = reach(...MV('cafe', -23.9, -2.45)); return { x, z }; })();   // v6: was still in v5 metres (he sat on the grass at −25, −3); now at his window table in the café
// (he sits on the café's own chair at its west table — buildCafe's, facing east along the arcade)

/* ---------------------------------------------------------------------
   ANIMALS (index's models): the cat, grandma's dog, the pigeons
   --------------------------------------------------------------------- */
await Y();
const ANIMALS = [];
function animalBox(par, w, h, d, c, x, y, z, r = 0.03){ const m = new THREE.Mesh(rbox(w, h, d, r), matOf(c)); m.position.set(x, y + h/2, z); m.castShadow = true; par.add(m); return m; }
function makeCat(){ const g = new THREE.Group(), CC = '#e8964a', s = 0.78; g.scale.setScalar(s); g.userData.dyn = true; scene.add(g);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b2])=>animalBox(g, 0.09, 0.14, 0.09, CC, a*0.11, 0, b2*0.2)); animalBox(g, 0.34, 0.28, 0.62, CC, 0, 0.12, 0, 0.05);
  [-0.15, 0, 0.15].forEach(z=>animalBox(g, 0.36, 0.02, 0.08, '#b86a2f', 0, 0.39, z, 0.005));
  const head = new THREE.Group(); head.position.set(0, 0.3, 0.32); g.add(head); animalBox(head, 0.34, 0.3, 0.3, CC, 0, -0.15, 0, 0.06);
  [-1, 1].forEach(s2=>{ animalBox(head, 0.08, 0.1, 0.07, CC, s2*0.11, 0.15, -0.03, 0.01); animalBox(head, 0.05, 0.05, 0.02, '#2b2b2b', s2*0.08, -0.02, 0.155, 0.005); });
  const tail = new THREE.Group(); tail.position.set(0, 0.33, -0.3); g.add(tail); animalBox(tail, 0.08, 0.08, 0.5, CC, 0, -0.04, -0.25, 0.02);
  return { g, head, tail, s, fwdZ:true }; }
function makeDog(){ const g = new THREE.Group(); g.userData.dyn = true; scene.add(g);
  animalBox(g, 0.5, 0.24, 0.22, '#c8a070', 0, 0.16, 0, 0.04); const head = new THREE.Group(); head.position.set(0.3, 0.3, 0); g.add(head); animalBox(head, 0.22, 0.2, 0.18, '#c8a070', 0, 0, 0, 0.04); animalBox(head, 0.1, 0.06, 0.1, '#3a2a20', 0.12, 0.02, 0, 0.02);
  [-1, 1].forEach(s=>animalBox(head, 0.05, 0.1, 0.04, '#8a6040', -0.03, 0.18, s*0.06, 0.01)); animalBox(g, 0.18, 0.04, 0.24, '#d83a4a', 0.2, 0.36, 0, 0.01);
  const legs = [[-0.18, -0.07], [-0.18, 0.07], [0.18, -0.07], [0.18, 0.07]].map(([x, z])=>{ const l = new THREE.Group(); l.position.set(x, 0.17, z); g.add(l); animalBox(l, 0.06, 0.17, 0.06, '#b08a60', 0, -0.17, 0, 0.01); return l; });
  const tail = new THREE.Group(); tail.position.set(-0.25, 0.3, 0); g.add(tail); animalBox(tail, 0.18, 0.05, 0.05, '#c8a070', -0.09, 0, 0, 0.01);
  return { g, head, legs, tail }; }
const PIGEON_C = [['#ffffff', '#f4f0f4', '#ffffff', '#e8e4ec'], ['#8a8a98', '#6a6a78', '#5a8a7a', '#7a7a88'], ['#9a98a4', '#7a7884', '#6a5a8a', '#8a8894'], ['#7a7a86', '#5a5a66', '#4a7a6a', '#6a6a76'], ['#a8a4b0', '#888494', '#7a6a9a', '#9894a0'],
  ['#b8a898', '#8a7a6a', '#6a8a6a', '#a89888'], ['#6a6a74', '#4a4a54', '#7a5a8a', '#5a5a64'], ['#c8c4cc', '#9a96a0', '#5a7a9a', '#b0acb4']];   // A08–A10: a brownish one, a dark one, a pale one (each tellable apart)
function makePigeon(i){ const g = new THREE.Group(), Cc = PIGEON_C[i]; g.userData.dyn = true; scene.add(g);
  animalBox(g, 0.3, 0.18, 0.18, Cc[0], 0, 0.06, 0, 0.05); animalBox(g, 0.14, 0.06, 0.2, Cc[1], -0.18, 0.12, 0, 0.02);
  const head = new THREE.Group(); head.position.set(0.17, 0.22, 0); g.add(head); animalBox(head, 0.12, 0.12, 0.12, Cc[2], 0, -0.06, 0, 0.03); animalBox(head, 0.06, 0.03, 0.04, '#d9b07a', 0.08, -0.02, 0, 0.01);
  animalBox(g, 0.1, 0.06, 0.16, Cc[3], 0.12, 0.17, 0, 0.02); if (i) g.scale.setScalar(0.9 + i*0.04); else g.scale.setScalar(0.82);
  return { g, head }; }

/* ---------------------------------------------------------------------
   RUNTIME
   --------------------------------------------------------------------- */
let NOW = 0;                                                            // absolute world minutes
const nowMin = () => NOW;
const mod1440 = (m) => ((m % 1440) + 1440) % 1440;
const PEOPLE = [], BYID = {};
const P_OF = (id) => BYID[id];
const RAIN = { on:false, t:0 };
const covered = (x, z, h) => WX.coverAt(x, z) > h;
// the map's walker body (so doors, the tram, cars and the crowd all see these people) with this phase's extras
function makePerson(def){ const pp = buildPersonX({ id:def.id, ...def.look, outfit0:'casual' });
  const TC = C.TIMECFG || { walk:1 }; pp.freq *= TC.walk;          // the shared walking setting: the feet keep pace with the ground they cover
  const w = { pp, name:def.name, x:0, z:0, y:G, r:0.25, yaw:0, ride:null, inside:null, moving:false, speed:def.speed*TC.walk, dist:0, sit:null, plan:[], pi:0, path:null, pj:0, wait:0, stuck:0, stats:{ clip:0, replans:0 }, life:true };
  C.WALKERS.push(w);
  const P = { id:def.id, def, w, pp, plan:[], cur:-1, stage:'', t:0, act:null, actT:0, hold:{}, room:null, hidden:false, seated:null, umbK:0, lookAt:null, rainVariant:false, log:[], arrivals:[], stats:{ late:0, early:0 } };
  P.w.P = P; PEOPLE.push(P); BYID[def.id] = P; return P; }
// v6 (the small town): 46 of them — the core ten, the 26 residents with stories, and ten who make the town's corners (station, harbour, school run, deli)
const KEEP = new Set(['K01','K02','K03','K04','K05','K06','K07','K08','K09','K10', ...Array.from({ length:26 }, (_, i)=>'R' + String(i + 1).padStart(2, '0')), 'D22','D27','D46','D11','D57','D59','D60','D61','D66','D14']);
for (let i = CAST.length - 1; i >= 0; i--) if (!KEEP.has(CAST[i].id)) CAST.splice(i, 1);
{ let k = 0; for (const d of CAST){ makePerson(d); if (++k % 6 === 0) await Y(); } }   // (was CAST.forEach(makePerson): same order)
// the pair: a child walks by her father, the crowd lets them stand close
BYID.K04.w.pair = BYID.K03.w; BYID.K03.w.pair = BYID.K04.w;

// the items of phase 1 (their places at the start of a day; restored to that day's state on load)
makeItem('bread_delivery', 'basket', { ...PL.BAKERY_COUNTER, ...KV('bakery', 25.4, -7.95), y:G + 1.01, name:'bakery counter' });
makeItem('cup_k07', 'cup', { ...PL.CAFE_COUNTER_TOP, name:'cafe counter' });
makeItem('cat_bowl', 'bowl', { ...KV('cafe', -22.6, -14.3), y:G, hidden:true, name:'inside the café' });
makeItem('mitten_blue', 'glove', { ...PL.LOST_BOX, y:PL.LOST_BOX.y + 0.02, name:'lost box' });
makeItem('drawing', 'paper', { x:0, y:-50, z:0, hidden:true, name:'with the visitors' });
makeItem('blanket_h01', 'blanket', { ...PL.H01_ARMCHAIR_TOP, name:'armchair' }); ITEMS.blanket_h01.m.add(new THREE.Mesh(rbox(0.6, 0.06, 0.5, 0.03), matOf('#e8dcc8')));
makeItem('water_k05', 'water', { x:0, y:-50, z:0, hidden:true, name:'care bag' });
makeItem('food_k02', 'foodbag', { x:0, y:-50, z:0, hidden:true, name:"grandma's pocket" });
makeItem('phone_k01', 'phone', { x:0, y:-50, z:0, hidden:true, name:"K01's pocket" });
makeItem('notebook_k07', 'notebook', { x:0, y:-50, z:0, hidden:true, name:"K07's bag" });
makeItem('briefcase_r05', 'briefcase', { x:0, y:-50, z:0, hidden:true, name:'R05 home' });
makeItem('crate', 'crate', { ...PL.CRATE_PICK, name:'crate stack' });
makeItem('bouquet_k10', 'bouquet', { x:0, y:-50, z:0, hidden:true, name:'flower shop (not yet made up)' });
makeItem('folder_k10', 'folder', { x:0, y:-50, z:0, hidden:true, name:"K10's bag" });
makeItem('ring_k01', 'phone', { ...PN(0.55, -9.75), y:G + 0.005, name:'under the bench' }); ITEMS.ring_k01.m.scale.set(0.9, 0.35, 2.2); ITEMS.ring_k01.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#f4c83a'); });
makeItem('bread2', 'foodbag', { x:0, y:-50, z:0, hidden:true, name:'bakery' });
makeItem('oranges', 'bowl', { x:0, y:-50, z:0, hidden:true, name:"R19's bag" }); ITEMS.oranges.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#f4a03a'); });
makeItem('biscuits', 'notebook', { x:0, y:-50, z:0, hidden:true, name:"grandma's tin" }); ITEMS.biscuits.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#e8c890'); });
makeItem('mitten_red', 'glove', { ...KV('cafe', -21.6, -4.7), y:G + 3.25, name:'café eave' }); ITEMS.mitten_red.m.traverse(o=>{ if (o.isMesh && o.visible) o.material = matOf('#d83a4a'); });
makeItem('paper_sheet', 'paper', { ...KV('cafe', -31, -0.8), y:G + 0.02, name:'arcade (blown in)' });
makeItem('photo_k03', 'paper', { x:0, y:-50, z:0, hidden:true, name:"the father's pocket" }); ITEMS.photo_k03.m.scale.setScalar(0.55);
makeItem('file_d01', 'folder', { x:0, y:-50, z:0, hidden:true, name:"D01's arm" }); ITEMS.file_d01.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#8a5a3a'); });
makeItem('map_d04', 'paper', { x:0, y:-50, z:0, hidden:true, name:"D04's bag" });
// batch 9 things (one of each; a new one each day, like the other small things)
[['noodles_d05', 'foodbag', '#f4e0a0'], ['lunch_d40', 'foodbag', '#c8e0a8'], ['lunchbox_d31', 'notebook', '#e88a5a'], ['sweets_d25', 'foodbag', '#f4c8d8'], ['books_w', 'notebook', '#7a4a8a'], ['books_s', 'notebook', '#2a5a8a'],
 ['book_d35', 'notebook', '#3a6ad0'], ['screws_d42', 'water', '#8a8a9a'], ['chalk_d07', 'foodbag', '#f4f4f4'], ['flowerbox', 'crate', '#7a9a6a']].forEach(([id, kind, c])=>{ makeItem(id, kind, { x:0, y:-50, z:0, hidden:true, name:'not yet out' }); if (c) ITEMS[id].m.traverse(o=>{ if (o.isMesh) o.material = matOf(c); }); });
ITEMS.flowerbox.m.scale.setScalar(0.8); ITEMS.screws_d42.m.scale.set(1.4, 0.6, 1.4); ITEMS.chalk_d07.m.scale.setScalar(0.7);
[['supper_d63', 'foodbag', '#f49a3a'], ['leaf_d24', 'paper', '#d8a040'], ['book_d33', 'notebook', '#e8dcc8'], ['clothes_k08', 'blanket', '#c8a8d8'], ['cup_d38', 'cup', '#f4eef4'], ['pot_d41', 'bowl', '#c87a5a'], ['pot_d49', 'bowl', '#7aa0c8'],
 ['oldbook_k07', 'notebook', '#9a7a5a'], ['oldbook_d44', 'notebook', '#5a7a9a'], ['veg_d45', 'foodbag', '#7ab85a'], ['plate_r19', 'bowl', '#f4eee0']].forEach(([id, kind, c])=>{ makeItem(id, kind, { x:0, y:-50, z:0, hidden:true, name:'not yet out' }); ITEMS[id].m.traverse(o=>{ if (o.isMesh) o.material = matOf(c); }); });
ITEMS.leaf_d24.m.scale.setScalar(0.5); ITEMS.clothes_k08.m.add(new THREE.Mesh(rbox(0.4, 0.1, 0.3, 0.03), matOf('#c8a8d8')));
{ const g = new THREE.Group(); const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.006, 1.1), matOf('#e8e4ec')); base.position.y = 0.003; g.add(base);   // the chalk drawing: squares in five colours
  ['#f48ab0', '#7ab8f4', '#f4d24a', '#8ad8a8', '#c8a8f2'].forEach((cc, i)=>{ const q = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.008, 0.28), matOf(cc)); q.position.set(-0.32 + (i % 3)*0.32, 0.007, -0.18 + Math.floor(i/3)*0.36); g.add(q); });
  g.userData.dyn = true; g.visible = false; scene.add(g); const it = { id:'chalk_d28', kind:'chalkdraw', m:g, state:'atPlace', place:{ name:'not drawn' }, holder:null, log:[] }; ITEMS.chalk_d28 = it; }
makeItem('hat_r08', 'bowl', { x:0, y:-50, z:0, hidden:true, name:"on R08's head" }); ITEMS.hat_r08.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#4a6a4a'); });
makeItem('fish', 'phone', { x:0, y:-50, z:0, hidden:true, name:"R08's bucket" }); ITEMS.fish.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#c8d8e0'); }); ITEMS.fish.m.scale.set(2.2, 0.6, 2.4);
makeItem('rod_r08', 'briefcase', { x:0, y:-50, z:0, hidden:true, name:"R08's rod" }); ITEMS.rod_r08.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#5a4a3a'); }); ITEMS.rod_r08.m.scale.set(0.12, 5.0, 0.4);
makeItem('cat_water', 'bowl', { x:0, y:-50, z:0, hidden:true, name:"R09's dish" }); ITEMS.cat_water.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#a8d8f0'); }); ITEMS.cat_water.m.scale.setScalar(0.8);
makeItem('tea_r11', 'cup', { x:0, y:-50, z:0, hidden:true, name:"R23's bag" });
makeItem('chalk_bag', 'foodbag', { x:0, y:-50, z:0, hidden:true, name:'the stationer' }); ITEMS.chalk_bag.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#f4f4f4'); }); ITEMS.chalk_bag.m.scale.setScalar(0.7);
makeItem('spare_clock', 'crate', { x:0, y:-50, z:0, hidden:true, name:'the station' }); ITEMS.spare_clock.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#c8a060'); }); ITEMS.spare_clock.m.scale.set(0.6, 0.8, 0.4);
makeItem('water_r26', 'water', { x:0, y:-50, z:0, hidden:true, name:'the bar' });
makeItem('food_r17', 'foodbag', { x:0, y:-50, z:0, hidden:true, name:'the skewer stall' }); ITEMS.food_r17.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#c87a4a'); });
makeItem('drink_r20', 'cup', { x:0, y:-50, z:0, hidden:true, name:'the store' });
makeItem('meal_r03', 'foodbag', { x:0, y:-50, z:0, hidden:true, name:'the store' });
makeItem('till_key', 'phone', { x:0, y:-50, z:0, hidden:true, name:"R04's pocket" }); ITEMS.till_key.m.traverse(o=>{ if (o.isMesh) o.material = matOf('#e8c84a'); }); ITEMS.till_key.m.scale.setScalar(0.8);
makeItem('phone_k09', 'phone', { x:0, y:-50, z:0, hidden:true, name:"K09's pocket" });
const POCKET = { phone:'phone_k01', notebook:'notebook_k07', water:'water_k05', briefcase:'briefcase_r05' };

/* ---------- compile the days: places, path lengths, departures ---------- */
const placeOf = (P, e) => { if (!e) return null; if (e.act === 'drive') return e.to === 'CARPARK' ? DRIVE.carStand : { x:69.9, z:-38.0, name:'harbour car' }; if (e.act === 'tram'){ const pl = C.PLATFORMS.find(p=>p.id === e.to); return { x:(pl.x0 + pl.x1)/2 + (pl.alongZ ? 0 : 3), z:(pl.z0 + pl.z1)/2 + (pl.alongZ ? 4 : 0.2), name:e.to + ' platform' }; } const k = e.at || (e.act === 'home' ? P.def.home : e.act === 'off' ? 'PIER' : null); return k ? PL[k] || (k === 'OFF' ? PL.PIER : null) : (e.act === 'wander' ? { x:LOOPS[e.loop][0][0], z:LOOPS[e.loop][0][1] } : null); };
const outsideOf = (pl) => pl ? (pl.room ? PL[pl.room] : pl.door ? { x:pl.door.front[0], z:pl.door.front[1] } : pl) : null;   // where it is reached from in the street
const pathLen = (a, b) => { if (!a || !b) return 0; const p = WORLD.path(a.x, a.z, b.x, b.z); if (!p){ log('NO PATH', a.name || '', '→', b.name || '', a.x.toFixed(1), a.z.toFixed(1), b.x.toFixed(1), b.z.toFixed(1)); return Math.hypot(a.x - b.x, a.z - b.z)*1.6; }
  let L = 0; for (let i=1;i<p.length;i++) L += Math.hypot(p[i].x - p[i-1].x, p[i].z - p[i-1].z); return L; };
const realToMin = (sec) => sec/STEP_H*60;
const TRAM_EST = { wait:30, ride:{ 'quay>station':88, 'station>quay':52, 'station>park':22, 'park>station':30 } };   // real seconds, measured on the map's tram (report): a round ~2.6 min
const DRIVE = {};                                                                                                     // routes, filled below
await Y();
const COMPILED = {};
function compile(){ PEOPLE.forEach(P=>{ const days = DAYS[P.id] || []; const out = days.map(([t, e])=>({ t:hm(t), e }));
    out.forEach((it, i)=>{ const prev = out[(i - 1 + out.length) % out.length], e = it.e, a = e.via ? PL[e.via] : (outsideOf(placeOf(P, prev.e)) || PL.PIER);
      let sec = 0; const sp = P.def.speed;
      if (e.act === 'tram'){ const w0 = PL[e.wait]; sec = pathLen(a, w0)/sp + TRAM_EST.wait + (TRAM_EST.ride[e.from + '>' + e.to] || 60); }
      else if (e.act === 'drive'){ const carAt = e.to === 'CARPARK' ? { x:69.9, z:-38.0 } : DRIVE.carStand; sec = 10 + (DRIVE[e.to] ? DRIVE[e.to].L/6.8 : 60) + pathLen(a, carAt)/sp; }
      else if (e.act === 'off') sec = 0;
      else if (e.enterFrom){ const b = outsideOf(placeOf(P, e)); sec = pathLen(PL[e.enterFrom] || PL.PIER, b)/sp; }   // (v6: off the ferry, down the pier)
      else { const b = outsideOf(placeOf(P, e)); sec = (prev.e.act === 'tram' ? 0 : pathLen(a, b)/sp) + (e.via ? 6 : 0); }
      it.travelSec = sec; it.dep = it.t - Math.ceil(realToMin(sec) + 6); });
    // never leave before the last part is over: an event keeps its people to the end of its window; anything else stays 5 minutes
    out.forEach((it, i)=>{ if (!i) return; const prev = out[i - 1], stay = prev.e.act === 'event' && EVENTS[prev.e.ev] ? hm(EVENTS[prev.e.ev].win[1]) - prev.t : 5; if (it.dep < prev.t + stay){ it.lateBy = prev.t + stay - it.dep; it.dep = prev.t + stay; } if (it.dep <= prev.dep) it.dep = prev.dep + 1; });   // departures strictly in order (a tie used to hide the later part)
    // the first entry starts at 00:00 — a departure before midnight is kept as negative minutes
    P.plan = out; COMPILED[P.id] = out.map(it=>({ t:it.t, dep:it.dep, act:it.e.act, at:it.e.at || '', travelMin:+realToMin(it.travelSec).toFixed(0) })); }); }

/* ---------- the plan: which entry is active at a minute ---------- */
function activeIndex(P, m){ const d = mod1440(m), plan = P.plan; let best = -1, bestDep = -1e9;
  // the entry whose departure is the latest one not after now (departures may be before midnight)
  for (let i=0;i<plan.length;i++){ let dep = plan[i].dep; if (dep > d) dep -= 1440; if (dep > bestDep){ bestDep = dep; best = i; } } return best; }

/* ---------- moving: paths, doors, rooms ---------- */
function planTo(P, x, z){ const w = P.w; if ((P.noPathT || 0) > simT){ w.path = [{ x:w.x, z:w.z }, { x, z }]; w.pj = 1; return false; }
  let p = WORLD.path(w.x, w.z, x, z);
  // standing on a cell the grid will not start from (pushed into a corner by others): start from free ground close by
  // … and the grid may start us from a cell on the far side of a thin wall: the first leg must really be walkable
  const segClear = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az); for (let t = 0.15; t < L; t += 0.15){ const qx = ax + (bx - ax)*t/L, qz = az + (bz - az)*t/L; if (!WORLD.freeAt(qx, qz, 0.2, WORLD.floorAt(qx, qz))) return false; } return true; };
  if (p && p.length > 1 && !segClear(w.x, w.z, p[1].x, p[1].z)) p = null;
  if (!p){ outer: for (const r of [0.35, 0.7, 1.1, 1.6]) for (let a = 0; a < 8; a++){ const sx = w.x + Math.cos(a*Math.PI/4)*r, sz = w.z + Math.sin(a*Math.PI/4)*r;
      if (!WORLD.freeAt(sx, sz, 0.25, WORLD.floorAt(sx, sz)) || !segClear(w.x, w.z, sx, sz)) continue; const q = WORLD.path(sx, sz, x, z); if (q && (q.length < 2 || segClear(sx, sz, q[1].x, q[1].z))){ p = [{ x:w.x, z:w.z }, { x:sx, z:sz }, ...q.slice(1)]; break outer; } } }
  w.path = p; w.pj = 1; w.stats.replans++; if (!p){ log(P.id, 'no path to', x.toFixed(1), z.toFixed(1)); P.noPathT = simT + 1.5; w.path = [{ x:w.x, z:w.z }, { x, z }]; } return !!p; }
function follow(P, dt, sp){ const w = P.w, Pth = w.path; if (!Pth || w.pj >= Pth.length) return true;
  let q = Pth[w.pj];
  // round 2: each person keeps to their own lane (a fixed offset to their right of the route, 0.15–0.55 m) on the open stretches,
  // so people on one route do not walk on one line. Not at the last point, a door, or where the offset spot is not free.
  if (w.pj < Pth.length - 1 && !q.door && w.pj > 0){ const pq = Pth[w.pj - 1], ex = q.x - pq.x, ez = q.z - pq.z, el = Math.hypot(ex, ez);
    if (el > 0.4){ const lane = P.lane ?? (P.lane = 0.15 + ((P.id.charCodeAt(1)*7 + P.id.charCodeAt(2)*13) % 9)*0.05), lx = q.x - ez/el*lane, lz = q.z + ex/el*lane;
      if (WORLD.freeAt(lx, lz, 0.28, WORLD.floorAt(lx, lz))) q = { x:lx, z:lz }; } }
  const dx = q.x - w.x, dz = q.z - w.z, d = Math.hypot(dx, dz);
  const dr = Pth[w.pj].door || WORLD.doorOnLine(w.x, w.z, q.x, q.z);
  if (dr && !dr.sealed && dr.open < 0.85){ dr.target = 1; dr.lastUse = C.SIM.steps; if (Math.hypot(w.x - dr.cx, w.z - dr.cz) < 1.2){ w.moving = false; return false; } }
  if (dr) dr.lastUse = C.SIM.steps;
  if (d < 0.3){ w.pj++; return w.pj >= Pth.length; }
  const st = (dr || !C.steer) ? [dx/d, dz/d, 1] : C.steer(w, dx/d, dz/d, dt), s = Math.min(d, (sp || w.speed)*dt*st[2]), ox = w.x, oz = w.z; w.yaw = Math.atan2(-st[1], st[0]);
  C.stepWalker(w, st[0]*s, st[1]*s, dt); const moved = Math.hypot(w.x - ox, w.z - oz); w.moving = moved > 1e-4; w.dist += moved;
  if (moved < s*0.2){ w.stuck += dt; if (w.stuck > 2.5){ w.stuck = 0; w.stuckN = (w.stuckN || 0) + 1; const last = Pth[Pth.length - 1]; planTo(P, last.x, last.z);
      // stalled again on the same line (someone sitting in the way, a narrow gap): a step to the free side first, then on
      if (w.stuckN >= 2 && w.path){ const ux = -dz/d, uz = dx/d; for (const sgn of [1, -1]) for (const r of [0.9, 1.5]){ const sx = w.x + ux*r*sgn, sz = w.z + uz*r*sgn;
          if (WORLD.freeAt(sx, sz, 0.3, WORLD.floorAt(sx, sz))){ w.path.splice(w.pj, 0, { x:sx, z:sz }); w.stuckN = 0; log(P.id, 'side-step at', w.x.toFixed(1), w.z.toFixed(1)); return false; } } } } }
  else { w.stuck = 0; if (moved > s*0.6) w.stuckN = 0; }
  // no progress towards the next point for 3 s although the feet move (pushed back and forth by someone in the way): step aside
  if (!w.prog || w.prog.pj !== w.pj){ w.prog = { pj:w.pj, d, t:0 }; } else { w.prog.t += dt; if (d < w.prog.d - 0.3){ w.prog.d = d; w.prog.t = 0; }
    else if (w.prog.t > 3){ w.prog.t = 0; const ux = -dz/d, uz = dx/d; let done = false;
      // the same spot again and again: a step aside does not get round it — plan afresh from here (the first leg checked)
      if (d < 0.7 && w.pj < Pth.length - 1){ w.pj++; return false; }                 // a point that cannot quite be reached (a post, a kerb edge): on to the next one
      if (w.ssAt && Math.hypot(w.ssAt[0] - w.x, w.ssAt[1] - w.z) < 1.2) w.ssN = (w.ssN || 0) + 1; else w.ssN = 1; w.ssAt = [w.x, w.z];
      if (w.ssN >= 3){ w.ssN = 0; P.noPathT = 0; const last = Pth[Pth.length - 1]; planTo(P, last.x, last.z); log(P.id, 'replanned (stuck) at', w.x.toFixed(1), w.z.toFixed(1)); return false; }
      for (const sgn of [1, -1]) for (const r of [0.9, 1.5]){ if (done) break; const sx = w.x + ux*r*sgn, sz = w.z + uz*r*sgn;
        if (WORLD.freeAt(sx, sz, 0.3, WORLD.floorAt(sx, sz))){ w.path.splice(w.pj, 0, { x:sx, z:sz }); done = true; log(P.id, 'side-step (no progress) at', w.x.toFixed(1), w.z.toFixed(1)); } } } }
  return false; }
// go to (x, z) in the street; true once there
function goTo(P, x, z, dt){ const w = P.w, ox0 = x, oz0 = z; if (P.prog && P.prog.gx === x && P.prog.gz === z){ if (P.prog.done){ w.moving = false; return true; } if (P.prog.alt){ x = P.prog.alt[0]; z = P.prog.alt[1]; } }   // (round 2: a taken spot's neighbour)
  if (!P.goal || Math.hypot(P.goal[0] - x, P.goal[1] - z) > 0.05){ P.goal = [x, z]; planTo(P, x, z); }
  if (Math.hypot(w.x - x, w.z - z) < 0.35){ w.moving = false; return true; }
  if (!w.path) planTo(P, x, z); const end = follow(P, dt), dd = Math.hypot(w.x - x, w.z - z);
  // round 2: progress watch. follow() only notices a stall when the steps get very short; slowed by the walking rules, someone could rock
  // back and forth on the spot for hours (R10 at the deli). No 0.15 m of real progress in 2 s: side-step, then a new route, then a free
  // spot next to the goal (it is probably taken); after that the goal counts as reached, so the day goes on.
  const G0 = P.prog || (P.prog = { x:w.x, z:w.z, t:0, n:0, gx:x, gz:z });
  if (G0.gx !== ox0 || G0.gz !== oz0){ G0.gx = ox0; G0.gz = oz0; G0.alt = null; G0.done = false; G0.n = 0; G0.t = 0; G0.x = w.x; G0.z = w.z; }
  G0.t += dt; if (Math.hypot(w.x - G0.x, w.z - G0.z) > 0.15){ G0.x = w.x; G0.z = w.z; G0.t = 0; }
  else if (G0.t > 1.3){ G0.t = 0; G0.n++; G0.x = w.x; G0.z = w.z;
    if (G0.n === 1){ const a = Math.atan2(z - w.z, x - w.x) + Math.PI/2*((P.id.charCodeAt(1) & 1) ? 1 : -1); for (const r of [0.8, 1.3]){ const sx = w.x + Math.cos(a)*r, sz = w.z + Math.sin(a)*r; if (WORLD.freeAt(sx, sz, 0.3, WORLD.floorAt(sx, sz))){ if (w.path) w.path.splice(w.pj, 0, { x:sx, z:sz }); break; } } }
    else if (G0.n === 2) planTo(P, x, z);
    else if (G0.n === 3){ let t = null; for (const [ax, az] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]){ const cx = ox0 + ax, cz = oz0 + az;
        if (WORLD.freeAt(cx, cz, 0.3, WORLD.floorAt(cx, cz)) && !C.WALKERS.some(o=>o !== w && !o.inside && Math.hypot(o.x - cx, o.z - cz) < 0.9)){ t = [cx, cz]; break; } } t = t || reach(...free(ox0, oz0)); G0.alt = [t[0], t[1]]; P.goal = [t[0], t[1]]; planTo(P, t[0], t[1]); log(P.id, 'goal taken, beside it', x.toFixed(1), z.toFixed(1)); }
    else { w.moving = false; log(P.id, 'gave up walking to', x.toFixed(1), z.toFixed(1)); G0.done = true; return true; } }
  // the grid's path ends a little short of the spot: the last stretch straight to it (once), if it is open ground
  if (end && dd >= 0.6 && dd < 2.5 && w.path && !w.path.tail){ w.path.push({ x, z }); w.path.tail = true; }
  return end && dd < 0.6; }
function hide(P, why){ P.hiddenAt = why; P.hidden = true; P.w.hidden = true; P.w.inside = P.w.inside || { front:[P.w.x, P.w.z], nx:0, nz:1, cx:P.w.x, cz:P.w.z, shell:why }; P.pp.g.visible = false; }
function unhide(P, x, z, yaw){ P.hidden = false; P.w.hidden = false; P.w.inside = null; P.w.x = x; P.w.z = z; P.w.y = WORLD.floorAt(x, z); if (yaw != null) P.w.yaw = yaw; P.pp.g.visible = true; P.pp.g.rotation.y = P.w.yaw; }
function intoRoom(P, room){ P.room = room; P.hidden = false; P.w.hidden = true; P.w.inside = P.w.inside || { front:[0, 0], nx:0, nz:1, cx:0, cz:0, room }; const d = PL.H01_DOOR; P.rx = d.x; P.rz = d.z; P.ryaw = d.yaw + Math.PI; P.pp.g.visible = true; }
function outOfRoom(P){ P.room = null; const d = PL.H01.door; hide(P, P.def.home || 'H01'); P.exit = { d, k:0 }; d.target = 1; d.lastUse = C.SIM.steps; }
/* v6 fix (2026-12-16): coming out is no longer a pop. The door opens first (the person still inside); then they appear in the dark
   doorway, a step behind the door's plane, and walk out to its front; the door shuts behind them by itself. A shell (no door):
   they appear a little way back inside the threshold and step out. personTick runs this before anything else. */
function exitTick(P, dt){ const X = P.exit, w = P.w; w.held = true; if (X.delay > 0){ X.delay -= dt; return false; }
  if (X.d){ const d = X.d; d.target = 1; d.lastUse = C.SIM.steps;
    if (!X.k){ if (d.open < 0.8){ X.wait = (X.wait || 0) + dt; if (X.wait < 4) return false; }
      unhide(P, d.cx - d.nx*0.3, d.cz - d.nz*0.3, yawTo(d.nx, d.nz)); w.y = WORLD.floorAt(d.front[0], d.front[1]); X.k = 1; X.to = [d.front[0] - d.nx*0.15, d.front[1] - d.nz*0.15]; } }
  else if (!X.k){ const pl = X.shell, ix = Math.cos(pl.yaw), iz = -Math.sin(pl.yaw);
    unhide(P, pl.x + ix*0.45, pl.z + iz*0.45, pl.yaw + Math.PI); w.y = WORLD.floorAt(pl.x, pl.z); X.k = 1; X.to = [pl.x - ix*0.2, pl.z - iz*0.2]; }
  const dx = X.to[0] - w.x, dz = X.to[1] - w.z, L = Math.hypot(dx, dz);
  if (L < 0.04 || (X.t = (X.t || 0) + dt) > 3){ P.exit = null; w.moving = false; return true; }
  const s = Math.min(L, w.speed*0.85*dt); w.x += dx/L*s; w.z += dz/L*s; w.yaw = Math.atan2(-dz, dx); w.moving = true; return false; }
// stepping in / out through a real house door (opened, walked through) — or a shell's threshold
function enterHome(P, pl, dt){ const w = P.w;
  if (pl.door){ const d = pl.door; if (!goTo(P, d.front[0], d.front[1], dt)) return false; d.target = 1; d.lastUse = C.SIM.steps; w.yaw = yawTo(-d.nx, -d.nz); if (d.open < 0.8) return false;
    P.t += dt; if (P.t < 0.6) { w.moving = true; C.stepWalker(w, -d.nx*w.speed*dt*0.6, -d.nz*w.speed*dt*0.6, dt); return false; } P.t = 0; d.target = 0;
    if (P.def.room && d === PL.H01.door) { w.x = d.cx; w.z = d.cz; intoRoom(P, P.def.room); } else hide(P, pl.name || 'home'); return true; }
  if (!goTo(P, pl.x, pl.z, dt)) return false; w.yaw = pl.yaw; P.t += dt; if (P.t < 0.5) return false; P.t = 0; hide(P, pl.name); return true; }
function leaveHome(P, pl){ if (P.room){ return 'room'; } if (P.exit) return 'exit';
  if (pl && pl.door){ const d = pl.door; P.exit = { d, k:0 }; d.target = 1; d.lastUse = C.SIM.steps; return 'exit'; }
  if (pl && pl.x != null){ P.exit = { shell:pl, k:0 }; return 'exit'; } return 'out'; }
// walking inside the room (no world collision there; the room's walls)
function roomGo(P, x, z, dt){ const dx = x - P.rx, dz = z - P.rz, d = Math.hypot(dx, dz); if (d < 0.12){ P.pp.walking = false; return true; }
  const s = Math.min(d, 0.8*dt); P.rx += dx/d*s; P.rz += dz/d*s; P.ryaw = Math.atan2(-dz, dx); P.pp.walking = true; return false; }

/* ---------- items in hand during an activity ---------- */
function takeOut(P, key){ const id = POCKET[key] || key, it = ITEMS[id]; if (!it) return; if (it.holder === P.id && it.m.visible) return; holdItem(it, P, 1, it.kind === 'notebook' ? { rx:Math.PI/2, y:-0.04 } : it.kind === 'briefcase' ? {} : {}); P.hold[key] = it; }
function putAway(P, key){ const it = P.hold[key]; if (!it) return; if (it.holder === P.id && POCKET[key]) placeItem(it, { x:0, y:-50, z:0, hidden:true, name:P.id + ' pocket' }); delete P.hold[key]; }

/* ---------- the action layer: what the arms, head and torso do on top of the walk ---------- */
// targets: [arm L, fore L, arm R, fore R, lean, nod, headYaw]; a name → a function of time
const ACTS = {
  idle:(t, P)=>[0.05, 0.25, 0.05, 0.25, 0, 0.04*Math.sin(t*0.4 + P.pp.seed), 0.25*Math.sin(t*0.13 + P.pp.seed)],
  look:(t, P)=>[0.05, 0.2, 0.05, 0.2, 0, -0.05, 0.5*Math.sin(t*0.21 + P.pp.seed)],
  phone:(t, P)=>[0.1, 0.3, 0.55, 2.05, -0.06, -0.42 + 0.03*Math.sin(t*0.7), 0],
  phoneDown:(t)=>[0.1, 0.3, 0.2, 0.9, 0, 0.0, 0.15*Math.sin(t*0.2)],
  read:(t)=>[0.45, 1.25, 0.45, 1.25, -0.12, -0.5, 0],
  draw:(t)=>[0.45, 1.25, 0.5 + 0.06*Math.sin(t*7), 1.25 + 0.15*Math.sin(t*5.3), -0.12, (Math.floor(t/7) % 3 === 2) ? 0.0 : -0.5, (Math.floor(t/7) % 3 === 2) ? 0.6 : 0],
  wipe:(t)=>[0.05, 0.3, 0.75 + 0.12*Math.sin(t*4), 0.5 + 0.2*Math.cos(t*4), -0.2, -0.35, 0],
  align:(t)=>[0.6, 0.5, 0.7, 0.45 + 0.1*Math.sin(t*1.5), -0.22, -0.45, 0.2*Math.sin(t*0.5)],
  arrange:(t)=>[0.1, 0.3, 1.1 + 0.25*Math.sin(t*1.1), 0.4, -0.05, -0.1, 0.4*Math.sin(t*0.3)],
  fold:(t)=>[0.75 + 0.18*Math.sin(t*2.4), 0.7, 0.75 + 0.18*Math.sin(t*2.4 + Math.PI), 0.7, -0.3, -0.45, 0],
  load:(t)=>[0.9 + 0.2*Math.sin(t*1.6), 0.4, 0.9 + 0.2*Math.sin(t*1.6), 0.4, -0.45, -0.35, 0],
  mend:(t)=>[0.5, 1.1 + 0.25*Math.sin(t*3.1), 0.5, 1.1 + 0.25*Math.sin(t*3.1 + Math.PI), -0.25, -0.55, 0],
  give:(t, P, k)=>[0.1, 0.3, 1.25, 0.25, -0.1, -0.15, 0],
  receive:(t)=>[1.0, 0.45, 1.0, 0.45, -0.08, -0.15, 0],
  hold:(t)=>[0.1, 0.3, 0.45, 1.15, 0, -0.1, 0],
  carry:(t)=>[0.1, 0.3, 0.55, 1.2, 0.02, 0, 0],
  reach:(t)=>[0.1, 0.3, 1.0, 0.3, -0.45, -0.5, 0],
  feed:(t)=>[0.1, 0.3, 0.5 + 0.7*Math.max(0, Math.sin(t*2.2)), 0.3, -0.18, -0.35, 0],
  hesitate:(t)=>{ const u = (t % 5)/5, up = u < 0.45 ? smooth(0, 0.3, u) : 1 - smooth(0.45, 0.8, u); return [0.05, 0.25, 0.3 + 1.1*up, 0.6 - 0.4*up, 0, -0.05, 0]; },
  pocket:(t)=>[0.1, 0.3, 0.25, 1.6, 0, -0.35, 0],
  crouch:(t)=>[0.1, 0.3, 0.9, 0.4, -0.55, -0.5, 0],
  drive:(t)=>[1.05, 0.65, 1.05, 0.65, 0, -0.05, 0.12*Math.sin(t*0.3)],
  wave:(t)=>[0.05, 0.25, 2.6, 0.3 + 0.3*Math.sin(t*9), 0, 0, 0],
  nod:(t)=>[0.05, 0.25, 0.05, 0.25, 0, -0.18*Math.max(0, Math.sin(t*3)), 0],
  blanket:(t)=>[1.25, 0.5, 1.25, 0.5, -0.12, -0.2, 0],
  carryBox:(t)=>[0.95, 0.95, 0.95, 0.95, 0, -0.05, 0],
  umb:(t)=>[0.05, 0.25, 0.35, 1.55, 0, 0, 0],
  argue:(t, P)=>{ const a = Math.max(0, Math.sin(t*2.6 + P.pp.seed)); return [0.2 + 0.9*a, 0.55, 0.15 + 0.5*Math.max(0, Math.sin(t*2.1 + 1.3 + P.pp.seed)), 0.6, 0.04, 0.06*Math.sin(t*1.7), 0.35*Math.sin(t*0.9 + P.pp.seed)]; },
  away:(t)=>[0.05, 0.2, 0.05, 0.2, 0, -0.25, 0.9],
};
function setAct(P, name, fade = 0.5){ if (P.act === name) return; P.act = name; P.actT = 0; P.actK = 0; P.actFade = fade; }
function doAct(P, dt){ if (P.act){ P.actT += dt; P.actK = Math.min(1, P.actK + dt/Math.max(0.05, P.actFade)); } }

/* ---------- the parts of a day ---------- */
function startEntry(P, idx, fromLoad){ const it = P.plan[idx]; P.cur = idx; P.entry = it; P.stage = 'go'; P.t = 0; P.goal = null; P.w.path = null; P.sub = 0;
  P.variant = (it.e.rain && RAIN.on) ? it.e.rain : it.e; P.rainVariant = !!(it.e.rain && RAIN.on);
  if (P.seated && !fromLoad) P.standUp = 0.6;
  P.log.push([NOW, it.e.act, (P.variant.at || '')]); if (P.log.length > 60) P.log.shift(); }
// an outfit is changed out of sight (inside): from the entry about to start, or 'home' once home
function changeIfHidden(P, name){ if (name && (P.hidden || P.room) && P.pp.outfit !== name){ setOutfit(P.pp, name); } }
function arrive(P){ if (P.arrived === P.cur) return; P.arrived = P.cur; const late = mod1440(NOW) - P.entry.t; const l2 = late > 720 ? late - 1440 : late < -720 ? late + 1440 : late; P.arrivals.push([P.entry.t, Math.round(l2)]); if (P.arrivals.length > 40) P.arrivals.shift(); if (l2 > 10) P.stats.late++; }
const UMB_OK = (P) => !P.hidden && !P.room && !P.w.ride && !P.driving && !(P.seated && covered(P.w.x, P.w.z, P.w.y + 2.2));

function personTick(P, dt){ const w = P.w; w.moving = false; w.held = false;
  w.ev = (P.cur && P.cur.ev) || null; w.buddy = (P.cur && P.cur.follow && BYID[P.cur.follow]) ? BYID[P.cur.follow].w : null;   // round 2: who this person may walk close to (steer reads these)
  let idx = activeIndex(P, NOW);
  if (idx !== P.cur && P.variant && P.variant.cover){ const O = BYID[P.variant.cover]; if (!(O.variant && O.variant.at === P.variant.at && O.stage === 'do') && mod1440(NOW - (P.entry.t || 0)) < 300) idx = P.cur; }
  if (idx !== P.cur && (P.driving || P.w.ride || (P.variant && P.variant.act === 'drive' && P.sub > 0 && P.sub < 4) || (P.variant && P.variant.act === 'event' && EVENTS[P.variant.ev] && EVENTS[P.variant.ev].state === 'run'))) idx = P.cur;
  if (idx !== P.cur) startEntry(P, idx);
  // weather: an outdoor part with a rain variant changes over when the rain sets in or ends (each person a little later than the last)
  if (P.entry && P.entry.e.rain && RAIN.on !== P.rainVariant && P.stage !== 'event' && (RAIN.t > 2 + hash(P.id.charCodeAt(2), 7)*4)) startEntry(P, P.cur);
  const e = P.variant, pl = e.at ? PL[e.at] : null;
  if (P.exit){ exitTick(P, dt); return; }
  if (P.standUp > 0){ P.standUp -= dt; if (P.standUp <= 0){ P.seated = null; } else { w.held = true; return; } }
  const wantOutfit = e.outfit;
  // out of the room / out of a door first (dressed for what comes next)
  const SAMEB = { CAFE_IN:'cafe', CAFE_BACK:'cafe', BAKERY_UP:'bakery', LAUNDRY_UP:'laundry' }, sameB = (a, b) => a === b || (SAMEB[a] && SAMEB[a] === SAMEB[b]);
  const sameShell = e.act === 'shell' && P.hidden && sameB(P.hiddenAt, e.at);
  if ((P.hidden || P.room) && !['home', 'off'].includes(e.act) && !sameShell && !(e.act === 'event' && pl && pl.room)){
    if (P.room && !(pl && pl.room)){ changeIfHidden(P, wantOutfit); if (roomGo(P, PL.H01_DOOR.x, PL.H01_DOOR.z, dt)){ outOfRoom(P); } return; }
    if (P.hidden && P.def.visitor && P.w.inside && P.w.inside.shell === 'off'){ if (e.act === 'off' || e.act === 'leave') return; const E0 = PL[e.enterFrom] || PL.PIER, o = e.follow ? 0.7 : 0; P.exit = { shell:{ x:E0.x - o*0.6, z:E0.z + o, yaw:E0.yaw + Math.PI }, k:0, delay:o ? 0.9 : 0 }; return; }   // v6: off the boat, a step at a time
    if (P.hidden){ changeIfHidden(P, wantOutfit); if (e.act === 'off' || (e.act === 'leave')) return; const from = PL[P.hiddenAt] || PL[P.def.home]; if (e.via){ leaveHome(P, PL[e.via]); } else leaveHome(P, from); if (P.exit) return; } }
  switch (e.act){
    case 'off': if (!P.hidden){ hide(P, 'off'); } return;
    case 'leave': if (P.hidden) return; if (goTo(P, pl.x, pl.z, dt)){ arrive(P); if (e.at === 'FERRY_GANGWAY' && C.ferryDocked && !C.ferryDocked(NOW)){ P.w.yaw = yawTo(1, 0); setAct(P, 'look', 0.3); return; } hide(P, 'off'); } return;   // (v6: they wait at the pier's end for the ferry)
    case 'home': { const H = PL[P.def.home];
      if (P.room){ changeIfHidden(P, wantOutfit || 'home'); const s = PL[e.spot || 'H01_ARMCHAIR'];
        if (P.seated){ setAct(P, P.id === 'K02' ? 'idle' : 'read'); w.held = true; return; }
        if (roomGo(P, s.x, s.z, dt)){ P.ryaw = s.yaw; arrive(P); if (s.seat) P.seated = s; } return; }
      if (P.hidden && (P.hiddenAt === P.def.home || P.hiddenAt === 'home')){ changeIfHidden(P, wantOutfit || 'home'); arrive(P); return; }
      if (P.hidden){ leaveHome(P, PL[P.hiddenAt] || H); return; }
      if (H && (H.door || H.shell)){ if (enterHome(P, H, dt)){ arrive(P); changeIfHidden(P, wantOutfit || 'home'); dropHeld(P); } } return; }
    case 'shell': { if (P.hidden && sameB(P.hiddenAt, e.at)){ P.hiddenAt = e.at; changeIfHidden(P, wantOutfit); arrive(P); return; } if (enterHome(P, pl, dt)){ arrive(P); dropHeld(P); changeIfHidden(P, wantOutfit); } return; }
    case 'tram': if (e.follow && P.sub === 0 && BYID[e.follow].sub < 1) return followTick(P, BYID[e.follow], dt); return tramTick(P, e, dt);
    case 'drive': return driveTick(P, e, dt);
    case 'wander': { const L = LOOPS[e.loop]; if (P.sub >= L.length*(e.laps || 1)){ if (goTo(P, L[0][0], L[0][1], dt)) { w.yaw = yawTo(0, -1); setAct(P, 'look'); } return; }
      const q = L[P.sub % L.length]; if (goTo(P, q[0], q[1], dt)){ P.sub++; P.goal = null; arrive(P); } return; }
    case 'event': if (e.follow && P.stage === 'go' && BYID[e.follow].stage !== 'do') return followTick(P, BYID[e.follow], dt); return eventPart(P, e, pl, dt);
  }
  // stand / work / sit at a place (a follower stays by the one she follows)
  if (e.follow && !pl){ return followTick(P, BYID[e.follow], dt); }
  if (e.follow){ const lead = BYID[e.follow]; if (lead.stage !== 'do' || Math.hypot(lead.w.x - pl.x, lead.w.z - pl.z) > 2.5) return followTick(P, lead, dt); }
  if (!pl) return;
  if (P.stage === 'go'){ const [tx, tz] = approachOf(pl), ax = e.follow ? tx + 0.9 : tx, az = e.follow ? tz + 0.6 : tz;
    if (e.hold) takeOut(P, e.hold); if (e.carry && ITEMS[carryId(e.carry)] && ITEMS[carryId(e.carry)].holder !== P.id) {}
    if (goTo(P, ax, az, dt)){ P.stage = 'do'; P.t = 0; arrive(P); if (pl.seat) { P.seated = pl; P.sitK = 0; } } setAct(P, e.hold === 'briefcase' ? 'carry' : P.hold.basket ? 'carry' : null); return; }
  // there
  w.held = true; P.t += dt;
  const yaw = pl.yaw; w.yaw += wrapA(yaw - w.yaw)*Math.min(1, dt*4);
  const ringBack = P.id === 'K01' && P.ringDay === Math.floor(NOW/1440) && e.anim === 'phone';
  if (e.hold && !ringBack) takeOut(P, e.hold); if (ringBack && P.hold.phone) putAway(P, 'phone');
  setAct(P, ringBack ? 'look' : (e.anim || (P.seated ? 'idle' : 'look')));
}
const carryId = (k) => ({ basket:'bread_delivery' })[k] || k;
function dropHeld(P){ Object.keys(P.hold).forEach(k=>putAway(P, k)); }
// the daughter by her father: 1.2 m behind on his left; she never wanders far, never crosses on her own
function followTick(P, lead, dt){ const w = P.w, lw = lead.w;
  if (lead.hidden){ if (!P.hidden){ if (Math.hypot(w.x - lw.x, w.z - lw.z) < 1.4) hide(P, 'with ' + lead.id); else goTo(P, lw.x, lw.z, dt); } return; }
  if (P.hidden){ const LX = lead.exit; if (LX && LX.d){ P.exit = { d:LX.d, k:0, delay:0.9 }; return; } if (LX && LX.shell){ P.exit = { shell:LX.shell, k:0, delay:0.9 }; return; } unhide(P, lw.x + 0.6, lw.z + 0.4, lw.yaw); return; }   // v6: out of the same door, a step behind him
  const c = Math.cos(lw.yaw), s = Math.sin(lw.yaw), fx = c, fz = -s, tx = lw.x - fx*1.0 + fz*0.75, tz = lw.z - fz*1.0 - fx*0.75, d = Math.hypot(tx - w.x, tz - w.z);
  if (d > 4){ if (!P.fgoal || Math.hypot(P.fgoal[0] - tx, P.fgoal[1] - tz) > 2) P.fgoal = reach(...free(tx, tz)); /* v6: the spot beside the lead may be in a wall */ goTo(P, P.fgoal[0], P.fgoal[1], dt); return; }   // (not a new route every time the lead takes a step)
  if (d > 0.35){ const sp = Math.min(d, (lw.moving ? Math.max(w.speed, 1.35) : 0.9)*dt); w.yaw = Math.atan2(-(tz - w.z), tx - w.x); C.stepWalker(w, (tx - w.x)/d*sp, (tz - w.z)/d*sp, dt); w.moving = true; P.goal = null; }
  else { w.yaw += wrapA(lw.yaw - w.yaw)*Math.min(1, dt*3); setAct(P, 'look'); }
}

/* ---------- the tram: wait on the platform, board when it stands with its doors open, sit, ride, get off, go on ---------- */
function tramTick(P, e, dt){ const w = P.w, S = C.TRAMST, TC = C.TC, wp = PL[e.wait];
  if (e.hold) takeOut(P, e.hold);
  const here = S.phase === 'dwell' && S.stop.plat.id === e.from && S.door > 0.9;
  if (P.sub === 0){ if (goTo(P, wp.x, wp.z, dt)){ P.sub = 1; w.yaw = yawTo(-1, 0); } return; }
  if (P.sub === 1){ w.held = true; setAct(P, 'look'); if (here){ // a child goes first: the father waits until she is in
      const kid = P.id === 'K03' ? BYID.K04 : null; if (kid && kid.sub < 3 && kid.entry && kid.entry.e.act === 'tram') { return; }
      const side = S.side, dz = TC.doors.map(dd=>({ dd, p:C.tramWorld(side*(TC.halfW + 0.5), TC.floor, dd) })).sort((a, b)=>Math.hypot(a.p.x - w.x, a.p.z - w.z) - Math.hypot(b.p.x - w.x, b.p.z - w.z))[0];
      if ((P.boardT || 0) < 0){ P.boardT += dt; return; } P.boardZ = dz.dd; P.sub = 2; P.atDoor = false; P.boardT = 0; } return; }
  if (P.sub === 2){ if (w.ride){ P.sub = 3; P.boardT = 0; return; } if (!here){ P.sub = 1; P.boardT = 0; return; } P.boardT = (P.boardT || 0) + dt; if (P.boardT > 8){ P.sub = 1; P.boardT = -30; return; }
    const out = C.tramWorld(S.side*(TC.halfW + 0.55), TC.floor, P.boardZ), inn = C.tramWorld(S.side*(TC.halfW - 0.6), TC.floor, P.boardZ);
    const front = Math.hypot(out.x - w.x, out.z - w.z) < 0.3 || P.atDoor; if (front) P.atDoor = true; const t = front ? inn : out, dx = t.x - w.x, dz2 = t.z - w.z, d = Math.hypot(dx, dz2) || 1;
    w.yaw = Math.atan2(-dz2, dx); C.stepWalker(w, dx/d*Math.min(d, w.speed*dt), dz2/d*Math.min(d, w.speed*dt), dt); w.moving = true; return; }
  if (P.sub === 3){ if (!w.ride){ P.sub = 5; return; } if (!w.sit){ C.sitDown(w); } w.held = true; setAct(P, P.hold.briefcase ? 'hold' : 'look'); arrive(P);
    P.rideT = (P.rideT || 0) + dt; const late = P.rideT > 30;   // round 2: someone who missed their stop (half a lap) gets off at the next one
    if (S.phase === 'dwell' && (S.stop.plat.id === e.to || late) && S.door > 0.9){ const kid = BYID.K04; if (P.id === 'K03' && kid.w.ride && kid.sub === 3) return;   // the child gets off first
      C.standUp(w); P.sub = 4; P.offT = 0; P.offPlat = S.stop.plat; } return; }
  if (P.sub === 4){ if (!w.ride){ P.sub = 5; P.rideT = 0; return; }
    // round 2: the door on the platform's side (the stored side could point away from it: R05 walked into the far wall at the quay for the rest of the day)
    const pl0 = P.offPlat || C.PLATFORMS.find(p=>p.id === e.to), side = Math.sign(C.tramLocal((pl0.x0 + pl0.x1)/2, C.TRAM.position.y + 1, (pl0.z0 + pl0.z1)/2).x) || S.side || 1;
    P.offT = (P.offT || 0) + dt; if (P.offT > 8 && S.phase === 'dwell'){ const dn = TC.doors.slice().sort((a, b)=>Math.abs(a - w.ride.lz) - Math.abs(b - w.ride.lz))[0], q = C.tramWorld(side*(TC.halfW + 0.45), TC.floor, dn);
      if (WORLD.freeAt(q.x, q.z, 0.22, WORLD.floorAt(q.x, q.z))){ w.ride = null; w.x = q.x; w.z = q.z; w.y = WORLD.floorAt(q.x, q.z); P.sub = 5; P.rideT = 0; log(P.id, 'helped off the tram'); return; } }
    if (S.phase !== 'dwell'){ P.sub = 3; return; }   // the doors shut before they got there: sit again, off at the next stop
    const dd = TC.doors.slice().sort((a, b)=>Math.abs(a - w.ride.lz) - Math.abs(b - w.ride.lz))[0], tx = side*(TC.halfW + 0.2), tz = dd;
    const dlx = tx - w.ride.lx, dlz = tz - w.ride.lz, d = Math.hypot(dlx, dlz) || 1, sp = Math.min(d, w.speed*dt), yaw = C.TRAM.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    const wx2 = (dlx*c + dlz*s)/d*sp, wz2 = (-dlx*s + dlz*c)/d*sp; w.yaw = Math.atan2(-wz2, wx2); C.stepWalker(w, wx2, wz2, dt); w.moving = true; return; }
  // off: stand clear of the doors and look round, until the next part of the day
  if (P.sub === 5){ const pl = P.offPlat || C.PLATFORMS.find(p=>p.id === e.to), cx = (pl.x0 + pl.x1)/2, cz = (pl.z0 + pl.z1)/2;
    if (!P.offAt){ P.offAt = [cx + (P.id === 'K04' ? 0.7 : 0) + (pl.alongZ ? 0 : 3), cz + (pl.alongZ ? 4 : 0.2)]; }
    if (goTo(P, P.offAt[0], P.offAt[1], dt)){ setAct(P, 'look'); w.held = true; } }
}
const boarding = () => PEOPLE.some(P=>P.entry && P.variant && P.variant.act === 'tram' && ((P.sub === 2 && (P.boardT || 0) < 8) || P.sub === 4 || (P.id === 'K03' && P.sub === 1 && BYID.K04.sub === 2)));

/* ---------- driving: R22's car (not an anonymous driver: the car is empty until he gets in) ---------- */
const CARS = C.CARS, CAR = C.CAR;
const R22CAR = (()=>{ const g = C.buildCar(C.MODEL_KIT, { color:'#7a9ab8', driver:null, merge:true }); g.userData.dyn = true; g.userData.car2 = true; scene.add(g);
  const car = { g, manual:true, route:{ pts:[{ x:0, z:0, tx:1, tz:0, s:0, vmax:8 }], L:1 }, s:0, v:0, i:90, hx:CAR.length/2, hz:CAR.width/2, stopT:0, ignore:null, ignoreT:0, q:{ x:0, z:0, tx:1, tz:0 }, owner:'R22' };
  CARS.push(car); return car; })();
// its two places: a bay in the car park by the flats, and the quay strip by the north shed
const BAYS = { CARPARK:{ x:26.5, z:27.4, yaw:Math.PI/2 }, HARBOUR_PARK:{ x:26.5, z:27.4, yaw:Math.PI/2 } };   // (v6: no roads in the small town; R22 walks, his car stays in the SE car park)
DRIVE.carStand = { x:28.0, z:27.4, name:'car door' };
function routeFrom(raw){ let P = raw; for (let it=0; it<2; it++){ const Q = [P[0]]; for (let i=0;i<P.length-1;i++){ const a = P[i], b = P[i+1]; Q.push([a[0]*0.75 + b[0]*0.25, a[1]*0.75 + b[1]*0.25], [a[0]*0.25 + b[0]*0.75, a[1]*0.25 + b[1]*0.75]); } Q.push(P[P.length-1]); P = Q; }
  const pts = []; let s = 0; for (let i=0;i<P.length-1;i++){ const a = P[i], b = P[i+1], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L2 < 1e-6) continue; const n = Math.max(1, Math.round(L2/0.5)); for (let k=0;k<n;k++){ pts.push({ x:a[0] + (b[0] - a[0])*k/n, z:a[1] + (b[1] - a[1])*k/n, s }); s += L2/n; } }
  const last = P[P.length-1]; pts.push({ x:last[0], z:last[1], s });
  pts.forEach((q, i)=>{ const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.tx = (b.x - a.x)/l; q.tz = (b.z - a.z)/l; });
  pts.forEach((q, i)=>{ const a = pts[Math.max(0, i - 6)], b = pts[Math.min(pts.length - 1, i + 6)]; const da = Math.abs(wrapA(Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx))); q.vmax = da < 0.05 ? 8 : Math.max(2.6, Math.min(8, Math.sqrt(2.6*6/da))); });
  pts[pts.length - 1].vmax = 0; return { pts, L:s }; }
{ // the lanes: index's left-hand traffic. Out of the car park to 二丁目通 (r2) westbound, up the loop's west side, along the north side,
  // down the east side to the harbour; back: the loop's east and south sides, in by the car park's mouth.
  const A = C.CAR_ROUTES[0].pts, r2 = C.roadById('r2');
  const loopFrom = (x0, z0, x1, z1) => { const near = (x, z) => { let b = 0, bd = 1e9; A.forEach((q, i)=>{ const d = (q.x - x)**2 + (q.z - z)**2; if (d < bd){ bd = d; b = i; } }); return b; };
    const i0 = near(x0, z0), i1 = near(x1, z1), out = []; for (let i = i0; i !== i1; i = (i + 1) % A.length) if ((i - i0 + A.length) % 2 === 0) out.push([A[i].x, A[i].z]); return out; };
  const r2z = r2.az, wl = r2z + 1.44;                                       // westbound lane of r2
  const outR = [[26.5, 45.65], [29.6, 45.65], [31.6, 44.6], [31.9, 40.0], [31.4, wl + 1.2], [29.0, wl], ...Array.from({ length:9 }, (_, k)=>[25 - k*10, wl]).filter(p=>p[0] > r2.ax + 6),
    ...loopFrom(r2.ax - 2, wl - 2, 66, -40.5), [67.6, -39.8], [70.0, -39.2], [71.1, -38.6]];
  const backR = [[71.1, -38.6], [70.6, -36.6], [68.6, -34.6], ...loopFrom(67.5, -33, 31.6, 66.5).filter((p, i)=>i < 9999), [31.8, 62.0], [31.9, 52.0], [31.6, 47.6], [29.6, 45.65], [26.5, 45.65]];
  DRIVE.HARBOUR_PARK = routeFrom(outR); DRIVE.CARPARK = routeFrom(backR); }
const atS = (R, s) => { const P = R.pts; let lo = 0, hi = P.length - 1; if (s <= 0) return P[0]; if (s >= P[hi].s) return P[hi]; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; } return P[lo]; };
function parkCar(where){ const b = BAYS[where]; R22CAR.g.position.set(b.x, Math.max(0.03, Math.min(WORLD.floorAt(b.x, b.z), G)) + CAR.wheelLift, b.z); R22CAR.g.rotation.y = b.yaw;
  R22CAR.q = { x:b.x, z:b.z, tx:Math.cos(b.yaw), tz:-Math.sin(b.yaw) }; R22CAR.v = 0; R22CAR.at = where; R22CAR.g.updateMatrixWorld(true); }
parkCar('CARPARK');
const SEAT_L = new THREE.Vector3(-0.1, 0.62, -0.38);
const carSeatWorld = () => R22CAR.g.localToWorld(SEAT_L.clone());
const carDoorWorld = () => { for (const z of [-1.45, 1.45, -1.9, 1.9]){ const v = R22CAR.g.localToWorld(new THREE.Vector3(-0.1, 0, z)); if (WORLD.freeAt(v.x, v.z, 0.25)) return v; } return R22CAR.g.localToWorld(new THREE.Vector3(-2.6, 0, 0)); };
function driveTick(P, e, dt){ const w = P.w, car = R22CAR;
  // 0 walk to the driver's door; 1 get in; 2 drive; 3 get out at the other end; 4 stand clear
  if (P.sub === 0){ if (car.at === e.to){ P.sub = 4; return; } const d = carDoorWorld(); if (goTo(P, d.x, d.z, dt)){ P.sub = 1; P.t = 0; } return; }
  if (P.sub === 1){ P.t += dt; w.held = true; w.yaw = car.g.rotation.y - Math.PI/2; if (P.t > 1.0){ P.driving = true; w.inside = { car:true, front:[w.x, w.z], nx:0, nz:1, cx:w.x, cz:w.z }; P.sub = 2; car.route = DRIVE[e.to]; car.s = 0; car.v = 0; car.at = null; arrive(P); } return; }
  if (P.sub === 2){ w.held = true; setAct(P, 'drive'); const R = car.route, L = R.L;
    // look ahead along its own path for cars, the tram and people; brake as the others do
    let hit = null; const look = 3 + car.v*car.v/(2*3) + 3;
    for (let d = 1.5; d <= look && hit == null; d += 0.8){ const q = atS(R, car.s + d);
      for (const o of CARS){ if (o === car) continue; if (WORLD.distOBB(C.carBox(o, 0.25), q.x, q.z).d < 0.95){ hit = d; break; } }
      if (hit == null && WORLD.distOBB(C.tramBox(), q.x, q.z).d < 1.6) hit = d;
      if (hit == null) for (const o of C.WALKERS){ if (o.ride || o.inside || o === w) continue; if (Math.hypot(o.x - q.x, o.z - q.z) < 1.5){ hit = d; break; } } }
    let vT = atS(R, car.s).vmax;
    for (let d = 2; d < 14; d += 2){ const q2 = atS(R, car.s + d); vT = Math.min(vT, Math.sqrt(q2.vmax*q2.vmax + 2*2.2*d)); }
    vT = Math.min(vT, Math.sqrt(2*2.0*Math.max(0, L - car.s - 0.2)));
    if (hit != null) vT = Math.min(vT, Math.sqrt(2*3.5*Math.max(0, hit - car.hx - 0.6)));
    car.v += clamp(vT - car.v, -6*dt, 2.0*dt); car.v = Math.max(0, car.v); car.s = Math.min(L, car.s + car.v*dt);
    const q = atS(R, car.s); car.q = q; const y = WORLD.floorAt(q.x, q.z);
    car.g.position.set(q.x, Math.max(0.03, Math.min(y, G)) + CAR.wheelLift, q.z); car.g.rotation.y = Math.atan2(-q.tz, q.tx); car.g.updateMatrixWorld(true);
    const sw = carSeatWorld(); w.x = sw.x; w.z = sw.z; w.yaw = car.g.rotation.y;
    if (L - car.s < 0.25 && car.v < 0.2){ parkCar(e.to); P.sub = 3; P.t = 0; } return; }
  if (P.sub === 3){ P.t += dt; w.held = true; if (P.t > 0.9){ P.driving = false; const d = carDoorWorld(); w.inside = null; w.x = d.x; w.z = d.z; w.y = WORLD.floorAt(d.x, d.z); w.yaw = car.g.rotation.y + Math.PI/2; P.seated = null; P.sub = 4; } return; }
  setAct(P, 'look'); w.held = true; }

/* ---------- events: who stands where, what passes from hand to hand ---------- */
const EVENTS = {};
const EV = (id, def) => { EVENTS[id] = { id, ...def, state:'idle', t:0, day:-1, log:[] }; };
// a hand-over: both face each other, the giver reaches out, the item changes hands where the hands meet, both draw back
function handOver(ev, giver, taker, item, t0, opt = {}){ const t = ev.t - t0; if (t < 0) return false;
  const g = BYID[giver], r = BYID[taker], it = ITEMS[item];
  const fx = r.w.x - g.w.x, fz = r.w.z - g.w.z; g.w.yaw += wrapA(yawTo(fx, fz) - g.w.yaw)*0.2; r.w.yaw += wrapA(yawTo(-fx, -fz) - r.w.yaw)*0.2;
  if (t < 1.6) setAct(g, 'give', 0.8); if (t > 0.5 && t < 2.4) setAct(r, 'receive', 0.6);
  if (t >= 1.6 && it.holder !== taker){ holdItem(it, r, 1, opt.hold || {}); ev.log.push([NOW, item, giver + '→' + taker]); }
  if (t > 1.8) setAct(g, 'idle', 0.6); if (t > 2.4) setAct(r, opt.after || 'hold', 0.6);
  return t > 2.8; }
function putDown(ev, who, item, at, t0){ const t = ev.t - t0; if (t < 0) return false; const P = BYID[who], it = ITEMS[item];
  if (t < 1.2) setAct(P, 'reach', 0.5); if (t >= 1.0 && it.holder === who){ placeItem(it, at); ev.log.push([NOW, item, who + '→' + (at.name || 'place')]); } if (t > 1.3) setAct(P, 'idle', 0.5); return t > 1.6; }
function pickUp(ev, who, item, t0, opt = {}){ const t = ev.t - t0; if (t < 0) return false; const P = BYID[who], it = ITEMS[item];
  if (t < 1.2) setAct(P, 'reach', 0.5); if (t >= 1.0 && it.holder !== who){ holdItem(it, P, 1, opt); ev.log.push([NOW, item, (it.place && it.place.name || '') + '→' + who]); } if (t > 1.3) setAct(P, opt.after || 'hold', 0.5); return t > 1.6; }
// E04 (07:20–07:50): the baker brings the basket; the barista takes it and sets it on her counter; one roll put aside for K07
EV('E04', { win:['07:20', '07:55'], roles:['giver', 'receiver'], setup(){ const it = ITEMS.bread_delivery; if (it.holder !== 'R02') holdItem(it, BYID.R02, 1); },
  run(ev){ if (!ev.sub){ if (handOver(ev, 'R02', 'K06', 'bread_delivery', 0)){ ev.sub = 1; ev.t0 = ev.t; } return false; }
    if (ev.sub === 1){ BYID.K06.w.yaw = yawTo(0, 1); if (putDown(ev, 'K06', 'bread_delivery', { ...PL.CAFE_COUNTER_TOP2, name:'cafe counter' }, ev.t0)){ ev.sub = 2; ev.t0 = ev.t; setAct(BYID.R02, 'nod', 0.3); } return false; }
    return ev.t - ev.t0 > 1.5; },
  miss(ev){ const it = ITEMS.bread_delivery; if (it.holder === 'R02') placeItem(it, { ...PL.CAFE_COUNTER_TOP2, name:'delivery basket left on the counter' }); } });
// the cup (09:10): she takes the cup from her counter, walks it to the window table, sets it down by the notebook; he nods
EV('ECUP', { win:['09:10', '09:45'], roles:['server'], need:['K07'],
  run(ev){ const P = BYID.K06, s = ev.sub || 0;
    if (s === 0){ if (pickUp(ev, 'K06', 'cup_k07', 0, { after:'hold' })){ ev.sub = 1; } return false; }
    if (s === 1){ P.w.held = false; if (goTo(P, PL.K07_SERVE.x, PL.K07_SERVE.z, 1/30)){ ev.sub = 2; ev.t0 = ev.t; } setAct(P, 'hold'); return false; }
    if (s === 2){ P.w.yaw = yawTo(0, -1); if (putDown(ev, 'K06', 'cup_k07', { ...PL.K07_TABLE_TOP, name:'window table' }, ev.t0)){ ev.sub = 3; ev.t0 = ev.t; setAct(BYID.K07, 'nod', 0.3); } return false; }
    if (s === 3){ if (ev.t - ev.t0 > 1.5) setAct(BYID.K07, 'read', 0.6); return ev.t - ev.t0 > 1.6; } return true; } });
// and back (16:20) once he has gone home
EV('ECUP2', { win:['16:20', '17:00'], roles:['server'],
  run(ev){ const P = BYID.K06, s = ev.sub || 0, it = ITEMS.cup_k07;
    if (it.holder === 'K06' && s < 2) ev.sub = 2;
    if (s === 0){ if (goTo(P, PL.K07_SERVE.x, PL.K07_SERVE.z, 1/30)){ ev.sub = 1; ev.t0 = ev.t; } return false; }
    if (s === 1){ P.w.yaw = yawTo(0, -1); if (pickUp(ev, 'K06', 'cup_k07', ev.t0)){ ev.sub = 2; } return false; }
    if (s === 2){ if (goTo(P, PL.CAFE_COUNTER.x, PL.CAFE_COUNTER.z, 1/30)){ ev.sub = 3; ev.t0 = ev.t; } setAct(P, 'hold'); return false; }
    if (s === 3){ P.w.yaw = yawTo(0, 1); return putDown(ev, 'K06', 'cup_k07', { ...PL.CAFE_COUNTER_TOP, name:'cafe counter' }, ev.t0); } return true; } });
// E01 (09:15–09:45): grandma stands, scatters a handful three times (one handful on purpose further out), sits again
EV('E01', { win:['09:15', '09:50'], roles:['feeder'],
  run(ev){ const P = BYID.K02, t = ev.t, out = !RAIN.on ? PL.PLAZA_FEED : { x:5.6, z:18.4 };
    if (t < 0.1){ P.standUp = 0.6; ev.base = out; holdItem(ITEMS.food_k02, P, 1); }
    if (t > 0.8 && t < 9){ setAct(P, 'feed', 0.4); const n = Math.min(36, Math.floor((t - 0.8)/0.22)); if (n > CRUMBS.count){ for (let i = CRUMBS.count; i < n; i++){ const far = i % 9 === 8, a = hash(i, 3)*Math.PI*2, r = far ? 2.4 + hash(i, 5) : 0.5 + hash(i, 4)*1.2;
          const x = ev.base.x + Math.cos(a)*r*(far ? 1 : 0.8), z = ev.base.z + Math.sin(a)*r*0.6 - (far ? 0 : 0.3); CRUMBS.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, WORLD.floorAt(x, z) + 0.01, z)); } CRUMBS.count = n; CRUMBS.instanceMatrix.needsUpdate = true; ev.crumbs = n; } }
    if (t > 9.2){ setAct(P, 'idle'); placeItem(ITEMS.food_k02, { x:0, y:-50, z:0, hidden:true, name:"grandma's pocket" }); }
    return t > 10; },
  after(){ /* the crumbs are eaten by the pigeons (they go one by one) */ } });
// E05 (15:20–15:55): the father lifts his hand to the boarded door and lets it fall, twice; the girl puts her drawing in the slot
EV('E05', { win:['15:20', '16:10'], roles:['father', 'daughter'], setup(){ holdItem(ITEMS.drawing, BYID.K04, 1); },
  run(ev){ const F = BYID.K03, K = BYID.K04, t = ev.t; F.w.yaw = yawTo(0, 1); K.w.yaw = yawTo(0, 1);   // (turned to each other below for the offer)
    // the old photo out of his pocket, held up against the door, put back
    if (t < 0.15 && ITEMS.photo_k03.holder !== 'K03'){ holdItem(ITEMS.photo_k03, F, 1, { rx:Math.PI/2 }); } if (t < 1.4) setAct(F, 'read', 0.4); else if (t < 1.6 && ITEMS.photo_k03.holder === 'K03') placeItem(ITEMS.photo_k03, { x:0, y:-50, z:0, hidden:true, name:"the father's pocket" });
    // first she holds the drawing out to him (a big arm, turned to him; he looks at it and does not take it), then she goes to the door
    if (t > 1.6 && t < 4.4){ K.w.yaw = yawTo(F.w.x - K.w.x, F.w.z - K.w.z); setAct(K, 'give', 0.6); if (t > 1.8 && t < 3.6) F.w.yaw = yawTo(K.w.x - F.w.x, K.w.z - F.w.z); }
    else if (t >= 4 && t < 4.2) setAct(K, 'idle', 0.5);
    if (t < 1.4){} else if (t < 2.0 || t > 4.0){ if (t < 10.5) setAct(F, 'hesitate', 0.6); else if (t < 14) setAct(F, 'pocket', 0.6); else setAct(F, 'look'); } else setAct(F, 'look', 0.6);
    if (t > 4 && t < 6.5){ K.w.x += (PL.EMPTY_SLOT.x + 0.25 - K.w.x)*0.04;   /* v6: an arm's length from the slot, not in the door */ K.w.z += (PL.EMPTY_SLOT.z - 0.75 - K.w.z)*0.04; }
    if (t > 6) putDown(ev, 'K04', 'drawing', { ...PL.EMPTY_SLOT, name:'door slot', slot:true }, 6);
    return t > 15; },
  miss(){} });
// E06 (16:00–16:30): grandma comes out to her chair with the household blanket; the nurse sets her bag by the door, gives her water,
// puts the blanket round her shoulders, sits a while, takes the bag and goes. In rain all of it happens in the living room.
EV('E06', { win:['16:00', '16:40'], roles:['nurse', 'patient'],
  setup(ev){ ev.inside = RAIN.on; const K = BYID.K02; const b = ITEMS.blanket_h01; if (b.holder !== 'K02') holdItem(b, K, 0, { y:-0.05 }); },
  run(ev){ const N = BYID.K05, K = BYID.K02, t = ev.t;
    if (t < 0.1){ holdItem(ITEMS.water_k05, N, 1); }
    if (t > 0.3 && t < 1.6) setAct(N, 'reach');
    if (t > 1.8 && t < 2.1) setAct(N, 'idle');
    const handed = t > 2.1 && handOver(ev, 'K05', 'K02', 'water_k05', 2.1, { after:'hold' });
    if (t > 5.0 && t < 5.1){ /* the blanket: from her lap to the nurse */ holdItem(ITEMS.blanket_h01, N, 1); }
    if (t > 5.1 && t < 7.4) setAct(N, 'blanket', 0.6);
    if (t > 7.0 && ITEMS.blanket_h01.holder === 'K05'){ placeItem(ITEMS.blanket_h01, { x:0, y:-50, z:0, hidden:true, name:'on grandma' }); ITEMS.blanket_h01.holder = 'K02'; ITEMS.blanket_h01.state = 'heldBy'; showComp(K.pp, 'blanket', true); ev.log.push([NOW, 'blanket_h01', 'K05→K02 (shoulders)']); }
    if (t > 7.8) { setAct(N, 'idle'); if (!N.seated && !ev.inside) N.seated = PL.H01_CHAIR_E; if (ev.inside && !N.seated) N.seated = PL.H01_VISITOR; }
    if (t > 8 && t < 13) setAct(K, Math.floor(t/2.5) % 2 ? 'nod' : 'idle');
    return t > 14; },
  miss(){} });
// E08 (18:50–19:20): the barista comes round the back with the cat's bowl, crouches, sets it down; the cat eats; she watches, takes it in
EV('E08', { win:['18:50', '19:25'], roles:['feeder'], setup(){ holdItem(ITEMS.cat_bowl, BYID.K06, 1); },
  run(ev){ const P = BYID.K06, t = ev.t; P.w.yaw = yawTo(0.3, -1);
    if (t < 2) setAct(P, 'crouch', 0.6); if (t > 1.4 && ITEMS.cat_bowl.holder === 'K06'){ placeItem(ITEMS.cat_bowl, { ...KV('cafe', -22.1, -15.35), y:G + 0.01, name:'cat bowl by the back door' }); ev.log.push([NOW, 'cat_bowl', 'K06→back door']); }
    if (t > 2.4 && t < 8.6) setAct(P, 'look'); ev.catFed = t > 2 && t < 8.4;
    if (t > 8.6 && ITEMS.cat_bowl.holder !== 'K06'){ setAct(P, 'crouch', 0.5); pickUp(ev, 'K06', 'cat_bowl', 8.6); }
    return t > 10.6; } });
// E09 (02:00–02:30): from the lost box to the folding table, mended (a white line of stitches), back into the box
EV('E09', { win:['02:00', '02:40'], roles:['mender'],
  run(ev){ const t = ev.t, it = ITEMS.mitten_blue; if (!ev.sub && it.mended && it.holder !== 'K08'){ ev.sub = 9; }
    if (!ev.sub){ if (pickUp(ev, 'K08', 'mitten_blue', 0)){ ev.sub = 1; ev.t0 = ev.t; } return false; }
    if (ev.sub === 1){ setAct(BYID.K08, 'mend', 0.5); if (ev.t - ev.t0 > 10.5){ it.mended = true; it.m.userData.stitch.visible = true; it.mendedAt = NOW; ev.log.push([NOW, 'mitten_blue', 'mended']); ev.sub = 2; ev.t0 = ev.t; } return false; }
    if (ev.sub === 2) return putDown(ev, 'K08', 'mitten_blue', { ...PL.LOST_BOX, y:PL.LOST_BOX.y + 0.02, name:'lost box' }, ev.t0);
    return true; } });
// the mended glove goes to school (13:30 from the box; 15:00 at the gate, to the boy who lost it)
EV('EGLOVE_PICK', { win:['12:50', '13:05'], roles:['carrier'], run(ev){ if (!ITEMS.mitten_blue.mended) return true; return pickUp(ev, 'R15', 'mitten_blue', 0, { after:'carry' }); } });
EV('EGLOVE', { win:['15:00', '15:30'], roles:['carrier', 'child'],
  run(ev){ if (ITEMS.mitten_blue.holder !== 'R15') return true; const ok = handOver(ev, 'R15', 'R06', 'mitten_blue', 0, { after:'hold' }); if (ok){ ITEMS.mitten_blue.handedAt = NOW; } return ok; } });
// batch 2 ------------------------------------------------------------------------------------------------
// EFILE (14:30): K10 hands the yellow folder to R25 at the office door (the spec's 16:00, moved: see DAYS)
EV('EFILE', { win:['14:30', '15:00'], roles:['giver', 'taker'], setup(){ holdItem(ITEMS.folder_k10, BYID.K10, 1); },
  run(ev){ const ok = handOver(ev, 'K10', 'R25', 'folder_k10', 0.6); if (ok){ setAct(BYID.R25, 'nod', 0.3); } return ok && ev.t > 4.2; },
  end(){ if (ITEMS.folder_k10.holder === 'R25') placeItem(ITEMS.folder_k10, { x:0, y:-50, z:0, hidden:true, name:'office files' }); } });
// EFLOWER (17:00): R14 takes the reserved bouquet off the rack's top shelf and gives it to K10
EV('EFLOWER', { win:['17:00', '17:40'], roles:['florist', 'buyer'], setup(){ placeItem(ITEMS.bouquet_k10, PL.FLOWERS_SHELF); },
  run(ev){ if (!ev.sub){ BYID.R14.w.yaw = yawTo(1, 0); if (pickUp(ev, 'R14', 'bouquet_k10', 0.6, { after:'hold' })){ ev.sub = 1; ev.t0 = ev.t; } return false; }
    if (ev.sub === 1){ if (handOver(ev, 'R14', 'K10', 'bouquet_k10', ev.t0 + 0.4, { after:'hold' })){ ev.sub = 2; ev.t0 = ev.t; setAct(BYID.R14, 'nod', 0.3); } return false; }
    return ev.t - ev.t0 > 1.4; },
  miss(){ placeItem(ITEMS.bouquet_k10, { ...PL.FLOWERS_SHELF, name:'reserved shelf (not collected)' }); } });
// E07 (19:00–20:20): they meet at the corner; K10 steps half a step forward with the flowers, holds them out — and draws them back;
// words; K10 lays the flowers on the bench; each goes a different way. The flowers stay on the bench.
EV('E07', { win:['19:00', '20:45'], roles:['a', 'b'],
  run(ev){ const A = BYID.K09, B = BYID.K10, t = ev.t, it = ITEMS.bouquet_k10;
    A.w.yaw = yawTo(B.w.x - A.w.x, B.w.z - A.w.z); if (t < 11.5) B.w.yaw = yawTo(A.w.x - B.w.x, A.w.z - B.w.z);
    if (t < 1.5){ setAct(A, 'look', 0.5); setAct(B, 'hold', 0.5); }
    else if (t < 4.2){ setAct(B, 'give', 0.5); if (t < 2.6) B.w.x += (A.w.x + 0.75 - B.w.x)*0.03; setAct(A, 'look', 0.5); }       // half a step, the flowers held out
    else if (t < 5.4){ setAct(B, 'hold', 0.4); }                                                                                    // drawn back
    else if (t < 11.5){ setAct(A, t % 3 < 1.5 ? 'argue' : 'phone', 0.5); setAct(B, t % 3 < 1.5 ? 'look' : 'argue', 0.5); }
    else if (t < 13.2){ if (it.holder === 'K10'){ B.w.yaw = yawTo(0, 1); putDown(ev, 'K10', 'bouquet_k10', { ...PL.E07_BENCH_TOP }, 11.5); } setAct(A, 'away', 0.5); }
    else { setAct(A, 'away', 0.5); setAct(B, 'away', 0.5); }
    return t > 14.5; },
  end(){ const it = ITEMS.bouquet_k10; if (it.holder === 'K10') placeItem(it, { ...PL.E07_BENCH_TOP }); },
  miss(){ const it = ITEMS.bouquet_k10; if (it.holder === 'K10') placeItem(it, { ...PL.E07_BENCH_TOP }); } });
// E07B (from 20:20): K10 comes back on his own, picks the flowers up from the bench; EVASE (21:20): into the vase by his door
EV('E07B', { win:['21:00', '21:55'], roles:['b'], run(ev){ const it = ITEMS.bouquet_k10; if (!(it.place && it.place.name === 'meeting bench') && it.holder !== 'K10') return true;
    BYID.K10.w.yaw = yawTo(0, 1); if (ev.t < 1.5) setAct(BYID.K10, 'look', 0.5); return ev.t > 1.5 && pickUp(ev, 'K10', 'bouquet_k10', 1.5, { after:'hold' }) && ev.t > 4; } });
EV('EVASE', { win:['21:55', '23:05'], roles:['b'], run(ev){ if (ITEMS.bouquet_k10.holder !== 'K10') return true; BYID.K10.w.yaw = yawTo(0, -1);
    return putDown(ev, 'K10', 'bouquet_k10', { ...PL.H17_VASE_TOP }, 0.4) && ev.t > 2.4; } });
// batch 5 -------------------------------------------------------------------------------------------------------
// E13: R02 hands R01 the last two portions; R01 gives one to K01 on his bench
EV('E13A', { win:['12:00', '12:40'], roles:['giver', 'taker'], setup(){ holdItem(ITEMS.bread2, BYID.R02, 1); }, run(ev){ return handOver(ev, 'R02', 'R01', 'bread2', 0.4) && ev.t > 3.4; } });
EV('E13B', { win:['13:40', '14:10'], roles:['giver', 'taker'], setup(){ if (ITEMS.bread2.holder !== 'R01') holdItem(ITEMS.bread2, BYID.R01, 1); },
  run(ev){ const ok = handOver(ev, 'R01', 'K01', 'bread2', 0.4, { after:'idle' }); if (ok) setAct(BYID.R01, 'nod', 0.3); return ok && ev.t > 4; },
  end(){ if (ITEMS.bread2.holder === 'K01') placeItem(ITEMS.bread2, { ...PN(0.85, -9.3), y:G + 0.47, name:'on the bench beside him' }); } });
// E03: the cat, under the bench, paws the ring out into the light; he looks down, picks it up; the phone goes into his pocket for the day
EV('E03', { win:['14:40', '16:15'], roles:['sitter'],
  run(ev){ const P = BYID.K01, it = ITEMS.ring_k01, t = ev.t, catNear = Math.hypot(CAT.x - PN(0.8, -9.9).x, CAT.z - PN(0.8, -9.9).z) < 0.9;
    if (!ev.sub){ if (catNear){ ev.sub = 1; ev.t0 = t; } return false; }
    if (ev.sub === 1){ const u = Math.min(1, (t - ev.t0)/3.6); CAT.paw = u < 1; it.m.position.set(-3.85 + u*0.15, G + 0.005, -8.79 + u*1.15); if (u >= 1){ placeItem(it, { ...PN(0.7, -8.6), y:G + 0.005, name:'by the bench, in the light' }); it.m.scale.set(0.9, 0.35, 2.2); ev.sub = 2; ev.t0 = t; } setAct(P, 'look', 0.5); return false; }
    if (ev.sub === 2){ setAct(P, 'reach', 0.4); if (t - ev.t0 > 2.2 && it.holder !== 'K01'){ holdItem(it, P, 0); ev.log.push([NOW, 'ring_k01', 'ground→K01']); P.ringDay = Math.floor(NOW/1440); if (P.hold.phone) putAway(P, 'phone'); ev.sub = 3; ev.t0 = t; } return false; }
    setAct(P, 'look', 0.6); return t - ev.t0 > 3; },
  miss(){} });
// E02: in the afternoon the white pigeon carries the red mitten down from the café eave to the dry spot by its door; at five the girl sees it,
// picks it up, and her father puts it on her hand
EV('E02', { win:['17:15', '19:15'], roles:['father', 'daughter'],
  run(ev){ const F = BYID.K03, K = BYID.K04, it = ITEMS.mitten_red, t = ev.t; if (!(it.place && it.place.name === 'by the café door') && it.holder !== 'K04' && it.holder !== 'K03') return t > 2;
    if (!ev.sub){ K.w.yaw = yawTo(0, -1); setAct(K, 'look', 0.4); if (t > 1.2 && pickUp(ev, 'K04', 'mitten_red', 1.2, { after:'hold' })){ ev.sub = 1; ev.t0 = t; } return false; }
    if (ev.sub === 1){ if (handOver(ev, 'K04', 'K03', 'mitten_red', ev.t0 + 0.3, { after:'hold' })){ ev.sub = 2; ev.t0 = t; } return false; }
    if (ev.sub === 2){ F.w.yaw = yawTo(K.w.x - F.w.x, K.w.z - F.w.z); setAct(F, 'crouch', 0.5); if (t - ev.t0 > 1.6 && it.holder === 'K03'){ holdItem(it, K, 1); ev.log.push([NOW, 'mitten_red', 'on her hand']); ev.sub = 3; ev.t0 = t; } return false; }
    setAct(F, 'look', 0.5); setAct(K, 'look', 0.5); return t - ev.t0 > 2; } });
// E12: a sheet of paper blows along the arcade, past the cat by the café and in front of the window; K07 draws it (it settles by the arcade's gate)
const PAPER_PATH = [[-31, -0.8], [-27.5, -1.6], [-24.5, -1.8], [-21.8, -1.0], [-19.0, -0.8], [-17.2, -0.4]].map(([x, z])=>MV('cafe', x, z));
EV('E12', { win:['14:05', '14:45'], roles:['drawer'],
  run(ev){ const it = ITEMS.paper_sheet, t = ev.t, u = Math.min(1, t/9), k = u*(PAPER_PATH.length - 1), i0 = Math.min(PAPER_PATH.length - 2, Math.floor(k)), f = k - i0, a = PAPER_PATH[i0], b = PAPER_PATH[i0 + 1];
    if (u < 1){ it.m.position.set(a[0] + (b[0] - a[0])*f, G + 0.25 + 0.55*Math.abs(Math.sin(t*1.7)), a[1] + (b[1] - a[1])*f); it.m.rotation.set(Math.sin(t*3)*0.6, t*1.4, Math.cos(t*2.3)*0.5); it.state = 'atPlace'; it.place = { name:'in the wind' }; ev.wind = true; }
    else if (ev.wind){ ev.wind = false; placeItem(it, { ...KV('cafe', -17.2, -0.4), y:G + 0.02, name:'by the arcade gate' }); }
    const P = BYID.K07; if (t > 2) setAct(P, 'draw', 0.5); return t > 20; },
  end(){ ITEMS.paper_sheet.drawnDay = Math.floor(NOW/1440); } });
// E17: R19 brings oranges to grandma's door; grandma gives a tin of biscuits back
EV('E17', { win:['16:50', '17:30'], roles:['giver', 'taker'], setup(){ holdItem(ITEMS.oranges, BYID.R19, 1); holdItem(ITEMS.biscuits, BYID.K02, 0); },
  run(ev){ if (!ev.sub){ if (handOver(ev, 'R19', 'K02', 'oranges', 0.4, { after:'hold' })){ ev.sub = 1; ev.t0 = ev.t; } return false; }
    if (ev.sub === 1){ if (handOver(ev, 'K02', 'R19', 'biscuits', ev.t0 + 0.6, { after:'hold' })){ ev.sub = 2; ev.t0 = ev.t; setAct(BYID.R19, 'nod', 0.3); } return false; }
    return ev.t - ev.t0 > 1.8; },
  end(){ if (ITEMS.oranges.holder === 'K02') placeItem(ITEMS.oranges, { x:0, y:-50, z:0, hidden:true, name:"grandma's kitchen" }); } });
// batch 6 — E11: the night clerk leaves a warm drink at the store's door for the cleaner; the cleaner takes it on the round; the empty cup
// rides on the cart (her round ends at the plaza: set down by the bench). R04 leaves a meal for the night shift; at two she gives D22 the till's key.
EV('E11A', { win:['05:40', '06:05'], roles:['clerk'], setup(){ holdItem(ITEMS.drink_r20, BYID.R03, 1); },
  run(ev){ BYID.R03.w.yaw = yawTo(-1, 0); return putDown(ev, 'R03', 'drink_r20', { ...KV('store', 8.3, 45.3), y:G + 0.02, name:'by the store door' }, 0.5) && ev.t > 2.4; } });
EV('E11B', { win:['06:05', '06:40'], roles:['cleaner'], run(ev){ const it = ITEMS.drink_r20; if (!(it.place && it.place.name === 'by the store door') && it.holder !== 'R20') return true;
    if (Math.hypot(BYID.R20.w.x - KV('store', 8.3, 45.3).x, BYID.R20.w.z - KV('store', 8.3, 45.3).z) > 1.3 && !ev.sub){ goTo(BYID.R20, ...MV('store', 7.6, 45.1), 1/30); return false; } ev.sub = 1;
    return pickUp(ev, 'R20', 'drink_r20', 0.3, { after:'hold' }) && ev.t > 2.6; } });
EV('E11C', { win:['09:50', '11:20'], roles:['cleaner'], run(ev){ if (ITEMS.drink_r20.holder !== 'R20') return true; ITEMS.drink_r20.empty = true;
    return putDown(ev, 'R20', 'drink_r20', { ...PN(0.9, -8.0), y:G + 0.02, name:'empty cup by the cleaning cart' }, 0.5) && ev.t > 2.4; } });
EV('R04M', { win:['13:30', '13:55'], roles:['clerk'], setup(){ holdItem(ITEMS.meal_r03, BYID.R04, 1); },
  run(ev){ BYID.R04.w.yaw = yawTo(-1, 0); return putDown(ev, 'R04', 'meal_r03', { ...KV('store', 8.4, 46.0), y:G + 0.02, name:'for the night shift' }, 0.5) && ev.t > 2.2; } });
EV('R04H', { win:['14:00', '14:35'], roles:['giver', 'taker'], setup(){ holdItem(ITEMS.till_key, BYID.R04, 1); },
  run(ev){ const ok = handOver(ev, 'R04', 'D22', 'till_key', 0.4); if (ok) setAct(BYID.R04, 'nod', 0.3); return ok && ev.t > 3.6; },
  end(){ if (ITEMS.till_key.holder === 'D22') placeItem(ITEMS.till_key, { x:0, y:-50, z:0, hidden:true, name:'the till' }); } });
// batch 7 ---------------------------------------------------------------------------------------------------------
// R07HAT (07:40): a gust takes the angler's hat along the quay; the runner stops, picks it up and gives it back
EV('R07HAT', { win:['07:40', '08:28'], roles:['angler', 'runner'], setup(ev){ const A = BYID.R08, h = ITEMS.hat_r08; h.m.visible = true; ev.from = { x:A.w.x + 0.05, z:A.w.z }; ev.to = { x:A.w.x - 1.6, z:A.w.z + 1.7 }; placeItem(h, { x:ev.from.x, y:G + 1.25, z:ev.from.z, name:'blowing' }); },
  run(ev){ const A = BYID.R08, R = BYID.R07, h = ITEMS.hat_r08, t = ev.t;
    if (!ev.sub){ const u = Math.min(1, Math.max(0, t - 0.4)/2.2); h.m.position.set(ev.from.x + (ev.to.x - ev.from.x)*u, G + 1.25*(1 - u) + 0.35*Math.sin(u*Math.PI), ev.from.z + (ev.to.z - ev.from.z)*u); h.m.rotation.set(u*4, u*3, 0); setAct(A, 'reach', 0.3);
      if (u >= 1){ placeItem(h, { x:ev.to.x, y:G + 0.01, z:ev.to.z, name:'on the quay' }); ev.sub = 1; } return false; }
    if (ev.sub === 1){ setAct(A, 'look', 0.4); if (goTo(R, ev.to.x + 0.5, ev.to.z, 1/30)){ R.w.yaw = yawTo(-1, 0); ev.sub = 2; ev.t0 = t; } return false; }
    if (ev.sub === 2){ if (pickUp(ev, 'R07', 'hat_r08', ev.t0 + 0.2, { after:'hold' })){ ev.sub = 3; ev.t0 = t; } return false; }
    if (ev.sub === 3){ if (goTo(R, A.w.x - 0.7, A.w.z + 0.3, 1/30)){ ev.sub = 4; ev.t0 = t; } return false; }
    if (ev.sub === 4){ if (handOver(ev, 'R07', 'R08', 'hat_r08', ev.t0 + 0.2, { after:'idle' })){ placeItem(h, { x:0, y:-50, z:0, hidden:true, name:"on R08's head" }); ev.sub = 5; ev.t0 = t; setAct(A, 'nod', 0.3); } return false; }
    return t - ev.t0 > 1.4; } });
// R08FISH (08:30): a small fish thrown onto the quay for one gull (A15); it lands and eats it
EV('R08FISH', { win:['08:30', '09:40'], roles:['angler'], setup(ev){ holdItem(ITEMS.fish, BYID.R08, 1); },
  run(ev){ const A = BYID.R08, t = ev.t, f = ITEMS.fish; if (t < 1.6) setAct(A, 'feed', 0.4); else setAct(A, 'look', 0.4);
    if (t > 1.4 && f.holder === 'R08'){ placeItem(f, { x:A.w.x - 1.5, y:G + 0.02, z:A.w.z + 0.6, name:'on the quay (for the gull)' }); f.m.scale.set(2.2, 0.6, 2.4); GULL_FISH.at = { x:A.w.x - 1.5, z:A.w.z + 0.6 }; GULL_FISH.t = 0; }
    if (GULL_FISH.eaten){ GULL_FISH.eaten = false; GULL_FISH.at = null; placeItem(f, { x:0, y:-50, z:0, hidden:true, name:'eaten by the gull' }); ev.ate = true; }
    return (ev.ate && t > 6) || t > 45; },
  end(){ GULL_FISH.at = null; } });
// R22ROD (10:30): the harbour worker takes the angler's rod, mends the reel, hands it back
EV('R22ROD', { win:['10:30', '11:20'], roles:['owner', 'mender'], setup(){ holdItem(ITEMS.rod_r08, BYID.R08, 1); },
  run(ev){ const t = ev.t; if (!ev.sub){ if (handOver(ev, 'R08', 'R22', 'rod_r08', 0.4, { after:'hold' })){ ev.sub = 1; ev.t0 = t; } return false; }
    if (ev.sub === 1){ setAct(BYID.R22, 'mend', 0.4); if (t - ev.t0 > 4){ ev.sub = 2; ev.t0 = t; } return false; }
    if (ev.sub === 2){ if (handOver(ev, 'R22', 'R08', 'rod_r08', ev.t0 + 0.2, { after:'hold' })){ ev.sub = 3; ev.t0 = t; setAct(BYID.R22, 'nod', 0.3); } return false; }
    return t - ev.t0 > 1.4; },
  end(){ if (ITEMS.rod_r08.holder === 'R08') {} } });
// R09BOWL (21:40): at night the hooded neighbour crouches by the cat's place behind the café and leaves a dish of fresh water
EV('R09BOWL', { win:['21:40', '22:20'], roles:['p'], setup(){ holdItem(ITEMS.cat_water, BYID.R09, 1); },
  run(ev){ const P = BYID.R09; if (ev.t < 1.5) setAct(P, 'look', 0.4); else setAct(P, 'crouch', 0.5); return putDown(ev, 'R09', 'cat_water', { ...KV('cafe', -21.8, -15.2), y:G + 0.01, name:"the cat's water" }, 1.6) && ev.t > 4; } });
// E14 (14:30): the courier's bell — checked (silent), a new one fitted, rung twice
EV('E14', { win:['14:30', '15:20'], roles:['mender', 'rider'], run(ev){ const M = BYID.R24, Rr = BYID.R10, t = ev.t, bell = PL.BIKE_BELL;
    M.w.yaw = yawTo(1, 0); ev.sub = t < 3.5 ? 0 : t < 7 ? 1 : 2;
    if (ev.sub === 0){ setAct(M, 'crouch', 0.4); setAct(Rr, 'look', 0.4); bell.material = matOf('#8a8a90'); }
    else if (ev.sub === 1){ setAct(M, 'mend', 0.4); bell.material = matOf('#f4d24a'); }
    else { setAct(M, 'wave', 0.3); setAct(Rr, 'nod', 0.3); bell.scale.setScalar(1 + 0.25*Math.max(0, Math.sin(t*12))*(t < 9.4 ? 1 : 0)); }
    return t > 10; }, end(){ PL.BIKE_BELL.scale.setScalar(1); } });
// ESEA0 (17:30): she wipes the seat beside her dry; ESEA (17:50): he comes with a warm drink for her, and sits there
EV('ESEA0', { win:['17:30', '17:55'], roles:['p'], run(ev){ setAct(BYID.R11, 'wipe', 0.4); return ev.t > 5; } });
EV('ESEA', { win:['17:50', '18:30'], roles:['waiter', 'arriver'], setup(){ holdItem(ITEMS.tea_r11, BYID.R23, 1); },
  run(ev){ const ok = handOver(ev, 'R23', 'R11', 'tea_r11', 0.4, { after:'hold' }); return ok && ev.t > 3.6; } });
// R12CHALK (14:00): chalk ends in a little bag on the shelf by the door, for the students
EV('R12CHALK', { win:['14:00', '14:25'], roles:['p'], setup(){ holdItem(ITEMS.chalk_bag, BYID.R12, 1); },
  run(ev){ BYID.R12.w.yaw = yawTo(1, 0); return putDown(ev, 'R12', 'chalk_bag', { ...KV('stationer', 61.4, 2.2), y:G + 0.92, name:'chalk for the students' }, 0.6) && ev.t > 2.4; } });
// E15: the station keeper brings the spare clock; the clockmaker mends it and sets it in his window, ready to be collected
EV('E15A', { win:['10:30', '11:20'], roles:['giver', 'taker'], setup(){ holdItem(ITEMS.spare_clock, BYID.R21, 1); }, run(ev){ return handOver(ev, 'R21', 'R16', 'spare_clock', 0.4, { after:'hold' }) && ev.t > 3.6; } });
EV('E15B', { win:['13:30', '14:00'], roles:['p'], setup(){ if (ITEMS.spare_clock.holder !== 'R16') holdItem(ITEMS.spare_clock, BYID.R16, 1); },
  run(ev){ const P = BYID.R16; if (ev.t < 4) { setAct(P, 'mend', 0.4); return false; } P.w.yaw = yawTo(-1, 0); return putDown(ev, 'R16', 'spare_clock', { ...KV('clock', 30.4, -3.9), y:G + 0.95, name:'clock window (mended)' }, 4.2) && ev.t > 6.2; } });
// E16 (00:30): the bartender brings the skewer stall a glass of water; a little parcel of food comes back
EV('E16', { win:['00:30', '01:10'], roles:['barkeep', 'cook'], setup(){ holdItem(ITEMS.water_r26, BYID.R17, 1); holdItem(ITEMS.food_r17, BYID.R26, 0); },
  run(ev){ if (!ev.sub){ if (handOver(ev, 'R17', 'R26', 'water_r26', 0.4, { after:'hold' })){ ev.sub = 1; ev.t0 = ev.t; } return false; }
    if (ev.sub === 1){ if (handOver(ev, 'R26', 'R17', 'food_r17', ev.t0 + 0.5, { after:'hold' })){ ev.sub = 2; ev.t0 = ev.t; } return false; } return ev.t - ev.t0 > 1.6; } });
// R18GATE (15:00): the teacher at the door waves the children off, and stays until the last one is fetched; D46P: the caregiver comes, they go
EV('R18GATE', { win:['15:00', '15:50'], roles:['teacher'], run(ev){ const P = BYID.R18; setAct(P, ev.t < 4 ? 'wave' : 'look', 0.4); return ev.t > 4 && (EVENTS.D46P.state === 'done' || ev.t > 26); } });
EV('D46P', { win:['15:05', '16:00'], roles:['carer', 'child'], run(ev){ const A = BYID.D46, B = BYID.D27; B.w.yaw = yawTo(A.w.x - B.w.x, A.w.z - B.w.z); A.w.yaw = yawTo(B.w.x - A.w.x, B.w.z - A.w.z);
    setAct(B, ev.t < 2 ? 'wave' : 'look', 0.4); setAct(A, ev.t < 2 ? 'look' : 'nod', 0.4); return ev.t > 3.4; } });
// batch 8 — the residents' one thing each (a single person; done when the action has been played through)
const SOLO = (id, win, who, run, setup) => EV(id, { win, roles:['p'], setup, run(ev){ return run(ev, BYID[who], ev.t); } });
SOLO('D01P', ['12:20', '13:10'], 'D01', (ev, P, t)=>{ setAct(P, t < 5 ? 'read' : 'hold', 0.4); return t > 6; }, ()=>holdItem(ITEMS.file_d01, BYID.D01, 1, { rx:Math.PI/2 }));
SOLO('D02S', ['12:25', '13:10'], 'D02', (ev, P, t)=>{ setAct(P, 'idle', 0.4); return t > 6; });
SOLO('D03C', ['17:50', '18:40'], 'D03', (ev, P, t)=>{ setAct(P, t > 0.6 && t < 4.6 ? 'crouch' : 'look', 0.4); return t > 5.6; });
SOLO('D04M', ['12:30', '13:20'], 'D04', (ev, P, t)=>{ setAct(P, t < 5 ? 'draw' : 'hold', 0.4); if (t > 5.5 && ITEMS.map_d04.holder === 'D04') placeItem(ITEMS.map_d04, { x:0, y:-50, z:0, hidden:true, name:"D04's bag (folded)" }); return t > 6.4; },
  ()=>holdItem(ITEMS.map_d04, BYID.D04, 1, { rx:Math.PI/2 }));
// D06: whoever comes along the arcade, she steps aside for (one clear step), and they pass
SOLO('D06R', ['12:20', '13:00'], 'D06', (ev, P, t)=>{ if (!ev.other){ const o = PEOPLE.find(Q=>Q !== P && !Q.hidden && Q.w.moving && Math.hypot(Q.w.x - P.w.x, Q.w.z - P.w.z) < 4); if (o){ ev.other = o.id; ev.t0 = t; ev.from = [P.w.x, P.w.z]; } setAct(P, 'look', 0.4); return t > 30; }
  const u = Math.min(1, (t - ev.t0)/0.8); P.w.x = ev.from[0]; P.w.z = ev.from[1] - 0.8*u; setAct(P, 'look', 0.4); if (t - ev.t0 > 4){ ev.done6 = true; return true; } return false; });
// D08: along the school's side, three windows, a reach up at each (the lights out)
SOLO('D08L', ['17:30', '18:20'], 'D08', (ev, P, t)=>{ const k = Math.floor(t/2.4), u = (t % 2.4)/2.4; if (k > 2) return t > 7.6; if (!ev.x0) ev.x0 = P.w.x; if (u < 0.55) setAct(P, 'reach', 0.3); else { setAct(P, 'idle', 0.3); P.w.x = ev.x0 - (k + (u - 0.55)/0.45)*1.6; P.w.yaw = yawTo(-1, 0); } return false; });
SOLO('D09E', ['12:10', '13:00'], 'D09', (ev, P, t)=>{ setAct(P, 'hold', 0.4); return t > 6; });
SOLO('D10C', ['08:30', '09:20'], 'D10', (ev, P, t)=>{ setAct(P, t < 4 ? 'look' : 'nod', 0.3); P.w.yaw = yawTo(-1, 0); return t > 6; });
// D11: once round the cherry tree in front of the station, then back
SOLO('D11T', ['14:30', '15:10'], 'D11', (ev, P, t)=>{ const c = { x:-29, z:28 }; if (!ev.a0) ev.a0 = Math.atan2(P.w.z - c.z, P.w.x - c.x); const a = ev.a0 + Math.min(1, t/7)*Math.PI*2, r = 2.1;
  const nx = c.x + Math.cos(a)*r, nz = c.z + Math.sin(a)*r; P.w.yaw = yawTo(nx - P.w.x, nz - P.w.z); P.w.x = nx; P.w.z = nz; P.w.moving = t < 7; setAct(P, 'look', 0.3); return t > 7.4; });
SOLO('D56O', ['06:30', '07:20'], 'D56', (ev, P, t)=>{ setAct(P, t < 5 ? 'carryBox' : 'nod', 0.3); return t > 6.4; });
SOLO('D57M', ['11:00', '11:50'], 'D57', (ev, P, t)=>{ setAct(P, 'wipe', 0.3); return t > 5.6; });
// batch 9 — templates: a hand-over (a gives b one thing), an exchange (each gives the other one), a thing set down somewhere
const GIVE = (id, win, a, b, item, ra = 'giver', rb = 'taker', o = {}) => EV(id, { win, roles:[ra, rb], setup(){ holdItem(ITEMS[item], BYID[a], 1, o.hold || {}); }, run(ev){ return handOver(ev, a, b, item, 0.4, { after:'hold' }) && ev.t > 3.4; } });
const SWAP = (id, win, a, b, ia, ib, ra = 'a', rb = 'b') => EV(id, { win, roles:[ra, rb], setup(){ holdItem(ITEMS[ia], BYID[a], 1); holdItem(ITEMS[ib], BYID[b], 1); },
  run(ev){ if (!ev.sub){ if (handOver(ev, a, b, ia, 0.4, { after:'hold' })){ ev.sub = 1; ev.t0 = ev.t; } return false; } if (ev.sub === 1){ if (handOver(ev, b, a, ib, ev.t0 + 0.5, { after:'hold' })){ ev.sub = 2; ev.t0 = ev.t; } return false; } return ev.t - ev.t0 > 1.4; } });
const PUT = (id, win, who, item, at, pre = 0.6) => EV(id, { win, roles:['p'], setup(){ holdItem(ITEMS[item], BYID[who], 1); }, run(ev){ return putDown(ev, who, item, at, pre) && ev.t > pre + 2; } });
PUT('D12F', ['07:40', '08:30'], 'D12', 'flowerbox', { x:-27.8, y:G + 0.8, z:-2.95, name:'on the flower rack' });
GIVE('D13N', ['18:00', '19:10'], 'D13', 'D05', 'noodles_d05');
GIVE('D14L', ['12:20', '13:20'], 'D14', 'D40', 'lunch_d40');
GIVE('D31B', ['16:10', '17:20'], 'D31', 'D14', 'lunchbox_d31');
GIVE('D15S', ['15:30', '16:50'], 'D15', 'D25', 'sweets_d25', 'p', 'child', { hold:{ y:-0.25 } });      // the little bag held low, at her height
SWAP('D16X', ['14:30', '15:10'], 'D16', 'D17', 'books_w', 'books_s');
GIVE('D35R', ['12:10', '13:10'], 'D35', 'D16', 'book_d35');
GIVE('D18S', ['18:30', '19:40'], 'D18', 'D42', 'screws_d42');
GIVE('D20K', ['13:50', '14:50'], 'D20', 'D07', 'chalk_d07');
SOLO('D19W', ['17:30', '18:10'], 'D19', (ev, P, t)=>{ P.w.yaw = yawTo(1, 0); setAct(P, t < 5 ? 'wipe' : 'look', 0.3); return t > 6; });
SOLO('D07B', ['15:00', '15:50'], 'D07', (ev, P, t)=>{ setAct(P, t < 5 ? 'wave' : 'look', 0.3); return t > 6.4; });
SOLO('D21C', ['17:40', '18:20'], 'D21', (ev, P, t)=>{ setAct(P, 'align', 0.3); return t > 5.6; });
SOLO('D21W', ['18:20', '18:50'], 'D21', (ev, P, t)=>{ setAct(P, t < 4 ? 'wave' : 'look', 0.3); return t > 5; });
// batch 10 — the students' ways home, the people at home, the retired
SOLO('D23H', ['15:20', '16:10'], 'D23', (ev, P, t)=>{ const k = Math.min(5, Math.floor(t/1.1)); if (!ev.x0) ev.x0 = [P.w.x, P.w.z]; P.w.x = ev.x0[0] - k*0.45 - (t % 1.1 < 0.5 && k < 5 ? (t % 1.1)*0.9 : 0); P.w.yaw = yawTo(-1, 0);
  setAct(P, k < 5 ? (t % 1.1 < 0.5 ? 'wave' : 'idle') : 'look', 0.2); ev.hops = k; return t > 6.6; });
EV('D24L', { win:['15:50', '16:40'], roles:['p'], setup(){ const P = BYID.D24; placeItem(ITEMS.leaf_d24, { x:P.w.x - 0.6, y:G + 0.01, z:P.w.z - 0.2, name:'on the kerb' }); }, run(ev){ setAct(BYID.D24, ev.t < 1 ? 'look' : 'crouch', 0.3); return pickUp(ev, 'D24', 'leaf_d24', 1.2, { after:'hold' }) && ev.t > 3.4; } });
SOLO('D26W', ['16:50', '17:40'], 'D26', (ev, P, t)=>{ P.w.yaw = yawTo(1, 0); setAct(P, 'look', 0.3); return t > 6; });
EV('D28D', { win:['15:30', '16:20'], roles:['p'], run(ev){ const P = BYID.D28, it = ITEMS.chalk_d28; setAct(P, ev.t < 6 ? 'crouch' : 'look', 0.3);
    if (ev.t > 2 && !it.m.visible){ it.m.position.set(P.w.x - 0.9, WORLD.floorAt(P.w.x - 0.9, P.w.z) + 0.005, P.w.z); it.m.visible = true; it.m.scale.setScalar(0.2); it.place = { name:'chalk drawing on the paving' }; it.day = Math.floor(NOW/1440); }
    if (it.m.visible) it.m.scale.setScalar(Math.min(1, 0.2 + (ev.t - 2)/4)); return ev.t > 7; } });
SOLO('D29P', ['16:20', '17:10'], 'D29', (ev, P, t)=>{ if (!RAIN.on && WX.W.wet < 0.3){ ev.dry = true; return true; } if (!ev.x0) ev.x0 = [P.w.x, P.w.z]; setAct(P, t < 1.5 ? 'look' : t < 2.4 ? 'wave' : 'idle', 0.2);
  if (t > 1.6 && t < 2.4) P.w.x = ev.x0[0] + (t - 1.6)*1.4; return t > 4; });
SOLO('D30C', ['16:30', '17:10'], 'D30', (ev, P, t)=>{ P.w.yaw = yawTo(0, -1); setAct(P, t > 0.8 && t < 4.2 ? 'phoneDown' : 'look', 0.3); P.pp.head.rotation.z = t > 0.8 && t < 4.2 ? 0.5 : 0; return t > 5; });
SOLO('D32S', ['15:10', '15:50'], 'D32', (ev, P, t)=>{ if (!ev.z0) ev.z0 = P.w.z; P.w.z = ev.z0 + Math.min(6, Math.floor(t/0.8))*0.32; P.w.yaw = yawTo(0, 1); setAct(P, 'nod', 0.2); return t > 5.4; });
GIVE('D33R', ['16:40', '17:30'], 'D33', 'D17', 'book_d33');
SOLO('D34L', ['12:40', '13:30'], 'D34', (ev, P, t)=>{ P.w.yaw = yawTo(0, 1); setAct(P, 'look', 0.3); return t > 7; });
SOLO('D36S', ['17:40', '18:20'], 'D36', (ev, P, t)=>{ setAct(P, t > 0.5 && t < 3 ? 'wave' : 'look', 0.3); return t > 4; });
GIVE('D37C', ['15:40', '16:30'], 'D37', 'K08', 'clothes_k08');
GIVE('D38C', ['17:30', '18:20'], 'D38', 'K06', 'cup_d38');
SOLO('D39M', ['18:00', '18:40'], 'D39', (ev, P, t)=>{ setAct(P, t < 5.5 ? 'hesitate' : 'idle', 0.3); P.pp.g.position.y += 0; return t > 6.4; });
// D41 at her three pots: a reach at each, the soil goes dark (watered)
SOLO('D41W', ['17:40', '18:30'], 'D41', (ev, P, t)=>{ const k = Math.min(2, Math.floor(t/2)); if (!ev.x0) ev.x0 = P.w.x; P.w.x = ev.x0 - 0.6 + k*0.6; P.w.yaw = yawTo(0, -1); setAct(P, 'reach', 0.3);
  for (let j = 0; j <= k; j++) if (t > j*2 + 1.2) POTS[j].material = matOf('#8a4a3a'); ev.wet = Math.min(3, Math.floor((t - 1.2)/2) + 1); return t > 6.4; });
SWAP('D49X', ['15:00', '15:50'], 'D41', 'D49', 'pot_d41', 'pot_d49');
SOLO('D43P', ['12:30', '13:20'], 'D43', (ev, P, t)=>{ if (!ev.z0) ev.z0 = P.w.z; if (t < 0.8) P.w.z = ev.z0 + t*0.5; setAct(P, t > 1 && t < 4 ? 'phone' : 'look', 0.3); ev.shot = t > 2.6; return t > 5; });
SWAP('D44B', ['18:40', '19:40'], 'K07', 'D44', 'oldbook_k07', 'oldbook_d44');
EV('D45B', { win:['10:20', '11:50'], roles:['p'], setup(){ placeItem(ITEMS.veg_d45, { x:53.6, y:G + 1.0, z:-2.4, name:'the greengrocer' }); }, run(ev){ return pickUp(ev, 'D45', 'veg_d45', 1, { after:'carry' }) && ev.t > 3.2; } });
SOLO('D47U', ['10:00', '10:50'], 'D47', (ev, P, t)=>{ P.umbK = t > 0.6 && t < 4.6 ? Math.min(1, (t - 0.6)*1.5) : Math.max(0, P.umbK - 0.05); setAct(P, t > 0.6 && t < 4.6 ? 'umb' : 'look', 0.3); return t > 5.4; });
SOLO('D48F', ['10:30', '12:30'], 'D48', (ev, P, t)=>{ const F = C.FERRY.position, d = Math.hypot(F.x - P.w.x, F.z - P.w.z); P.w.yaw = yawTo(F.x - P.w.x, F.z - P.w.z);
  if (!ev.seen && d < 40) { ev.seen = true; ev.t0 = t; } setAct(P, ev.seen && t - ev.t0 < 2.4 ? 'wave' : 'look', 0.3); ev.near = d < 40; return ev.seen && t - ev.t0 > 5; });
const MEET = (id, win, a, b, ra, rb, secs, x = {}) => EV(id, { win, roles:[ra, rb], run(ev){ const A = BYID[a], B = BYID[b]; if (x.blanket) showComp(BYID[x.blanket].pp, 'blanket', true);
    setAct(A, ev.t < 1.5 ? 'nod' : 'idle', 0.4); setAct(B, ev.t < 1.5 ? 'nod' : 'idle', 0.4); return ev.t > secs; }, end(){ if (x.blanket) showComp(BYID[x.blanket].pp, 'blanket', false); } });
MEET('D50C', ['14:30', '15:40'], 'D50', 'D51', 'a', 'b', 8);
MEET('D53S', ['17:00', '18:00'], 'D53', 'D54', 'carer', 'sunny', 8, { blanket:'D54' });
SOLO('D52W', ['09:40', '10:30'], 'D52', (ev, P, t)=>{ setAct(P, 'idle', 0.4); return t > 5; });
PUT('D55P', ['17:40', '18:30'], 'D55', 'plate_r19', { x:-29.4, y:G + 0.01, z:-28.6, name:"at R19's door" });
// batch 11 — the shifts
SOLO('D58S', ['14:00', '14:40'], 'D58', (ev, P, t)=>{ const R = BYID.R21; P.w.yaw = yawTo(R.w.x - P.w.x, R.w.z - P.w.z); setAct(P, t < 2 ? 'nod' : 'look', 0.3); if (t < 2.4 && !R.hidden) setAct(R, 'nod', 0.3); return t > 4; });
MEET('D59R', ['14:00', '14:40'], 'D59', 'D62', 'a', 'b', 4);
SOLO('D60N', ['22:30', '23:40'], 'D60', (ev, P, t)=>{ P.w.yaw = yawTo(0, 1); setAct(P, 'look', 0.3); P.pp.head.rotation.y = Math.sin(t*1.3)*0.5; return t > 6; });
SOLO('D61L', ['18:30', '19:00'], 'D61', (ev, P, t)=>{ setAct(P, t > 0.6 && t < 4 ? 'reach' : 'look', 0.3); return t > 5; });
GIVE('D63D', ['17:30', '18:20'], 'D14', 'D63', 'supper_d63', 'giver', 'taker');
EV('D63G', { win:['19:30', '20:20'], roles:['p'], run(ev){ const P = BYID.D63, it = ITEMS.supper_d63; setAct(P, ev.t < 2.4 ? 'give' : 'nod', 0.3); if (ev.t > 2 && it.holder === 'D63') placeItem(it, { x:0, y:-50, z:0, hidden:true, name:'delivered' }); return ev.t > 3.6; } });
// D64: on the morning round, the chalk drawing (if it is still there): he stops, moves his rake round it, goes on
SOLO('D64K', ['07:30', '08:20'], 'D64', (ev, P, t)=>{ const dr = ITEMS.chalk_d28.m.visible; ev.drawing = dr; if (dr){ P.w.yaw = yawTo(-1, 0); setAct(P, t < 3 ? 'look' : 'reach', 0.3); } else setAct(P, 'look', 0.3); return t > (dr ? 6 : 2); });
SOLO('D65A', ['07:00', '07:50'], 'D65', (ev, P, t)=>{ setAct(P, 'wipe', 0.3); return t > 6; });
SOLO('D65B', ['09:00', '09:50'], 'D65', (ev, P, t)=>{ setAct(P, 'wipe', 0.3); return t > 6; });
SOLO('D66U', ['10:30', '11:10'], 'D66', (ev, P, t)=>{ P.w.yaw = yawTo(-1, 0); setAct(P, t < 5 ? 'arrange' : 'nod', 0.3); return t > 6.4; });
// E10 (02:15–02:45): the nurse at her own door at night, her own blanket on, an unopened bottle of water by her knee
EV('E10', { win:['02:15', '02:50'], roles:['nurse'], run(ev){ const P = BYID.K05; showComp(P.pp, 'blanket', true); P.seated = PL.H06_CHAIR; setAct(P, 'idle'); return ev.t > 6; },
  end(){ showComp(BYID.K05.pp, 'blanket', false); } });

// a person's part in an event: go to the slot, wait, play the part (the event drives the body), then stay until the next entry
function eventPart(P, e, pl, dt){ const ev = EVENTS[e.ev], w = P.w;
  if (pl && pl.room && !P.room){ // the event happens in the living room: in by the door
    const H = PL[P.def.room ? P.def.home : 'H01']; if (P.hidden) leaveHome(P, PL[P.def.home]); if (P.exit) return;
    if (enterHome(P, { door:PL.H01.door }, dt)){ intoRoom(P, 'H01'); } return; }
  if (pl && pl.room){ if (P.stage !== 'do'){ if (roomGo(P, pl.x, pl.z, dt)){ P.ryaw = pl.yaw; P.stage = 'do'; arrive(P); if (pl.seat) P.seated = pl; } return; } }
  else if (P.stage === 'go'){ if (e.carry && ITEMS[carryId(e.carry)].holder !== P.id) holdItem(ITEMS[carryId(e.carry)], P, 1);
    if (e.ev === 'E01'){ if (!P.seated && !RAIN.on){ const [tx, tz] = approachOf(pl); if (goTo(P, tx, tz, dt)){ P.seated = pl; P.sitK = 0; P.stage = 'do'; arrive(P); } return; } }
    const [tx, tz] = approachOf(pl);
    if (P.hold.basket || ITEMS.bread_delivery.holder === P.id) setAct(P, 'carry');
    if (goTo(P, tx, tz, dt)){ P.stage = 'do'; arrive(P); if (pl.seat){ P.seated = pl; P.sitK = 0; } } return; }
  w.held = true; if (ev.state !== 'run' || !ev.drives) { w.yaw += wrapA(pl.yaw - w.yaw)*Math.min(1, dt*3); if (ev.state === 'idle' || ev.state === 'done') setAct(P, P.seated ? 'idle' : 'look'); }
  if (!P.room && pl && P.seated) { }
}
function eventsTick(dt){ const d = mod1440(NOW), day = Math.floor(NOW/1440);
  for (const ev of Object.values(EVENTS)){ if (ev.off || (ev.need || []).some(id=>!BYID[id])) continue; const t0 = hm(ev.win[0]), t1 = hm(ev.win[1]);
    if (ev.day !== day && ev.state !== 'run'){ ev.state = 'idle'; ev.t = 0; ev.sub = 0; }
    if (ev.state === 'idle' && d >= t0 && d < t1){ const parts = PEOPLE.filter(P=>P.variant && P.variant.act === 'event' && P.variant.ev === ev.id);
      const ready = ev.roles.every(r=>parts.some(P=>P.variant.role === r && P.stage === 'do')) && (ev.need || []).every(id=>BYID[id].stage === 'do' && !BYID[id].hidden);
      if (ready){ ev.state = 'run'; ev.t = 0; ev.sub = 0; ev.day = day; ev.started = NOW; ev.drives = true; if (ev.setup) ev.setup(ev); ev.log.push([NOW, 'start']); } }
    if (ev.state === 'idle' && d >= t1 && ev.day !== day){ ev.day = day; ev.state = 'missed'; if (ev.miss) ev.miss(ev); ev.log.push([NOW, 'missed']); log('event missed', ev.id, 'day', day); }
    if (ev.state === 'run'){ ev.t += dt; let done = false; try { done = ev.run(ev); } catch (err){ log('event error', ev.id, err.message); done = true; }
      if (done || d >= t1 + 45){ ev.state = 'done'; ev.drives = false; ev.ended = NOW; if (ev.end) ev.end(ev); ev.log.push([NOW, 'done']); } } } }

/* ---------- animals' days ---------- */
const CAT = { id:'A01', ...makeCat(), ...KV('cafe', -22.0, -15.8), y:G, yaw:0, moving:false, sp:1.0, goal:null, path:null, pj:0, lie:0 };
const DOG = { id:'A02', ...makeDog(), ...KV('H01', -55.8, -28.5), y:G, yaw:0, moving:false, lie:0, leash:null };
const PIGEONS = [0, 1, 2, 3, 4, 5, 6, 7].map(i=>({ id:'A' + String(3 + i).padStart(2, '0'), i, ...makePigeon(i), x:hash(i, 1)*4 - 2, z:6 + hash(i, 2)*2, y:G, yaw:hash(i, 3)*6, fly:0, sx:0, sz:0 }));
ANIMALS.push(CAT, DOG, ...PIGEONS);
// ---- batch 5 animals: the crow (A11), three ducks (A12–A14), five gulls (A15–A19); each a fixed individual with its own day ----
function makeBird(cs, s, duck){ const g = new THREE.Group(); g.userData.dyn = true; scene.add(g);
  if (duck){ animalBox(g, 0.42, 0.2, 0.26, cs[0], 0, 0.0, 0, 0.08); animalBox(g, 0.16, 0.08, 0.2, cs[1], -0.22, 0.1, 0, 0.03); }
  else { animalBox(g, 0.32, 0.18, 0.18, cs[0], 0, 0.06, 0, 0.05); animalBox(g, 0.16, 0.06, 0.22, cs[1], -0.19, 0.12, 0, 0.02); }
  const wings = [-1, 1].map(sd=>{ const w = new THREE.Group(); w.position.set(0, duck ? 0.14 : 0.18, sd*0.08); g.add(w); animalBox(w, 0.22, 0.03, 0.26, cs[1], 0, 0, sd*0.13, 0.01); w.visible = !duck; return w; });
  const head = new THREE.Group(); head.position.set(duck ? 0.22 : 0.18, duck ? 0.2 : 0.22, 0); g.add(head); animalBox(head, 0.13, 0.13, 0.12, cs[2], 0, -0.06, 0, 0.03); animalBox(head, 0.08, 0.035, 0.05, cs[3], 0.09, -0.03, 0, 0.01);
  g.scale.setScalar(s); return { g, head, wings }; }
const CROW = { id:'A11', ...makeBird(['#1e1c24', '#2a2832', '#1a1820', '#3a3a40'], 1.15), x:-37.4, z:-40.2, y:G + 3.1, yaw:0, fly:0, moving:false, state:'nest' };
const NEST = { x:-37.4, y:G + 3.05, z:-40.2 };
{ const pole = new THREE.Mesh(rbox(0.12, 3.0, 0.12, 0.03), matOf('#6a5a4a')); pole.position.set(NEST.x, G + 1.5, NEST.z); pole.castShadow = true; PROPS.add(pole);
  const nest = new THREE.Mesh(rbox(0.5, 0.14, 0.5, 0.07), matOf('#8a6a4a')); nest.position.set(NEST.x, NEST.y - 0.02, NEST.z); PROPS.add(nest);
  WORLD.addCollider({ cx:NEST.x, cz:NEST.z, ux:1, uz:0, hx:0.08, hz:0.08, y0:G, y1:G + 3, glass:false, owner:'nest pole', name:'nest pole' }); }
makeItem('blue_cap', 'chalk', { x:6.2, y:G + 0.01, z:9.4, name:'plaza (dropped)' }, '#3a6ad0'); ITEMS.blue_cap.m.scale.set(0.55, 0.6, 0.7);
const POND_C = { x:-25, z:-36.5 }, STONE = { x:-22.0, z:-35.3 };
{ const st = new THREE.Mesh(rbox(0.5, 0.18, 0.4, 0.08), matOf('#9a96a0')); st.position.set(STONE.x + 0.3, G + 0.04, STONE.z); PROPS.add(st); }
const DUCKS = [['A12', ['#f4f0e8', '#d8d0c0', '#3a8a5a', '#f49a3a'], 1.0], ['A13', ['#a8805a', '#8a6a4a', '#7a5a3a', '#f4a83a'], 0.88], ['A14', ['#e8e4dc', '#c8c0b0', '#3a6a8a', '#f49a3a'], 0.94]]
  .map(([id, cs, sc], i)=>({ id, i, ...makeBird(cs, sc, true), x:POND_C.x - 3.2, z:POND_C.z - 0.6 + i*0.6, y:G + 0.02, yaw:0, moving:false, home:[POND_C.x - 3.2 + (i % 2)*0.3, POND_C.z - 0.6 + i*0.6] }));
const GULLS = [15, 16, 17, 18, 19].map((n, i)=>({ id:'A' + n, i, ...makeBird([i % 2 ? '#f4f4f8' : '#ffffff', i === 3 ? '#5a5a66' : '#9aa0aa', '#ffffff', '#f4c83a'], 0.95 + (i % 3)*0.06), post:[64 + i*5, 1.45], x:64 + i*5, z:1.45, y:G + 1.2, yaw:0, moving:false, fly:0, mode:'post', t:0 }));
ANIMALS.push(CROW, ...DUCKS, ...GULLS);
// who can be looked through, and with which lens (index's: cat/dog/bird)
const VIEW_ANIMALS = [{ id:'A01', A:CAT, vk:'cat' }, { id:'A02', A:DOG, vk:'dog' }, ...PIGEONS.map(B=>({ id:B.id, A:B, vk:'pigeon' })), { id:'A11', A:CROW, vk:'pigeon' }, ...DUCKS.map(D=>({ id:D.id, A:D, vk:'pigeon' })), ...GULLS.map(B=>({ id:B.id, A:B, vk:'pigeon' }))];
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); DOG.leash = new THREE.Line(g, new THREE.LineBasicMaterial({ color:'#d83a4a' })); DOG.leash.frustumCulled = false; scene.add(DOG.leash); }
const CAT_DAY = [['00:00', 'sleep', -22.2, -15.9], ['05:00', 'walk', -26.5, -15.6], ['08:00', 'sun', -14.6, -4.8], ['11:00', 'sleep', -23.4, -15.9], ['13:50', 'sun', -21.8, -1.3], ['14:25', 'sit', 0.8, -9.9], ['16:20', 'sit', -18.6, -2.4], ['18:40', 'wait', -22.3, -15.75], ['19:35', 'walk', -17.5, -15.6], ['23:00', 'sleep', -22.2, -15.9]];
CAT_DAY.forEach(e=>{ const p = e[2] > -5 ? PN(e[2], e[3]) : KV('cafe', e[2], e[3]); e[2] = p.x; e[3] = p.z; });   // (v6: the café's back and front, the plaza bench)
const AS = (C.TIMECFG && C.TIMECFG.animal) || 1;             // animals share the same setting
function animalMove(A, tx, tz, sp, dt, r = 0.18){ const dx = tx - A.x, dz = tz - A.z, d = Math.hypot(dx, dz); if (d < 0.2){ A.moving = false; return true; }
  const s = Math.min(d, sp*dt), body = { x:A.x, z:A.z, y:A.y, r }; WORLD.move(body, dx/d*s, dz/d*s, { dt }); const mv = Math.hypot(body.x - A.x, body.z - A.z);
  A.x = body.x; A.z = body.z; A.y = body.y; A.moving = mv > 1e-4; A.yaw = Math.atan2(dx, dz); if (mv < s*0.2){ A.stuck = (A.stuck || 0) + dt; } else A.stuck = 0; return false; }
function catTick(dt){ const d = mod1440(NOW); let k = 0; for (let i=0;i<CAT_DAY.length;i++) if (hm(CAT_DAY[i][0]) <= d) k = i; const [, what, tx0, tz0] = CAT_DAY[k];
  let tx = tx0, tz = tz0; if (EVENTS.E08.state === 'run' && EVENTS.E08.catFed){ ({ x:tx, z:tz } = KV('cafe', -22.1, -15.75)); }
  if (Math.hypot(tx - CAT.x, tz - CAT.z) > 0.3){ if (!CAT.goalK || CAT.goalK !== k + ',' + tx){ CAT.goalK = k + ',' + tx; CAT.path = WORLD.path(CAT.x, CAT.z, tx, tz); CAT.pj = 1; }
    const P = CAT.path; if (P && CAT.pj < P.length){ const q = P[CAT.pj]; if (animalMove(CAT, q.x, q.z, CAT.sp*AS, dt)) CAT.pj++; } else animalMove(CAT, tx, tz, CAT.sp*AS, dt); CAT.lie = Math.max(0, CAT.lie - dt*2); }
  else { CAT.moving = false; const eat = EVENTS.E08.state === 'run' && EVENTS.E08.catFed; CAT.lie = Math.min(1, CAT.lie + dt*(what === 'sleep' || what === 'sun' ? 0.8 : 0)); if (eat) { const b = KV('cafe', -22.1, -15.35); CAT.yaw = Math.atan2(b.x - CAT.x + 0.0001, b.z - CAT.z); } CAT.eat = eat; } }
function dogTick(dt){ const G2 = BYID.K02; let inRoom = G2.room === 'H01';
  if (inRoom){ DOG.room = true; const b = PL.H01_DOGBED, s = PL.H01_ARMCHAIR; const tx = G2.seated ? b.x : G2.rx - 0.7, tz = G2.seated ? b.z : G2.rz + 0.3; const dx = tx - DOG.x, dz = tz - DOG.z, d = Math.hypot(dx, dz);
    if (DOG.y > -30){ DOG.x = G2.rx; DOG.z = G2.rz; } DOG.y = ROOM.y0; if (d > 0.1){ DOG.x += dx/d*Math.min(d, 1.0*dt); DOG.z += dz/d*Math.min(d, 1.0*dt); DOG.yaw = Math.atan2(-dz, dx); DOG.moving = true; } else { DOG.moving = false; } DOG.lie = G2.seated && d < 0.2 ? Math.min(1, DOG.lie + dt) : 0; return; }
  if (DOG.room){ DOG.room = false; DOG.x = G2.w.x + 0.6; DOG.z = G2.w.z - 0.4; DOG.y = WORLD.floorAt(DOG.x, DOG.z); }
  if (G2.hidden){ DOG.moving = false; return; }
  const w = G2.w, c = Math.cos(w.yaw), s = Math.sin(w.yaw), tx = w.x + c*0.5 + s*0.75, tz = w.z - s*0.5 + c*0.75, d = Math.hypot(tx - DOG.x, tz - DOG.z);
  if (d > 0.25){ const body = { x:DOG.x, z:DOG.z, y:DOG.y, r:0.18 }, sp = Math.min(d, (d > 1.5 ? 1.6 : 1.0)*AS*dt); WORLD.move(body, (tx - DOG.x)/d*sp, (tz - DOG.z)/d*sp, { dt }); DOG.moving = Math.hypot(body.x - DOG.x, body.z - DOG.z) > 1e-4; DOG.yaw = Math.atan2(-(tz - DOG.z), tx - DOG.x); DOG.x = body.x; DOG.z = body.z; DOG.y = body.y; if (d > 6){ DOG.x = tx; DOG.z = tz; } }
  else { DOG.moving = false; DOG.yaw += wrapA(w.yaw - DOG.yaw)*Math.min(1, dt*2); }
  DOG.lie = !w.moving && G2.seated ? Math.min(1, DOG.lie + dt*0.7) : Math.max(0, DOG.lie - dt*3); }
// pigeons: on the plaza by day, onto the crumbs when there are some (the white one last, to the far ones), up onto the bakery roof at night
const ROOST = [[-10.4, 3.1], [-9.8, 3.0], [-9.2, 3.1], [-10.4, 3.7], [-9.2, 3.8], [-10.3, 4.2], [-9.7, 4.3], [-9.1, 4.2]];   // (v6: the plaza kiosk's roof)
const ROOST_Y = G + 2.42;
function pigeonTick(dt){ const d = mod1440(NOW), night = d < hm('06:30') || d > hm('19:30'), feed = EVENTS.E01.state === 'run' || (EVENTS.E01.state === 'done' && NOW - (EVENTS.E01.ended || 0) < 40);   // (they stay on the crumbs a while: the white one's late meal can be seen)
  const base = EVENTS.E01.state === 'run' && EVENTS.E01.base ? EVENTS.E01.base : RAIN.on ? { x:5.6, z:18.4 } : { x:4.05, z:5.5 };
  const mit = ITEMS.mitten_red, W0 = PIGEONS[0];
  if (d >= hm('13:20') && d < hm('14:30') && !night && ((mit.place && mit.place.name === 'café eave') || mit.holder === 'A03')){   // E02, the pigeon's part
    const eave = { ...KV('cafe', -21.6, -4.7), y:G + 3.25 }, door = { ...KV('cafe', -21.0, -2.6), y:G };
    if (mit.holder !== 'A03'){ if (birdFly(W0, { x:eave.x + 0.1, y:eave.y - 0.05, z:eave.z }, dt, 2.6)){ W0.carryT = (W0.carryT || 0) + dt; W0.peck = true; if (W0.carryT > 1.5){ mit.m.parent && mit.m.parent.remove(mit.m); W0.head.add(mit.m); mit.m.position.set(0.1, -0.12, 0); mit.m.scale.setScalar(0.9); mit.state = 'heldBy'; mit.holder = 'A03'; mit.place = null; mit.log.push([NOW, 'held', 'A03']); W0.carryT = 0; } } }
    else { W0.carry = true; if (birdFly(W0, { x:door.x, y:Math.max(door.y, W0.y - 0.5*dt), z:door.z }, dt, 0.7) && W0.y <= door.y + 0.02){ placeItem(mit, { ...door, y:G + 0.01, name:'by the café door' }); W0.carry = false; } } }
  PIGEONS.forEach(B=>{ if (B === W0 && (W0.carry || (mit.holder !== 'A03' && mit.place && mit.place.name === 'café eave' && d >= hm('13:20') && d < hm('14:30') && !night))) return;
    const roof = ROOST[B.i], up = night ? 1 : 0; B.fly += (up - B.fly)*0;
    if (night){ if (!B.roost){ B.flyT = 0; B.roost = true; B.from = [B.x, B.z, B.y]; } B.flyT = Math.min(1, (B.flyT || 0) + dt/2.5); const k = smooth(0, 1, B.flyT);
      B.x = lerp(B.from[0], roof[0], k); B.z = lerp(B.from[1], roof[1], k); B.y = lerp(B.from[2], ROOST_Y, k) + Math.sin(k*Math.PI)*2.5; B.moving = B.flyT < 1; B.yaw = Math.atan2(-(roof[1] - B.from[1]), roof[0] - B.from[0]); return; }
    if (B.roost){ B.flyT = Math.max(0, (B.flyT || 1) - dt/2.5); const k = smooth(0, 1, B.flyT); const gx = base.x + hash(B.i, 1)*3 - 1.5, gz = base.z + hash(B.i, 2)*1.6 - 0.8; B.x = lerp(gx, roof[0], k); B.z = lerp(gz, roof[1], k); B.y = lerp(WORLD.floorAt(gx, gz), ROOST_Y, k) + Math.sin(k*Math.PI)*2.5; if (B.flyT <= 0) B.roost = false; return; }
    // targets: a crumb (the white one waits, then takes a far one), or a wander point near the base
    let tx, tz; const tt = C.SIM.steps/30;
    if (feed && EVENTS.E01.crumbs && (B.i > 0 || EVENTS.E01.t > 6)){ const n = EVENTS.E01.crumbs; const ci = B.i === 0 ? Math.min(n - 1, 8) : (B.i*7) % n; const m = new THREE.Matrix4(); CRUMBS.getMatrixAt(ci, m); tx = m.elements[12] - 0.1; tz = m.elements[14]; }
    else { const k = Math.floor(tt/6 + B.i*0.7); tx = base.x + (hash(B.i*13 + k, 1) - 0.5)*4.5; tz = base.z + (hash(B.i*13 + k, 2) - 0.5)*2.2; }
    const dx = tx - B.x, dz = tz - B.z, dd = Math.hypot(dx, dz); B.y = WORLD.floorAt(B.x, B.z);
    if (dd > 0.15){ const s = Math.min(dd, 0.55*AS*dt); B.x += dx/dd*s; B.z += dz/dd*s; B.yaw = Math.atan2(-dz, dx); B.moving = true; } else { B.moving = false; B.peck = feed; } });
  if (EVENTS.E01.state === 'done' && CRUMBS.count > 0 && NOW - (EVENTS.E01.ended || 0) > 45){ CRUMBS.count = 0; } }
// the crow: on its pole by the tower; 10:40 it flies down to the plaza, takes the blue bottle cap (11:00), carries it back to the nest
const lerpF = (a, b, k) => a + (b - a)*k;
function birdFly(B, to, dt, sp = 3.2){ const dx = to.x - B.x, dz = to.z - B.z, dy = to.y - B.y, d = Math.hypot(dx, dz, dy); if (d < 0.08){ B.moving = false; B.flying = false; return true; }
  const s = Math.min(d, sp*AS*dt); B.x += dx/d*s; B.z += dz/d*s; B.y += dy/d*s; if (Math.hypot(dx, dz) > 0.05) B.yaw = Math.atan2(-dz, dx); B.moving = true; B.flying = true; return false; }
function crowTick(dt){ const d = mod1440(NOW), C2 = CROW, cap = ITEMS.blue_cap, day = Math.floor(NOW/1440);
  if (d < hm('05:00') && cap.holder !== 'A11' && cap.place && cap.place.name === 'crow nest' && C2.capDay !== day){ placeItem(cap, { x:6.2, y:G + 0.01, z:9.4, name:'plaza (dropped)' }); }   // (each morning another cap lies on the plaza)
  const at = { x:cap.m.position.x - 0.2, y:G, z:cap.m.position.z };
  if (d >= hm('10:30') && d < hm('11:50') && C2.capDay !== day){
    if (C2.state === 'nest' || C2.state === 'down'){ C2.state = 'down'; if (birdFly(C2, { x:at.x, y:at.y + Math.max(0, Math.hypot(at.x - C2.x, at.z - C2.z) > 3 ? 4 : 0), z:at.z }, dt, 6.5) && Math.abs(C2.y - G) < 0.1){ C2.state = 'ground'; C2.t = 0; } }
    else if (C2.state === 'ground'){ C2.t += dt; C2.peck = true; if (C2.t > 3 && cap.holder !== 'A11'){ cap.m.parent && cap.m.parent.remove(cap.m); C2.head.add(cap.m); cap.m.position.set(0.12, -0.05, 0); cap.m.scale.setScalar(1/C2.g.scale.x*0.6); cap.state = 'heldBy'; cap.holder = 'A11'; cap.place = null; cap.log.push([NOW, 'held', 'A11']); }
      if (C2.t > 5){ C2.state = 'up'; C2.peck = false; } }
    else if (C2.state === 'up'){ const mid = Math.hypot(NEST.x - C2.x, NEST.z - C2.z) > 2; if (birdFly(C2, { x:NEST.x, y:mid ? NEST.y + 2.5 : NEST.y, z:NEST.z }, dt, 6.5) && !mid){ placeItem(cap, { x:NEST.x + 0.08, y:NEST.y + 0.06, z:NEST.z, name:'crow nest' }); cap.m.scale.set(0.55, 0.6, 0.7); C2.capDay = day; C2.state = 'nest'; } } }
  else if (C2.state !== 'nest'){ if (birdFly(C2, NEST, dt)) C2.state = 'nest'; } }
// the ducks: twice a day the white one leads from the edge into the pond; the brown one falls behind and catches up; the blue-headed one goes to its stone
const DUCK_RUN = [hm('08:00'), hm('16:00')];
function duckTick(dt){ const d = mod1440(NOW), run = DUCK_RUN.find(t0=>d >= t0 && d < t0 + 60);
  DUCKS.forEach(D=>{ let tx = D.home[0], tz = D.home[1];
    if (run !== undefined){ const u = (d - run)/60, L0 = DUCKS[0];
      if (D.i === 0){ tx = lerpF(POND_C.x - 3.2, POND_C.x + 0.8, Math.min(1, u*2.5)); tz = POND_C.z + Math.sin(u*6)*0.3; D.stage = u < 0.4 ? 'lead' : 'stop'; }
      else if (D.i === 1){ const lag = u < 0.15 ? 0 : u < 0.4 ? 1.8 : Math.max(0, 1.8 - (u - 0.4)*8); tx = L0.x - 0.7 - lag; tz = L0.z + 0.5; D.lag = lag; }
      else { if (u < 0.2){ tx = L0.x - 0.9; tz = L0.z - 0.4; D.stage = 'follow'; } else if (u < 0.7){ tx = STONE.x - 0.25; tz = STONE.z; D.stage = Math.hypot(D.x - tx, D.z - tz) < 0.4 ? 'stone' : 'toStone'; } else { tx = L0.x - 0.6; tz = L0.z - 0.5; D.stage = 'back'; } } }
    else D.stage = 'rest';
    const dx = tx - D.x, dz = tz - D.z, dd = Math.hypot(dx, dz), sp = (D.i === 1 && D.lag > 1.5 ? 0.12 : D.i === 1 && D.lag !== undefined ? 0.45 : D.i === 2 ? 0.5 : 0.3)*AS;
    if (dd > 0.05){ const s = Math.min(dd, sp*dt); D.x += dx/dd*s; D.z += dz/dd*s; D.yaw = Math.atan2(-dz, dx); D.moving = true; } else D.moving = false; D.y = G + 0.02; }); }
// the gulls: each has its post on the pier rail; in turn (its own rhythm) it flies out to glide by the ferry, then comes back to the same post
const GULL_FISH = { at:null, eaten:false, t:0 };
function gullTick(dt){ const F = C.FERRY.position, tt = C.SIM.steps/30, d = mod1440(NOW), day = d > hm('06:00') && d < hm('19:30');
  GULLS.forEach(B=>{ if (B.i === 0 && GULL_FISH.at){ const f = GULL_FISH.at; B.mode = 'fish'; if (birdFly(B, { x:f.x - 0.2, y:Math.hypot(f.x - B.x, f.z - B.z) > 3 ? G + 3 : G, z:f.z }, dt, 14) && Math.abs(B.y - G) < 0.05){ B.peck = true; GULL_FISH.t += dt; if (GULL_FISH.t > 2.2){ GULL_FISH.eaten = true; B.peck = false; } } B.near = 99; return; }
    const cyc = (tt + B.i*13) % 70, follow = day && cyc < 30; B.mode = follow ? 'follow' : 'post';
    if (follow){ const a = tt*0.6 + B.i*1.3; birdFly(B, { x:F.x - 4 + Math.cos(a)*5, y:G + 5 + B.i*0.6 + Math.sin(a*1.7)*0.6, z:F.z + Math.sin(a)*5 }, dt, 9); }
    else { const p = B.post, far = Math.hypot(p[0] - B.x, p[1] - B.z) > 2.5; if (birdFly(B, { x:p[0], y:far ? G + 4 : G + 1.2, z:p[1] }, dt, 8) && !far) { B.yaw = Math.PI; B.atPostT = (B.atPostT || 0) + dt; } else B.atPostT = 0; }
    B.near = Math.hypot(F.x - B.x, F.z - B.z); }); }
function poseAnimals(t, dt){
  [CROW, ...DUCKS, ...GULLS].forEach(B=>{ B.g.position.set(B.x, B.y, B.z); B.g.rotation.y = B.yaw; const fl = B.flying ? Math.sin(t*(B === CROW ? 10 : 7) + (B.i || 0))*0.7 : 0;
    B.wings.forEach((w, k)=>{ w.rotation.x = (k ? 1 : -1)*fl; }); B.head.rotation.z = B.peck ? -0.5 + Math.sin(t*6)*0.4 : 0; });
  // cat: lying squashes it, the tail sways, head down to the bowl
  CAT.g.position.set(CAT.x, CAT.y, CAT.z); CAT.g.rotation.y = CAT.yaw; CAT.g.scale.set(CAT.s, CAT.s*(1 - 0.25*CAT.lie), CAT.s*(1 + 0.05*CAT.lie)); CAT.tail.rotation.y = Math.sin(t*2)*0.4; CAT.head.rotation.x = CAT.eat ? 0.5 + Math.sin(t*6)*0.1 : CAT.lie*0.3;
  CAT.g.position.y += CAT.moving ? Math.abs(Math.sin(t*10))*0.02 : 0; if (CAT.paw) CAT.head.rotation.x = 0.6 + Math.sin(t*9)*0.25;
  DOG.g.position.set(DOG.x, DOG.y + (DOG.moving ? Math.abs(Math.sin(t*12))*0.03 : 0) - DOG.lie*0.1, DOG.z); DOG.g.rotation.y = DOG.yaw; DOG.tail.rotation.y = Math.sin(t*(DOG.moving ? 14 : 5))*0.5;
  DOG.legs.forEach((l, i)=>{ l.rotation.z = DOG.moving ? Math.sin(t*12 + (i%2 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0))*0.5 : 0; l.scale.y = 1 - DOG.lie*0.6; });
  // the lead: from the collar to grandma's left hand
  const G2 = BYID.K02, on = !G2.hidden && !G2.room && !DOG.room && !G2.seated && G2.pp.g.visible; DOG.leash.visible = on;
  if (on){ const a = DOG.g.localToWorld(new THREE.Vector3(0.22, 0.38, 0)), b2 = G2.pp.hands[0].getWorldPosition(new THREE.Vector3()); if (!isFinite(a.x + b2.x)) return; const p = DOG.leash.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b2.x, b2.y, b2.z); p.needsUpdate = true; }
  PIGEONS.forEach(B=>{ B.g.position.set(B.x, B.y, B.z); B.g.rotation.y = B.yaw; B.head.position.x = 0.17 + (B.moving ? Math.max(0, Math.sin(t*9 + B.i))*0.05 : 0); B.head.rotation.z = B.peck && !B.moving ? -0.6 + Math.sin(t*5 + B.i)*0.5 : 0; });
}

/* ---------- posing the people ---------- */
const _v = new THREE.Vector3();
function posePerson(P, t, dt){ const pp = P.pp, w = P.w, act = P.act ? ACTS[P.act] : null;
  if (P.hidden){ pp.g.visible = false; return; }
  pp.g.visible = true;
  if (!Number.isFinite(pp.g.rotation.y)){ pp.g.rotation.y = Number.isFinite(w.yaw) ? w.yaw : 0; if (!P.nanLogged){ P.nanLogged = true; log('yaw NaN reset', P.id, P.act, P.variant && P.variant.act); } }   // (one NaN turn would stick for good)
  if (P.room){ const sat = !!P.seated; if (sat){ C.sitPose(pp); const s = P.seated; pp.g.position.set(s.x - Math.cos(s.yaw)*0.08, ROOM.y0 + (s.top || 0.45) + 0.06 - pp.LL*pp.S, s.z + Math.sin(s.yaw)*0.08); pp.g.rotation.y = s.yaw; }
    else { C.walkPose(pp, P.rx, P.rz, P.ryaw, !!pp.walking, t, dt, ROOM.y0); pp.walking = false; } w.x = pp.g.position.x; w.z = pp.g.position.z; w.y = pp.g.position.y; }
  else if (P.driving){ C.sitPose(pp); const s = carSeatWorld(); pp.g.position.set(s.x, s.y + 0.06 - pp.LL*pp.S, s.z); pp.g.rotation.y = R22CAR.g.rotation.y; }
  else if (w.ride){ const TC = C.TC, ly = w.sit ? TC.floor + 0.46 + 0.04 - pp.LL*pp.S : TC.floor, p = C.tramWorld(w.ride.lx, ly, w.ride.lz), yaw = C.TRAM.rotation.y;
    if (w.sit){ C.sitPose(pp); pp.g.position.copy(p); pp.g.rotation.y = yaw + (w.sit.face > 0 ? 0 : Math.PI); w.x = p.x; w.z = p.z; w.y = p.y; }
    else { w.x = p.x; w.z = p.z; w.y = p.y; C.walkPose(pp, p.x, p.z, w.yaw, w.moving, t, dt, p.y); } }
  else if (P.seated && !P.room){ const s = P.seated, ap = approachOf(s); P.sitK = Math.min(1, (P.sitK ?? 1) + dt/0.6); let k = P.standUp > 0 ? smooth(0, 0.6, P.standUp) : smooth(0, 1, P.sitK);
    if (k > 0.35) C.sitPose(pp); else C.walkPose(pp, ap[0], ap[1], s.yaw, false, t, dt, w.y);
    const gx = s.x - Math.cos(s.yaw)*0.08, gz = s.z + Math.sin(s.yaw)*0.08, fy = WORLD.floorAt(ap[0], ap[1]);
    pp.g.position.set(lerp(ap[0], gx, k), lerp(fy, G + (s.top || 0.47) + 0.06 - pp.LL*pp.S + (WORLD.floorAt(s.x, s.z) - G), k), lerp(ap[1], gz, k)); pp.g.rotation.y = s.yaw;
    w.x = ap[0]; w.z = ap[1]; w.y = fy; w.yaw = s.yaw; }
  else C.walkPose(pp, w.x, w.z, w.yaw, w.moving, t, dt, w.y);
  // crouching (setting down the cat's bowl): the knees bend and the body goes down
  if (P.act === 'crouch' && !P.seated){ const k = P.actK; pp.g.position.y -= 0.32*k; for (let i=0;i<2;i++){ pp.legs[i].rotation.z = 1.2*k; pp.shins[i].rotation.z = -1.7*k; pp.feet[i].rotation.z = 0.5*k; } }
  // the action layer over the arms, the lean and the head
  if (act){ const k = P.actK, A = act(P.actT, P, k); const sw = w.moving ? 0.35 : 1;
    pp.arms[0].rotation.z = lerp(pp.arms[0].rotation.z, A[0], k*sw); pp.fores[0].rotation.z = lerp(pp.fores[0].rotation.z, A[1], k*sw);
    pp.arms[1].rotation.z = lerp(pp.arms[1].rotation.z, A[2], k); pp.fores[1].rotation.z = lerp(pp.fores[1].rotation.z, A[3], k);
    pp.up.rotation.z = lerp(-pp.hunch, -pp.hunch + A[4], k); pp.head.rotation.z = lerp(0, A[5], k); pp.head.rotation.y = lerp(0, A[6], k); }
  else { pp.up.rotation.z = -pp.hunch; pp.head.rotation.z *= 0.9; pp.head.rotation.y *= 0.9; }
  // a held cup or basket keeps the arm in front (no swinging it); the cane hand keeps the cane down
  if (!P.act && Object.keys(P.hold).length && w.moving){ pp.arms[1].rotation.z = 0.45; pp.fores[1].rotation.z = 1.1; }
  // the umbrella: opened under open sky in the rain (it takes half a second), closed under a roof
  const want = RAIN.on && UMB_OK(P) && !covered(w.x, w.z, w.y + 2.3) ? 1 : 0; P.umbK += (want - P.umbK)*Math.min(1, dt*3);
  pp.umb.visible = P.umbK > 0.02; pp.umb.scale.set(0.25 + 0.75*P.umbK, 1, 0.25 + 0.75*P.umbK);
  if (P.umbK > 0.3 && !act && !Object.keys(P.hold).length){ pp.arms[1].rotation.z = 0.35; pp.fores[1].rotation.z = 1.5; }
  showComp(pp, 'raincoat', RAIN.on && P.id === 'R22' && pp.outfit === 'work');
}

/* ---------- placing everyone where their day has them at the start (a test instance may start at any hour) ---------- */
function placeAll(){ NOW = C.worldMin(); RAIN.on = WX.W.cur.rain > 0.35; const d = mod1440(NOW);
  // (also used by the developer's time jumps: everyone is first taken out of whatever they were in the middle of)
  PEOPLE.forEach(P=>{ const w = P.w; P.room = null; P.exit = null; P.hidden = false; P.hiddenAt = null; P.seated = null; P.driving = false; P.standUp = 0; P.sub = 0; P.act = null; P.arrived = -1; P.goal = null;
    w.hidden = false; w.inside = null; w.ride = null; w.sit = null; w.path = null; P.pp.g.visible = true; showComp(P.pp, 'blanket', false); });
  DOG.room = false; CRUMBS.count = 0; parkCar('CARPARK');
  Object.values(EVENTS).forEach(ev=>{ ev.state = 'idle'; ev.day = -1; ev.t = 0; ev.sub = 0; });
  PEOPLE.forEach(P=>{ const idx = activeIndex(P, NOW); const it = P.plan[idx]; startEntry(P, idx, true); const e = P.variant, w = P.w;
    // between the departure and the arrival: somewhere on the way (the fraction of the path); otherwise at the place
    const prev = P.plan[(idx - 1 + P.plan.length) % P.plan.length], a = outsideOf(placeOf(P, prev.e)), b = outsideOf(placeOf(P, e)) || a;
    let dep = it.dep, arr = it.t; if (dep > d) { dep -= 1440; arr -= 1440; } const f = it.travelSec > 0 ? clamp((d - dep)/Math.max(1, arr - dep - 6), 0, 1) : 1;
    const setAt = (x, z) => { w.x = x; w.z = z; w.y = WORLD.floorAt(x, z); w.path = null; };
    if (['home', 'shell', 'off'].includes(e.act) && f >= 1){ if (e.act === 'home' && P.def.room){ intoRoom(P, P.def.room); const s = PL[e.spot || 'H01_ARMCHAIR']; P.rx = s.x; P.rz = s.z; P.ryaw = s.yaw; if (s.seat) P.seated = s; }
      else { const H = e.act === 'home' ? PL[P.def.home] : pl0(e) || PL.PIER; setAt(H ? (H.door ? H.door.front[0] : H.x) : 0, H ? (H.door ? H.door.front[1] : H.z) : 0); hide(P, e.act === 'off' ? 'off' : (e.at || P.def.home)); }
      setOutfit(P.pp, e.outfit || (e.act === 'home' ? 'home' : P.pp.outfit)); P.stage = 'do'; P.arrived = P.cur; return; }
    if (e.act === 'tram' || e.act === 'drive' || e.follow && P.id === 'K04'){ /* they start where the last part ended */ }
    if (P.visitor && (prev.e.act === 'off') && f < 1 && e.enterFrom){ }
    const outfitNow = e.outfit || prev.e.outfit; if (outfitNow && outfitNow !== 'home') setOutfit(P.pp, outfitNow); else if (!e.outfit && P.pp.outfit === 'home' && !['home'].includes(e.act)) setOutfit(P.pp, P.def.look.outfits.work && ['work', 'event'].includes(e.act) ? 'work' : 'casual');
    if (P.def.visitor && d < hm('09:00')){ hide(P, 'off'); return; }
    const pth = a && b ? WORLD.path(a.x, a.z, b.x, b.z) : null;
    if (f < 1 && pth && pth.length > 1 && e.act !== 'tram' && e.act !== 'drive'){ let L = 0; const seg = []; for (let i=1;i<pth.length;i++){ const l = Math.hypot(pth[i].x - pth[i-1].x, pth[i].z - pth[i-1].z); seg.push(l); L += l; }
      let want = L*f; for (let i=1;i<pth.length;i++){ if (want <= seg[i-1]){ const q0 = pth[i-1], q1 = pth[i], u = want/seg[i-1]; setAt(q0.x + (q1.x - q0.x)*u, q0.z + (q1.z - q0.z)*u); w.yaw = Math.atan2(-(q1.z - q0.z), q1.x - q0.x); break; } want -= seg[i-1]; } return; }
    if (e.act === 'drive'){ setAt(DRIVE.carStand.x, DRIVE.carStand.z - (e.to === 'CARPARK' ? 0 : 0)); if (e.to === 'CARPARK'){ parkCar('HARBOUR_PARK'); const dw = carDoorWorld(); setAt(dw.x, dw.z); } return; }
    if (e.act === 'tram'){ const wp = PL[e.wait]; setAt(wp.x, wp.z); P.sub = 1; return; }
    const pl = pl0(e) || b; if (!pl) return; if (pl.room){ intoRoom(P, 'H01'); P.rx = pl.x; P.rz = pl.z; P.ryaw = pl.yaw; if (pl.seat) P.seated = pl; P.stage = 'do'; return; }
    if (e.follow){ const L2 = BYID[e.follow]; setAt(L2.w.x - 0.8, L2.w.z + 0.6); return; }
    const [sx, sz] = approachOf(pl); setAt(sx, sz); P.sitK = 1; w.yaw = pl.yaw; P.stage = 'do'; P.arrived = P.cur; if (pl.seat) P.seated = pl; if (e.hold) takeOut(P, e.hold); });
  { const R = BYID.R22, e = R.variant; if (e && (e.at === 'HARBOUR_CRATES' || (e.act === 'drive' && e.to === 'CARPARK'))) parkCar('HARBOUR_PARK'); }
  // the items: where the day has them by this hour (a test instance starting late finds the bread already at the café)
  if (d >= hm('07:55') && d < hm('18:30')) placeItem(ITEMS.bread_delivery, { ...PL.CAFE_COUNTER_TOP2, name:'cafe counter' });
  if (d >= hm('09:45') && d < hm('16:20')) placeItem(ITEMS.cup_k07, { ...PL.K07_TABLE_TOP, name:'window table' });
  if (d >= hm('02:30') || d < hm('01:00')){ ITEMS.mitten_blue.mended = true; ITEMS.mitten_blue.m.userData.stitch.visible = true; }       // mended last night
  if (d >= hm('13:05') && d < hm('15:30') && ITEMS.mitten_blue.mended) holdItem(ITEMS.mitten_blue, BYID.R15, 1);     // taken out at 12:50, on its way to school
  if (d >= hm('15:20') && d < hm('24:00')) { const it = ITEMS.mitten_blue; if (d >= hm('15:30')){ placeItem(it, { x:0, y:-50, z:0, hidden:true, name:'R06 (taken home)' }); it.holder = 'R06'; it.state = 'heldBy'; } }
  if (d >= hm('15:55') || d < hm('09:00')) placeItem(ITEMS.drawing, { ...PL.EMPTY_SLOT, name:'door slot' });
  if (d >= hm('14:30') && d < hm('19:15')) placeItem(ITEMS.mitten_red, { ...KV('cafe', -21.0, -2.6), y:G + 0.01, name:'by the café door' });
  if (d >= hm('15:40') || d < hm('04:00')){ holdItem(ITEMS.ring_k01, BYID.K01, 0); BYID.K01.ringDay = Math.floor(NOW/1440); }
  { const it = ITEMS.bouquet_k10; if (d >= hm('17:40') && d < hm('20:45')) holdItem(it, BYID.K10, 1); else if (d >= hm('20:45') && d < hm('21:55')) placeItem(it, { ...PL.E07_BENCH_TOP }); else if (d >= hm('23:05') || d < hm('17:00')) placeItem(it, { ...PL.H17_VASE_TOP }); }
  // events that already happened today count as done (they are not replayed)
  Object.values(EVENTS).forEach(ev=>{ if (d > hm(ev.win[1])){ ev.day = Math.floor(NOW/1440); ev.state = 'done'; } });
  PEOPLE.forEach(P=>posePerson(P, 0, 0.016)); }
const pl0 = (e) => e.at ? PL[e.at] : null;

/* ---------- the minute step ---------- */
let simT = 0;
let trafT = 0;
function tick(dt){ NOW = C.worldMin(); simT += dt;
  const r = WX.W.cur.rain, want = RAIN.on ? r > 0.2 : r > 0.35; if (want !== RAIN.on){ RAIN.cand = (RAIN.cand || 0) + dt; if (RAIN.cand > 2){ RAIN.on = want; RAIN.t = 0; RAIN.cand = 0; } } else RAIN.cand = 0; RAIN.t += dt;
  eventsTick(dt);
  // round 2: walked cells get a little dearer for a while (WORLD.TRAF, read by the route search), so routes spread out instead of all sharing one line
  if (WORLD.TRAF){ const T = WORLD.TRAF, cs = WORLD.cell || 0.5; for (const P of PEOPLE){ const w = P.w; if (!w.moving || w.ride || P.hidden) continue; const i = Math.floor((w.x - WORLD.X0)/cs), j = Math.floor((w.z - WORLD.Z0)/cs);
      if (i >= 0 && j >= 0 && i < WORLD.NX && j < WORLD.NZ){ const n = j*WORLD.NX + i; T[n] += dt*0.04; } }
    trafT += dt; if (trafT > 2){ const f = Math.exp(-trafT/150); for (let n = 0; n < T.length; n++) if (T[n]) T[n] = T[n] < 0.002 ? 0 : T[n]*f; trafT = 0; } }
  for (const P of PEOPLE){ try { personTick(P, dt); } catch (err){ log('tick error', P.id, err.message, (err.stack || '').split('\n')[1]); } doAct(P, dt); }
  catTick(dt); dogTick(dt); pigeonTick(dt); crowTick(dt); duckTick(dt); gullTick(dt);
  // the glove's round: once the boy has it at home (he is in the living room at night), it is his; the next day's lost glove is another
  // lost thing in the box — the loop of phase 1 (see the report) — put back at 01:00 while the boy sleeps
  const d = mod1440(NOW); const it = ITEMS.mitten_blue;
  if (d >= hm('01:00') && d < hm('01:05') && it.holder === 'R06' && BYID.R06.room){ placeItem(it, { ...PL.LOST_BOX, y:PL.LOST_BOX.y + 0.02, name:'lost box' }); it.mended = false; it.m.userData.stitch.visible = false; }
  if (ITEMS.chalk_d28 && ITEMS.chalk_d28.m.visible && (RAIN.on || (d >= hm('11:00') && d < hm('11:05')))){ ITEMS.chalk_d28.m.visible = false; ITEMS.chalk_d28.place = { name:'washed away' }; }
  if (d >= hm('04:00') && d < hm('04:05')){ if (typeof POTS !== 'undefined') POTS.forEach(m=>m.material = matOf('#c87a5a')); ['cat_water', 'spare_clock', 'chalk_bag', 'tea_r11', 'water_r26', 'food_r17', 'fish'].forEach(k=>{ if (ITEMS[k].holder || ITEMS[k].place) placeItem(ITEMS[k], { x:0, y:-50, z:0, hidden:true, name:'put away overnight' }); });
    placeItem(ITEMS.ring_k01, { ...PN(0.55, -9.75), y:G + 0.005, name:'under the bench' }); ITEMS.ring_k01.m.scale.set(0.9, 0.35, 2.2);
    if (!(ITEMS.mitten_red.place && ITEMS.mitten_red.place.name === 'café eave')) placeItem(ITEMS.mitten_red, { ...KV('cafe', -21.6, -4.7), y:G + 3.25, name:'café eave' }); placeItem(ITEMS.paper_sheet, { ...KV('cafe', -31, -0.8), y:G + 0.02, name:'arcade (blown in)' }); }
  if (d >= hm('03:00') && d < hm('03:05') && ITEMS.bread_delivery.holder == null && BYID.R02.hidden && BYID.K06.hidden){ placeItem(ITEMS.bread_delivery, { ...KV('bakery', 25.4, -7.95), y:G + 1.01, name:'bakery counter' }); }
  if (ITEMS.blanket_h01.holder === 'K02' && BYID.K02.room && BYID.K02.seated && EVENTS.E06.state !== 'run'){ showComp(BYID.K02.pp, 'blanket', false); placeItem(ITEMS.blanket_h01, { ...PL.H01_ARMCHAIR_TOP, name:'armchair' }); }
  if (ITEMS.water_k05.holder === 'K02' && EVENTS.E06.state === 'done'){ placeItem(ITEMS.water_k05, BYID.K02.room ? { ...PL.H01_TABLE_TOP, name:'side table' } : { x:PL.H01_CHAIR_W.x + 0.3, y:G, z:PL.H01_CHAIR_W.z + 0.3, name:'by her chair' }); }
  if (ITEMS.water_k05.place && ITEMS.water_k05.place.name === 'by her chair' && BYID.K02.room) placeItem(ITEMS.water_k05, { ...PL.H01_TABLE_TOP, name:'side table' });
  if (d >= hm('12:00') && d < hm('12:05') && ITEMS.water_k05.holder !== 'K05' && !ITEMS.water_k05.m.visible === false) {}
  if (d >= hm('15:30') && d < hm('15:35') && ITEMS.water_k05.holder !== 'K05' && BYID.K05.stage !== 'do'){ /* a fresh bottle in her bag for the visit */ placeItem(ITEMS.water_k05, { x:0, y:-50, z:0, hidden:true, name:'care bag' }); }
}
function pose(dt){ const t = C.SIM.steps/30; PEOPLE.forEach(P=>{ try { posePerson(P, t, dt); } catch (err){ log('pose error', P.id, err.message); } }); poseAnimals(t, dt); }

DAYS = days(); k04();
{ const ins = (id, t, e, back) => { const D0 = DAYS[id]; let cur = null; D0.forEach(([tt, x])=>{ if (hm(tt) <= hm(t)) cur = x; }); D0.push([t, e]); if (back && cur) D0.push([back, { ...cur, outfit:undefined }]); D0.sort((a, b)=>hm(a[0]) - hm(b[0])); };
  ins('R02', '12:00', { act:'event', ev:'E13A', role:'giver', at:'BAKERY_DOOR_OUT' }, '12:30');
  ins('K08', '15:40', { act:'event', ev:'D37C', role:'taker', at:'H05_STEP', outfit:'casual' }, '16:15');
  ins('D14', '17:30', { act:'event', ev:'D63D', role:'giver', at:'DELI_STAND' }, '18:10');
  DAYS.R21 = DAYS.R21.map(([t, e])=>t === '15:00' ? ['14:40', e] : [t, e]);
  ins('K06', '17:30', { act:'event', ev:'D38C', role:'taker', at:'CAFE_COUNTER' }, '18:10');
  ins('K07', '18:40', { act:'event', ev:'D44B', role:'a', at:'RES_NW' }, null); ins('K07', '19:40', { act:'home', outfit:'home' }, null);
  ins('D17', '16:40', { act:'event', ev:'D33R', role:'taker', at:'BOOKS_S_STAND' }, '17:20');
  DAYS.R22 = DAYS.R22.map(([t, e])=>t === '10:00' ? ['11:40', e] : [t, e]); DAYS.R22.push(['10:30', { act:'event', ev:'R22ROD', role:'mender', at:'FISH_HELP' }]); DAYS.R22.sort((a, b)=>hm(a[0]) - hm(b[0]));
  ins('D22', '14:00', { act:'event', ev:'R04H', role:'taker', at:'STORE_COUNTER', outfit:'work' }, '14:30');
  ins('K01', '13:40', { act:'event', ev:'E13B', role:'taker', at:'PLAZA_N' }, '14:05');
  ins('K01', '14:40', { act:'event', ev:'E03', role:'sitter', at:'PLAZA_N' }, '16:15');
  ins('K02', '16:50', { act:'event', ev:'E17', role:'taker', at:'H01_STEP', outfit:'casual' }, null);
  ins('K07', '14:05', { act:'event', ev:'E12', role:'drawer', at:'K07_SEAT' }, '14:40');
  // father and daughter: from the empty house by the café door (the red mitten) to the station
  DAYS.K03.push(['17:15', { act:'event', ev:'E02', role:'father', at:'CAFE_DOOR_K' }]); DAYS.K03.sort((a, b)=>hm(a[0]) - hm(b[0])); k04();
  DAYS.K04 = DAYS.K04.map(([t, e])=>e.ev === 'E02' ? [t, { ...e, role:'daughter', at:'CAFE_DOOR_F', follow:undefined }] : [t, e]); }
// v6: an event someone left out of the small town takes part in is dropped from everyone's day (the one before it just goes on)
{ const who = {}; Object.entries(DAYS).forEach(([id, D0])=>D0.forEach(([, e])=>{ if (e.act === 'event') (who[e.ev] = who[e.ev] || new Set()).add(id); }));
  const dead = new Set(Object.keys(who).filter(ev=>[...who[ev]].some(id=>!KEEP.has(id))));
  Object.keys(DAYS).forEach(id=>{ if (!KEEP.has(id)){ delete DAYS[id]; return; } DAYS[id] = DAYS[id].filter(([, e])=>!(e.act === 'event' && dead.has(e.ev))); });
  dead.forEach(ev=>{ if (EVENTS[ev]) EVENTS[ev].off = true; }); log('v6 dropped events', [...dead].join(' ')); }
compile();
C.HOOK.tick = tick; C.HOOK.pose = pose; C.HOOK.holdTram = boarding;
C.HOOK.movers = () => [...PEOPLE.map(P=>P.pp.g), CAT.g, DOG.g, ...PIGEONS.map(B=>B.g), R22CAR.g];
WX.patchScene(PROPS); PEOPLE.forEach(P=>WX.patchScene(P.pp.g)); WX.patchScene(ROOM.g);
await Y();
placeAll();

// what the developer's read-only window shows
function info(){ const d = mod1440(NOW), hh = String(Math.floor(d/60)).padStart(2, '0') + ':' + String(Math.floor(d % 60)).padStart(2, '0');
  return { time:hh, day:Math.floor(NOW/1440), rain:RAIN.on, people:PEOPLE.map(P=>({ id:P.id, name:P.def.name, act:P.variant && P.variant.act, at:P.variant && (P.variant.at || P.variant.ev || ''), stage:P.stage, sub:P.sub, hidden:P.hidden, room:P.room, outfit:P.pp.outfit, x:+P.w.x.toFixed(1), z:+P.w.z.toFixed(1), act2:P.act, holds:Object.keys(P.hold), ride:!!P.w.ride, driving:!!P.driving })),
    events:Object.values(EVENTS).map(ev=>({ id:ev.id, state:ev.state, day:ev.day, log:ev.log.slice(-6) })), items:Object.values(ITEMS).map(it=>({ id:it.id, state:it.state, holder:it.holder, place:it.place && it.place.name, mended:it.mended })), log:LOG.slice(-30) }; }
return { buildPersonX, CAST, PEOPLE, BYID, ANIMALS, VIEW_ANIMALS, CROW, DUCKS, GULLS, NEST, STONE, POND_C, CAT, DOG, PIGEONS, CRUMBS, ITEMS, EVENTS, PL, ROOM, R22CAR, DRIVE, COMPILED, RAIN, LOG, info, setOutfit, showComp, hash, nowMin, placeAll };
}
