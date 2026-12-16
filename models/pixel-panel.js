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

  const out = document.createElement('pre'); out.style.cssText = 'margin:4px 0 0;white-space:pre-wrap;word-break:break-all;font:inherit;opacity:.85';
  head('各阶段开关');
  tog('滤镜', ()=>P.on ? '开' : '关', ()=>{ P.on = !P.on; });
  tog('昼夜自动适配', ()=>P.auto ? '开（推荐）' : '关', ()=>{ P.auto = P.auto ? 0 : 1; });
  tog('档位', ()=>['', '1 细', '2 中', '3 强'][P.level], ()=>{ P.level = P.level % 3 + 1; P.over = null; });
  tog('色板量化', ()=>P.quant ? '开' : '关（只像素化）', ()=>{ P.quant = P.quant ? 0 : 1; });
  tog('抖动', ()=>cur('dither') > 0 ? '开' : '关', ()=>{ if (cur('dither') > 0){ S.dither = cur('dither'); setOver('dither', 0); } else setOver('dither', S.dither || 0.45); });
  tog('描边', ()=>cur('line') > 0 ? '开' : '关', ()=>{ if (cur('line') > 0){ S.line = cur('line'); setOver('line', 0); } else setOver('line', S.line || 0.75); });
  tog('灰色检测（洋红）', ()=>P.grey ? '开' : '关', ()=>{ P.grey = P.grey ? 0 : 1; });
  tog('A/B 分屏（左=原图）', ()=>P.split >= 0 ? '开' : '关', ()=>{ P.split = P.split >= 0 ? -1 : 0.5; });

  head('参数（覆盖当前档位）');
  row('色板量化强度', ()=>P.quantK, v=>{ P.quantK = v; }, 0, 1, 0.02, x=>(+x).toFixed(2) + (x >= 0.99 ? ' 全量化' : x <= 0.01 ? ' 原色' : ''));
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

  // round 2: more controls (pixel-filter.js P.*)
  const pr = (label, k, min, max, step, fmt = x=>(+x).toFixed(2)) => row(label, ()=>P[k], v=>{ P[k] = v; }, min, max, step, fmt);
  head('自动适配（白天不压暗，夜里提亮、加色、亮边勾楼）');
  pr('自动强度', 'autoK', 0, 1, 0.02);
  pr('白天目标亮度', 'autoTgtDay', 0.4, 0.8, 0.01);
  pr('夜里目标亮度', 'autoTgtNight', 0.3, 0.65, 0.01);
  { const s2 = document.createElement('div'); s2.style.opacity = .65; add(s2); (function lp(){ if (!el) return; requestAnimationFrame(lp); if (el.hidden) return; s2.textContent = '画面中位亮度 ' + PIX.AE.med.toFixed(2) + ' · 当前提亮 γ ' + PIX.AE.gam.toFixed(2); })(); }
  head('颜色');
  pr('每条色阶级数', 'steps', 2, 5, 1, x=>x + ' 级');
  pr('色相旋转', 'hue', -3.14, 3.14, 0.02, x=>Math.round(x*57.3) + '°');
  pr('冷 ← → 暖', 'warm', -1, 1, 0.02);
  pr('暗部提亮', 'lift', 0, 0.3, 0.005, x=>(+x).toFixed(3));
  pr('亮部上限', 'gain', 0.7, 1.2, 0.005, x=>(+x).toFixed(3));
  pr('时段色板强度', 'mood', 0, 1, 0.02);
  { const w = document.createElement('div'); w.style.cssText = 'margin:3px 0'; const names = ['灰冷', '灰暖', '蓝', '玫', '绿', '沙', '青', '红', '黄'];
    names.forEach((n, r)=>{ const b = document.createElement('button'); b.style.cssText = 'margin:1px 2px 1px 0;padding:1px 5px;border:1px solid #777;border-radius:4px;font:inherit;cursor:pointer;color:#eee';
      const draw = () => { const on = (P.ramps >> r) & 1; b.textContent = n; b.style.background = on ? '#4a4366' : '#1a1820'; b.style.opacity = on ? 1 : 0.5; };
      b.onclick = () => { P.ramps ^= 1 << r; draw(); }; draw(); draws.push(draw); w.append(b); });
    const l = document.createElement('div'); l.style.opacity = .65; l.textContent = '色阶开关（关掉的颜色归到最近的另一条）'; add(l); add(w); }
  head('像素');
  pr('像素横向比例', 'aspX', 0.5, 3, 0.05, x=>'×' + (+x).toFixed(2));
  pr('像素网格线', 'grid', 0, 1, 0.02);
  pr('远处像素变大·起点', 'farD', 0, 80, 1, x=>x < 1 ? '关' : x + 'm');
  pr('远处像素倍数', 'farK', 1.5, 4, 0.5, x=>'×' + x);
  head('抖动');
  tog('抖动图案', ()=>['Bayer 4×4', 'Bayer 2×2', '噪点', '横线'][P.pat], ()=>{ P.pat = (P.pat + 1) % 4; });
  pr('只在暗部抖动', 'dShadow', 0, 1, 0.02);
  head('描边');
  tog('描边颜色', ()=>['墨色', '色阶最暗', '彩色（暗一级）'][P.inkMode], ()=>{ P.inkMode = (P.inkMode + 1) % 3; });
  pr('描边粗细', 'lineW', 1, 2, 1, x=>x + ' 像素');
  pr('描边阈值', 'lineT', 0.03, 0.4, 0.005, x=>(+x).toFixed(3));
  pr('内部线条', 'inner', 0, 1, 0.02);
  head('光感');
  pr('高光溢出', 'bloom', 0, 1.5, 0.02);
  pr('暗角', 'vig', 0, 1, 0.02);
  pr('胶片颗粒', 'grain', 0, 1, 0.02);
  pr('色差', 'ca', 0, 2, 0.02);
  head('预设');
  const PRE = {
    '细腻':     { level:1, over:{ cell:2, dither:0.3, line:0.4, sat:1.2, contrast:1.08, scan:0 }, steps:5, pat:0, aspX:1, grid:0, inkMode:0, inner:0, bloom:0.15, vig:0.15, grain:0, ca:0, lift:0, gain:1, warm:0, mood:1 },
    '复古电视': { level:2, over:{ cell:3, dither:0.5, line:0.5, sat:1.1, contrast:1.15, scan:0.14 }, steps:5, pat:3, aspX:1.5, grid:0.4, inkMode:0, inner:0, bloom:0.4, vig:0.45, grain:0.35, ca:0.6, lift:0.02, gain:1, warm:0.1, mood:1 },
    '游戏机':   { level:3, over:{ cell:4, dither:0.2, line:0.8, sat:1.5, contrast:1.12, scan:0 }, steps:4, pat:1, aspX:1, grid:0.2, inkMode:1, inner:0.35, bloom:0, vig:0, grain:0, ca:0, lift:0.07, gain:1.02, warm:0, mood:0.7 },
    '绘本':     { level:2, over:{ cell:3, dither:0, line:0.9, sat:1.15, contrast:1.0, scan:0 }, steps:4, pat:0, aspX:1, grid:0, inkMode:2, inner:0.7, bloom:0.1, vig:0.2, grain:0.15, ca:0, lift:0.08, gain:0.97, warm:0.4, mood:0.6 } };
  btn('网站预设', ()=>{ Object.assign(P, DEF, { over:DEF.over ? { ...DEF.over } : null }); redraw(); out.textContent = '预设：网站预设'; });
  Object.keys(PRE).forEach(n=>btn(n, ()=>{ Object.assign(P, DEF, JSON.parse(JSON.stringify(PRE[n]))); redraw(); out.textContent = '预设：' + n; }));
  btn('存为我的预设', ()=>{ localStorage.setItem(KEY + '-mine', JSON.stringify(snap())); out.textContent = '已存为“我的预设”。'; });
  btn('我的预设', ()=>{ const t = localStorage.getItem(KEY + '-mine'); if (!t){ out.textContent = '还没有“我的预设”。'; return; } Object.assign(P, JSON.parse(t)); redraw(); out.textContent = '已用“我的预设”。'; });
  head('时间色板');
  row('固定钟点', ()=>P.hour != null ? P.hour : -1, v=>{ P.hour = v < 0 ? null : v; }, -1, 24, 0.1, x=>x < 0 ? '跟随' : String(Math.floor(x)).padStart(2, '0') + ':' + String(Math.round((x % 1)*60) % 60).padStart(2, '0'));
  const sw = document.createElement('canvas'); sw.width = 270; sw.height = 54; sw.style.cssText = 'display:block;margin-top:4px;width:270px;height:54px;image-rendering:pixelated;border-radius:4px'; add(sw);
  const swLab = document.createElement('div'); swLab.style.cssText = 'opacity:.65'; swLab.textContent = '9 条色阶 × 5 级（左暗右亮）：灰冷 灰暖 蓝 玫 绿 沙 青 红 黄'; add(swLab);

  head('保存');
  const EXTRA = ['quantK', 'auto', 'autoK', 'autoTgtDay', 'autoTgtNight', 'steps', 'hue', 'warm', 'lift', 'gain', 'mood', 'ramps', 'aspX', 'grid', 'farD', 'farK', 'pat', 'dShadow', 'inkMode', 'lineW', 'lineT', 'inner', 'bloom', 'vig', 'grain', 'ca'];
  const snap = () => Object.assign({ on:P.on, level:P.level, over:P.over, lineNear:P.lineNear, lineFar:P.lineFar, nb:P.nb, gradeCut:P.gradeCut, quant:P.quant }, Object.fromEntries(EXTRA.map(k=>[k, P[k]])));
  btn('复制 JSON', async ()=>{ const t = JSON.stringify(snap()); try { await navigator.clipboard.writeText(t); out.textContent = '已复制：\n' + t; } catch(e){ out.textContent = t; } });
  btn('保存', ()=>{ localStorage.setItem(KEY, JSON.stringify(snap())); out.textContent = '已保存到本浏览器。'; });
  btn('读取', ()=>{ const t = localStorage.getItem(KEY); if (!t){ out.textContent = '还没有保存过。'; return; } Object.assign(P, JSON.parse(t)); redraw(); out.textContent = '已读取。'; });
  btn('恢复默认', ()=>{ Object.assign(P, DEF, { over:DEF.over ? { ...DEF.over } : null }); redraw(); out.textContent = '已恢复默认（网站预设）。'; });
  add(out);
  document.body.append(el);

  // the palette swatches follow the hour (or the fixed one) twice a second
  const U = PIX.mat.uniforms; let t0 = 0;
  (function loop(now){ if (!el) return; requestAnimationFrame(loop); if (el.hidden || now - t0 < 500) return; t0 = now;
    const x = sw.getContext('2d'), pal = U.uPal.value; for (let r = 0; r < 9; r++) for (let k = 0; k < 5; k++){ const c = pal[r*5 + k]; x.fillStyle = `rgb(${c.x*255|0},${c.y*255|0},${c.z*255|0})`; x.fillRect(k*54, r*6, 54, 6); } })(0);
}
const DEF = { over:P.over ? { ...P.over } : null, quantK:P.quantK, auto:P.auto, autoK:P.autoK, autoTgtDay:P.autoTgtDay, autoTgtNight:P.autoTgtNight, on:P.on, level:P.level, lineNear:P.lineNear, lineFar:P.lineFar, nb:P.nb, gradeCut:P.gradeCut, quant:P.quant, hour:null, split:-1, grey:0,
  steps:P.steps, hue:P.hue, warm:P.warm, lift:P.lift, gain:P.gain, mood:P.mood, ramps:P.ramps, aspX:P.aspX, grid:P.grid, farD:P.farD, farK:P.farK, pat:P.pat, dShadow:P.dShadow, inkMode:P.inkMode, lineW:P.lineW, lineT:P.lineT, inner:P.inner, bloom:P.bloom, vig:P.vig, grain:P.grain, ca:P.ca };
function redraw(){ rows.forEach(f=>f()); draws.forEach(f=>f()); }
function toggle(){ if (!el){ build(); return; } el.hidden = !el.hidden; if (!el.hidden) redraw(); }
addEventListener('keydown', e=>{ if (!(e.code === 'Backslash' || e.key === '\\' || e.key === '、') || e.repeat) return; if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return; toggle(); e.preventDefault(); }, true);   // (capture: the developer panel stops keys that start inside it)
return { toggle, redraw, get el(){ return el; } };
}
