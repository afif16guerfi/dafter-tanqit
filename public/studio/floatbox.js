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

function norm(b) {
  b = b || {}; const bg = b.bg || {}, bd = b.bd || {}, s = bd.s || {};
  let r = num(b.rot, 0, -3600, 3600) % 360; if (r > 180) r -= 360; if (r < -180) r += 360;
  return {
    id: b.id || uid(), page: Math.round(num(b.page, 1, 1, 99)), x: num(b.x, 20, -500, 1500), y: num(b.y, 30, -500, 1500),
    w: num(b.w, 80, 8, 1500), h: num(b.h, 30, 6, 1500), rot: Math.round(r * 10) / 10, lock: !!b.lock, autoH: b.autoH !== false,
    bg: { on: !!bg.on, c: hex(bg.c, '#fff7cc'), a: num(bg.a, 100, 0, 100) },
    bd: { on: bd.on !== false, c: hex(bd.c, '#333333'), w: num(bd.w, 1, 0, 12), style: STYLES.some(x => x[0] === bd.style) ? bd.style : 'solid', r: num(bd.r, 0, 0, 60), s: { t: s.t !== false, r: s.r !== false, b: s.b !== false, l: s.l !== false } },
    pad: num(b.pad, 2.5, 0, 30), va: VA.some(x => x[0] === b.va) ? b.va : 'top', lh: num(b.lh, 1.5, 0.8, 4), fs: num(b.fs, 12, 5, 120), dir: b.dir === 'ltr' || b.dir === 'rtl' ? b.dir : '',
    doc: b.doc || null,
  };
}
const rgba = (c, a) => { const n = parseInt(c.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${(a / 100).toFixed(3)})`; };
// نمط واحد للمحرر والمعاينة والتصدير. (الإزاحة العمودية عبر الصفحات يضيفها المحرر وحده)
function boxStyle(b) {
  const d = b.bd, w = SIDES.map(k => (d.on && d.s[k] ? d.w : 0) + 'px').join(' ');
  return `position:absolute;box-sizing:border-box;left:${b.x}mm;top:${b.y}mm;width:${b.w}mm;${b.autoH ? 'min-height' : 'height'}:${b.h}mm;transform:rotate(${b.rot}deg);transform-origin:50% 50%;display:flex;flex-direction:column;justify-content:${{ top: 'flex-start', middle: 'center', bottom: 'flex-end' }[b.va]};padding:${b.pad}mm;background:${b.bg.on ? rgba(b.bg.c, b.bg.a) : 'transparent'};border-style:${d.style};border-color:${d.c};border-width:${w};border-radius:${d.r}mm;font-size:${b.fs}pt;line-height:${b.lh};overflow:${b.autoH ? 'visible' : 'hidden'};`;
}
// نسخة ثابتة للمعاينة/التصدير: محتوى المحرر منظَّفاً بـ clean الخاصة بـ pages.js
function staticBox(it, dom, clean, docDir) {
  const el = document.createElement('div'); el.className = 'st-fb st-fbs'; el.style.cssText = boxStyle(it); el.dataset.fb = it.id;
  const root = document.createElement('div'); root.className = 'st-prose st-fbe'; root.setAttribute('dir', it.dir || docDir || 'rtl');
  if (dom) Array.from(dom.children).forEach(n => root.appendChild(clean(n)));
  el.appendChild(root); return el;
}

function mount(o) {
  const sheet = o.sheet, core = window.StudioCore, items = (o.boxes || []).map(norm), rt = new Map();
  const st = { sel: null, editing: false, clip: null, pasteN: 0 };
  const layer = document.createElement('div'); layer.className = 'st-fbl'; sheet.appendChild(layer);
  const zoom = () => parseFloat(sheet.style.zoom) || 1;
  const dims = () => o.dims();             // [W,H] بالمليمتر
  const find = id => items.find(i => i.id === id);
  const pagesCount = () => Math.max(1, Math.ceil(sheet.offsetHeight / (dims()[1] * MM) - 0.02));

  function place(it) {
    const r = rt.get(it.id); if (!r) return;
    r.el.style.cssText = boxStyle(it) + `top:${(it.page - 1) * dims()[1] + it.y}mm;`;
    r.el.classList.toggle('lk', it.lock); r.el.classList.toggle('sel', st.sel === it.id); r.el.classList.toggle('editing', st.sel === it.id && st.editing);
    r.el.setAttribute('dir', it.dir || o.dir());
    const pm = r.body.querySelector('.ProseMirror'); if (pm) pm.setAttribute('dir', it.dir || o.dir());
  }
  function build(it) {
    const el = document.createElement('div'); el.className = 'st-fb'; el.dataset.id = it.id;
    const body = document.createElement('div'); body.className = 'st-fbe'; el.appendChild(body);
    const r = { el, body, ed: null }; rt.set(it.id, r);
    r.ed = core.createEditor(body, {
      content: it.doc || EMPTY(), dir: it.dir || o.dir(),
      onUpdate: () => { it.doc = r.ed.getJSON(); o.touch(); requestAnimationFrame(drawSel); },
      onTransaction: () => { if (st.sel === it.id) o.syncTb(); }, onSelection: () => { if (st.sel === it.id) o.syncTb(); },
    });
    r.ed.setEditable(false);
    const pm = body.querySelector('.ProseMirror'); if (pm) { pm.setAttribute('data-ph', 'اكتب هنا…'); pm.addEventListener('focus', () => { o.setActive(r.ed); o.syncTb(); }); }
    layer.appendChild(el); place(it); return r;
  }
  const reorder = () => { items.forEach(it => { const r = rt.get(it.id); if (r) layer.appendChild(r.el); }); const ov = layer.querySelector('.st-fbo'); if (ov) layer.appendChild(ov); };

  /* ---- التحديد والمقابض ---- */
  function drawSel() {
    let ov = layer.querySelector('.st-fbo'); const it = find(st.sel), r = it && rt.get(it.id);
    if (!it || !r) { if (ov) ov.remove(); return; }
    if (!ov) { ov = document.createElement('div'); ov.className = 'st-fbo'; layer.appendChild(ov); }
    const w = r.el.offsetWidth, hh = r.el.offsetHeight, top = (it.page - 1) * dims()[1] * MM + it.y * MM, left = it.x * MM;
    ov.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${hh}px;transform:rotate(${it.rot}deg);`;
    const hs = it.lock ? '' : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(k => `<i class="st-fbh" data-h="${k}"></i>`).join('') + '<i class="st-fbr" data-h="rot" title="تدوير (Shift = كل 15°)"></i>';
    ov.innerHTML = hs + `<div class="st-fbm"><button data-fa="edit" title="تحرير النص (نقر مزدوج / Enter)">✎</button><button data-fa="dup" title="نسخ (Ctrl+D)">⧉</button><button data-fa="lock" title="${it.lock ? 'إلغاء القفل' : 'تثبيت الموضع'}">${it.lock ? '🔒' : '🔓'}</button><button data-fa="front" title="إحضار إلى الأمام">⬆</button><button data-fa="back" title="إرسال إلى الخلف">⬇</button><button data-fa="del" title="حذف (Delete)">🗑</button></div>`;
    ov.classList.toggle('lk', it.lock);
  }
  function stopEdit() {
    if (!st.editing) return; const r = rt.get(st.sel); st.editing = false;
    if (r) { r.ed.setEditable(false); const pm = r.body.querySelector('.ProseMirror'); if (pm) pm.blur(); }
    o.setActive(null); const it = find(st.sel); if (it) place(it); o.syncTb();
  }
  function startEdit() {
    const it = find(st.sel), r = it && rt.get(it.id); if (!r) return;
    st.editing = true; r.ed.setEditable(true); place(it); r.ed.commands.focus('end'); drawSel();
  }
  function select(id, quiet) {
    if (st.sel === id) return;
    if (st.editing) stopEdit();
    st.sel = id; items.forEach(place); drawSel();
    if (!quiet && o.onSelect) o.onSelect(find(id) || null);
  }
  const mutate = (id, fn, soft) => { const it = find(id); if (!it) return; fn(it); const n = norm(it); Object.assign(it, n); place(it); drawSel(); if (!soft) o.touch(); if (o.onChange) o.onChange(it); };

  /* ---- إضافة ونسخ وحذف وطبقات ---- */
  function add(extra) {
    const [W, H] = dims(), wk = o.scroller && o.scroller();
    let gy = 30; if (wk) { const sr = sheet.getBoundingClientRect(), wr = wk.getBoundingClientRect(); gy = Math.max(10, (wr.top - sr.top) / zoom() / MM + 30); }   // أعلى المنطقة المرئية
    const page = Math.min(pagesCount(), Math.floor(gy / H) + 1), it = norm({ page, x: Math.max(8, (W - 80) / 2), y: gy - (page - 1) * H, w: 80, h: 28, doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'اكتب نصك هنا' }] }] }, ...(extra || {}) });
    items.push(it); build(it); reorder(); select(it.id); o.touch(); startEdit(); const r = rt.get(it.id); r.ed.commands.selectAll(); return it;
  }
  function remove(id) { const it = find(id), r = rt.get(id); if (!it) return; if (st.sel === id) { stopEdit(); st.sel = null; } if (r) { r.ed.destroy(); r.el.remove(); rt.delete(id); } items.splice(items.indexOf(it), 1); drawSel(); o.touch(); if (o.onSelect) o.onSelect(null); }
  function duplicate(id, off) {
    const s = find(id); if (!s) return; const d = off == null ? 6 : off, it = norm({ ...JSON.parse(JSON.stringify(s)), id: undefined, x: s.x + d, y: s.y + d, lock: false });
    items.push(it); build(it); reorder(); select(it.id); o.touch(); return it;
  }
  function z(id, how) {
    const i = items.findIndex(x => x.id === id); if (i < 0) return; const [it] = items.splice(i, 1);
    const j = how === 'front' ? items.length : how === 'back' ? 0 : how === 'fwd' ? Math.min(items.length, i + 1) : Math.max(0, i - 1);
    items.splice(j, 0, it); reorder(); o.touch(); if (o.onChange) o.onChange(it);
  }

  /* ---- السحب والتحجيم والتدوير ---- */
  let drag = null;
  const rotv = (x, y, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
  function startDrag(ev, kind, hnd) {
    const it = find(st.sel), r = it && rt.get(it.id); if (!it || it.lock && kind !== 'none') return;
    const rect = r.el.getBoundingClientRect();
    drag = { kind, hnd, id: it.id, sx: ev.clientX, sy: ev.clientY, x0: it.x, y0: it.y, w0: it.w, h0: r.el.offsetHeight / MM, page0: it.page, rot0: it.rot, cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, moved: false };
    ev.preventDefault();
  }
  function onMove(ev) {
    if (!drag) return; const it = find(drag.id); if (!it) return;
    const k = zoom() * MM, dx = (ev.clientX - drag.sx) / k, dy = (ev.clientY - drag.sy) / k;
    if (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < 3) return; drag.moved = true;
    const [W, H] = dims();
    if (drag.kind === 'move') {
      let gx = drag.x0 + dx, gy = (drag.page0 - 1) * H + drag.y0 + dy;
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) gy = (drag.page0 - 1) * H + drag.y0; else gx = drag.x0; }   // Shift: حركة في محور واحد
      gx = Math.max(-it.w + 10, Math.min(W - 10, gx)); gy = Math.max(-it.h + 10, Math.min(pagesCount() * H - 10, gy));
      const pg = Math.max(1, Math.min(pagesCount(), Math.floor((gy + 6) / H) + 1));
      Object.assign(it, { x: Math.round(gx * 10) / 10, y: Math.round((gy - (pg - 1) * H) * 10) / 10, page: pg });
    } else if (drag.kind === 'rot') {
      let a = Math.atan2(ev.clientY - drag.cy, ev.clientX - drag.cx) * 180 / Math.PI + 90; if (ev.shiftKey) a = Math.round(a / 15) * 15;
      it.rot = a;
    } else {
      const [ldx, ldy] = rotv(dx, dy, -drag.rot0), hk = drag.hnd, sx = /e/.test(hk) ? 1 : /w/.test(hk) ? -1 : 0, sy = /s/.test(hk) ? 1 : /n/.test(hk) ? -1 : 0;
      const nw = sx ? Math.max(8, drag.w0 + sx * ldx) : drag.w0, nh = sy ? Math.max(6, drag.h0 + sy * ldy) : drag.h0;
      const [cdx, cdy] = rotv(sx * (nw - drag.w0) / 2, sy * (nh - drag.h0) / 2, drag.rot0);
      const cx = drag.x0 + drag.w0 / 2 + cdx, cy = drag.y0 + drag.h0 / 2 + cdy;
      Object.assign(it, { w: nw, h: nh, x: cx - nw / 2, y: cy - nh / 2 });
    }
    Object.assign(it, norm(it)); place(it); drawSel(); if (o.onChange) o.onChange(it, true);
  }
  function onUp() { if (!drag) return; if (drag.moved) o.touch(); drag = null; }
  window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);

  layer.addEventListener('pointerdown', ev => {
    const hd = ev.target.closest('.st-fbh,.st-fbr'); if (hd && st.sel) return startDrag(ev, hd.dataset.h === 'rot' ? 'rot' : 'resize', hd.dataset.h);
    const fa = ev.target.closest('[data-fa]'); if (fa) { ev.preventDefault(); const id = st.sel; const a = fa.dataset.fa;
      if (a === 'edit') startEdit(); else if (a === 'dup') duplicate(id); else if (a === 'del') remove(id); else if (a === 'front' || a === 'back') z(id, a); else if (a === 'lock') mutate(id, i => { i.lock = !i.lock; });
      return; }
    const el = ev.target.closest('.st-fb'); if (!el) return; const id = el.dataset.id;
    if (st.sel === id && st.editing) return;          // داخل مربع قيد التحرير: السلوك الطبيعي للنص
    select(id); if (!find(id).lock) startDrag(ev, 'move');
  });
  layer.addEventListener('dblclick', ev => { const el = ev.target.closest('.st-fb'); if (!el) return; if (st.sel !== el.dataset.id) select(el.dataset.id); startEdit(); });
  // النقر خارج المربعات داخل منطقة العمل يُلغي التحديد (ولا يمس لوحات الخصائص/الأدوات)
  const wk = o.scroller && o.scroller();
  const outside = ev => { if (st.sel && !ev.target.closest('.st-fb,.st-fbo')) select(null); };
  if (wk) wk.addEventListener('pointerdown', outside, true);
  const kd = ev => {
    if (!st.sel) return; const a = document.activeElement, tag = a && a.tagName;
    if (st.editing) { if (ev.key === 'Escape') { ev.preventDefault(); stopEdit(); drawSel(); } return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'MATH-FIELD' || (a && a.isContentEditable)) return;
    const it = find(st.sel), k = ev.key, ctrl = ev.ctrlKey || ev.metaKey;
    if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); remove(st.sel); }
    else if (k === 'Escape') select(null);
    else if (k === 'Enter') { ev.preventDefault(); startEdit(); }
    else if (ctrl && k.toLowerCase() === 'c') { st.clip = JSON.parse(JSON.stringify(it)); st.pasteN = 0; ev.preventDefault(); }
    else if (ctrl && k.toLowerCase() === 'x') { st.clip = JSON.parse(JSON.stringify(it)); st.pasteN = 0; ev.preventDefault(); remove(st.sel); }
    else if (ctrl && k.toLowerCase() === 'd') { ev.preventDefault(); duplicate(st.sel); }
    else if (k.startsWith('Arrow') && !it.lock) { ev.preventDefault(); const s = ev.shiftKey ? 5 : 1; mutate(st.sel, i => { if (k === 'ArrowLeft') i.x -= s; else if (k === 'ArrowRight') i.x += s; else if (k === 'ArrowUp') i.y -= s; else i.y += s; }); }
  };
  document.addEventListener('keydown', kd);
  const pasteH = ev => {   // لصق مربع منسوخ (فقط حين يكون مربع محدداً ولا نص قيد التحرير)
    if (!st.sel || st.editing || !st.clip) return; const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.isContentEditable)) return;
    ev.preventDefault(); st.pasteN++; const c = st.clip, it = norm({ ...JSON.parse(JSON.stringify(c)), id: undefined, x: c.x + 6 * st.pasteN, y: c.y + 6 * st.pasteN, lock: false }); items.push(it); build(it); reorder(); select(it.id); o.touch();
  };
  document.addEventListener('paste', pasteH);

  items.forEach(build);

  /* ---- لوحة الخصائص (تبويب «مربع النص») ---- */
  function panel(el) {
    const it = find(st.sel); if (!it) { el.innerHTML = '<p class="st-muted">حدّد مربع نص حراً لتعديل خصائصه.</p>'; return; }
    const N = (k, l, min, max, step) => `<label class="st-pgl">${l}<input class="st-in" type="number" data-fk="${k}" min="${min}" max="${max}" step="${step || 1}"></label>`;
    const K = (k, l) => `<label class="st-pgl ck"><input type="checkbox" data-fk="${k}"> ${l}</label>`;
    const S = (k, l, opts) => `<label class="st-pgl">${l}<select class="st-sel" data-fk="${k}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
    const C = (k, l) => `<div class="st-pgl"><span>${l}</span><span style="display:flex;gap:.3rem"><input type="color" data-fk="${k}" style="flex:none;width:2.6rem"><input class="st-in" data-fk="${k}" data-hex="1" maxlength="7" dir="ltr" placeholder="#RRGGBB"></span></div>`;
    el.className = 'st-dsg';
    el.innerHTML = `<div class="st-sec" open><div class="st-sb">
      <div class="st-pr"><button class="st-b prim" data-fa="edit">✎ تحرير النص</button><button class="st-b" data-fa="dup">⧉ نسخ</button><button class="st-b dng" data-fa="del">🗑 حذف</button></div>
      <p class="st-muted" style="margin:.4rem 0 0">أدوات الخط واللون والمحاذاة والتباعد والمعادلات في الشريط العلوي تعمل على نص هذا المربع أثناء تحريره. انقر مرتين على المربع لتحريره، و Esc للخروج.</p></div></div>
     <details class="st-sec" open><summary>الموضع والحجم</summary><div class="st-sb"><div class="st-pgg">${N('page', 'الصفحة', 1, 99)}${N('rot', 'التدوير °', -180, 180, 1)}${N('x', 'X (mm)', -500, 1500, 0.5)}${N('y', 'Y (mm)', -500, 1500, 0.5)}${N('w', 'العرض mm', 8, 1500, 0.5)}${N('h', 'الارتفاع mm', 6, 1500, 0.5)}${K('autoH', 'الارتفاع تلقائي حسب النص')}${K('lock', '🔒 تثبيت الموضع (منع التحريك)')}</div>
       <div class="st-pr" style="margin-top:.5rem"><button class="st-b" data-fa="front">⬆ إلى الأمام</button><button class="st-b" data-fa="fwd">▲ للأمام قليلاً</button><button class="st-b" data-fa="bwd">▼ للخلف قليلاً</button><button class="st-b" data-fa="back">⬇ إلى الخلف</button></div></div></details>
     <details class="st-sec" open><summary>الخلفية</summary><div class="st-sb"><div class="st-pgg">${K('bg.on', 'خلفية ملوّنة (إلغاؤها = شفافة تماماً)')}${C('bg.c', 'اللون')}<label class="st-pgl">الشفافية: <b data-out="bg.a"></b><input type="range" data-fk="bg.a" min="0" max="100" step="1" style="width:100%"></label></div></div></details>
     <details class="st-sec" open><summary>الإطار</summary><div class="st-sb"><div class="st-pgg">${K('bd.on', 'إظهار الإطار (إلغاؤه = بدون إطار)')}${C('bd.c', 'اللون')}${N('bd.w', 'السمك px', 0, 12, 0.5)}${S('bd.style', 'النمط', STYLES)}${N('bd.r', 'استدارة الزوايا mm', 0, 60, 0.5)}</div>
       <h5>الجوانب</h5><div class="st-pgg">${SIDES.map(k => K('bd.s.' + k, SIDE_NAME[k])).join('')}</div></div></details>
     <details class="st-sec" open><summary>النص داخل المربع</summary><div class="st-sb"><div class="st-pgg">${N('fs', 'حجم الخط الأساسي pt', 5, 120, 0.5)}${N('lh', 'المسافة بين الأسطر', 0.8, 4, 0.05)}${S('va', 'المحاذاة العمودية', VA)}${N('pad', 'الحشو الداخلي mm', 0, 30, 0.5)}${S('dir', 'الاتجاه', [['', 'كما في الوثيقة'], ['rtl', 'من اليمين (RTL)'], ['ltr', 'من اليسار (LTR)']])}</div></div></details>`;
    sync(el);
    const apply = t => { const k = t.dataset.fk; let v; if (t.type === 'checkbox') v = t.checked; else if (t.type === 'number' || t.type === 'range') { if (t.value === '') return; v = +t.value; } else { v = t.value; if (t.dataset.hex || t.type === 'color') { if (!/^#[0-9a-f]{6}$/i.test(v)) { if (t.dataset.hex && /^[0-9a-f]{6}$/i.test(v)) v = '#' + v; else return; } } }
      const id = st.sel, ks = k.split('.'); mutate(id, i => { let c = i; ks.slice(0, -1).forEach(x => { c = c[x]; }); c[ks[ks.length - 1]] = v; });
      if (k === 'bg.c') mutate(id, i => { i.bg.on = true; }, true); sync(el); };
    el.oninput = e => { if (e.target.dataset.fk && (e.target.type !== 'checkbox' && e.target.tagName !== 'SELECT')) apply(e.target); };
    el.onchange = e => { if (e.target.dataset.fk) apply(e.target); };
    el.onclick = e => { const b = e.target.closest('[data-fa]'); if (!b) return; const a = b.dataset.fa, id = st.sel;
      if (a === 'edit') startEdit(); else if (a === 'dup') duplicate(id); else if (a === 'del') remove(id); else if (a === 'front' || a === 'back') z(id, a); else if (a === 'fwd' || a === 'bwd') z(id, a === 'fwd' ? 'fwd' : 'bwd'); };
  }
  function sync(el) {   // يملأ الحقول من المربع المحدد دون إعادة رسم (فلا يضيع المؤشر)
    const it = find(st.sel); if (!it || !el) return;
    el.querySelectorAll('[data-fk]').forEach(t => { if (t === document.activeElement) return; const v = t.dataset.fk.split('.').reduce((c, k) => c[k], it); if (t.type === 'checkbox') t.checked = !!v; else t.value = v == null ? '' : (typeof v === 'number' ? Math.round(v * 100) / 100 : v); });
    el.querySelectorAll('[data-out]').forEach(s => { s.textContent = it.bg.a + '%'; });
  }

  return {
    items, add, remove, duplicate, select, panel, sync, selected: () => find(st.sel), isEditing: () => st.editing, activeEditor: () => (st.editing && rt.get(st.sel) ? rt.get(st.sel).ed : null),
    toJSON: () => items.map(i => JSON.parse(JSON.stringify(i))),
    boxes: () => items.map(i => ({ item: JSON.parse(JSON.stringify(i)), dom: rt.get(i.id) && rt.get(i.id).body.querySelector('.ProseMirror') })),
    relayout: () => { items.forEach(place); drawSel(); }, setDir: () => items.forEach(place),
    destroy: () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); document.removeEventListener('keydown', kd); document.removeEventListener('paste', pasteH); if (wk) wk.removeEventListener('pointerdown', outside, true); rt.forEach(r => { try { r.ed.destroy(); } catch (e) { /* */ } }); layer.remove(); },
  };
}

window.StudioFloat = { mount, norm, boxStyle, staticBox, MM };
})();
