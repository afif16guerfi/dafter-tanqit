/* ===== وضع التصميم الحر (Free Design Mode) =====
   لوحة بأبعاد قابلة للاختيار (A4، 1080×1080، 1080×1350، 1080×1920، مخصص) تُوضع عليها العناصر بحرية:
   نصوص (محرر Tiptap لكل مربع بمعادلاته)، صور، أشكال هندسية متجهة، أشكال أساسية، ترويسات.
   سحب وتحجيم وتدوير وطبقات وتجميع ومحاذاة وقفل وإخفاء وتقاط وخطوط إرشاد. */
(function () {
'use strict';
const U = () => window.STU, h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PRESETS = { A4: [794, 1123], '1080x1080': [1080, 1080], '1080x1350': [1080, 1350], '1080x1920': [1080, 1920] };
let UID = 1; const nid = () => 'd' + Date.now().toString(36) + (UID++);
const EMPTY = { type: 'doc', content: [{ type: 'paragraph' }] };
const TYPE_NAME = { text: 'نص', img: 'صورة', fig: 'شكل هندسي', shape: 'شكل', hdr: 'ترويسة' };
const MM = 96 / 25.4;
const defaults = () => ({ w: 1080, h: 1350, preset: '1080x1350', bg: { type: 'color', c1: '#ffffff', c2: '#dff6f7', ang: 160, src: '' }, frame: { on: false, color: '#0f8a91', w: 8, rad: 24, inset: 24 }, items: [] });

function mount(o) {
  const { host, touch, setEditor, vars } = o, S = Object.assign(defaults(), o.design || {});
  S.bg = Object.assign(defaults().bg, S.bg); S.frame = Object.assign(defaults().frame, S.frame); S.items = (S.items || []).map(i => ({ ...i }));
  const RT = new Map();
  const st = { sel: new Set(), zoom: 1, editing: null, cur: null, snap: true, preview: false, clip: [], guides: [] };
  host.innerHTML = '<div class="dz-wrap"><div class="dz-canvas" id="dzc"><div class="dz-frame" id="dzf"></div><div class="dz-guides" id="dzg"></div></div></div>';
  const cv = host.querySelector('#dzc'), core = window.StudioCore;
  const find = id => S.items.find(i => i.id === id), selItems = () => S.items.filter(i => st.sel.has(i.id));
  const expand = ids => { const gs = new Set(ids.map(i => find(i) && find(i).g).filter(Boolean)); S.items.forEach(i => { if (i.g && gs.has(i.g)) ids.push(i.id); }); return [...new Set(ids)]; };
  const changed = () => touch();

  function applyCanvas() {
    const v = vars(); for (const k in v) cv.style.setProperty(k, v[k]);
    cv.style.width = S.w + 'px'; cv.style.height = S.h + 'px'; cv.style.zoom = st.zoom;
    const b = S.bg; cv.style.background = b.type === 'grad' ? `linear-gradient(${b.ang}deg,${b.c1},${b.c2})` : b.type === 'img' && b.src ? `${b.c1} url(${b.src}) center/cover no-repeat` : b.c1;
    const f = S.frame, fe = cv.querySelector('#dzf'); fe.style.cssText = f.on ? `position:absolute;inset:${f.inset}px;border:${f.w}px solid ${f.color};border-radius:${f.rad}px;pointer-events:none;z-index:9998;box-sizing:border-box` : 'display:none';
    cv.classList.toggle('dz-prev', st.preview);
  }
  function itemStyle(it) {
    let s = `left:${it.x}px;top:${it.y}px;width:${it.w}px;transform:rotate(${it.rot || 0}deg);opacity:${it.op == null ? 1 : it.op};`;
    s += it.t === 'text' ? `min-height:${it.h}px;` : `height:${it.h}px;`;
    if (it.t !== 'shape') { if (it.bg) s += `background:${it.bg};`; if (it.bw) s += `border:${it.bw}px solid ${it.bc || '#222'};`; if (it.rad) s += `border-radius:${it.rad}px;`; if (it.sh) s += 'box-shadow:0 6px 20px rgba(0,0,0,.25);'; }
    if (it.t === 'text') s += `padding:${it.pad == null ? 12 : it.pad}px;font-size:${it.fs || 36}px;color:${it.color || '#111'};box-sizing:border-box;`;
    if (it.hid) s += 'display:none;';
    return s;
  }
  function shapeSVG(it) {
    const sw = it.sw == null ? 3 : it.sw, f = it.fill || 'none', s = it.stroke || '#111', w = it.w, hh = it.h, da = it.dash ? 'stroke-dasharray="10 7"' : '';
    if (it.k === 'ell') return `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" style="display:block"><ellipse cx="${w / 2}" cy="${hh / 2}" rx="${Math.max(1, w / 2 - sw / 2)}" ry="${Math.max(1, hh / 2 - sw / 2)}" fill="${f}" stroke="${s}" stroke-width="${sw}" ${da}/></svg>`;
    if (it.k === 'line') return `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" style="display:block"><line x1="0" y1="${hh / 2}" x2="${w}" y2="${hh / 2}" stroke="${s}" stroke-width="${sw}" stroke-linecap="round" ${da}/></svg>`;
    return `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" style="display:block"><rect x="${sw / 2}" y="${sw / 2}" width="${Math.max(1, w - sw)}" height="${Math.max(1, hh - sw)}" rx="${it.rad || 0}" fill="${f}" stroke="${s}" stroke-width="${sw}" ${da}/></svg>`;
  }
  function paintBody(it, rt) {
    let body = rt.el.querySelector('.dz-b'); if (!body) { body = document.createElement('div'); body.className = 'dz-b'; rt.el.prepend(body); }
    if (it.t === 'img') body.innerHTML = `<img src="${h(it.src)}" alt="" draggable="false" style="width:100%;height:100%;object-fit:${it.fit || 'contain'};display:block">`;
    else if (it.t === 'fig') body.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center">${window.StudioGeo.render(it.scene, { width: it.w })}</div>`;
    else if (it.t === 'shape') body.innerHTML = shapeSVG(it);
    else if (it.t === 'hdr') body.innerHTML = window.StudioHeader.renderHeader(it.model, { kind: 'exercise', title: o.title(), meta: o.meta() });
  }
  function build(it) {
    const el = document.createElement('div'); el.className = 'dz-item dz-' + it.t; el.dataset.id = it.id; const rt = { el, ed: null }; RT.set(it.id, rt);
    if (it.t === 'text') {
      const body = document.createElement('div'); body.className = 'dz-b dz-txt'; el.appendChild(body);
      rt.ed = core.createEditor(body, { content: it.doc || EMPTY, dir: o.dir(), onUpdate: () => { it.doc = rt.ed.getJSON(); changed(); }, onTransaction: () => { if (st.cur === it.id) o.syncTb(); }, onSelection: () => { if (st.cur === it.id) o.syncTb(); } });
      body.querySelector('.ProseMirror').addEventListener('focus', () => { st.cur = it.id; setEditor(rt.ed); o.syncTb(); });
    } else paintBody(it, rt);
    cv.insertBefore(el, cv.querySelector('#dzg')); el.style.cssText = itemStyle(it); return rt;
  }
  function refreshItem(it) { const rt = RT.get(it.id); if (!rt) return; rt.el.style.cssText = itemStyle(it); if (it.t !== 'text') paintBody(it, rt); rt.el.classList.toggle('lk', !!it.lock); rt.el.classList.toggle('sl', st.sel.has(it.id) && !st.preview); }
  function reorder() { S.items.forEach(it => { const rt = RT.get(it.id); if (rt) cv.insertBefore(rt.el, cv.querySelector('#dzg')); }); }
  function drawHandles() {
    cv.querySelectorAll('.dz-h').forEach(e => e.remove());
    S.items.forEach(it => { const rt = RT.get(it.id); if (rt) rt.el.classList.toggle('sl', st.sel.has(it.id) && !st.preview); });
    const sel = selItems(); if (sel.length !== 1 || st.preview || sel[0].lock || st.editing) return;
    const rt = RT.get(sel[0].id); if (!rt) return;
    ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(d => { const e = document.createElement('i'); e.className = 'dz-h dz-r'; e.dataset.d = d; rt.el.appendChild(e); });
    const r = document.createElement('i'); r.className = 'dz-h dz-rot'; r.dataset.d = 'rot'; rt.el.appendChild(r);
  }
  function renderAll() { applyCanvas(); S.items.forEach(it => { if (!RT.has(it.id)) build(it); else refreshItem(it); }); reorder(); drawHandles(); }

  const toCanvas = ev => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / st.zoom, (ev.clientY - r.top) / st.zoom]; };
  const select = (ids, keep) => { st.sel = new Set(ids); if (!keep) st.cur = st.cur; drawHandles(); o.sideRefresh(); const t = selItems()[0]; if (t && t.t === 'text' && selItems().length === 1) { st.cur = t.id; setEditor(RT.get(t.id).ed); o.syncTb(); } };
  function endEdit() { if (st.editing) { const rt = RT.get(st.editing); if (rt) rt.el.classList.remove('editing'); st.editing = null; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); drawHandles(); } }
  function snapMove(it, nx, ny) {
    const hh = RT.get(it.id).el.offsetHeight, xs = [0, S.w / 2, S.w], ys = [0, S.h / 2, S.h];
    S.items.forEach(o2 => { if (o2.id === it.id || o2.hid || st.sel.has(o2.id) || o2.rot) return; const h2 = RT.get(o2.id).el.offsetHeight; xs.push(o2.x, o2.x + o2.w / 2, o2.x + o2.w); ys.push(o2.y, o2.y + h2 / 2, o2.y + h2); });
    const T = 7 / st.zoom; let gx = null, gy = null, bx = T, by = T;
    [[nx, 0], [nx + it.w / 2, it.w / 2], [nx + it.w, it.w]].forEach(([v, off]) => xs.forEach(t => { const d = Math.abs(v - t); if (d < bx) { bx = d; gx = t; nx = t - off; } }));
    [[ny, 0], [ny + hh / 2, hh / 2], [ny + hh, hh]].forEach(([v, off]) => ys.forEach(t => { const d = Math.abs(v - t); if (d < by) { by = d; gy = t; ny = t - off; } }));
    st.guides = [gx != null ? ['v', gx] : null, gy != null ? ['h', gy] : null].filter(Boolean); drawGuides(); return [nx, ny];
  }
  function drawGuides() { cv.querySelector('#dzg').innerHTML = st.guides.map(([k, v]) => (k === 'v' ? `<i style="left:${v}px;top:0;width:0;height:100%"></i>` : `<i style="top:${v}px;left:0;height:0;width:100%"></i>`)).join(''); }
  let drag = null;
  host.addEventListener('pointerdown', ev => {
    if (st.preview || ev.button > 0) return;
    const hd = ev.target.closest('.dz-h'), itemEl = ev.target.closest('.dz-item');
    if (st.editing && itemEl && itemEl.dataset.id === st.editing) return;
    if (st.editing) endEdit();
    if (hd) {
      const it = selItems()[0], rt = RT.get(it.id), r = rt.el.getBoundingClientRect(); ev.preventDefault();
      drag = { kind: hd.dataset.d === 'rot' ? 'rot' : 'rs', d: hd.dataset.d, it, o: { ...it, hh: rt.el.offsetHeight }, p0: toCanvas(ev), c: [(r.left + r.right) / 2, (r.top + r.bottom) / 2] }; host.setPointerCapture(ev.pointerId); return;
    }
    if (itemEl) {
      const it = find(itemEl.dataset.id); if (!it) return; if (it.lock) { select([it.id]); return; }
      if (ev.shiftKey) { const s = new Set(st.sel); s.has(it.id) ? s.delete(it.id) : s.add(it.id); select(expand([...s])); } else if (!st.sel.has(it.id)) select(expand([it.id]));
      ev.preventDefault(); drag = { kind: 'mv', p0: toCanvas(ev), orig: selItems().map(i => [i.id, i.x, i.y]), moved: false }; host.setPointerCapture(ev.pointerId); return;
    }
    if (ev.target.closest('.dz-wrap')) { if (!ev.shiftKey) select([]); drag = { kind: 'mq', p0: toCanvas(ev) }; host.setPointerCapture(ev.pointerId); }
  });
  host.addEventListener('pointermove', ev => {
    if (!drag) return; const p = toCanvas(ev);
    if (drag.kind === 'mv') {
      let dx = p[0] - drag.p0[0], dy = p[1] - drag.p0[1]; if (!drag.moved && Math.hypot(dx, dy) < 3) return; drag.moved = true;
      const first = find(drag.orig[0][0]);
      if (st.snap && drag.orig.length === 1 && !first.rot) { const [nx, ny] = snapMove(first, drag.orig[0][1] + dx, drag.orig[0][2] + dy); dx = nx - drag.orig[0][1]; dy = ny - drag.orig[0][2]; } else { st.guides = []; drawGuides(); }
      drag.orig.forEach(([id, x, y]) => { const it = find(id); it.x = Math.round(x + dx); it.y = Math.round(y + dy); refreshItem(it); });
    } else if (drag.kind === 'rs') {
      const it = drag.it, o0 = drag.o, a = (o0.rot || 0) * Math.PI / 180, ddx = p[0] - drag.p0[0], ddy = p[1] - drag.p0[1];
      const lx = ddx * Math.cos(-a) - ddy * Math.sin(-a), ly = ddx * Math.sin(-a) + ddy * Math.cos(-a), d = drag.d;
      let w = o0.w, hh = o0.hh, cx = o0.x + o0.w / 2, cy = o0.y + o0.hh / 2, ox = 0, oy = 0;
      if (d.includes('e')) { w = Math.max(24, o0.w + lx); ox = (w - o0.w) / 2; } if (d.includes('w')) { w = Math.max(24, o0.w - lx); ox = -(w - o0.w) / 2; }
      if (d.includes('s')) { hh = Math.max(20, o0.hh + ly); oy = (hh - o0.hh) / 2; } if (d.includes('n')) { hh = Math.max(20, o0.hh - ly); oy = -(hh - o0.hh) / 2; }
      if (it.t === 'img' && d.length === 2) { hh = w / (o0.w / o0.hh); oy = d.includes('s') ? (hh - o0.hh) / 2 : -(hh - o0.hh) / 2; }
      cx += ox * Math.cos(a) - oy * Math.sin(a); cy += ox * Math.sin(a) + oy * Math.cos(a);
      it.w = Math.round(w); it.h = Math.round(hh); it.x = Math.round(cx - w / 2); it.y = Math.round(cy - hh / 2); refreshItem(it);
    } else if (drag.kind === 'rot') {
      let ang = Math.atan2(ev.clientY - drag.c[1], ev.clientX - drag.c[0]) * 180 / Math.PI + 90; ang = ((ang % 360) + 360) % 360; if (ev.shiftKey) ang = Math.round(ang / 15) * 15;
      drag.it.rot = Math.round(ang * 10) / 10; refreshItem(drag.it);
    } else if (drag.kind === 'mq') {
      const x0 = Math.min(drag.p0[0], p[0]), x1 = Math.max(drag.p0[0], p[0]), y0 = Math.min(drag.p0[1], p[1]), y1 = Math.max(drag.p0[1], p[1]);
      let m = cv.querySelector('.dz-mq'); if (!m) { m = document.createElement('i'); m.className = 'dz-mq'; cv.appendChild(m); } m.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px`;
      st.sel = new Set(expand(S.items.filter(i => { const e = RT.get(i.id).el, hh = e.offsetHeight; return !i.hid && i.x >= x0 && i.y >= y0 && i.x + i.w <= x1 && i.y + hh <= y1; }).map(i => i.id))); S.items.forEach(i => RT.get(i.id).el.classList.toggle('sl', st.sel.has(i.id)));
    }
  });
  const up = () => { if (!drag) return; const d = drag; drag = null; st.guides = []; drawGuides(); const m = cv.querySelector('.dz-mq'); if (m) m.remove(); if (d.kind !== 'mq' && (d.moved || d.kind === 'rs' || d.kind === 'rot')) changed(); drawHandles(); o.sideRefresh(); };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  host.addEventListener('dblclick', ev => {
    const el = ev.target.closest('.dz-item'); if (!el || st.preview) return; const it = find(el.dataset.id); if (!it || it.lock) return;
    if (it.t === 'text') { endEdit(); st.editing = it.id; el.classList.add('editing'); select([it.id]); drawHandles(); RT.get(it.id).ed.commands.focus('end'); }
    else if (it.t === 'fig') editFig(it); else if (it.t === 'hdr') editHdr(it); else if (it.t === 'img') pickImg(it);
  });

  const place = () => ({ x: Math.round(S.w * 0.12 + (S.items.length % 6) * 22), y: Math.round(S.h * 0.1 + (S.items.length % 6) * 22) });
  function addItem(it, edit) {
    S.items.push(it); build(it); refreshItem(it); select([it.id]); changed();
    if (edit && it.t === 'text') { st.editing = it.id; RT.get(it.id).el.classList.add('editing'); drawHandles(); RT.get(it.id).ed.commands.focus('end'); }
    o.sideRefresh(); return it;
  }
  const baseFs = () => (S.w <= 900 ? 22 : 40);
  const addText = (doc, extra) => addItem({ id: nid(), t: 'text', ...place(), w: Math.round(S.w * 0.6), h: 80, fs: baseFs(), doc: doc || { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'اكتب نصك هنا' }] }] }, pad: 12, ...(extra || {}) }, true);
  const addShape = k => addItem({ id: nid(), t: 'shape', k, ...place(), w: k === 'line' ? 320 : 260, h: k === 'line' ? 12 : 160, fill: k === 'line' ? 'none' : '#ffffff', stroke: '#0f8a91', sw: 4, rad: k === 'rect' ? 12 : 0 });
  function pickImg(replace) {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml';
    f.onchange = async () => {
      try {
        const src = await window.StudioHeader.readImage(f.files[0], 2000), im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('ملف الصورة غير صالح')); im.src = src; });
        const ar = (im.naturalWidth || 1) / (im.naturalHeight || 1), w = Math.min(Math.round(S.w * 0.5), im.naturalWidth || 400);
        if (replace && replace.t === 'img') { replace.src = src; refreshItem(replace); changed(); } else addItem({ id: nid(), t: 'img', ...place(), w, h: Math.round(w / ar), src, fit: 'contain' });
      } catch (e) { o.toast(e.message, 'er'); }
    };
    f.click();
  }
  function figSize(scene, w) { const g = window.StudioGeo.parse(scene), vb = g.vb || [0, 0, g.w, g.h]; return Math.round(w * vb[3] / vb[2]); }
  function editFig(it) {
    window.StudioGeo.edit(it ? it.scene : '', scene => {
      if (it) { it.scene = scene; it.h = figSize(scene, it.w); refreshItem(it); drawHandles(); changed(); }
      else { const g = window.StudioGeo.parse(scene), vb = g.vb || [0, 0, g.w, g.h], ww = Math.min(Math.round(S.w * 0.55), Math.max(200, Math.round(vb[2] * 1.4))); addItem({ id: nid(), t: 'fig', ...place(), w: ww, h: figSize(scene, ww), scene }); }
    });
  }
  async function addHdr() { const m = await window.StudioHeader.defaultFor('exercise'); return addItem({ id: nid(), t: 'hdr', x: 0, y: 0, w: S.w, h: 150, model: m }); }
  function editHdr(it) { window.StudioHeader.editHeader('exercise', { title: o.title(), meta: o.meta() }, it.model, m => { it.model = m; refreshItem(it); changed(); }); }

  function del() { selItems().forEach(it => { const rt = RT.get(it.id); if (rt) { if (rt.ed) rt.ed.destroy(); rt.el.remove(); RT.delete(it.id); } }); S.items = S.items.filter(i => !st.sel.has(i.id)); st.sel.clear(); drawHandles(); changed(); o.sideRefresh(); }
  function dup() { const cp = selItems().map(i => { const n = JSON.parse(JSON.stringify(i)); n.id = nid(); n.g = undefined; n.x += 24; n.y += 24; return n; }); cp.forEach(n => { S.items.push(n); build(n); refreshItem(n); }); select(cp.map(n => n.id)); changed(); }
  function moveZ(dir) {
    const ids = st.sel; if (!ids.size) return;
    if (dir === 'top') S.items = S.items.filter(i => !ids.has(i.id)).concat(selItems()); else if (dir === 'bot') S.items = selItems().concat(S.items.filter(i => !ids.has(i.id)));
    else { const idx = S.items.findIndex(i => ids.has(i.id)), j = Math.max(0, Math.min(S.items.length - 1, idx + (dir === 'up' ? 1 : -1))), it = S.items.splice(idx, 1)[0]; S.items.splice(j, 0, it); }
    reorder(); changed(); o.sideRefresh();
  }
  function align(k) {
    const sel = selItems(); if (!sel.length) return; const R = sel.map(i => ({ i, w: i.w, h: RT.get(i.id).el.offsetHeight }));
    const multi = sel.length > 1, bx0 = multi ? Math.min(...sel.map(i => i.x)) : 0, bx1 = multi ? Math.max(...R.map(r => r.i.x + r.w)) : S.w, by0 = multi ? Math.min(...sel.map(i => i.y)) : 0, by1 = multi ? Math.max(...R.map(r => r.i.y + r.h)) : S.h;
    R.forEach(r => { if (k === 'l') r.i.x = bx0; else if (k === 'r') r.i.x = bx1 - r.w; else if (k === 'c') r.i.x = Math.round((bx0 + bx1) / 2 - r.w / 2); else if (k === 't') r.i.y = by0; else if (k === 'b') r.i.y = by1 - r.h; else r.i.y = Math.round((by0 + by1) / 2 - r.h / 2); refreshItem(r.i); });
    drawHandles(); changed();
  }
  const edRoot = host.closest('.st-ed');
  edRoot.addEventListener('keydown', ev => {
    if (st.preview) return; const tg = ev.target; if (tg.closest && tg.closest('.ProseMirror,input,select,textarea,math-field')) return;
    const k = ev.key.toLowerCase(), c = ev.ctrlKey || ev.metaKey;
    if ((k === 'delete' || k === 'backspace') && st.sel.size) { ev.preventDefault(); del(); }
    else if (c && k === 'd') { ev.preventDefault(); dup(); } else if (c && k === 'c') st.clip = JSON.parse(JSON.stringify(selItems()));
    else if (c && k === 'v' && st.clip.length) { ev.preventDefault(); const cp = st.clip.map(i => ({ ...JSON.parse(JSON.stringify(i)), id: nid(), g: undefined, x: i.x + 28, y: i.y + 28 })); cp.forEach(n => { S.items.push(n); build(n); refreshItem(n); }); select(cp.map(n => n.id)); changed(); }
    else if (c && k === 'a') { ev.preventDefault(); select(S.items.filter(i => !i.hid).map(i => i.id)); }
    else if (k === 'escape') select([]);
    else if (k.startsWith('arrow') && st.sel.size) { ev.preventDefault(); const s = ev.shiftKey ? 10 : 1, [dx, dy] = { arrowleft: [-s, 0], arrowright: [s, 0], arrowup: [0, -s], arrowdown: [0, s] }[k]; selItems().forEach(i => { i.x += dx; i.y += dy; refreshItem(i); }); changed(); }
  });
  edRoot.addEventListener('pointerdown', ev => { if (st.editing && !ev.target.closest('#stwk,.st-tb,.st-side,.st-pop,.st-mod')) endEdit(); });

  function side(tab, el) {
    const { $q, $$ } = U();
    if (tab === 'ly') {
      el.innerHTML = `<div class="st-pr"><button class="st-b prim" data-z="addt">＋ نص</button><button class="st-b" data-z="addi">صورة</button><button class="st-b" data-z="addf">شكل هندسي</button></div><div class="st-pr"><button class="st-b" data-z="addr">مستطيل</button><button class="st-b" data-z="adde">دائرة</button><button class="st-b" data-z="addl">خط</button><button class="st-b" data-z="addh">ترويسة</button></div><h4>الطبقات (الأعلى في الأعلى)</h4>` +
        ([...S.items].reverse().map(it => `<div class="st-exi ${st.sel.has(it.id) ? 'dzsel' : ''}" data-id="${it.id}"><span class="exn" data-z="pick"><b>${TYPE_NAME[it.t]}${it.g ? ' ⛓' : ''}</b><small>${it.t === 'text' && RT.get(it.id) && RT.get(it.id).ed ? h(RT.get(it.id).ed.getText().slice(0, 30)) : ''}</small></span><span class="st-act"><button class="st-b ic" data-z="eye" title="إظهار/إخفاء">${it.hid ? '🚫' : '👁'}</button><button class="st-b ic" data-z="lock" title="قفل">${it.lock ? '🔒' : '🔓'}</button></span></div>`).join('') || '<p class="st-muted">اللوحة فارغة. أضف نصاً أو صورة أو شكلاً.</p>') +
        `<h4>ترتيب وتنظيم</h4><div class="st-pr"><button class="st-b" data-z="top">للأمام تماماً</button><button class="st-b" data-z="up">أمام</button><button class="st-b" data-z="dn">خلف</button><button class="st-b" data-z="bot">للخلف تماماً</button></div><div class="st-pr"><button class="st-b" data-z="grp">تجميع</button><button class="st-b" data-z="ugr">فك التجميع</button><button class="st-b" data-z="dup">نسخ</button><button class="st-b dng" data-z="del">حذف</button></div><h4>محاذاة (للوحة أو للتحديد المتعدد)</h4><div class="st-pr">${[['l', 'يسار'], ['c', 'وسط'], ['r', 'يمين'], ['t', 'أعلى'], ['m', 'منتصف'], ['b', 'أسفل']].map(([k, n]) => `<button class="st-b" data-z="al${k}">${n}</button>`).join('')}</div>`;
    } else if (tab === 'pr') {
      const sel = selItems(), it = sel[0];
      if (!it) { el.innerHTML = '<p class="st-muted">حدّد عنصراً على اللوحة لتعديل خصائصه. انقر مرتين على النص لتحريره.</p>'; return; }
      const n = (k, l, min, max, step) => `<div class="st-pr"><label>${l}</label><input class="st-in" data-q="${k}" type="number" value="${it[k] == null ? '' : it[k]}" min="${min}" max="${max}" step="${step || 1}" style="width:5.5rem"></div>`;
      const col = (k, l, def) => `<div class="st-pr"><label>${l}</label><input type="color" data-q="${k}" value="${it[k] && it[k] !== 'none' ? it[k] : def}"><button class="st-b" data-z="no_${k}">بدون</button></div>`;
      let b = `<h4>${TYPE_NAME[it.t]}${sel.length > 1 ? ' (+' + (sel.length - 1) + ')' : ''}</h4>${n('x', 'س', -3000, 5000)}${n('y', 'ص', -3000, 6000)}${n('w', 'العرض', 24, 4000)}${n('h', it.t === 'text' ? 'أدنى ارتفاع' : 'الارتفاع', 10, 5000)}${n('rot', 'التدوير°', 0, 360, 1)}${n('op', 'الشفافية', 0.05, 1, 0.05)}`;
      if (['text', 'img', 'fig', 'hdr'].includes(it.t)) b += col('bg', 'الخلفية', '#ffffff') + col('bc', 'لون الحدود', '#222222') + n('bw', 'سمك الحدود', 0, 30, 0.5) + n('rad', 'استدارة', 0, 200) + `<div class="st-pr"><label>ظل</label><input type="checkbox" data-q="sh" ${it.sh ? 'checked' : ''}></div>`;
      if (it.t === 'text') b += n('fs', 'حجم الخط px', 8, 300) + col('color', 'لون النص', '#111111') + n('pad', 'الحشو', 0, 100) + '<p class="st-muted">نوع الخط والتنسيق من الشريط العلوي.</p>';
      if (it.t === 'img') b += `<div class="st-pr"><label>الملاءمة</label><select class="st-sel" data-q="fit">${[['contain', 'احتواء'], ['cover', 'ملء'], ['fill', 'تمديد']].map(([v, t]) => `<option value="${v}" ${it.fit === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div class="st-pr"><button class="st-b" data-z="repimg">استبدال الصورة</button></div>`;
      if (it.t === 'fig') b += '<div class="st-pr"><button class="st-b prim" data-z="editfig">تعديل الرسم الهندسي</button></div>';
      if (it.t === 'hdr') b += '<div class="st-pr"><button class="st-b prim" data-z="edithdr">تعديل الترويسة</button></div>';
      if (it.t === 'shape') b += col('fill', 'التعبئة', '#ffffff') + col('stroke', 'لون الخط', '#0f8a91') + n('sw', 'سمك الخط', 0, 40, 0.5) + (it.k === 'rect' ? n('rad', 'استدارة', 0, 200) : '') + `<div class="st-pr"><label>متقطع</label><input type="checkbox" data-q="dash" ${it.dash ? 'checked' : ''}></div>`;
      el.innerHTML = b;
      $$('[data-q]', el).forEach(i => {
        const k = i.dataset.q, f = () => { const v = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value; sel.forEach(s => { s[k] = v; if (k === 'w' && s.t === 'fig') s.h = figSize(s.scene, s.w); refreshItem(s); }); drawHandles(); changed(); };
        i.oninput = f; i.onchange = f;
      });
    } else if (tab === 'cv') {
      const b = S.bg, f = S.frame;
      el.innerHTML = `<h4>أبعاد اللوحة</h4><div class="st-pr"><select class="st-sel" id="dzps"><option value="A4" ${S.preset === 'A4' ? 'selected' : ''}>A4 (794×1123)</option><option value="1080x1080" ${S.preset === '1080x1080' ? 'selected' : ''}>منشور مربع 1080×1080</option><option value="1080x1350" ${S.preset === '1080x1350' ? 'selected' : ''}>منشور عمودي 1080×1350</option><option value="1080x1920" ${S.preset === '1080x1920' ? 'selected' : ''}>قصة 1080×1920</option><option value="custom" ${S.preset === 'custom' ? 'selected' : ''}>مخصص</option></select></div><div class="st-pr"><label>العرض</label><input class="st-in" id="dzw" type="number" min="200" max="4000" value="${S.w}" style="width:5.5rem"><label style="min-width:auto">الارتفاع</label><input class="st-in" id="dzh" type="number" min="200" max="6000" value="${S.h}" style="width:5.5rem"></div>
       <h4>الخلفية</h4><div class="st-pr"><select class="st-sel" id="dzbt"><option value="color" ${b.type === 'color' ? 'selected' : ''}>لون</option><option value="grad" ${b.type === 'grad' ? 'selected' : ''}>تدرّج</option><option value="img" ${b.type === 'img' ? 'selected' : ''}>صورة</option></select><input type="color" id="dzb1" value="${b.c1}">${b.type === 'grad' ? `<input type="color" id="dzb2" value="${b.c2}"><input class="st-in" id="dzba" type="number" value="${b.ang}" style="width:4rem" title="الزاوية">` : ''}${b.type === 'img' ? '<button class="st-b" id="dzbi">اختيار صورة</button>' : ''}</div>
       <h4>الإطار</h4><div class="st-pr"><label>إطار</label><input type="checkbox" id="dzfo" ${f.on ? 'checked' : ''}><input type="color" id="dzfc" value="${f.color}"></div><div class="st-pr"><label>السمك</label><input class="st-in" id="dzfw" type="number" value="${f.w}" min="1" max="60" style="width:4.5rem"><label style="min-width:auto">استدارة</label><input class="st-in" id="dzfr" type="number" value="${f.rad}" min="0" max="200" style="width:4.5rem"><label style="min-width:auto">هامش</label><input class="st-in" id="dzfi" type="number" value="${f.inset}" min="0" max="200" style="width:4.5rem"></div>
       <h4>العرض</h4><div class="st-pr"><label>التقاط وخطوط إرشاد</label><input type="checkbox" id="dzsn" ${st.snap ? 'checked' : ''}></div><div class="st-pr"><button class="st-b" id="dzfit">ملاءمة النافذة</button><button class="st-b" id="dz100">100%</button></div><h4>بطاقة جاهزة</h4><div class="st-pr"><button class="st-b" id="dztpl">بطاقة تمرين (ترويسة + نص)</button></div>`;
      const set = fn => () => { fn(); applyCanvas(); changed(); };
      $q('#dzps', el).onchange = e => { const v = e.target.value; S.preset = v; if (PRESETS[v]) [S.w, S.h] = PRESETS[v]; applyCanvas(); fit(); changed(); side('cv', el); };
      $q('#dzw', el).onchange = e => { S.w = Math.max(200, +e.target.value || S.w); S.preset = 'custom'; applyCanvas(); changed(); side('cv', el); };
      $q('#dzh', el).onchange = e => { S.h = Math.max(200, +e.target.value || S.h); S.preset = 'custom'; applyCanvas(); changed(); side('cv', el); };
      $q('#dzbt', el).onchange = e => { S.bg.type = e.target.value; applyCanvas(); changed(); side('cv', el); };
      $q('#dzb1', el).oninput = e => { S.bg.c1 = e.target.value; applyCanvas(); changed(); };
      const b2 = $q('#dzb2', el); if (b2) b2.oninput = e => { S.bg.c2 = e.target.value; applyCanvas(); changed(); };
      const ba = $q('#dzba', el); if (ba) ba.oninput = e => { S.bg.ang = +e.target.value || 0; applyCanvas(); changed(); };
      const bi = $q('#dzbi', el); if (bi) bi.onclick = () => { const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/png,image/jpeg'; fi.onchange = async () => { try { S.bg.src = await window.StudioHeader.readImage(fi.files[0], 2400); applyCanvas(); changed(); } catch (e) { o.toast(e.message, 'er'); } }; fi.click(); };
      $q('#dzfo', el).onchange = set(() => { S.frame.on = $q('#dzfo', el).checked; }); $q('#dzfc', el).oninput = set(() => { S.frame.color = $q('#dzfc', el).value; });
      $q('#dzfw', el).oninput = set(() => { S.frame.w = +$q('#dzfw', el).value || 1; }); $q('#dzfr', el).oninput = set(() => { S.frame.rad = +$q('#dzfr', el).value || 0; }); $q('#dzfi', el).oninput = set(() => { S.frame.inset = +$q('#dzfi', el).value || 0; });
      $q('#dzsn', el).onchange = e => { st.snap = e.target.checked; }; $q('#dzfit', el).onclick = fit; $q('#dz100', el).onclick = () => setZoom(1);
      $q('#dztpl', el).onclick = async () => { await addHdr(); const t = addText({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'التمرين: ' }] }] }); t.x = Math.round(S.w * 0.08); t.y = 190; t.w = Math.round(S.w * 0.84); t.h = Math.round(S.h * 0.5); t.bg = '#ffffff'; t.bc = '#0f8a91'; t.bw = 3; t.rad = 18; refreshItem(t); changed(); };
    }
  }
  function sideClick(ev) {
    const z = ev.target.closest('[data-z]'); if (!z) return; const a = z.dataset.z, row = z.closest('[data-id]'), it = selItems()[0];
    if (a === 'pick' && row) { select(expand(ev.shiftKey ? [...st.sel, row.dataset.id] : [row.dataset.id])); return; }   // Shift: توسيع التحديد من لوحة الطبقات
    if (a === 'eye' && row) { const t = find(row.dataset.id); t.hid = !t.hid; refreshItem(t); changed(); o.sideRefresh(); return; }
    if (a === 'lock' && row) { const t = find(row.dataset.id); t.lock = !t.lock; refreshItem(t); drawHandles(); changed(); o.sideRefresh(); return; }
    if (a === 'addt') addText(); else if (a === 'addi') pickImg(); else if (a === 'addf') editFig(null); else if (a === 'addr') addShape('rect'); else if (a === 'adde') addShape('ell'); else if (a === 'addl') addShape('line'); else if (a === 'addh') addHdr();
    else if (a === 'del') del(); else if (a === 'dup') dup(); else if (a === 'top' || a === 'up' || a === 'bot') moveZ(a); else if (a === 'dn') moveZ('down');
    else if (a === 'grp') { const g = 'g' + nid(); selItems().forEach(i => { i.g = g; }); changed(); o.sideRefresh(); } else if (a === 'ugr') { selItems().forEach(i => { delete i.g; }); changed(); o.sideRefresh(); }
    else if (/^al[lcrtmb]$/.test(a)) align(a[2]);
    else if (a === 'editfig' && it) editFig(it); else if (a === 'edithdr' && it) editHdr(it); else if (a === 'repimg' && it) pickImg(it);
    else if (a.startsWith('no_') && it) { selItems().forEach(s => { s[a.slice(3)] = ''; refreshItem(s); }); changed(); o.sideRefresh(); }
  }
  function setZoom(z) { st.zoom = Math.max(0.1, Math.min(2, z)); cv.style.zoom = st.zoom; if (o.zoomChanged) o.zoomChanged(st.zoom); }
  function fit() { const k = Math.min(1, (host.clientWidth - 40) / S.w, (host.clientHeight - 40) / S.h); setZoom(k > 0.05 ? k : 1); }
  function clone() {
    endEdit(); const c = cv.cloneNode(true); c.removeAttribute('id'); c.classList.add('st-pg', 'dz-page'); c.classList.remove('dz-prev');
    c.querySelectorAll('.dz-h,.dz-mq,.dz-guides').forEach(e => e.remove()); c.querySelectorAll('.sl,.lk,.editing').forEach(e => e.classList.remove('sl', 'lk', 'editing'));
    c.querySelectorAll('.dz-item').forEach(e => { if (e.style.display === 'none') e.remove(); });
    c.style.zoom = ''; c.style.width = S.w + 'px'; c.style.height = S.h + 'px'; c.style.position = 'relative'; c.style.overflow = 'hidden'; c.style.boxShadow = 'none'; return c;
  }
  renderAll(); setTimeout(fit, 40);
  return {
    toJSON: () => ({ w: S.w, h: S.h, preset: S.preset, bg: S.bg, frame: S.frame, items: S.items.map(i => ({ ...i })) }),
    destroy() { RT.forEach(rt => { if (rt.ed) rt.ed.destroy(); }); RT.clear(); host.innerHTML = ''; },
    side, sideClick, fit, setZoom, zoom: () => st.zoom, applyVars: applyCanvas, endEdit,
    addText, addShape, addHdr, addImg: () => pickImg(), addFig: () => editFig(null),
    setPreview(on) { st.preview = on; endEdit(); st.sel.clear(); drawHandles(); applyCanvas(); o.sideRefresh(); },
    page() { const el = clone(); return { el, W: S.w / MM, H: S.h / MM }; },
    items: () => S.items, size: () => [S.w, S.h], selectedTextEditor() { const s = selItems()[0]; return s && s.t === 'text' ? RT.get(s.id).ed : null; },
    isEditing: () => !!st.editing, state: st, runtime: RT, S,
  };
}
window.StudioDesign = { mount, PRESETS, defaults };
})();
