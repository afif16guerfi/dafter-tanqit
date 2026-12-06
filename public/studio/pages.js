/* ===== محرك الصفحات والتصدير =====
   يقسّم DOM المحرر إلى صفحات حقيقية (A4/A3/A5/مخصص، عمودي/أفقي، 1–3 أعمدة، هوامش، ترويسة، ترقيم) بالقياس الفعلي في المتصفح،
   ثم تُستعمل نتيجته نفسها في المعاينة والطباعة/PDF والصور فتتطابق جميعاً. لا يقطع المعادلات والصور والأشكال ومربعات النص. */
(function () {
'use strict';
const MM = 96 / 25.4, SIZES = { A4: [210, 297], A3: [297, 420], A5: [148, 210], Letter: [215.9, 279.4] };
const LY = () => window.StudioLayout || null;   // وحدة التصميم (layout.js): الحدود لكل جهة والزخارف والألوان
const PAGE_DEF = { size: 'A4', orient: 'portrait', w: 210, h: 297, cols: 1, gap: 8, rule: false, m: { t: 16, r: 14, b: 16, l: 14 }, border: { on: false, w: 1, color: '#000000' }, num: { on: true, pos: 'center', fmt: 'n' }, footer: '', hdr: 'first', tpl: 'classic' };
const normPage = p => {
  p = p || {}; const m = { ...PAGE_DEF.m, ...p.m };
  for (const k of ['t', 'r', 'b', 'l']) m[k] = Math.max(0, Math.min(80, +m[k] || 0));
  const o = { ...PAGE_DEF, ...p, m, num: { ...PAGE_DEF.num, ...p.num } };
  o.border = LY() ? LY().normBorder(p.border, m) : { ...PAGE_DEF.border, ...p.border };
  o.cols = Math.max(1, Math.min(o.orient === 'landscape' ? 3 : 2, +o.cols || 1)); o.gap = Math.max(0, Math.min(40, +o.gap || 0)); return o;
};
function dims(p) { let [w, h] = p.size === 'custom' ? [+p.w || 210, +p.h || 297] : SIZES[p.size] || SIZES.A4; if (p.size !== 'custom' && p.orient === 'landscape') [w, h] = [h, w]; return [Math.max(60, w), Math.max(60, h)]; }
const tick = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

/* تنظيف نسخة عنصر من واجهة التحرير (مقابض، حالات تحديد، عناصر داخلية لـ ProseMirror) */
function clean(n) {
  const c = n.cloneNode(true);
  c.querySelectorAll('.st-hd,.ProseMirror-separator,.ProseMirror-trailingBreak,.ProseMirror-widget,.st-brk').forEach(x => x.remove());
  c.querySelectorAll('[contenteditable]').forEach(x => x.removeAttribute('contenteditable'));
  c.querySelectorAll('.sel,.editing,.ProseMirror-selectednode,.selectedCell').forEach(x => x.classList.remove('sel', 'editing', 'ProseMirror-selectednode', 'selectedCell'));
  c.removeAttribute && c.removeAttribute('contenteditable');
  c.querySelectorAll('.column-resize-handle').forEach(x => x.remove());
  return c;
}

/* ---------- استخراج الذرّات: وحدات لا تُقسَّم (فقرة، معادلة، جدول، صورة…) مع سلسلة الأغلفة (تمرين، مربع نص، قائمة) ---------- */
function collect(root) {
  const out = [];
  (function walk(el, chain) {
    for (const ch of [...el.children]) {
      if (ch.classList.contains('st-brk')) { out.push({ brk: ch.dataset.brk }); continue; }
      if (ch.matches('section.st-ex')) { walk(ch, chain.concat(ch)); continue; }
      if (ch.matches('ul,ol')) { [...ch.children].forEach((li, i) => out.push({ node: li, chain: chain.concat(ch), idx: i })); continue; }
      out.push({ node: ch, chain, keep: /^H[1-3]$/.test(ch.tagName) });
    }
  })(root, []);
  return out;
}

async function paginate(o) {
  const set = normPage(o.set), [W, H] = dims(set), m = set.m, cols = set.cols, dir = o.dir || 'rtl';
  const innerW = (W - m.l - m.r) * MM, innerH = (H - m.t - m.b) * MM, gap = set.gap * MM, colW = (innerW - gap * (cols - 1)) / cols;
  const host = document.createElement('div'); host.className = 'st-meas'; host.style.cssText = 'position:fixed;left:-30000px;top:0;visibility:hidden;pointer-events:none;'; document.body.appendChild(host);
  const vars = o.vars || {};
  const mkPage = () => {
    const pg = document.createElement('div'); pg.className = 'st-pg'; pg.style.cssText = `width:${W}mm;height:${H}mm;`;
    for (const k in vars) pg.style.setProperty(k, vars[k]);
    pg.innerHTML = `<div class="st-pgin" dir="${dir}" style="inset:${m.t}mm ${m.r}mm ${m.b}mm ${m.l}mm"><div class="st-pgh"></div><div class="st-cols" style="grid-template-columns:repeat(${cols},1fr);column-gap:${set.rule ? 0 : set.gap}mm"></div></div>`;
    host.appendChild(pg);
    return pg;
  };
  let hdrH = 0;
  if (o.header && set.hdr !== 'none') { const t = mkPage(); t.querySelector('.st-pgh').innerHTML = o.header; await tick(); hdrH = t.querySelector('.st-pgh').offsetHeight; t.remove(); }
  const pages = []; let pg = null, colEls = [], ci = 0;
  const newPage = () => {
    pg = mkPage(); pages.push(pg);
    const showH = o.header && set.hdr !== 'none' && (pages.length === 1 || set.hdr === 'all');
    if (showH) pg.querySelector('.st-pgh').innerHTML = o.header;
    const avail = innerH - (showH ? hdrH : 0), cw = pg.querySelector('.st-cols'); cw.style.height = avail + 'px';
    colEls = [];
    for (let i = 0; i < cols; i++) {
      const c = document.createElement('div'); c.className = 'st-col'; if (set.rule && i > 0) c.style.cssText = `border-inline-start:1px solid #888;padding-inline-start:${set.gap / 2}mm;`; if (set.rule && i < cols - 1) c.style.paddingInlineEnd = set.gap / 2 + 'mm';
      const b = document.createElement('div'); b.className = 'st-prose st-pgbody'; b.setAttribute('dir', dir); c.appendChild(b); cw.appendChild(c); colEls.push(b);
    }
    ci = 0; return avail;
  };
  let avail = newPage(), stack = [], continued = new Set();
  const segs = new Map();   // التمرين الأصلي → قطع ظهوره (عمود/صفحة) بترتيب التدفق، لتحديد أي قطعة أولى وأيها أخيرة
  const body = () => colEls[ci], limit = () => body().parentElement.clientHeight;
  const nextCol = () => { ci++; stack = []; if (ci >= cols) { avail = newPage(); } };
  const shell = (orig, a) => {
    const w = orig.cloneNode(false); w.removeAttribute('contenteditable');
    if (orig.matches('section.st-ex') && continued.has(orig)) { w.setAttribute('data-hd', ''); w.classList.add('st-cont'); }   // تتمة تمرين بدأ في عمود/صفحة سابقة: بلا عنوان مكرر
    if (orig.matches('ol')) w.setAttribute('start', String((+orig.getAttribute('start') || 1) + (a.idx || 0)));
    return w;
  };
  // يضيف الذرة إلى العمود الحالي؛ إن لم تتسع (ولم يُطلب الإجبار) يتراجع ويعيد null، وإلا يعيد { undo, ok }
  const place = (a, force) => {
    let i = 0; while (i < stack.length && i < a.chain.length && stack[i].orig === a.chain[i]) i++;
    const created = [], saved = stack.slice(0, i); stack.length = i;
    let parent = i ? stack[i - 1].el : body();
    for (let j = i; j < a.chain.length; j++) { const el = shell(a.chain[j], a); parent.appendChild(el); stack.push({ orig: a.chain[j], el }); created.push(el); parent = el; }
    const n = clean(a.node); parent.appendChild(n);
    const addedC = [], addedS = [];
    const undo = () => {
      n.remove(); created.slice().reverse().forEach(e => { e.remove(); }); stack = saved.slice();
      addedC.forEach(og => continued.delete(og));
      addedS.forEach(([og, el]) => { const l = segs.get(og), k = l ? l.indexOf(el) : -1; if (k >= 0) l.splice(k, 1); });
    };
    const ok = body().offsetHeight <= limit() + 0.5;
    if (ok || force) {   // نسجّل التمرين كمبدوء فقط بعد نجاح وضعه (ويُلغى التسجيل عند التراجع)
      created.forEach((e, j) => { const og = a.chain[i + j]; if (og && og.matches('section.st-ex')) { if (!continued.has(og)) { continued.add(og); addedC.push(og); } if (!segs.has(og)) segs.set(og, []); segs.get(og).push(e); addedS.push([og, e]); } });
      return { undo, ok };
    }
    undo(); return null;
  };
  const atoms = collect(o.dom);
  const placeAtom = a => {
    if (place(a)) return true;
    if (body().childElementCount) { nextCol(); if (place(a)) return true; }
    const nd = a.node;   // لا تتسع حتى في عمود فارغ: الجدول يُقسَّم إلى صفوف، وغيره يُترك مقصوصاً بدل أن يضيع
    const tbl = nd.matches && (nd.matches('table') ? nd : nd.querySelector && nd.querySelector('table'));
    if (tbl && tbl.querySelectorAll('tr').length > 1) {
      const rows = [...tbl.querySelectorAll('tr')], tb = tbl.querySelector('tbody') || tbl;
      const ws = nd.matches('table') ? [tbl, tb] : [nd, tbl, tb];
      return { rows: rows.map(r => ({ node: r, chain: a.chain.concat(ws) })) };
    }
    if (nd.tagName === 'P' && nd.childNodes.length) {   // فقرة أطول من عمود كامل: نقسّمها عند حدود الكلمات (والعناصر المضمَّنة كالمعادلات تبقى وحدة واحدة)
      const toks = []; nd.childNodes.forEach(c => { if (c.nodeType === 3) c.textContent.split(/(\s+)/).filter(Boolean).forEach(t => toks.push(document.createTextNode(t))); else toks.push(c.cloneNode(true)); });
      const mk = (a0, b0) => { const p = nd.cloneNode(false); toks.slice(a0, b0).forEach(t => p.appendChild(t.cloneNode(true))); return p; };
      let lo = 1, hi = toks.length;
      while (lo < hi) { const mid = Math.ceil((lo + hi) / 2), u = place({ node: mk(0, mid), chain: a.chain }); if (u) { u.undo(); lo = mid; } else hi = mid - 1; }
      if (toks.length > 1 && place({ node: mk(0, lo), chain: a.chain })) { return { rows: lo < toks.length ? [{ node: mk(lo, toks.length), chain: a.chain, cont: true }] : [] }; }
    }
    body().appendChild(clean(nd)); return true;
  };
  const exOf = a => a && a.chain && a.chain.find(c => c.matches && c.matches('section.st-ex'));
  const keepEx = o.keepEx !== false;
  let stopped = false;
  for (let k = 0; k < atoms.length; k++) {
    if (o.maxPages && pages.length > o.maxPages) { stopped = true; break; }   // معاينة مصغّرة: لا حاجة لتوزيع بقية الصفحات
    const a = atoms[k], nx = atoms[k + 1];
    if (a.brk) { if (a.brk === 'pageBreak') { ci = cols - 1; nextCol(); } else nextCol(); continue; }
    // التمرين لا يُقسَّم بين عمودين/صفحتين إن كان يتسع في عمود واحد: ينتقل كاملاً إلى العمود التالي (وإلا يُقسَّم عند حدود فقراته)
    const ex = keepEx && exOf(a);
    if (ex && (k === 0 || exOf(atoms[k - 1]) !== ex)) {
      let e = k; while (e < atoms.length && exOf(atoms[e]) === ex) e++;
      const grp = atoms.slice(k, e);
      const tryFit = () => { const us = []; for (const g of grp) { const u = place(g); if (!u) { us.reverse().forEach(x => x.undo()); return false; } us.push(u); } return true; };
      if (tryFit()) { k = e - 1; continue; }
      if (body().childElementCount) {
        const h0 = body().offsetHeight, us = grp.map(g => place(g, true)), need = body().offsetHeight - h0;   // الارتفاع الحقيقي للتمرين كاملاً
        us.reverse().forEach(x => x.undo());
        if (need <= limit() - 1) { nextCol(); if (tryFit()) { k = e - 1; continue; } }
      }
    }
    if (a.keep && nx && nx.node) {   // العنوان لا يُترك وحيداً في آخر العمود
      const u = place(a);
      if (u) { if (place(nx)) { k++; continue; } u.undo(); }
      if (body().childElementCount) nextCol();
      placeAtom(a); if (place(nx) || (nextCol(), place(nx))) { k++; continue; } continue;
    }
    const r = placeAtom(a);
    if (r && r.rows) atoms.splice(k + 1, 0, ...r.rows);
  }
  if (o.maxPages) pages.length = Math.min(pages.length, o.maxPages);
  // قطع التمرين الواحد: الأولى/الوسطى/الأخيرة لتُفتح حدود الإطار عند الانقسام ويظهر الفاصل في القطعة الأخيرة فقط
  segs.forEach(list => list.forEach((el, i) => { if (el.isConnected || true) el.setAttribute('data-seg', list.length === 1 ? 'only' : i === 0 ? 'first' : i === list.length - 1 ? 'last' : 'mid'); }));
  host.remove();
  // إزالة الصفحات الفارغة في النهاية فقط، وترقيم الصفحات والتذييل
  while (pages.length > 1 && !pages[pages.length - 1].querySelector('.st-pgbody').childElementCount) pages.pop();
  const N = pages.length;
  pages.forEach((p, i) => {
    if (LY()) LY().decorate(p, set, W, H, o.theme, dir);   // لون الورقة + الزخرفة + حدود كل جهة (متجهة)
    const f = document.createElement('div'); f.className = 'st-pgf'; f.setAttribute('dir', dir);
    const num = set.num.on ? ({ n: String(i + 1), np: 'صفحة ' + (i + 1), nN: `${i + 1} / ${N}`, npN: `صفحة ${i + 1} من ${N}` }[set.num.fmt] || String(i + 1)) : '';
    const al = { center: 'center', left: 'left', right: 'right' }[set.num.pos] || 'center';
    f.style.cssText = `position:absolute;left:${m.l}mm;right:${m.r}mm;bottom:${Math.max(3, m.b / 3)}mm;font-size:10pt;color:#333;display:flex;justify-content:space-between;gap:8px;`;
    const ltr = set.num.fmt === 'nN' || set.num.fmt === 'n' ? 'direction:ltr;unicode-bidi:isolate;' : '';   // «1 / 9» تبقى بترتيبها لا تنعكس في سياق RTL
    f.innerHTML = `<span style="flex:1;text-align:start">${set.footer ? esc(set.footer) : ''}</span><span style="${ltr}text-align:${al}">${esc(num)}</span>`;
    if (al === 'center') f.innerHTML = `<span style="flex:1;text-align:start">${set.footer ? esc(set.footer) : ''}</span><span style="${ltr}position:absolute;left:0;right:0;text-align:center">${esc(num)}</span>`;
    p.appendChild(f);
  });
    // مربعات النص الحرة: عناصر مطلقة على صفحتها (مستقلة عن الأعمدة والتمارين) فوق المحتوى، بنص ثابت متجه
  if (o.boxes && o.boxes.length && window.StudioFloat) {
    o.boxes.forEach(bx => {
      const it = bx.item, np = pages.length; if (!np || (o.maxPages && it.page > np)) return;
      const pg = pages[Math.min(Math.max(1, it.page), np) - 1];   // صفحة غير موجودة: يوضع في آخر صفحة بدل أن يضيع
      pg.appendChild(window.StudioFloat.staticBox(it, bx.dom, clean, dir));
    });
  }
  return { pages, W, H, truncated: stopped };
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* قائمة صفحات "1-3,5" → مجموعة فهارس (من 0) */
function parseRange(t, n) {
  if (!t || !t.trim()) return [...Array(n).keys()];
  const s = new Set();
  for (const part of t.split(/[,،\s]+/).filter(Boolean)) { const m = part.match(/^(\d+)(?:-(\d+))?$/); if (!m) continue; const a = +m[1], b = +(m[2] || m[1]); for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 1 && i <= n) s.add(i - 1); }
  return [...s].sort((x, y) => x - y);
}

/* ---------- الطباعة / PDF متجه: الصفحات نفسها في جذر مخصص يظهر وحده عند الطباعة ---------- */
function buildPrintRoot(pages, W, H) {
  cleanupPrint();
  const root = document.createElement('div'); root.id = 'st-print';
  pages.forEach(p => { const c = p; c.classList.add('st-pgprint'); root.appendChild(c); });
  const st = document.createElement('style'); st.id = 'st-print-style';
  st.textContent = `@page{size:${W}mm ${H}mm;margin:0}@media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}html,body{background:#fff!important;margin:0!important;padding:0!important;height:auto!important;overflow:visible!important}body>*:not(#st-print){display:none!important}#st-print{display:block!important}#st-print .st-pg{margin:0!important;box-shadow:none!important;break-after:page;page-break-after:always}#st-print .st-pg:last-child{break-after:auto;page-break-after:auto}}`;
  document.head.appendChild(st); document.body.appendChild(root); return root;
}
function cleanupPrint() { const r = document.getElementById('st-print'), s = document.getElementById('st-print-style'); if (r) r.remove(); if (s) s.remove(); }
async function printPages(pages, W, H, name) {
  buildPrintRoot(pages, W, H); await document.fonts.ready; await tick();
  const oldTitle = document.title; if (name) document.title = name;   // اسم الملف المقترح في «حفظ كـ PDF»
  const done = () => { cleanupPrint(); document.title = oldTitle; window.removeEventListener('afterprint', done); }; window.addEventListener('afterprint', done); window.print();
}

/* ---------- صور PNG/JPG/SVG ----------
   نُدمج في SVG (foreignObject) نسخة الصفحة مع قواعد CSS نفسها (studio.css + MathLive + الخطوط كـ data URI)، فيُحسب التخطيط بالقواعد الأصلية
   لا بنسخ الأنماط المحسوبة، ويتطابق كسر الأسطر مع المعاينة والطباعة. */
const b64 = buf => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const urlCache = new Map();
async function toDataUrl(u) {
  if (urlCache.has(u)) return urlCache.get(u);
  const p = fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.blob().then(bl => r.arrayBuffer ? bl.arrayBuffer().then(ab => 'data:' + (bl.type || 'application/octet-stream') + ';base64,' + b64(ab)) : null); }).catch(() => u);
  urlCache.set(u, p); return p;
}
async function inlineUrls(css, base) {
  const re = /url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, found = [...css.matchAll(re)], out = {};
  await Promise.all(found.map(async m => { const raw = m[2]; if (/^(data:|#)/.test(raw) || out[raw]) return; let abs; try { abs = new URL(raw, base).href; } catch (e) { return; } out[raw] = await toDataUrl(abs); }));
  return css.replace(re, (m, q, raw) => (out[raw] ? `url("${out[raw]}")` : m));
}
let cssCache = null;
async function collectCss(html) {
  const parts = [];
  for (const sh of [...document.styleSheets]) {
    const href = sh.href || '', ours = /\/studio\/(studio|mathlive-static)\.css/.test(href), goog = /fonts\.googleapis\.com/.test(href), inl = !href && sh.ownerNode && sh.ownerNode.hasAttribute && sh.ownerNode.hasAttribute('data-st-uf');
    if (!ours && !goog && !inl) continue;
    let txt = '';
    try { txt = [...sh.cssRules].map(r => r.cssText).join('\n'); } catch (e) { if (goog) { try { txt = await (await fetch(href)).text(); } catch (e2) { txt = ''; } } }
    if (!txt) continue;
    // @font-face: نُضمّن فقط الخطوط المستعملة في الصفحة (وخطوط الرياضيات إن وُجدت معادلات)
    txt = txt.replace(/@font-face\s*\{[^}]*\}/g, ff => { const fam = (ff.match(/font-family:\s*["']?([^;"'}]+)/) || [])[1] || ''; const f = fam.trim(); const need = html.includes(f) || (/^KaTeX/.test(f) && html.includes('ML__')); return need ? ff : ''; });
    parts.push(await inlineUrls(txt, href || location.href));
  }
  return parts.join('\n');
}
async function pageToSvg(page, W, H) {
  const clone = page.cloneNode(true); clone.style.zoom = ''; clone.style.boxShadow = 'none';
  const xml = new XMLSerializer().serializeToString(clone), css = await collectCss(xml);
  const w = W * MM, h = H * MM;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;background:#fff"><style>${css.replace(/</g, '\\3c ')}</style>${xml}</div></foreignObject></svg>`;
}
async function rasterize(page, W, H, fmt, dpi, quality) {
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-30000px;top:0;'; host.appendChild(page); document.body.appendChild(host);
  try {
    await document.fonts.ready; await tick();
    const svg = await pageToSvg(page, W, H);
    if (fmt === 'svg') return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), ratio = Math.max(1, dpi / 96);
    const load = () => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('تعذّر رسم الصفحة كصورة')); im.src = url; });
    await load(); await new Promise(r => setTimeout(r, 120));          // الأولى تُهيّئ الخطوط المضمّنة، والثانية هي المعتمدة
    const im = await load(), c = document.createElement('canvas'); c.width = Math.round(W * MM * ratio); c.height = Math.round(H * MM * ratio);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(ratio, ratio); g.drawImage(im, 0, 0, W * MM, H * MM);
    return fmt === 'jpg' ? c.toDataURL('image/jpeg', quality || 0.92) : c.toDataURL('image/png');
  } finally { host.remove(); }
}
function download(url, name) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

window.StudioPages = { PAGE_DEF, SIZES, normPage, dims, paginate, parseRange, buildPrintRoot, cleanupPrint, printPages, rasterize, pageToSvg, download, MM, tick };
})();
