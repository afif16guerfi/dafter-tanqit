/* ===== نظام التصميم (StudioLayout) =====
   يجمع في مكان واحد: قوالب الصفحات، تصاميم بطاقات التمارين، حدود الصفحة (لكل جهة على حدة)، الزخارف، الألوان.
   كل شيء يُرسم بـ CSS وSVG متجه (لا صور نقطية) فيخرج في الطباعة/PDF متجهاً كما يظهر في المعاينة تماماً.
   المبدأ: تصميم الصفحة (set.page + set.theme) مستقل عن تصميم التمرين (set.ex)، ولكل تمرين تجاوزات اختيارية (fx).
   التمرين يقرأ مظهره من متغيرات CSS (--ex-*) فتصل القيم نفسها إلى المحرر والمعاينة والتصدير دون أي منطق مكرر. */
(function () {
'use strict';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d, lo, hi) => { v = +v; if (!isFinite(v)) v = d; return Math.max(lo, Math.min(hi, v)); };
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toLowerCase() : d);
const hexOrKw = v => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toLowerCase() : v === 'transparent' ? 'transparent' : null);
const SIDES = ['t', 'r', 'b', 'l'], SIDE_NAME = { t: 'الأعلى', r: 'اليمين', b: 'الأسفل', l: 'اليسار' };
const BORDER_STYLES = [['solid', 'متصلة'], ['dashed', 'متقطعة'], ['dotted', 'منقطة'], ['double', 'مزدوجة']];
const PX_MM = 25.4 / 96;

/* ---------- الحدود: لكل جهة (أعلى/يمين/أسفل/يسار) تفعيل وسمك (px) وبُعد عن حافة الورقة (mm) ---------- */
function normBorder(b, m) {
  b = b || {};
  const legacyW = num(b.w, 1, 0, 12);   // الصيغة القديمة: سمك واحد، والبُعد مشتق من الهامش
  const o = { on: !!b.on, style: BORDER_STYLES.some(s => s[0] === b.style) ? b.style : 'solid', color: hex(b.color, '#000000'), radius: num(b.radius, 0, 0, 40) };
  SIDES.forEach(k => {
    const s = b[k] || {}, legacyOff = m && m[k] != null ? Math.max(2, m[k] / 2.5) : 5;
    o[k] = { on: s.on !== false, w: num(s.w != null ? s.w : legacyW, 1, 0, 12), off: num(s.off != null ? s.off : legacyOff, 5, 0, 80) };
  });
  return o;
}
const borderVisible = b => b.on && SIDES.some(k => b[k].on && b[k].w > 0);
// صندوق واحد بحدود CSS مستقلة لكل جهة: سمك الجهة المعطّلة صفر، والإزاحات الأربع من حافة الورقة
function borderCss(b) {
  return `position:absolute;box-sizing:border-box;pointer-events:none;inset:${SIDES.map(k => b[k].off + 'mm').join(' ')};border-style:${b.style};border-color:${b.color};border-width:${SIDES.map(k => (b[k].on ? b[k].w : 0) + 'px').join(' ')};border-radius:${b.radius}mm;`;
}
// أصغر هامش آمن لا يلامس فيه المحتوى الحدّ (بُعد الحد + سمكه + 3mm)
function minMargins(b) {
  const r = {}; SIDES.forEach(k => { r[k] = b.on && b[k].on ? Math.ceil(b[k].off + b[k].w * PX_MM + 3) : 0; }); return r;
}

/* ---------- الألوان والزخرفة ---------- */
const DECORS = [['none', 'بدون زخرفة'], ['band', 'شريط علوي وسفلي'], ['side', 'شريط جانبي'], ['tri', 'مثلثات الزوايا'], ['corners', 'زخرفة الزوايا'], ['rules', 'خطان علوي وسفلي'], ['modern', 'أشكال عصرية']];
const THEME_DEF = { accent: '#1f6f8b', ink: '#111111', paper: '#ffffff', decor: 'none' };
const normTheme = t => { t = t || {}; return { accent: hex(t.accent, THEME_DEF.accent), ink: hex(t.ink, THEME_DEF.ink), paper: hex(t.paper, THEME_DEF.paper), decor: DECORS.some(d => d[0] === t.decor) ? t.decor : 'none' }; };
const themeVars = t => { t = normTheme(t); return { '--st-accent': t.accent, '--st-ink': t.ink }; };

function decorSvg(kind, W, H, c, dir) {
  const rtl = dir !== 'ltr'; let g = '';
  const corner = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill="none" stroke="${c}"><path d="M0 18V0H18" stroke-width=".9"/><path d="M3.2 13V3.2H13" stroke-width=".4"/><circle cx="0" cy="0" r="1.5" fill="${c}" stroke="none"/><circle cx="18" cy="0" r=".8" fill="${c}" stroke="none"/><circle cx="0" cy="18" r=".8" fill="${c}" stroke="none"/></g>`;
  if (kind === 'band') g = `<rect x="0" y="0" width="${W}" height="7" fill="${c}"/><rect x="0" y="8.6" width="${W}" height=".6" fill="${c}"/><rect x="0" y="${H - 4}" width="${W}" height="4" fill="${c}"/>`;
  else if (kind === 'side') g = `<rect x="${rtl ? W - 9 : 3}" y="0" width="6" height="${H}" fill="${c}"/><rect x="${rtl ? W - 11.6 : 11}" y="0" width=".6" height="${H}" fill="${c}"/>`;
  else if (kind === 'tri') g = `<path d="M0 0H34L0 34Z" fill="${c}"/><path d="M0 0H20L0 20Z" fill="${c}" opacity=".5"/><path d="M${W} 0H${W - 34}L${W} 34Z" fill="${c}"/><path d="M${W} 0H${W - 20}L${W} 20Z" fill="${c}" opacity=".5"/><path d="M0 ${H}H16L0 ${H - 16}Z" fill="${c}" opacity=".8"/><path d="M${W} ${H}H${W - 16}L${W} ${H - 16}Z" fill="${c}" opacity=".8"/>`;
  else if (kind === 'corners') g = corner(7, 7, 1, 1) + corner(W - 7, 7, -1, 1) + corner(7, H - 7, 1, -1) + corner(W - 7, H - 7, -1, -1);
  else if (kind === 'rules') g = `<rect x="12" y="8" width="${W - 24}" height="1.2" fill="${c}"/><rect x="12" y="10.2" width="${W - 24}" height=".35" fill="${c}"/><rect x="12" y="${H - 9.2}" width="${W - 24}" height="1.2" fill="${c}"/><rect x="12" y="${H - 11.4}" width="${W - 24}" height=".35" fill="${c}"/>`;
  else if (kind === 'modern') g = `<circle cx="${W}" cy="0" r="46" fill="${c}" opacity=".12"/><circle cx="${W}" cy="0" r="28" fill="${c}" opacity=".22"/><circle cx="0" cy="${H}" r="30" fill="${c}" opacity=".16"/><rect x="12" y="0" width="34" height="4.5" fill="${c}"/><rect x="0" y="${H - 7}" width="${W}" height="7" fill="${c}"/>`;
  return g ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">${g}</svg>` : '';
}
// يُضاف كطبقة أولى داخل الصفحة (تحت المحتوى): لون الورقة + الزخرفة + الحدود
function decorate(pg, page, W, H, theme, dir) {
  theme = normTheme(theme);
  pg.querySelectorAll(':scope > .st-pgd').forEach(x => x.remove());
  pg.style.background = theme.paper === '#ffffff' ? '' : theme.paper;
  const layer = document.createElement('div'); layer.className = 'st-pgd'; layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  layer.innerHTML = decorSvg(theme.decor, W, H, theme.accent, dir);
  if (borderVisible(page.border)) { const d = document.createElement('div'); d.className = 'st-pgb'; d.style.cssText = borderCss(page.border); layer.appendChild(d); }
  pg.insertBefore(layer, pg.firstChild);
}
// ورقة التحرير المتصلة: لون الورقة والحدود فقط (الزخارف تظهر في المعاينة المقسمة إلى صفحات)
function decorateSheet(sh, page, theme) {
  theme = normTheme(theme);
  sh.querySelectorAll(':scope > .st-pgb').forEach(x => x.remove());
  sh.style.background = theme.paper;
  if (borderVisible(page.border)) { const d = document.createElement('div'); d.className = 'st-pgb'; d.style.cssText = borderCss(page.border); sh.appendChild(d); }
}

/* ---------- تصاميم بطاقات التمارين (مستقلة عن تصميم الصفحة) ---------- */
// ألوان رمزية: ink/accent تتبع ألوان الصفحة، وأي لون #rrggbb يبقى كما هو
const tok = c => (c === 'ink' ? 'var(--st-ink,#111111)' : c === 'accent' ? 'var(--st-accent,#1f6f8b)' : c === 'accent-soft' ? 'color-mix(in srgb,var(--st-accent,#1f6f8b) 10%,#ffffff)' : c);
const EX_BASE = { bw: 0, bs: 'solid', bc: 'ink', bg: 'transparent', r: 0, pad: 0, bar: 0, shadow: false, head: 'plain' };
const EX_STYLES = [
  { id: 'plain', name: 'عادي (بلا إطار)', d: {} },
  { id: 'box', name: 'إطار مستطيل', d: { bw: 1, pad: 3 } },
  { id: 'round', name: 'بطاقة زوايا دائرية', d: { bw: 1, r: 3.5, pad: 3.5, bg: '#fafafa', bc: '#9aa5ab' } },
  { id: 'edu', name: 'إطار تعليمي بترويسة', d: { bw: 1.2, r: 2, pad: 3, bg: '#ffffff', bc: 'accent', head: 'tab' } },
  { id: 'bar', name: 'شريط جانبي', d: { bar: 4, r: 1, pad: 3, bg: 'accent-soft', bc: 'accent' } },
  { id: 'double', name: 'إطار مزدوج', d: { bw: 3.5, bs: 'double', pad: 3 } },
  { id: 'dashed', name: 'إطار متقطع', d: { bw: 1.2, bs: 'dashed', r: 2, pad: 3 } },
  { id: 'card', name: 'بطاقة بظل مصمت', d: { bw: 1, r: 2.5, pad: 3.5, bg: '#ffffff', bc: '#cfd6da', shadow: true } },
  { id: 'line', name: 'عنوان بخط سفلي', d: { head: 'line' } },
  { id: 'pill', name: 'عنوان كبسولة ملونة', d: { head: 'pill' } },
  { id: 'soft', name: 'خلفية ملونة ناعمة', d: { r: 3, pad: 3.5, bg: 'accent-soft', bc: 'accent' } },
];
const BULLETS = ['•', '◦', '▪', '◆', '➤', '✓', '–', '★'];
const SEP_STYLES = [['solid', 'متصل'], ['dashed', 'متقطع'], ['dotted', 'منقط'], ['double', 'مزدوج']];
const normSep = s => { s = s || {}; return { on: !!s.on, w: num(s.w, 1, 0.25, 6), style: SEP_STYLES.some(x => x[0] === s.style) ? s.style : 'solid', color: hex(s.color, '#000000'), m: num(s.m, 2, 0, 20) }; };
const normBul = b => { b = b || {}; return { on: !!b.on, ch: BULLETS.includes(b.ch) ? b.ch : '•', color: hex(b.color, '') || null }; };
const EX_DEF = { style: 'plain', frame: true, bc: null, bg: null, bw: null, r: null, pad: null, gap: null, keep: true };
function normEx(e) {
  e = e || {}; const o = { ...EX_DEF, ...e };
  o.style = EX_STYLES.some(s => s.id === o.style) ? o.style : 'plain'; o.frame = o.frame !== false; o.keep = o.keep !== false;
  [['bw', 0, 8], ['r', 0, 20], ['pad', 0, 20], ['gap', 0, 40]].forEach(([k, lo, hi]) => { o[k] = o[k] === '' || o[k] == null || !isFinite(+o[k]) ? null : num(o[k], 0, lo, hi); });
  o.bc = hexOrKw(o.bc); o.bg = hexOrKw(o.bg); o.sep = normSep(e.sep); o.bul = normBul(e.bul);
  return o;
}
/* يحوّل إعدادات التمرين إلى متغيرات CSS.
   partial=false: الإعداد الكامل للوثيقة. partial=true: تجاوزات تمرين واحد، فلا تُصدَّر إلا الحقول التي حدّدها المستخدم صراحةً. */
function exVars(ex, partial) {
  ex = ex || {}; const V = {}, has = k => ex[k] != null && ex[k] !== '';
  const st = EX_STYLES.find(s => s.id === ex.style) || (partial ? null : EX_STYLES[0]);
  const touched = !partial || !!st || ex.frame != null || ['bc', 'bg', 'bw', 'r', 'pad'].some(has);
  if (touched) {
    const f = st ? { ...EX_BASE, ...st.d } : {};
    [['bc', 'bc'], ['bg', 'bg'], ['bw', 'bw'], ['r', 'r'], ['pad', 'pad']].forEach(([k, t]) => { if (has(k)) f[t] = ex[k]; });
    if (ex.frame === false) Object.assign(f, { bw: 0, bar: 0, bg: 'transparent', shadow: false, head: 'plain', pad: 0, r: 0 });
    if ('bw' in f) V['--ex-bw'] = f.bw + 'px';
    if ('bs' in f) V['--ex-bs'] = f.bs;
    if ('bc' in f) V['--ex-bc'] = tok(f.bc);
    if ('bg' in f) V['--ex-bg'] = tok(f.bg);
    if ('r' in f) V['--ex-r'] = f.r + 'mm';
    if ('pad' in f) V['--ex-pad'] = f.pad + 'mm';
    if ('bar' in f) V['--ex-bar'] = f.bar + 'px';
    if ('shadow' in f) V['--ex-sh'] = f.shadow ? '1.2mm 1.2mm 0 #c5ccd0' : 'none';
    if ('head' in f) {
      const hd = f.head, fill = hd === 'tab' || hd === 'pill';
      V['--ex-hbg'] = fill ? 'var(--st-accent,#1f6f8b)' : 'transparent'; V['--ex-hc'] = fill ? '#ffffff' : 'inherit';
      V['--ex-hpy'] = hd === 'tab' ? '1.2mm' : hd === 'pill' ? '.5mm' : hd === 'line' ? '.5mm' : '0';
      V['--ex-hpx'] = hd === 'tab' ? '3mm' : hd === 'pill' ? '3.2mm' : '0';
      V['--ex-hk'] = hd === 'tab' ? '1' : '0'; V['--ex-hrp'] = hd === 'pill' ? '99px' : '0px';
      V['--ex-hlw'] = hd === 'line' ? '1.6px' : '0px'; V['--ex-hdisp'] = hd === 'pill' ? 'inline-block' : 'block';
    }
  }
  if (has('gap')) V['--ex-gap'] = ex.gap + 'mm';
  const sp = ex.sep;
  if (sp && (!partial || sp.on != null)) {
    if (sp.on) { V['--ex-sepw'] = num(sp.w, 1, 0.25, 6) + 'px'; V['--ex-seps'] = SEP_STYLES.some(x => x[0] === sp.style) ? sp.style : 'solid'; V['--ex-sepc'] = hex(sp.color, '#000000'); V['--ex-sepm'] = num(sp.m, 2, 0, 20) + 'mm'; }
    else V['--ex-sepw'] = '0px';
  }
  const bl = ex.bul;
  if (bl && (!partial || bl.on != null)) {
    if (bl.on) { V['--ex-bul'] = JSON.stringify(BULLETS.includes(bl.ch) ? bl.ch : '•'); V['--ex-bpad'] = '1.4em'; V['--ex-bcol'] = hex(bl.color, '') || 'inherit'; }
    else { V['--ex-bul'] = '""'; V['--ex-bpad'] = '0px'; }
  }
  return V;
}
const styleStr = V => Object.keys(V).map(k => k + ':' + V[k]).join(';');
function fxParse(s) { if (!s) return {}; try { const o = typeof s === 'string' ? JSON.parse(s) : s; return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
// تُستدعى من عقدة التمرين عند رسمها: لا تعتمد على إعدادات الوثيقة، فلا تتقادم عند تغييرها
const fxStyle = s => styleStr(exVars(fxParse(s), true));
const layoutVars = set => { set = set || {}; return { ...themeVars(set.theme), ...exVars(normEx(set.ex)) }; };

/* ---------- قوالب الصفحات ---------- */
const mkB = o => { const r = { on: true, style: o.style || 'solid', color: o.color, radius: o.radius || 0 }; SIDES.forEach(k => { r[k] = { on: (o.sides || 'trbl').includes(k), w: o.w || 1, off: o.off == null ? 6 : o.off }; }); return r; };
const T = (accent, decor, paper, ink) => ({ accent, decor, paper: paper || '#ffffff', ink: ink || '#111111' });
const PAGE_TPL = [
  { id: 'classic', name: 'كلاسيكي أبيض', desc: 'الافتراضي: صفحة بيضاء بسيطة بلا زخارف', theme: T('#1f6f8b', 'none'), border: null },
  { id: 'series', name: 'سلسلة تمارين', desc: 'شريط جانبي يناسب التمارين المتتابعة', theme: T('#0f766e', 'side'), border: null },
  { id: 'edu', name: 'تعليمي أزرق', desc: 'إطار رفيع ومثلثات في الزوايا', theme: T('#1d4ed8', 'tri'), border: mkB({ color: '#1d4ed8', w: 1.2, off: 6 }) },
  { id: 'frame', name: 'إطار مزدوج رسمي', desc: 'إطار مزدوج أسود للامتحانات الرسمية', theme: T('#111111', 'none'), border: mkB({ color: '#111111', w: 4, style: 'double', off: 7 }) },
  { id: 'ornate', name: 'زخرفة الزوايا', desc: 'إطار رفيع بزخارف خفيفة في الزوايا', theme: T('#7c5a2b', 'corners', '#fffdf8'), border: mkB({ color: '#7c5a2b', w: 0.8, off: 6 }) },
  { id: 'bw', name: 'أبيض وأسود للطباعة', desc: 'إطار أسود رفيع بلا ألوان — يوفّر الحبر', theme: T('#000000', 'none'), border: mkB({ color: '#000000', w: 1, off: 6 }) },
  { id: 'rules', name: 'خطوط علوية وسفلية', desc: 'خطان أنيقان أعلى الصفحة وأسفلها', theme: T('#374151', 'rules'), border: null },
  { id: 'modern', name: 'عصري ملوّن', desc: 'دوائر وشريط سفلي بلون حيوي', theme: T('#e4572e', 'modern'), border: null },
  { id: 'dotted', name: 'منقّط مرح', desc: 'إطار منقّط بزوايا مستديرة', theme: T('#f59e0b', 'none', '#fffdf5'), border: mkB({ color: '#f59e0b', w: 2.5, style: 'dotted', off: 6, radius: 5 }) },
  { id: 'band', name: 'شريط علوي', desc: 'شريط ملوّن أعلى الصفحة وأسفلها', theme: T('#0e7490', 'band'), border: null },
];
function applyTemplate(set, id, dir) {
  const t = PAGE_TPL.find(x => x.id === id) || PAGE_TPL[0];
  set.page = set.page || {}; set.page.tpl = t.id;
  set.theme = { ...normTheme(set.theme), ...t.theme };           // اللون الأساسي والورقة والزخرفة من القالب؛ النص يبقى كما اختاره المستخدم إلا في القالب الأبيض
  if (t.id === 'classic') set.theme.ink = THEME_DEF.ink; else set.theme.ink = normTheme(set.theme).ink;
  const m = { t: 16, r: 14, b: 16, l: 14, ...(set.page.m || {}) };
  set.page.border = t.border ? JSON.parse(JSON.stringify(t.border)) : normBorder({ on: false }, m);
  const need = minMargins(normBorder(set.page.border, m));         // لا يلامس المحتوى الإطار
  SIDES.forEach(k => { m[k] = Math.max(+m[k] || 0, need[k] || 0); });
  if (t.theme.decor === 'side') { const k = dir === 'ltr' ? 'l' : 'r'; m[k] = Math.max(m[k], 16); }
  set.page.m = m; return set;
}

/* ---------- معاينات مصغّرة ---------- */
function borderSvg(b, W, H) {
  if (!borderVisible(b)) return '';
  const da = { dashed: '4 2.5', dotted: '.1 1.7' }[b.style] || '', ln = (k, xa, ya, xb, yb) => {
    if (!b[k].on || !b[k].w) return '';
    const w = Math.max(1.1, b[k].w * PX_MM * 1.8), one = (dx, dy, ww) => `<path d="M${xa + dx} ${ya + dy}L${xb + dx} ${yb + dy}" stroke="${b.color}" stroke-width="${ww}" fill="none"${da ? ` stroke-dasharray="${da}"` : ''}${b.style === 'dotted' ? ' stroke-linecap="round"' : ''}/>`;
    return b.style === 'double' ? one(k === 'l' || k === 'r' ? -1.4 : 0, k === 't' || k === 'b' ? -1.4 : 0, w * .45) + one(k === 'l' || k === 'r' ? 1.4 : 0, k === 't' || k === 'b' ? 1.4 : 0, w * .45) : one(0, 0, w);
  };
  const x0 = b.l.off, x1 = W - b.r.off, y0 = b.t.off, y1 = H - b.b.off;
  return ln('t', x0, y0, x1, y0) + ln('b', x0, y1, x1, y1) + ln('l', x0, y0, x0, y1) + ln('r', x1, y0, x1, y1);
}
function miniPage(tpl, dir) {
  const W = 210, H = 297, th = normTheme(tpl.theme), b = tpl.border ? normBorder(tpl.border, { t: 16, r: 14, b: 16, l: 14 }) : normBorder({ on: false });
  let lines = ''; for (let i = 0; i < 11; i++) lines += `<rect x="${32}" y="${52 + i * 17}" width="${i % 4 === 3 ? 90 : 146}" height="3.4" rx="1.7" fill="#9aa5ab" opacity=".55"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto"><rect width="${W}" height="${H}" fill="${th.paper}"/>${decorSvg(th.decor, W, H, th.accent, dir).replace(/^<svg[^>]*>|<\/svg>$/g, '')}${borderSvg(b, W, H)}<rect x="32" y="28" width="100" height="6" rx="3" fill="${th.accent}" opacity=".85"/>${lines}</svg>`;
}
function exDemo(exLike, theme) {
  const st = styleStr({ ...themeVars(theme), ...exVars(normEx(exLike)) });
  return `<div class="st-exd st-prose" dir="rtl" style="${esc(st)}"><section class="st-ex" data-hd="تمرين 1 :"><p>نصّ تجريبي لمحتوى التمرين</p><p>السؤال الثاني من التمرين</p></section></div>`;
}
// اللون الفعلي لخيار بطاقة التمرين (لتعبئة منتقي الألوان بقيمة سداسية)
function presetHex(styleId, key, theme) {
  const st = EX_STYLES.find(s => s.id === styleId) || EX_STYLES[0], t = normTheme(theme), v = { ...EX_BASE, ...st.d }[key];
  if (v === 'ink') return t.ink; if (v === 'accent') return t.accent;
  if (v === 'accent-soft') { const a = [1, 3, 5].map(i => parseInt(t.accent.slice(i, i + 2), 16)); return '#' + a.map(c => Math.round(c * .1 + 255 * .9).toString(16).padStart(2, '0')).join(''); }
  return hex(v, key === 'bg' ? '#ffffff' : '#000000');
}

window.StudioLayout = {
  SIDES, SIDE_NAME, BORDER_STYLES, DECORS, EX_STYLES, BULLETS, SEP_STYLES, PAGE_TPL, THEME_DEF, EX_DEF,
  normBorder, borderVisible, borderCss, minMargins, normTheme, themeVars, normEx, normSep, normBul, exVars, fxParse, fxStyle, layoutVars,
  decorate, decorateSheet, decorSvg, applyTemplate, miniPage, exDemo, presetHex, styleStr,
};
})();
