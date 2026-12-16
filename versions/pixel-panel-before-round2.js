/* =====================================================================
   Pixel filter debug panel (v6, 2026-12-16). The \ key opens and closes it (on a Chinese keyboard the same key types 、).
   Everything it changes lives in PIX.P (pixel-filter.js): over (this level's numbers), hour, split, grey, nb, quant, and
   gradeCut (read by views-v6.js). Nothing is saved unless you press 保存; nothing saved is applied unless you press 读取.
   Use: createPixelPanel({ PIX, hour:()=>HOUR });
   ===================================================================== */
export function createPixelPanel({ PIX, hour = () => 12 }){
const P = PIX.P, KEY = 'pix-debug-v6';
const LV = ['cell', 'dither', 'line', 'sat', 'contrast', 'scan'];
const cur = (k) => (P.over && P.over[k] != null) ? P.over[k] : (PIX.LEVELS[P.level] || PIX.LEVELS[2])[k];
const setOver = (k, v) => { P.over = P.over || {}; P.over[k] = v; };
let el = null; const rows = [], draws = [];
const S = { line:null, dither:null };   // the values to go back to when a stage is switched on again

function build(){
  el = document.createElement('div'); el.className = 'dbg-panel';
  el.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:99;width:300px;max-height:calc(100vh - 24px);overflow:auto;padding:10px 12px;border-radius:10px;background:rgba(20,18,28,.88);color:#eee;font:11px/1.5 ui-monospace,Menlo,monospace;user-select:none';
  ['keydown', 'keyup'].forEach(t=>el.addEventListener(t, e=>{ if (e.code !== 'Backslash') e.stopPropagation(); }));   // typing in the panel never moves the person
  const add = (n) => { el.append(n); return n; };
  const head = (t) => { const h = document.createElement('div'); h.textContent = t; h.style.cssText = 'font-weight:bold;margin:8px 0 3px;color:#ffd866'; add(h); };
  const row = (label, get, set, min, max, step, fmt) => { const w = document.createElement('label'); w.style.cssText = 'display:grid;grid-template-columns:88px 1fr 46px;gap:6px;align-items:center';
    const r = document.createElement('input'); Object.assign(r, { type:'range', min, max, step }); r.style.width = '100%';
    const v = document.createElement('span'); v.style.textAlign = 'right';
    const draw = () => { const x = get(); r.value = x; v.textContent = fmt(x); }; draw();
    r.oninput = () => { set(+r.value); v.textContent = fmt(+r.value); }; w.append(label, r, v); add(w); rows.push(draw); };
  const tog = (label, get, set) => { const b = document.createElement('button'); b.style.cssText = 'margin:2px 4px 2px 0;padding:2px 7px;border:1px solid #777;border-radius:5px;background:#2a2733;color:#eee;font:inherit;cursor:pointer';
    const draw = () => { b.textContent = label + ': ' + get(); }; b.onclick = () => { set(); redraw(); }; draw(); add(b); draws.push(draw); };
  const btn = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'margin:3px 4px 0 0;padding:2px 8px;border:1px solid #888;border-radius:5px;background:#3a3350;color:#eee;font:inherit;cursor:pointer'; b.onclick = f; add(b); };

  const h = document.createElement('div'); h.textContent = '像素滤镜调试'; h.style.cssText = 'font-weight:bold;font-size:12px'; add(h);
  const note = document.createElement('div'); note.style.cssText = 'opacity:.65'; note.textContent = '\\ 键开关面板 · 改动只在本页生效，按“保存”才记住'; add(note);

  head('各阶段开关');
  tog('滤镜', ()=>P.on ? '开' : '关', ()=>{ P.on = !P.on; });
  tog('档位', ()=>['', '1 细', '2 中', '3 强'][P.level], ()=>{ P.level = P.level % 3 + 1; P.over = null; });
  tog('色板量化', ()=>P.quant ? '开' : '关（只像素化）', ()=>{ P.quant = P.quant ? 0 : 1; });
  tog('抖动', ()=>cur('dither') > 0 ? '开' : '关', ()=>{ if (cur('dither') > 0){ S.dither = cur('dither'); setOver('dither', 0); } else setOver('dither', S.dither || 0.45); });
  tog('描边', ()=>cur('line') > 0 ? '开' : '关', ()=>{ if (cur('line') > 0){ S.line = cur('line'); setOver('line', 0); } else setOver('line', S.line || 0.75); });
  tog('灰色检测（洋红）', ()=>P.grey ? '开' : '关', ()=>{ P.grey = P.grey ? 0 : 1; });
  tog('A/B 分屏（左=原图）', ()=>P.split >= 0 ? '开' : '关', ()=>{ P.split = P.split >= 0 ? -1 : 0.5; });

  head('参数（覆盖当前档位）');
  row('像素大小', ()=>cur('cell'), v=>setOver('cell', v), 1, 8, 1, x=>x + 'px');
  row('抖动', ()=>cur('dither'), v=>setOver('dither', v), 0, 1, 0.01, x=>(+x).toFixed(2));
  row('描边', ()=>cur('line'), v=>setOver('line', v), 0, 1.5, 0.01, x=>(+x).toFixed(2));
  row('饱和度', ()=>cur('sat'), v=>setOver('sat', v), 0.5, 2.5, 0.01, x=>(+x).toFixed(2));
  row('对比度', ()=>cur('contrast'), v=>setOver('contrast', v), 0.8, 1.6, 0.01, x=>(+x).toFixed(2));
  row('扫描线', ()=>cur('scan'), v=>setOver('scan', v), 0, 0.2, 0.005, x=>(+x).toFixed(3));
  row('描边起点', ()=>P.lineNear, v=>{ P.lineNear = v; }, 2, 80, 1, x=>x + 'm');
  row('描边终点', ()=>P.lineFar, v=>{ P.lineFar = v; }, 10, 200, 1, x=>x + 'm');
  row('灰阶回避', ()=>P.nb, v=>{ P.nb = v; }, 0, 0.012, 0.0005, x=>(+x).toFixed(4));
  row('去掉淡紫调色', ()=>P.gradeCut, v=>{ P.gradeCut = v; }, 0, 1, 0.01, x=>(+x).toFixed(2));
  row('分屏位置', ()=>P.split >= 0 ? P.split : 0.5, v=>{ P.split = v; }, 0.05, 0.95, 0.01, x=>(+x).toFixed(2));

  head('时间色板');
  row('固定钟点', ()=>P.hour != null ? P.hour : -1, v=>{ P.hour = v < 0 ? null : v; }, -1, 24, 0.1, x=>x < 0 ? '跟随' : String(Math.floor(x)).padStart(2, '0') + ':' + String(Math.round((x % 1)*60) % 60).padStart(2, '0'));
  const sw = document.createElement('canvas'); sw.width = 270; sw.height = 54; sw.style.cssText = 'display:block;margin-top:4px;width:270px;height:54px;image-rendering:pixelated;border-radius:4px'; add(sw);
  const swLab = document.createElement('div'); swLab.style.cssText = 'opacity:.65'; swLab.textContent = '9 条色阶 × 5 级（左暗右亮）：灰冷 灰暖 蓝 玫 绿 沙 青 红 黄'; add(swLab);

  head('保存');
  const out = document.createElement('pre'); out.style.cssText = 'margin:4px 0 0;white-space:pre-wrap;word-break:break-all;font:inherit;opacity:.85';
  const snap = () => ({ on:P.on, level:P.level, over:P.over, lineNear:P.lineNear, lineFar:P.lineFar, nb:P.nb, gradeCut:P.gradeCut, quant:P.quant });
  btn('复制 JSON', async ()=>{ const t = JSON.stringify(snap()); try { await navigator.clipboard.writeText(t); out.textContent = '已复制：\n' + t; } catch(e){ out.textContent = t; } });
  btn('保存', ()=>{ localStorage.setItem(KEY, JSON.stringify(snap())); out.textContent = '已保存到本浏览器。'; });
  btn('读取', ()=>{ const t = localStorage.getItem(KEY); if (!t){ out.textContent = '还没有保存过。'; return; } Object.assign(P, JSON.parse(t)); redraw(); out.textContent = '已读取。'; });
  btn('恢复默认', ()=>{ Object.assign(P, DEF, { over:null }); redraw(); out.textContent = '已恢复默认。'; });
  add(out);
  document.body.append(el);

  // the palette swatches follow the hour (or the fixed one) twice a second
  const U = PIX.mat.uniforms; let t0 = 0;
  (function loop(now){ if (!el) return; requestAnimationFrame(loop); if (el.hidden || now - t0 < 500) return; t0 = now;
    const x = sw.getContext('2d'), pal = U.uPal.value; for (let r = 0; r < 9; r++) for (let k = 0; k < 5; k++){ const c = pal[r*5 + k]; x.fillStyle = `rgb(${c.x*255|0},${c.y*255|0},${c.z*255|0})`; x.fillRect(k*54, r*6, 54, 6); } })(0);
}
const DEF = { on:P.on, level:P.level, lineNear:P.lineNear, lineFar:P.lineFar, nb:P.nb, gradeCut:P.gradeCut, quant:P.quant, hour:null, split:-1, grey:0 };
function redraw(){ rows.forEach(f=>f()); draws.forEach(f=>f()); }
function toggle(){ if (!el){ build(); return; } el.hidden = !el.hidden; if (!el.hidden) redraw(); }
addEventListener('keydown', e=>{ if (!(e.code === 'Backslash' || e.key === '\\' || e.key === '、') || e.repeat) return; if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return; toggle(); e.preventDefault(); }, true);   // (capture: the developer panel stops keys that start inside it)
return { toggle, redraw, get el(){ return el; } };
}
