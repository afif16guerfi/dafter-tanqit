/* ===== مربع النص الحر العائم (StudioFloat) =====
   عنصر مستقل تماماً عن محتوى التمارين وعن نظام الأعمدة: يُوضع بإحداثيات مطلقة (mm) على صفحة محددة كما في Word.
   - في المحرر: طبقة فوق الورقة (.st-fbl) تلتقط الأحداث على المربعات فقط، فلا تعيق تحديد التمارين وتحريرها.
   - في المعاينة والتصدير: يُضاف كل مربع كعنصر ثابت (HTML/CSS) إلى صفحته داخل paginate، فيخرج في PDF نصاً متجهاً
     وإطاراً وخلفية بلا أي تحويل إلى صور. نمط المربع يُولَّد من دالة واحدة (boxStyle) في الحالتين فيتطابق الشكل.
   - الحفظ: content.boxes داخل بيانات العمل. */
(function () {
'use strict';
const MM = 96 / 25.4, SIDES = ['t', 'r', 'b', 'l'], SIDE_NAME = { t: 'الأعلى', r: 'اليمين', b: 'الأسفل', l: 'اليسار' };
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d, lo, hi) => { v = +v; if (!isFinite(v)) v = d; return Math.max(lo, Math.min(hi, v)); };
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toLowerCase() : d);
const uid = () => 'fb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const EMPTY = () => ({ type: 'doc', content: [{ type: 'paragraph' }] });
const STYLES = [['solid', 'متصل'], ['dashed', 'متقطع'], ['dotted', 'منقط']];
const VA = [['top', 'أعلى'], ['middle', 'وسط'], ['bottom', 'أسفل']];

const IMG_POS = [['top', 'أعلى النص'], ['bottom', 'أسفل النص'], ['left', 'يسار النص'], ['right', 'يمين النص']];
function normImg(m) {
  if (!m || !m.src) return null;
  return { src: String(m.src), ar: num(m.ar, 1, 0.05, 20), pos: IMG_POS.some(x => x[0] === m.pos) ? m.pos : 'top', w: num(m.w, 50, 10, 100), al: ['start', 'center', 'end'].includes(m.al) ? m.al : 'center' };
}
function norm(b) {
  b = b || {}; const bg = b.bg || {}, bd = b.bd || {}, s = bd.s || {}, t = b.t === 'img' ? 'img' : 'text';
  let r = num(b.rot, 0, -3600, 3600) % 360; if (r > 180) r -= 360; if (r < -180) r += 360;
  return {
    id: b.id || uid(), t, page: Math.round(num(b.page, 1, 1, 99)), x: num(b.x, 20, -500, 1500), y: num(b.y, 30, -500, 1500),
    w: num(b.w, 80, 4, 1500), h: num(b.h, 30, 4, 1500), rot: Math.round(r * 10) / 10, autoH: t === 'text' && b.autoH !== false,
    src: t === 'img' ? String(b.src || '') : '', ar: num(b.ar, 1, 0.05, 20), keep: b.keep !== false,   // صورة حرة: src ونسبة الأبعاد وحفظ التناسب
    img: t === 'text' ? normImg(b.img) : null,                                                          // صورة داخل مربع النص
    bg: { on: !!bg.on, c: hex(bg.c, '#fff7cc'), a: num(bg.a, 100, 0, 100) },
    bd: { on: bd.on !== undefined ? !!bd.on : t !== 'img', c: hex(bd.c, '#333333'), w: num(bd.w, 1, 0, 12), style: STYLES.some(x => x[0] === bd.style) ? bd.style : 'solid', r: num(bd.r, 0, 0, 60), s: { t: s.t !== false, r: s.r !== false, b: s.b !== false, l: s.l !== false } },
    pad: num(b.pad, t === 'img' ? 0 : 2.5, 0, 30), va: VA.some(x => x[0] === b.va) ? b.va : 'top', lh: num(b.lh, 1.5, 0.8, 4), fs: num(b.fs, 12, 5, 120), dir: b.dir === 'ltr' || b.dir === 'rtl' ? b.dir : '',
    doc: t === 'text' ? b.doc || null : null,
  };
}
const rgba = (c, a) => { const n = parseInt(c.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${(a / 100).toFixed(3)})`; };
// نمط واحد للمحرر والمعاينة والتصدير. (الإزاحة العمودية عبر الصفحات يضيفها المحرر وحده)
function boxStyle(b) {
  const d = b.bd, w = SIDES.map(k => (d.on && d.s[k] ? d.w : 0) + 'px').join(' ');
  return `position:absolute;box-sizing:border-box;left:${b.x}mm;top:${b.y}mm;width:${b.w}mm;${b.autoH ? 'min-height' : 'height'}:${b.h}mm;touch-action:none;transform:rotate(${b.rot}deg);transform-origin:50% 50%;display:flex;flex-direction:column;justify-content:${{ top: 'flex-start', middle: 'center', bottom: 'flex-end' }[b.va]};padding:${b.pad}mm;background:${b.bg.on ? rgba(b.bg.c, b.bg.a) : 'transparent'};border-style:${d.style};border-color:${d.c};border-width:${w};border-radius:${d.r}mm;font-size:${b.fs}pt;line-height:${b.lh};overflow:${b.autoH ? 'visible' : 'hidden'};`;
}
// غلاف التخطيط داخل مربع النص: الصورة (إن وُجدت) + النص، أعلى/أسفل/يمين/يسار. يُستعمل في المحرر والتصدير بالتطابق.
function wrapFor(it, bodyEl) {
  const w = document.createElement('div'); w.className = 'st-fbw'; const m = it.img, row = m && (m.pos === 'left' || m.pos === 'right');
  w.style.cssText = `display:flex;flex-direction:${row ? 'row' : 'column'};gap:2.5mm;width:100%;direction:ltr;flex:${it.autoH ? '0 0 auto' : '1 1 auto'};min-height:0;${row ? 'align-items:stretch;' : ''}`;
  bodyEl.style.cssText += ';flex:1 1 0;min-width:0;direction:' + (it.dir || 'inherit');
  if (m) {
    const c = document.createElement('div'), al = { start: 'flex-start', center: 'center', end: 'flex-end' }[m.al];
    c.className = 'st-fbi'; c.style.cssText = row ? `flex:0 0 ${m.w}%;align-self:${al};` : `width:${m.w}%;align-self:${al};`;
    c.innerHTML = `<img src="${h(m.src)}" alt="" draggable="false" style="display:block;width:100%;height:auto;max-width:100%">`;
    if (m.pos === 'top' || m.pos === 'left') { w.appendChild(c); w.appendChild(bodyEl); } else { w.appendChild(bodyEl); w.appendChild(c); }
  } else w.appendChild(bodyEl);
  return w;
}
const imgTag = it => `<img src="${h(it.src)}" alt="" draggable="false" style="display:block;width:100%;height:100%;object-fit:fill">`;
// نسخة ثابتة للمعاينة/التصدير: محتوى المحرر منظَّفاً بـ clean الخاصة بـ pages.js
function staticBox(it, dom, clean, docDir) {
  const el = document.createElement('div'); el.className = 'st-fb st-fbs'; el.style.cssText = boxStyle(it); el.dataset.fb = it.id;
  if (it.t === 'img') { el.innerHTML = imgTag(it); return el; }
  const root = document.createElement('div'); root.className = 'st-prose st-fbe'; root.setAttribute('dir', it.dir || docDir || 'rtl');
  if (dom) Array.from(dom.children).forEach(n => root.appendChild(clean(n)));
  el.appendChild(wrapFor(it, root)); return el;
}

function mount(o) {
  const sheet = o.sheet, core = window.StudioCore, items = (o.boxes || []).map(norm), rt = new Map();
  const st = { sel: null, editing: false, clip: null, pasteN: 0 };
  const layer = document.createElement('div'); layer.className = 'st-fbl'; sheet.appendChild(layer);
  const zoom = () => parseFloat(sheet.style.zoom) || 1;
  const dims = () => o.dims();             // [W,H] بالمليمتر
  const find = id => items.find(i => i.id === id);
  const pagesCount = () => Math.max(1, Math.ceil(sheet.offsetHeight / (dims()[1] * MM) - 0.02));
  const hasContent = it => it.t === 'img' || !!it.img || JSON.stringify(it.doc || {}).includes('"text"') || JSON.stringify(it.doc || {}).includes('"math');

  function place(it) {
    const r = rt.get(it.id); if (!r) return;
    r.el.style.cssText = boxStyle(it) + `top:${(it.page - 1) * dims()[1] + it.y}mm;`;
    r.el.classList.toggle('sel', st.sel === it.id); r.el.classList.toggle('editing', st.sel === it.id && st.editing);
    if (it.t === 'text') { const pm = r.body.querySelector('.ProseMirror'); if (pm) pm.setAttribute('dir', it.dir || o.dir()); }
  }
  const sig = it => it.t === 'img' ? it.src : JSON.stringify(it.img) + '|' + it.dir + '|' + it.autoH;
  function rewrap(it) {   // يعيد ترتيب الصورة/النص داخل مربع النص عند تغيير موضع الصورة أو حجمها
    const r = rt.get(it.id); if (!r || it.t !== 'text') return; const old = r.el.querySelector(':scope > .st-fbw');
    if (old) old.remove(); r.el.appendChild(wrapFor(it, r.body)); r.sig = sig(it);
  }
  function build(it) {
    const el = document.createElement('div'); el.className = 'st-fb st-fb-' + it.t; el.dataset.id = it.id; const r = { el, body: null, ed: null, sig: '' }; rt.set(it.id, r);
    if (it.t === 'img') { el.innerHTML = imgTag(it); r.sig = sig(it); }
    else {
      const body = document.createElement('div'); body.className = 'st-fbe'; r.body = body;
      r.ed = core.createEditor(body, {
        content: it.doc || EMPTY(), dir: it.dir || o.dir(),
        onUpdate: () => { it.doc = r.ed.getJSON(); o.touch(); requestAnimationFrame(() => drawSel()); },
        onTransaction: () => { if (st.sel === it.id) o.syncTb(); }, onSelection: () => { if (st.sel === it.id) o.syncTb(); },
      });
      r.ed.setEditable(false);
      const pm = body.querySelector('.ProseMirror'); if (pm) { pm.setAttribute('data-ph', 'اكتب هنا…'); pm.addEventListener('focus', () => { o.setActive(r.ed); o.syncTb(); }); }
      el.appendChild(wrapFor(it, body)); r.sig = sig(it);
    }
    layer.appendChild(el); place(it); return r;
  }
  const reorder = () => { items.forEach(it => { const r = rt.get(it.id); if (r) layer.appendChild(r.el); }); ['.st-fbo', '.st-fbt'].forEach(q => { const e = layer.querySelector(q); if (e) layer.appendChild(e); }); };

  /* ---- التحديد والمقابض: البناء مرة عند التحديد، والتموضع فقط أثناء السحب (سلاسة) ---- */
  function posOv(ov, it, r) {
    const w = r.el.offsetWidth, hh = r.el.offsetHeight, left = it.x * MM, top = (it.page - 1) * dims()[1] * MM + it.y * MM;
    ov.style.left = left + 'px'; ov.style.top = top + 'px'; ov.style.width = w + 'px'; ov.style.height = hh + 'px'; ov.style.transform = `rotate(${it.rot}deg)`;
    { const a0 = it.rot * Math.PI / 180, bh0 = Math.abs(w * Math.sin(a0)) + Math.abs(hh * Math.cos(a0)); ov.classList.toggle('below', top + hh / 2 - bh0 / 2 < 64); }   // مقبض التدوير أسفل المربع قرب أعلى الصفحة
    const tb = layer.querySelector('.st-fbt'); if (!tb) return;   // الشريط وزر × لا يدوران: يُوضعان حول الصندوق المحيط بالعنصر المدوَّر
    const a = it.rot * Math.PI / 180, bw = Math.abs(w * Math.cos(a)) + Math.abs(hh * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(hh * Math.cos(a));
    const cx = left + w / 2, cy = top + hh / 2, bt = cy - bh / 2, below = bt < 64;   // قرب أعلى الصفحة: يُنقل الشريط لأسفل كي لا يختفي تحت شريط الأدوات
    tb.style.left = (cx - bw / 2) + 'px'; tb.style.top = (below ? cy + bh / 2 + 10 : bt - 38) + 'px';
    const x = tb.querySelector('.st-fbx'); if (x) { x.style.left = (cx + bw / 2 + 12) + 'px'; x.style.top = (below ? cy + bh / 2 - 6 : bt - 12) + 'px'; }
  }
  function drawSel() {
    let ov = layer.querySelector('.st-fbo'); const it = find(st.sel), r = it && rt.get(it.id);
    if (!it || !r) { if (ov) ov.remove(); const ot = layer.querySelector('.st-fbt'); if (ot) ot.remove(); return; }
    if (!ov || ov.dataset.id !== it.id) {
      if (ov) ov.remove(); const ot = layer.querySelector('.st-fbt'); if (ot) ot.remove();
      ov = document.createElement('div'); ov.className = 'st-fbo'; ov.dataset.id = it.id; layer.appendChild(ov);
      const bar = it.t === 'text'
        ? '<button data-fa="edit" title="تحرير النص (نقر مزدوج / Enter)">✎</button><button data-fa="dup" title="نسخ (Ctrl+D)">⧉</button><button data-fa="front" title="إحضار إلى الأمام">⬆</button><button data-fa="back" title="إرسال إلى الخلف">⬇</button><button data-fa="del" class="x" title="حذف مربع النص">×</button>'
        : '<button data-fa="dup" title="نسخ (Ctrl+D)">⧉</button><button data-fa="front" title="إحضار إلى الأمام">⬆</button><button data-fa="back" title="إرسال إلى الخلف">⬇</button>';
      ov.innerHTML = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(k => `<i class="st-fbh" data-h="${k}"></i>`).join('') + '<i class="st-fbr" data-h="rot" title="تدوير (Shift = كل 15°)"></i>' +
        '';
      const tb = document.createElement('div'); tb.className = 'st-fbt'; tb.dataset.id = it.id;
      tb.innerHTML = `<div class="st-fbm">${bar}</div>` + (it.t === 'img' ? '<button class="st-fbx" data-fa="del" title="حذف الصورة" aria-label="حذف الصورة">×</button>' : '');
      layer.appendChild(tb);
    }
    posOv(ov, it, r);
  }
  function stopEdit() {
    if (!st.editing) return; const r = rt.get(st.sel); st.editing = false;
    if (r && r.ed) { r.ed.setEditable(false); const pm = r.body.querySelector('.ProseMirror'); if (pm) pm.blur(); }
    o.setActive(null); const it = find(st.sel); if (it) place(it); o.syncTb();
  }
  function startEdit() {
    const it = find(st.sel), r = it && rt.get(it.id); if (!r || !r.ed) return;
    st.editing = true; r.ed.setEditable(true); place(it); r.ed.commands.focus('end'); drawSel();
  }
  function select(id, quiet) {
    if (st.sel === id) return;
    if (st.editing) stopEdit();
    st.sel = id; items.forEach(place); drawSel();
    if (!quiet && o.onSelect) o.onSelect(find(id) || null);
  }
  const mutate = (id, fn, soft) => {
    const it = find(id); if (!it) return; fn(it); const n = norm(it); Object.assign(it, n);
    const r = rt.get(id); if (r && r.sig !== sig(it)) { if (it.t === 'img') { r.el.innerHTML = imgTag(it); r.sig = sig(it); } else rewrap(it); }
    place(it); drawSel(); if (!soft) o.touch(); if (o.onChange) o.onChange(it);
  };

  /* ---- إضافة ونسخ وحذف وطبقات ---- */
  function visibleY() { const wk = o.scroller && o.scroller(); if (!wk) return 30; const sr = sheet.getBoundingClientRect(), wr = wk.getBoundingClientRect(); return Math.max(10, (wr.top - sr.top) / zoom() / MM + 30); }
  function add(extra) {
    const [W, H] = dims(), gy = visibleY(), page = Math.min(pagesCount(), Math.floor(gy / H) + 1);
    const it = norm({ t: 'text', page, x: Math.max(8, (W - 80) / 2), y: gy - (page - 1) * H, w: 80, h: 28, doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'اكتب نصك هنا' }] }] }, ...(extra || {}) });
    items.push(it); build(it); reorder(); select(it.id); o.touch(); startEdit(); rt.get(it.id).ed.commands.selectAll(); return it;
  }
  function addImage(src, ar) {   // صورة حرة مستقلة
    const [W, H] = dims(), gy = visibleY(), page = Math.min(pagesCount(), Math.floor(gy / H) + 1), w = Math.min(70, W - 20), hh = w / ar;
    const it = norm({ t: 'img', src, ar, keep: true, page, x: Math.max(5, (W - w) / 2), y: gy - (page - 1) * H, w, h: hh });
    items.push(it); build(it); reorder(); select(it.id); o.touch(); return it;
  }
  function removeNow(id) { const it = find(id), r = rt.get(id); if (!it) return; if (st.sel === id) { stopEdit(); st.sel = null; } if (r) { if (r.ed) r.ed.destroy(); r.el.remove(); rt.delete(id); } items.splice(items.indexOf(it), 1); drawSel(); o.touch(); if (o.onSelect) o.onSelect(null); }
  async function remove(id) {   // مربع فيه محتوى يُسأل عنه بتأكيد بسيط؛ الصورة تُحذف مباشرة
    const it = find(id); if (!it) return;
    if (it.t === 'text' && hasContent(it) && o.confirm && !(await o.confirm('حذف مربع النص وما فيه من نص وصورة؟'))) return;
    removeNow(id);
  }
  function duplicate(id, off) {
    const s = find(id); if (!s) return; const d = off == null ? 6 : off, it = norm({ ...JSON.parse(JSON.stringify(s)), id: undefined, x: s.x + d, y: s.y + d });
    items.push(it); build(it); reorder(); select(it.id); o.touch(); return it;
  }
  function z(id, how) {
    const i = items.findIndex(x => x.id === id); if (i < 0) return; const [it] = items.splice(i, 1);
    const j = how === 'front' ? items.length : how === 'back' ? 0 : how === 'fwd' ? Math.min(items.length, i + 1) : Math.max(0, i - 1);
    items.splice(j, 0, it); reorder(); o.touch(); if (o.onChange) o.onChange(it);
  }

  /* ---- السحب والتحجيم والتدوير (مُخفَّف بـ rAF، ومحصور داخل الصفحة) ---- */
  let drag = null, raf = 0, lastEv = null;
  const rotv = (x, y, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
  function startDrag(ev, kind, hnd) {
    const it = find(st.sel), r = it && rt.get(it.id); if (!it) return;
    const rect = r.el.getBoundingClientRect();
    drag = { kind, hnd, id: it.id, sx: ev.clientX, sy: ev.clientY, x0: it.x, y0: it.y, w0: it.w, h0: r.el.offsetHeight / MM, page0: it.page, rot0: it.rot, cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, moved: false };
    layer.classList.add('dragging'); ev.preventDefault();
  }
  function applyMove(ev) {
    raf = 0; if (!drag) return; const it = find(drag.id); if (!it) return;
    const k = zoom() * MM, dx = (ev.clientX - drag.sx) / k, dy = (ev.clientY - drag.sy) / k, [W, H] = dims();
    if (drag.kind === 'move') {
      let gx = drag.x0 + dx, gy = (drag.page0 - 1) * H + drag.y0 + dy;
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) gy = (drag.page0 - 1) * H + drag.y0; else gx = drag.x0; }   // Shift: محور واحد
      gx = Math.max(0, Math.min(W - it.w, gx)); gy = Math.max(0, Math.min(pagesCount() * H - drag.h0, gy));          // لا يخرج عن الصفحة
      const pg = Math.max(1, Math.min(pagesCount(), Math.floor((gy + 4) / H) + 1));
      Object.assign(it, { x: Math.round(gx * 10) / 10, y: Math.round((gy - (pg - 1) * H) * 10) / 10, page: pg });
    } else if (drag.kind === 'rot') {
      let a = Math.atan2(ev.clientY - drag.cy, ev.clientX - drag.cx) * 180 / Math.PI + 90; if (ev.shiftKey) a = Math.round(a / 15) * 15; it.rot = a;
    } else {
      const [ldx, ldy] = rotv(dx, dy, -drag.rot0), hk = drag.hnd; let sx = /e/.test(hk) ? 1 : /w/.test(hk) ? -1 : 0, sy = /s/.test(hk) ? 1 : /n/.test(hk) ? -1 : 0;
      let nw = sx ? Math.max(4, drag.w0 + sx * ldx) : drag.w0, nh = sy ? Math.max(4, drag.h0 + sy * ldy) : drag.h0;
      if (it.t === 'img' && (it.keep !== ev.shiftKey)) {   // الصور تحافظ على تناسب الأبعاد افتراضياً (Shift = تحجيم حر)
        const ar = it.ar || drag.w0 / drag.h0;
        if (sx && sy) { const f = Math.max(nw / drag.w0, nh / drag.h0); nw = drag.w0 * f; nh = nw / ar; }
        else if (sx) { nh = nw / ar; sy = 1; } else { nw = nh * ar; sx = 1; }
      }
      const [cdx, cdy] = rotv(sx * (nw - drag.w0) / 2, sy * (nh - drag.h0) / 2, drag.rot0);
      Object.assign(it, { w: nw, h: nh, x: drag.x0 + drag.w0 / 2 + cdx - nw / 2, y: drag.y0 + drag.h0 / 2 + cdy - nh / 2 });
    }
    Object.assign(it, norm(it)); place(it); drawSel(); if (o.onChange) o.onChange(it, true);
  }
  function onMove(ev) {
    if (!drag) return; if (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < 3) return; drag.moved = true;
    lastEv = { clientX: ev.clientX, clientY: ev.clientY, shiftKey: ev.shiftKey }; if (!raf) raf = requestAnimationFrame(() => applyMove(lastEv));
  }
  function onUp() { if (!drag) return; if (raf) { cancelAnimationFrame(raf); applyMove(lastEv); } if (drag.moved) o.touch(); drag = null; layer.classList.remove('dragging'); }
  window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);

  layer.addEventListener('pointerdown', ev => {
    const hd = ev.target.closest('.st-fbh,.st-fbr'); if (hd && st.sel) return startDrag(ev, hd.dataset.h === 'rot' ? 'rot' : 'resize', hd.dataset.h);
    const fa = ev.target.closest('[data-fa]'); if (fa) { ev.preventDefault(); ev.stopPropagation(); const id = st.sel, a = fa.dataset.fa;
      if (a === 'edit') startEdit(); else if (a === 'dup') duplicate(id); else if (a === 'del') remove(id); else if (a === 'front' || a === 'back') z(id, a);
      return; }
    const el = ev.target.closest('.st-fb'); if (!el) return; const id = el.dataset.id;
    if (st.sel === id && st.editing) return;          // داخل مربع قيد التحرير: السلوك الطبيعي للنص
    select(id); startDrag(ev, 'move');                 // السحب لا يدخل وضع تحرير النص (التحرير بالنقر المزدوج فقط)
  });
  layer.addEventListener('dblclick', ev => { const el = ev.target.closest('.st-fb-text'); if (!el) return; if (st.sel !== el.dataset.id) select(el.dataset.id); startEdit(); });
  const wk = o.scroller && o.scroller();
  const outside = ev => { if (st.sel && !ev.target.closest('.st-fb,.st-fbo,.st-fbt')) select(null); };
  if (wk) wk.addEventListener('pointerdown', outside, true);
  const kd = ev => {
    if (!st.sel) return; const a = document.activeElement, tag = a && a.tagName;
    if (st.editing) { if (ev.key === 'Escape') { ev.preventDefault(); stopEdit(); drawSel(); } return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'MATH-FIELD' || (a && a.isContentEditable)) return;
    const k = ev.key, ctrl = ev.ctrlKey || ev.metaKey, it = find(st.sel);
    if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); remove(st.sel); }
    else if (k === 'Escape') select(null);
    else if (k === 'Enter' && it.t === 'text') { ev.preventDefault(); startEdit(); }
    else if (ctrl && k.toLowerCase() === 'c') { st.clip = JSON.parse(JSON.stringify(it)); st.pasteN = 0; ev.preventDefault(); }
    else if (ctrl && k.toLowerCase() === 'x') { st.clip = JSON.parse(JSON.stringify(it)); st.pasteN = 0; ev.preventDefault(); removeNow(st.sel); }
    else if (ctrl && k.toLowerCase() === 'd') { ev.preventDefault(); duplicate(st.sel); }
    else if (k.startsWith('Arrow')) { ev.preventDefault(); const s = ev.shiftKey ? 5 : 1; mutate(st.sel, i => { if (k === 'ArrowLeft') i.x -= s; else if (k === 'ArrowRight') i.x += s; else if (k === 'ArrowUp') i.y -= s; else i.y += s; }); }
  };
  document.addEventListener('keydown', kd);
  const pasteH = ev => {
    if (!st.sel || st.editing || !st.clip) return; const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.isContentEditable)) return;
    ev.preventDefault(); st.pasteN++; const c = st.clip, it = norm({ ...JSON.parse(JSON.stringify(c)), id: undefined, x: c.x + 6 * st.pasteN, y: c.y + 6 * st.pasteN }); items.push(it); build(it); reorder(); select(it.id); o.touch();
  };
  document.addEventListener('paste', pasteH);

  items.forEach(build);

  /* ---- لوحة الخصائص (تبويب «مربع النص» / «الصورة») ---- */
  function panel(el) {
    const it = find(st.sel); if (!it) { el.innerHTML = '<p class="st-muted">حدّد مربع نص أو صورة حرة لتعديل خصائصه.</p>'; return; }
    const N = (k, l, min, max, step) => `<label class="st-pgl">${l}<input class="st-in" type="number" data-fk="${k}" min="${min}" max="${max}" step="${step || 1}"></label>`;
    const K = (k, l) => `<label class="st-pgl ck"><input type="checkbox" data-fk="${k}"> ${l}</label>`;
    const S = (k, l, opts) => `<label class="st-pgl">${l}<select class="st-sel" data-fk="${k}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
    const C = (k, l) => `<div class="st-pgl"><span>${l}</span><span style="display:flex;gap:.3rem"><input type="color" data-fk="${k}" style="flex:none;width:2.6rem"><input class="st-in" data-fk="${k}" data-hex="1" maxlength="7" dir="ltr" placeholder="#RRGGBB"></span></div>`;
    const isImg = it.t === 'img', row = it.img && (it.img.pos === 'left' || it.img.pos === 'right');
    const layersBtns = `<div class="st-pr" style="margin-top:.5rem"><button class="st-b" data-fa="front">⬆ إلى الأمام</button><button class="st-b" data-fa="fwd">▲ للأمام قليلاً</button><button class="st-b" data-fa="bwd">▼ للخلف قليلاً</button><button class="st-b" data-fa="back">⬇ إلى الخلف</button></div>`;
    const box = `<details class="st-sec" open><summary>الخلفية</summary><div class="st-sb"><div class="st-pgg">${K('bg.on', 'خلفية ملوّنة (إلغاؤها = شفافة تماماً)')}${C('bg.c', 'اللون')}<label class="st-pgl">الشفافية: <b data-out="bg.a"></b><input type="range" data-fk="bg.a" min="0" max="100" step="1" style="width:100%"></label></div></div></details>
     <details class="st-sec" open><summary>الإطار</summary><div class="st-sb"><div class="st-pgg">${K('bd.on', 'إظهار الإطار (إلغاؤه = بدون إطار)')}${C('bd.c', 'اللون')}${N('bd.w', 'السمك px', 0, 12, 0.5)}${S('bd.style', 'النمط', STYLES)}${N('bd.r', 'استدارة الزوايا mm', 0, 60, 0.5)}</div>
       <h5>الجوانب</h5><div class="st-pgg">${SIDES.map(k => K('bd.s.' + k, SIDE_NAME[k])).join('')}</div></div></details>`;
    el.className = 'st-dsg';
    el.innerHTML = `<div class="st-sec" open><div class="st-sb">
      <div class="st-pr">${isImg ? '<button class="st-b prim" data-fa="repl">🖼 استبدال الصورة</button>' : '<button class="st-b prim" data-fa="edit">✎ تحرير النص</button>'}<button class="st-b" data-fa="dup">⧉ نسخ</button><button class="st-b dng" data-fa="del">× حذف</button></div>
      <p class="st-muted" style="margin:.4rem 0 0">${isImg ? 'اسحب الصورة لتحريكها، والمقابض للتحجيم (التناسب محفوظ، Shift = حر)، والمقبض العلوي للتدوير.' : 'انقر مرتين على المربع لتحريره، و Esc للخروج. أدوات الخط واللون والمحاذاة والتباعد والمعادلات في الشريط العلوي تعمل على نصه.'}</p></div></div>
     <details class="st-sec" open><summary>الموضع والحجم</summary><div class="st-sb"><div class="st-pgg">${N('page', 'الصفحة', 1, 99)}${N('rot', 'التدوير °', -180, 180, 1)}${N('x', 'X (mm)', -500, 1500, 0.5)}${N('y', 'Y (mm)', -500, 1500, 0.5)}${N('w', 'العرض mm', 4, 1500, 0.5)}${N('h', 'الارتفاع mm', 4, 1500, 0.5)}${isImg ? K('keep', 'الحفاظ على تناسب الأبعاد') : K('autoH', 'الارتفاع تلقائي حسب المحتوى')}</div>${layersBtns}</div></details>
     ${isImg ? '' : `<details class="st-sec" open><summary>الصورة داخل المربع</summary><div class="st-sb">${it.img ? `<div class="st-pgg">${S('img.pos', 'موضع الصورة', IMG_POS)}<label class="st-pgl">حجم الصورة: <b data-out="img.w"></b><input type="range" data-fk="img.w" min="10" max="100" step="1" style="width:100%"></label>${S('img.al', row ? 'محاذاة الصورة (عمودياً)' : 'محاذاة الصورة (أفقياً)', row ? [['start', 'أعلى'], ['center', 'وسط'], ['end', 'أسفل']] : [['start', 'يسار'], ['center', 'وسط'], ['end', 'يمين']])}</div><div class="st-pr" style="margin-top:.4rem"><button class="st-b" data-fa="repl">استبدال الصورة</button><button class="st-b dng" data-fa="unimg">إزالة الصورة</button></div>` : '<div class="st-pr"><button class="st-b prim" data-fa="repl">🖼 إضافة صورة من الجهاز</button></div>'}</div></details>`}
     ${box}
     ${isImg ? '' : `<details class="st-sec" open><summary>النص داخل المربع</summary><div class="st-sb"><div class="st-pgg">${N('fs', 'حجم الخط الأساسي pt', 5, 120, 0.5)}${N('lh', 'المسافة بين الأسطر', 0.8, 4, 0.05)}${S('va', 'المحاذاة العمودية', VA)}${N('pad', 'الحشو الداخلي mm', 0, 30, 0.5)}${S('dir', 'الاتجاه', [['', 'كما في الوثيقة'], ['rtl', 'من اليمين (RTL)'], ['ltr', 'من اليسار (LTR)']])}</div></div></details>`}`;
    sync(el);
    const apply = t => { const k = t.dataset.fk; let v; if (t.type === 'checkbox') v = t.checked; else if (t.type === 'number' || t.type === 'range') { if (t.value === '') return; v = +t.value; } else { v = t.value; if (t.dataset.hex || t.type === 'color') { if (!/^#[0-9a-f]{6}$/i.test(v)) { if (t.dataset.hex && /^[0-9a-f]{6}$/i.test(v)) v = '#' + v; else return; } } }
      const id = st.sel, ks = k.split('.');
      mutate(id, i => { let c = i; ks.slice(0, -1).forEach(x => { c = c[x]; }); c[ks[ks.length - 1]] = v;
        if (i.t === 'img' && i.keep && i.ar) { if (k === 'w') i.h = i.w / i.ar; else if (k === 'h') i.w = i.h * i.ar; } });
      if (k === 'bg.c') mutate(id, i => { i.bg.on = true; }, true);
      if (k === 'img.pos') drawPanelSoon(); else sync(el); };
    const drawPanelSoon = () => panel(el);
    el.oninput = e => { if (e.target.dataset.fk && (e.target.type !== 'checkbox' && e.target.tagName !== 'SELECT')) apply(e.target); };
    el.onchange = e => { if (e.target.dataset.fk) apply(e.target); };
    el.onclick = async e => { const b = e.target.closest('[data-fa]'); if (!b) return; const a = b.dataset.fa, id = st.sel;
      if (a === 'edit') startEdit(); else if (a === 'dup') duplicate(id); else if (a === 'del') remove(id); else if (a === 'front' || a === 'back') z(id, a); else if (a === 'fwd' || a === 'bwd') z(id, a)
      else if (a === 'unimg') { mutate(id, i => { i.img = null; }); panel(el); }
      else if (a === 'repl' && o.pickImage) { const m = await o.pickImage(); if (!m) return; const cur = find(id); if (!cur) return;
        if (cur.t === 'img') mutate(id, i => { i.src = m.src; i.ar = m.ar; if (i.keep) i.h = i.w / m.ar; }); else mutate(id, i => { i.img = { src: m.src, ar: m.ar, pos: (i.img && i.img.pos) || 'top', w: (i.img && i.img.w) || 50, al: (i.img && i.img.al) || 'center' }; });
        panel(el); } };
  }
  function sync(el) {
    const it = find(st.sel); if (!it || !el) return;
    el.querySelectorAll('[data-fk]').forEach(t => { if (t === document.activeElement) return; const v = t.dataset.fk.split('.').reduce((c, k) => (c == null ? c : c[k]), it); if (t.type === 'checkbox') t.checked = !!v; else t.value = v == null ? '' : (typeof v === 'number' ? Math.round(v * 100) / 100 : v); });
    el.querySelectorAll('[data-out]').forEach(s => { const v = s.dataset.out.split('.').reduce((c, k) => (c == null ? c : c[k]), it); s.textContent = v + '%'; });
  }

  return {
    items, add, addImage, remove, duplicate, select, panel, sync, selected: () => find(st.sel), isEditing: () => st.editing,
    toJSON: () => items.map(i => JSON.parse(JSON.stringify(i))),
    boxes: () => items.map(i => ({ item: JSON.parse(JSON.stringify(i)), dom: rt.get(i.id) && rt.get(i.id).body ? rt.get(i.id).body.querySelector('.ProseMirror') : null })),
    relayout: () => { items.forEach(place); drawSel(); },
    destroy: () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); document.removeEventListener('keydown', kd); document.removeEventListener('paste', pasteH); if (wk) wk.removeEventListener('pointerdown', outside, true); rt.forEach(r => { try { if (r.ed) r.ed.destroy(); } catch (e) { /* */ } }); layer.remove(); },
  };
}

window.StudioFloat = { mount, norm, boxStyle, staticBox, MM };
})();
