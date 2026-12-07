/* ===== استوديو الامتحانات والسلاسل والتمارين (المرحلة 1: محرر النصوص + المعادلات + الخطوط + المكتبة + الحفظ) =====
   وحدة مستقلة: تعتمد على الحالة العامة للمنصة (TK, ME, S, render, toast) ولا تعدّلها. تُعرَّف عالمياً: stGo, stView.
   حزمة المحرر (Tiptap + MathLive، نحو 370KB مضغوطة) لا تُحمَّل إلا عند أول دخول إلى الاستوديو. */
(function () {
'use strict';
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $q = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const KIND = { exam: 'امتحان', series: 'سلسلة', exercise: 'تمرين' };
const EXAM_TYPES = ['اختبار', 'فرض محروس', 'اختبار تجريبي', 'اختبار تجريبي لشهادة التعليم المتوسط', 'امتحان فصلي', 'امتحان استدراكي', 'امتحان تشخيصي'];
const LEVELS = ['السنة الأولى متوسط', 'السنة الثانية متوسط', 'السنة الثالثة متوسط', 'السنة الرابعة متوسط', 'الأولى ثانوي', 'الثانية ثانوي', 'الثالثة ثانوي'];

/* ---------- الخادم ---------- */
async function api(p, m, b) {
  let r;
  try { r = await fetch('/api/studio' + p, { method: m || 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TK }, body: b ? JSON.stringify(b) : undefined }); }
  catch (e) { throw Object.assign(new Error('لا يوجد اتصال بالخادم'), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'خطأ في الاتصال'), { status: r.status, data: j });
  return j;
}
const fail = e => { if (e && e.status === 401) { alert(e.message); location.reload(); return; } toast((e && e.message) || 'حدث خطأ', 'er', 6000); };

/* ---------- الخطوط: فهرس + تحميل كسول (لا يُحمَّل خط إلا عند اختياره أو ظهوره في المعاينة) ---------- */
const SINGLE_W = new Set(['Katibeh', 'Jomhuria', 'Rakkas', 'Lalezar']);   // خطوط بوزن واحد: طلب wght يفشل معها
const F = [];
const addF = (lang, cat, names) => names.forEach(n => F.push({ n: Array.isArray(n) ? n[0] : n, lang, cat, g: Array.isArray(n) ? n[1] : n, sys: false }));
addF('ar', 'نسخ', ['Amiri', 'Noto Naskh Arabic', 'Scheherazade New', 'Lateef', 'Harmattan', 'Markazi Text', 'Mirza']);
addF('ar', 'حديث', ['Noto Sans Arabic', 'Cairo', 'Tajawal', 'Almarai', 'IBM Plex Sans Arabic', 'Mada', 'Readex Pro', 'Vazirmatn', 'Alexandria', 'Rubik']);
addF('ar', 'عناوين', ['Changa', 'Baloo Bhaijaan 2', 'El Messiri', 'Lemonada', 'Rakkas', 'Lalezar', 'Katibeh', 'Jomhuria', 'Marhey']);
addF('ar', 'كوفي', ['Reem Kufi', 'Noto Kufi Arabic', 'Kufam']);
addF('ar', 'رقعة', ['Aref Ruqaa']);
['DejaVu Sans', 'KacstOne'].forEach(n => F.push({ n, lang: 'ar', cat: 'نظام', g: null, sys: true }));
// خطوط النظام الفرنسية/اللاتينية مع بديل مفتوح متوافق في المقاسات ليبقى الشكل ثابتاً على الأجهزة التي لا تملكها
[['Arial', 'Arimo'], ['Times New Roman', 'Tinos'], ['Calibri', 'Carlito'], ['Cambria', 'Caladea'], ['Georgia', 'Gelasio'], ['Aptos', null], ['Verdana', null], ['Tahoma', null]]
  .forEach(([n, g]) => F.push({ n, lang: 'fr', cat: 'نظام', g, sys: true }));
addF('fr', 'حديث', ['Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Inter', 'Source Sans 3']);
addF('fr', 'نسخ', ['EB Garamond']);
const FBN = n => F.find(f => f.n === n);
const stackOf = n => { const f = FBN(n); if (!f) return `'${n}',sans-serif`; const s = [`'${n}'`]; if (f.sys && f.g) s.push(`'${f.g}'`); s.push(f.lang === 'fr' && /Times|Georgia|Cambria|Garamond/.test(n) ? 'serif' : 'sans-serif'); return s.join(','); };
const nameOfStack = st => (String(st || '').match(/^\s*['"]?([^'",]+)/) || [])[1] || '';
const LOADED = new Set();
function loadFont(n) {
  const f = FBN(n); if (!f || !f.g || LOADED.has(f.g)) return; LOADED.add(f.g);
  const l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(f.g).replace(/%20/g, '+') + (SINGLE_W.has(f.g) ? '' : ':wght@400;700') + '&display=swap';
  document.head.appendChild(l);
}
const UP = new Map();   // خطوط مرفوعة: الاسم → {id, fmt, lang, loaded}
async function loadUploaded(name) {
  const u = UP.get(name); if (!u || u.loaded) return; u.loaded = true;
  try {
    const d = await api('/fonts/' + u.id), fm = { woff2: ['font/woff2', 'woff2'], woff: ['font/woff', 'woff'], ttf: ['font/ttf', 'truetype'], otf: ['font/otf', 'opentype'] }[d.fmt];
    const st = document.createElement('style'); st.setAttribute('data-st-uf', name);
    st.textContent = `@font-face{font-family:'${name.replace(/'/g, '')}';src:url(data:${fm[0]};base64,${d.data}) format('${fm[1]}');font-display:swap}`;
    document.head.appendChild(st); await document.fonts.load(`16px '${name.replace(/'/g, '')}'`);
  } catch (e) { u.loaded = false; }
}
const useFont = n => { if (UP.has(n)) loadUploaded(n); else loadFont(n); };

/* ---------- تحميل حزمة المحرر عند الحاجة ---------- */
let corePromise = null;
const loadScript = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => no(new Error('تعذّر تحميل ' + src.split('/').pop().split('?')[0])); document.head.appendChild(e); });
const MODS = ['studio.bundle.js', 'layout.js', 'header.js', 'pages.js', 'floatbox.js', 'geo.js', 'vt.js', 'design.js'];
function loadCore() {
  if (window.StudioCore && window.StudioLayout && window.StudioPages && window.StudioFloat && window.StudioDesign) return Promise.resolve();
  if (corePromise) return corePromise;
  for (const href of ['/studio/mathlive-static.css?v=8', '/studio/studio.css?v=8']) { if (!document.querySelector(`link[href="${href}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); } }
  corePromise = (async () => { for (const m of MODS) { if (m === 'studio.bundle.js' || !window.StudioCore) await loadScript('/studio/' + m + '?v=8'); else await loadScript('/studio/' + m + '?v=8').catch(() => {}); } })().catch(e => { corePromise = null; throw e; });
  return corePromise;
}

/* ---------- نوافذ بسيطة ---------- */
function modal(html, onMount) {
  const m = document.createElement('div'); m.className = 'st-mod st-wrap'; m.innerHTML = `<div class="st-md" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => { m.remove(); document.removeEventListener('keydown', esc); };
  const esc = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', esc); m.addEventListener('mousedown', e => { if (e.target === m) close(); });
  document.body.appendChild(m); if (onMount) onMount(m, close);
  const f = $q('input,select,textarea', m); if (f && !f.matches('[type=file]')) f.focus();
  return close;
}
const ask = (title, val, ph) => new Promise(res => modal(`<h3>${h(title)}</h3><input class="st-in" style="width:100%" value="${h(val || '')}" placeholder="${h(ph || '')}"><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b prim" data-o>موافق</button></div>`, (m, close) => {
  const i = $q('input', m), done = v => { close(); res(v); };
  $q('[data-x]', m).onclick = () => done(null); $q('[data-o]', m).onclick = () => done(i.value.trim());
  i.onkeydown = e => { if (e.key === 'Enter') done(i.value.trim()); }; i.select();
}));
const sure = msg => new Promise(res => modal(`<h3>${h(msg)}</h3><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b prim dng" data-o>تأكيد</button></div>`, (m, close) => { $q('[data-x]', m).onclick = () => { close(); res(false); }; $q('[data-o]', m).onclick = () => { close(); res(true); }; }));
let popEl = null;
function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
function pop(anchor, html, onMount) {
  closePop(); const p = document.createElement('div'); p.className = 'st-pop st-wrap'; p.innerHTML = html; document.body.appendChild(p); popEl = p;
  const r = anchor.getBoundingClientRect(), w = p.offsetWidth;
  p.style.top = Math.min(r.bottom + 4, innerHeight - p.offsetHeight - 8) + 'px'; p.style.left = Math.max(6, Math.min(r.left, innerWidth - w - 6)) + 'px';
  if (p.getBoundingClientRect().top < 0) p.style.top = '6px';
  if (onMount) onMount(p);
  const off = e => { if (popEl && !popEl.contains(e.target) && !anchor.contains(e.target)) { closePop(); document.removeEventListener('mousedown', off, true); } };
  setTimeout(() => document.addEventListener('mousedown', off, true), 0);
  return p;
}

/* ---------- التفضيلات ---------- */
let PR = { arFont: 'Amiri', frFont: 'Times New Roman', size: 14, dir: 'rtl' }, prefsLoaded = false;
async function loadPrefs() {
  if (prefsLoaded) return; prefsLoaded = true;
  try {
    const [p, f] = await Promise.all([api('/prefs'), api('/fonts')]);
    PR = { ...PR, ...(p.prefs || {}) };
    f.list.forEach(x => UP.set(x.name, { id: x.id, fmt: x.fmt, lang: x.lang, loaded: false }));
  } catch (e) { prefsLoaded = false; }
}

/* ---------- حالة الوحدة ---------- */
let LIB = null, FQ = { q: '', kind: '', folder: '', from: '', to: '' }, ED = null;
const fdate = d => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('fr-DZ') + ' ' + x.toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit' }); };

let LIBUID = null;
window.stGo = () => { cur = null; nsOn = false; cjOn = false; stOn = true; if (LIBUID !== ME.id) { LIB = null; prefsLoaded = false; UP.clear(); LIBUID = ME.id; } render(); scrollTo(0, 0); };
window.stView = () => {
  $('#hs').textContent = S.p.name ? ('الأستاذ: ' + S.p.name) : '';
  $('#app').style.maxWidth = '1700px';
  if (ED && document.querySelector('.st-ed')) return;          // المحرر معروض: لا نعيد رسمه
  if (ED) { destroyEd(ED); ED = null; }   // بقي من شاشة سابقة (تم حفظه في stLeave)
  homeView();
};
// عند مغادرة الاستوديو إلى قسم آخر نغلق المحرر بعد الحفظ
window.stLeave = async () => { const E = ED; if (!E) return; clearTimeout(E.tm); if (E.dirty) await save(true); if (ED === E) { closePop(); destroyEd(E); ED = null; } };

/* ---------- الرئيسية: إنشاء + مكتبة الأعمال ---------- */
async function homeView() {
  if (ED) return;
  $('#app').innerHTML = (window.modNav ? modNav('st') : '') + `<div class="st-wrap">
  <div class="st-card"><h2 class="st-h">استوديو إنشاء الامتحانات والسلاسل والتمارين</h2>
   <div class="st-create">
    <button class="st-cc" data-new="exam"><i>📝</i><b>إنشاء امتحان جديد</b><span>اختبار، فرض، امتحان فصلي أو تجريبي</span></button>
    <button class="st-cc" data-new="series"><i>📚</i><b>إنشاء سلسلة تمارين</b><span>سلسلة بعنوان ومحور ووحدة</span></button>
    <button class="st-cc" data-new="exercise"><i>✏️</i><b>إنشاء تمرين مستقل</b><span>تمرين منفرد بمعادلاته ونصه</span></button>
   </div></div>
  <div class="st-card"><h2 class="st-h">أعمالي</h2>
   <div class="st-fl"><input class="st-in" id="stq" placeholder="بحث بالاسم أو المستوى أو المادة…" value="${h(FQ.q)}">
    <select class="st-sel" id="stk"><option value="">كل الأنواع</option><option value="__tpl" ${FQ.kind === '__tpl' ? 'selected' : ''}>القوالب فقط</option><option value="__tpl">القوالب فقط</option>${Object.keys(KIND).map(k => `<option value="${k}" ${FQ.kind === k ? 'selected' : ''}>${KIND[k]}</option>`).join('')}</select>
    <select class="st-sel" id="stf"><option value="">كل المجلدات</option></select>
    <label class="st-muted">من <input class="st-in" type="date" id="std1" value="${FQ.from}"></label><label class="st-muted">إلى <input class="st-in" type="date" id="std2" value="${FQ.to}"></label></div>
   <div id="stl"><p class="st-muted">جارٍ التحميل…</p></div></div></div>`;
  $$('[data-new]').forEach(b => b.onclick = () => newDialog(b.dataset.new));
  const rf = () => { FQ = { q: $q('#stq').value, kind: $q('#stk').value, folder: $q('#stf').value, from: $q('#std1').value, to: $q('#std2').value }; drawLib(); };
  ['#stq', '#stk', '#stf', '#std1', '#std2'].forEach(s => $q(s).oninput = rf);
  if (!LIB) { try { LIB = (await api('/docs')).list; } catch (e) { $q('#stl').innerHTML = `<p class="st-err">${h(e.message)}</p>`; return fail(e); } }
  drawLib();
}
function drawLib() {
  const box = $q('#stl'); if (!box || ED) return;
  const folders = [...new Set(LIB.map(x => x.folder).filter(Boolean))].sort(), fs = $q('#stf');
  if (fs) { const v = FQ.folder; fs.innerHTML = '<option value="">كل المجلدات</option>' + folders.map(f => `<option ${f === v ? 'selected' : ''}>${h(f)}</option>`).join(''); }
  const q = FQ.q.trim().toLowerCase(),
    l = LIB.filter(x => (!FQ.kind || (FQ.kind === '__tpl' ? x.tpl : x.kind === FQ.kind)) && (!FQ.folder || x.folder === FQ.folder) &&
      (!q || [x.title, x.meta.level, x.meta.subject, x.meta.examType, x.meta.axis, x.folder].join(' ').toLowerCase().includes(q)) &&
      (!FQ.from || x.updatedAt.slice(0, 10) >= FQ.from) && (!FQ.to || x.updatedAt.slice(0, 10) <= FQ.to));
  if (!l.length) { box.innerHTML = `<p class="st-muted">${LIB.length ? 'لا نتائج مطابقة.' : 'لا توجد أعمال بعد. ابدأ بإنشاء امتحان أو سلسلة أو تمرين.'}</p>`; return; }
  box.innerHTML = `<table class="st-lib"><thead><tr><th>العنوان</th><th>النوع</th><th>المستوى</th><th>المجلد</th><th>آخر تعديل</th><th></th></tr></thead><tbody>${l.map(x => `<tr data-id="${x.id}">
   <td><span class="tt" data-a="open">${h(x.title)}</span> ${x.draft ? '<span class="st-tag dr">مسودة</span>' : ''} ${x.tpl ? '<span class="st-tag">قالب</span>' : ''}</td><td><span class="st-tag">${KIND[x.kind]}</span> ${x.mode === 'free' ? '<span class="st-tag">تصميم حر</span>' : ''}</td>
   <td>${h(x.meta.level || '')}</td><td>${h(x.folder)}</td><td class="st-muted">${fdate(x.updatedAt)}</td>
   <td><div class="st-act"><button class="st-b" data-a="open">فتح</button><button class="st-b" data-a="copy">نسخ</button><button class="st-b" data-a="ren">إعادة تسمية</button><button class="st-b" data-a="fold">مجلد</button><button class="st-b" data-a="draft">${x.draft ? 'اعتماد' : 'مسودة'}</button><button class="st-b" data-a="tpl" title="استعمال هذا العمل كقالب لأعمال جديدة">${x.tpl ? 'إلغاء القالب' : 'قالب'}</button><button class="st-b dng" data-a="del">حذف</button></div></td></tr>`).join('')}</tbody></table>`;
  $$('[data-a]', box).forEach(b => b.onclick = () => libAct(b.dataset.a, b.closest('tr').dataset.id));
}
async function libAct(a, id) {
  const x = LIB.find(d => d.id === id); if (!x) return;
  try {
    if (a === 'open') return openDoc(id);
    if (a === 'copy') { const r = await api(`/docs/${id}/copy`, 'POST'); LIB.unshift(r.doc); toast('تم إنشاء نسخة', 'ok'); }
    if (a === 'ren') { const t = await ask('اسم العمل', x.title); if (!t) return; Object.assign(x, (await api('/docs/' + id, 'PUT', { title: t })).doc); }
    if (a === 'fold') { const t = await ask('المجلد / التصنيف (اتركه فارغاً للإزالة)', x.folder); if (t == null) return; Object.assign(x, (await api('/docs/' + id, 'PUT', { folder: t })).doc); }
    if (a === 'draft') Object.assign(x, (await api('/docs/' + id, 'PUT', { draft: !x.draft })).doc);
    if (a === 'tpl') Object.assign(x, (await api('/docs/' + id, 'PUT', { tpl: !x.tpl })).doc);
    if (a === 'del') { if (!(await sure(`حذف «${x.title}» نهائياً؟`))) return; await api('/docs/' + id, 'DELETE'); LIB = LIB.filter(d => d.id !== id); try { localStorage.removeItem(bkKey(id)); } catch (e) { /* */ } }
    LIB.sort((p, q) => q.updatedAt.localeCompare(p.updatedAt)); drawLib();
  } catch (e) { fail(e); }
}

/* ---------- نافذة إنشاء عمل ---------- */
function newDialog(kind) {
  const p = (S && S.p) || {}, fld = (k, label, val, o = {}) => `<label class="${o.w ? 'wd' : ''}">${label}${o.req ? ' *' : ''}<input class="st-in" data-k="${k}" value="${h(val || '')}" ${o.list ? `list="${o.list}"` : ''} ${o.type ? `type="${o.type}"` : ''} ${o.ph ? `placeholder="${h(o.ph)}"` : ''}></label>`;
  const today = new Date().toISOString().slice(0, 10);
  let body = '';
  if (kind === 'exam') body = `<label class="wd">نوع الامتحان<select class="st-sel" data-k="examType">${EXAM_TYPES.map(t => `<option>${h(t)}</option>`).join('')}<option value="__o">آخر… (كتابة الاسم يدوياً)</option></select></label>
   <label class="wd" id="stot" style="display:none">اسم الامتحان<input class="st-in" data-k="examOther"></label>
   ${fld('level', 'المستوى', '', { list: 'stlv' })}${fld('cls', 'القسم', '')}${fld('subject', 'المادة', ME && ME.subject || 'الرياضيات')}${fld('term', 'الفصل', '')}
   ${fld('season', 'الموسم الدراسي', p.season || '')}${fld('school', 'المؤسسة', '')}${fld('duration', 'المدة', '', { ph: 'ساعة واحدة' })}${fld('total', 'العلامة الكاملة', '20')}${fld('date', 'التاريخ', today, { type: 'date' })}${fld('teacher', 'اسم الأستاذ', p.name || '')}`;
  else if (kind === 'series') body = fld('title', 'عنوان السلسلة', '', { req: 1, w: 1 }) + fld('level', 'المستوى', '', { list: 'stlv' }) + fld('subject', 'المادة', ME && ME.subject || 'الرياضيات') + fld('axis', 'المحور', '') + fld('unit', 'الوحدة التعليمية', '') +
    fld('season', 'الموسم الدراسي', p.season || '') + fld('teacher', 'اسم الأستاذ', p.name || '') + fld('school', 'المؤسسة', '') + `<label class="wd">وصف مختصر (اختياري)<input class="st-in" data-k="description"></label>`;
  else body = fld('title', 'عنوان التمرين (اختياري)', '', { w: 1 }) + fld('level', 'المستوى', '', { list: 'stlv' }) + fld('subject', 'المادة', ME && ME.subject || 'الرياضيات') + fld('teacher', 'اسم الأستاذ', p.name || '');
  const tpls = (LIB || []).filter(x => x.tpl && x.kind === kind), tplSel = tpls.length ? `<label class="wd">البدء من قالب<select class="st-sel" data-tpl><option value="">عمل فارغ</option>${tpls.map(t => `<option value="${t.id}">${h(t.title)}</option>`).join('')}</select></label>` : '';
  const modeSel = tplSel + `<label class="wd">نظام العمل<select class="st-sel" data-wmode><option value="document" ${kind !== 'exercise' ? 'selected' : ''}>وضع المستندات (صفحات حقيقية، أعمدة، ترويسة، ترقيم)</option><option value="free" ${kind === 'exercise' ? 'selected' : ''}>وضع التصميم الحر (لوحة حرة: منشورات وبطاقات)</option></select></label>`;
  modal(`<h3>${kind === 'exam' ? 'امتحان جديد' : kind === 'series' ? 'سلسلة تمارين جديدة' : 'تمرين مستقل جديد'}</h3><datalist id="stlv">${LEVELS.map(l => `<option value="${h(l)}">`).join('')}</datalist><div class="st-fg">${modeSel}${body}</div><p class="st-err" id="ster"></p><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b prim" data-o>إنشاء وفتح المحرر</button></div>`, (m, close) => {
    const sel = $q('[data-k=examType]', m); if (sel) sel.onchange = () => { $q('#stot', m).style.display = sel.value === '__o' ? '' : 'none'; };
    $q('[data-x]', m).onclick = close;
    $q('[data-o]', m).onclick = async () => {
      const meta = {}; $$('[data-k]', m).forEach(i => { meta[i.dataset.k] = i.value.trim(); }); let mode = $q("[data-wmode]", m).value; const tid = $q('[data-tpl]', m) ? $q('[data-tpl]', m).value : '';
      if (kind === 'series' && !meta.title) return void ($q('#ster', m).textContent = 'عنوان السلسلة إجباري');
      if (kind === 'exam') { if (meta.examType === '__o') { if (!meta.examOther) return void ($q('#ster', m).textContent = 'اكتب اسم الامتحان'); meta.examType = meta.examOther; } delete meta.examOther; }
      const title = meta.title || (kind === 'exam' ? [meta.examType, meta.subject, meta.level].filter(Boolean).join(' - ') : 'تمرين بدون عنوان'); delete meta.title;
      const btn = $q('[data-o]', m); btn.disabled = true;
      try {
        await loadPrefs();
        const free = mode === 'free', pre = kind === 'exercise' ? { preset: '1080x1350', w: 1080, h: 1350 } : { preset: 'A4', w: 794, h: 1123 };
        let fromTpl = null; if (tid) { const td = (await api('/docs/' + tid)).doc; fromTpl = td.content; mode = td.mode; }
        const r = await api('/docs', 'POST', { kind, mode, title, meta, content: fromTpl ? { ...fromTpl, v: 2 } : { v: 2, settings: { dir: PR.dir, arFont: PR.arFont, frFont: PR.frFont, size: PR.size }, doc: null, ...(free ? { design: pre } : {}) } });
        LIB = LIB || []; LIB.unshift(r.doc); close(); openDoc(r.doc.id);
      } catch (e) { btn.disabled = false; $q('#ster', m).textContent = e.message; }
    };
  });
}

/* ---------- لوحة المعادلات (كل زر يُدرج بنية LaTeX قابلة للتحرير البصري، والفراغات \placeholder تُملأ مباشرة) ---------- */
const P = '\\placeholder{}';
const PAL = [
  ['كسور وجذور', [
    ['\\frac{a}{b}', `\\frac{${P}}{${P}}`, 'كسر'], ['\\dfrac{a}{b}', `\\dfrac{${P}}{${P}}`, 'كسر كبير'], ['x\\frac{a}{b}', `${P}\\dfrac{${P}}{${P}}`, 'عدد كسري'],
    ['\\frac{1}{1+\\frac{1}{x}}', `\\frac{${P}}{${P}+\\frac{${P}}{${P}}}`, 'كسر متداخل'], ['\\frac{\\frac{a}{b}}{c}', `\\frac{\\frac{${P}}{${P}}}{${P}}`, 'كسر مركب'],
    ['\\sqrt{a}', `\\sqrt{${P}}`, 'جذر تربيعي'], ['\\sqrt[3]{a}', `\\sqrt[3]{${P}}`, 'جذر تكعيبي'], ['\\sqrt[n]{a}', `\\sqrt[${P}]{${P}}`, 'جذر من الرتبة n'], ['\\sqrt{\\sqrt{a}}', `\\sqrt{\\sqrt{${P}}}`, 'جذور متداخلة'], ['\\frac{\\sqrt{a}}{b}', `\\frac{\\sqrt{${P}}}{${P}}`, 'كسر بجذر']]],
  ['أسس ومؤشرات', [
    ['x^{n}', `${P}^{${P}}`, 'أس'], ['x_{n}', `${P}_{${P}}`, 'مؤشر سفلي'], ['x_{i}^{n}', `${P}_{${P}}^{${P}}`, 'مؤشر وأس'], ['x^{-1}', `${P}^{-1}`, 'أس سالب'], ['x^{\\frac{1}{2}}', `${P}^{\\frac{${P}}{${P}}}`, 'أس كسري'],
    ['x^2', `${P}^{2}`, 'مربع'], ['x^3', `${P}^{3}`, 'مكعب'], ['10^{n}', `10^{${P}}`, 'قوة 10'], ['a_{i,j}', `${P}_{${P},${P}}`, 'مؤشرات متعددة'], ['{}^{n}_{k}X', `{}^{${P}}_{${P}}${P}`, 'مؤشرات يسارية'], ['\\overline{x}', `\\overline{${P}}`, 'خط علوي'], ['\\underline{x}', `\\underline{${P}}`, 'خط سفلي']]],
  ['أقواس', [
    ['(x)', `\\left(${P}\\right)`, 'قوسان'], ['[x]', `\\left[${P}\\right]`, 'معقوفان'], ['\\{x\\}', `\\left\\lbrace ${P}\\right\\rbrace`, 'حاصرتان'], ['|x|', `\\left|${P}\\right|`, 'قيمة مطلقة'], ['\\|x\\|', `\\left\\|${P}\\right\\|`, 'نظيم'],
    ['\\lfloor x\\rfloor', `\\left\\lfloor ${P}\\right\\rfloor`, 'جزء صحيح'], ['\\lceil x\\rceil', `\\left\\lceil ${P}\\right\\rceil`, 'سقف'], ['\\langle x\\rangle', `\\left\\langle ${P}\\right\\rangle`, 'قوسان زاويان'], ['[a;b]', `\\left[${P};${P}\\right]`, 'مجال مغلق'], [']a;b[', `\\left]${P};${P}\\right[`, 'مجال مفتوح']]],
  ['عمليات وعلاقات', [
    ['+', '+', ''], ['-', '-', ''], ['\\times', '\\times', 'ضرب'], ['\\div', '\\div', 'قسمة'], ['\\pm', '\\pm', ''], ['\\mp', '\\mp', ''], ['\\cdot', '\\cdot', ''], ['\\circ', '\\circ', 'تركيب'],
    ['=', '=', ''], ['\\neq', '\\neq', ''], ['\\approx', '\\approx', ''], ['\\equiv', '\\equiv', ''], ['<', '<', ''], ['>', '>', ''], ['\\leq', '\\leq', ''], ['\\geq', '\\geq', ''], ['\\ll', '\\ll', ''], ['\\gg', '\\gg', ''], ['\\propto', '\\propto', 'تناسب'],
    ['\\Rightarrow', '\\Rightarrow', ''], ['\\Leftrightarrow', '\\Leftrightarrow', ''], ['\\rightarrow', '\\rightarrow', ''], ['\\mapsto', '\\mapsto', ''], ['\\sim', '\\sim', ''], ['\\cong', '\\cong', 'تقايس']]],
  ['مجموعات ومنطق', [
    ['\\in', '\\in', ''], ['\\notin', '\\notin', ''], ['\\subset', '\\subset', ''], ['\\subseteq', '\\subseteq', ''], ['\\supset', '\\supset', ''], ['\\cup', '\\cup', 'اتحاد'], ['\\cap', '\\cap', 'تقاطع'], ['\\emptyset', '\\emptyset', ''], ['\\setminus', '\\setminus', ''],
    ['\\mathbb{N}', '\\mathbb{N}', ''], ['\\mathbb{Z}', '\\mathbb{Z}', ''], ['\\mathbb{D}', '\\mathbb{D}', ''], ['\\mathbb{Q}', '\\mathbb{Q}', ''], ['\\mathbb{R}', '\\mathbb{R}', ''], ['\\mathbb{C}', '\\mathbb{C}', ''], ['\\mathbb{R}^{*}', '\\mathbb{R}^{*}', ''],
    ['\\forall', '\\forall', ''], ['\\exists', '\\exists', ''], ['\\infty', '\\infty', 'ما لا نهاية'], ['\\neg', '\\neg', ''], ['\\land', '\\land', ''], ['\\lor', '\\lor', ''], ['\\in\\mathbb{R}', '\\in\\mathbb{R}', '']]],
  ['يونانية', 'αβγδεζηθικλμνξπρστυφχψωΔΘΛΞΠΣΦΨΩΓ'.split('').map(c => [c, c, ''])],
  ['تحليل', [
    ['\\sum_{i=1}^{n}', `\\sum_{${P}}^{${P}}${P}`, 'مجموع'], ['\\prod_{i=1}^{n}', `\\prod_{${P}}^{${P}}${P}`, 'جداء'], ['\\lim_{x\\to a}', `\\lim_{${P}\\to ${P}}${P}`, 'نهاية'], ['\\lim_{x\\to+\\infty}', `\\lim_{x\\to+\\infty}${P}`, 'نهاية عند +∞'], ['\\lim_{x\\to-\\infty}', `\\lim_{x\\to-\\infty}${P}`, 'نهاية عند -∞'],
    ['\\int_{a}^{b}', `\\int_{${P}}^{${P}}${P}\\,\\mathrm{d}x`, 'تكامل'], ['\\int', `\\int ${P}\\,\\mathrm{d}x`, 'تكامل غير محدد'], ['\\iint', `\\iint ${P}`, 'تكامل مضاعف'], ['\\oint', `\\oint ${P}`, ''], ['\\frac{d}{dx}', `\\frac{\\mathrm{d}${P}}{\\mathrm{d}x}`, 'مشتقة'], ["f'(x)", "f'(x)", ''], ['\\partial', '\\partial', ''], ['\\nabla', '\\nabla', ''],
    ['\\sin', '\\sin', ''], ['\\cos', '\\cos', ''], ['\\tan', '\\tan', ''], ['\\ln', '\\ln', ''], ['\\log', '\\log', ''], ['\\exp', '\\exp', ''], ['\\max', '\\max', ''], ['\\min', '\\min', '']]],
  ['هندسة ومتجهات', [
    ['\\overrightarrow{AB}', '\\overrightarrow{AB}', 'شعاع'], ['\\vec{u}', `\\vec{${P}}`, 'متجه'], ['\\overline{AB}', '\\overline{AB}', 'قطعة'], ['AB', '\\mathrm{AB}', 'طول'], ['\\widehat{ABC}', '\\widehat{ABC}', 'زاوية'], ['\\angle', '\\angle', ''], ['\\triangle', '\\triangle', 'مثلث'], ['^{\\circ}', '^{\\circ}', 'درجة'], ['\\prime', '^{\\prime}', ''],
    ['\\parallel', '\\parallel', 'توازي'], ['\\perp', '\\perp', 'تعامد'], ['(AB)\\parallel(CD)', '(AB)\\parallel(CD)', ''], ['(AB)\\perp(CD)', '(AB)\\perp(CD)', ''], ['\\pi', '\\pi', ''], ['\\vec{u}\\cdot\\vec{v}', '\\vec{u}\\cdot\\vec{v}', 'جداء سلمي'], ['\\binom{n}{k}', `\\binom{${P}}{${P}}`, 'تركيب']]],
  ['مصفوفات وأنظمة', [
    ['\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}', '\\begin{pmatrix}\\placeholder{}&\\placeholder{}\\\\\\placeholder{}&\\placeholder{}\\end{pmatrix}', 'مصفوفة 2×2', 1],
    ['\\begin{bmatrix}a&b&c\\\\d&e&f\\\\g&h&i\\end{bmatrix}', '\\begin{bmatrix}\\placeholder{}&\\placeholder{}&\\placeholder{}\\\\\\placeholder{}&\\placeholder{}&\\placeholder{}\\\\\\placeholder{}&\\placeholder{}&\\placeholder{}\\end{bmatrix}', 'مصفوفة 3×3', 1],
    ['\\begin{vmatrix}a&b\\\\c&d\\end{vmatrix}', '\\begin{vmatrix}\\placeholder{}&\\placeholder{}\\\\\\placeholder{}&\\placeholder{}\\end{vmatrix}', 'محدد', 1],
    ['\\begin{cases}x+y=1\\\\x-y=3\\end{cases}', '\\begin{cases}\\placeholder{}\\\\\\placeholder{}\\end{cases}', 'جملة معادلتين', 1],
    ['\\begin{cases}a\\\\b\\\\c\\end{cases}', '\\begin{cases}\\placeholder{}\\\\\\placeholder{}\\\\\\placeholder{}\\end{cases}', 'ثلاث معادلات', 1],
    ['\\begin{aligned}a&=b\\\\&=c\\end{aligned}', '\\begin{aligned}\\placeholder{}&=\\placeholder{}\\\\&=\\placeholder{}\\end{aligned}', 'معادلة متعددة الأسطر (محاذاة عند =)', 1]]],
  ['إحصاء واحتمال', [
    ['\\bar{x}', '\\bar{x}', 'المتوسط'], ['\\sigma', '\\sigma', ''], ['\\mu', '\\mu', ''], ['n!', 'n!', ''], ['P(A)', 'P(A)', ''], ['P(A\\cap B)', 'P(A\\cap B)', ''], ['P(A\\cup B)', 'P(A\\cup B)', ''], ['\\overline{A}', '\\overline{A}', 'الحدث العكسي'],
    ['C_{n}^{k}', 'C_{n}^{k}', ''], ['A_{n}^{k}', 'A_{n}^{k}', ''], ['\\%', '\\%', ''], ['\\frac{n}{N}', `\\frac{${P}}{${P}}`, 'تكرار نسبي'], ['\\sum x_i', '\\sum_{i=1}^{n}x_i', '']]],
];
const prevL = l => l.replace(/\\placeholder\{[^}]*\}/g, '\\square');

/* ---------- المحرر ---------- */
const bkKey = id => `st_bk_${ME ? ME.id : 'x'}_${id}`;
const IC = { undo: '↶', redo: '↷' };
function tbHTML() {
  const g = x => `<div class="st-g">${x}</div>`, b = (c, t, tip) => `<button class="st-b ic" data-c="${c}" title="${h(tip)}" aria-label="${h(tip)}">${t}</button>`;
  return g(b('undo', IC.undo, 'تراجع (Ctrl+Z)') + b('redo', IC.redo, 'إعادة (Ctrl+Y)')) +
    g(`<select class="st-sel" id="sthd" title="نمط الفقرة"><option value="p">فقرة</option><option value="1">عنوان 1</option><option value="2">عنوان 2</option><option value="3">عنوان 3</option></select><button class="st-b" data-c="font" id="stfb" title="نوع الخط" style="min-width:8.5rem;justify-content:space-between"><span id="stfn">الخط</span> ▾</button><input class="st-in st-sz" id="stsz" type="number" min="6" max="120" step="1" title="حجم الخط (نقطة)" aria-label="حجم الخط"><button class="st-b ic" data-c="szm" title="تصغير الخط">A−</button><button class="st-b ic" data-c="szp" title="تكبير الخط">A+</button>`) +
    g(b('bold', '<b>B</b>', 'عريض (Ctrl+B)') + b('italic', '<i>I</i>', 'مائل (Ctrl+I)') + b('underline', '<u>U</u>', 'تسطير (Ctrl+U)') + b('strike', '<s>S</s>', 'شطب') + b('sub', 'x₂', 'مؤشر سفلي') + b('sup', 'x²', 'أس علوي') +
      `<label class="st-b ic" title="لون النص" style="position:relative">A<input type="color" id="stcol" value="#000000" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label><label class="st-b ic" title="لون خلفية النص" style="position:relative">🖍<input type="color" id="sthl" value="#ffff00" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label>`) +
    g(b('right', '⇥', 'محاذاة لليمين') + b('center', '↔', 'توسيط') + b('left', '⇤', 'محاذاة لليسار') + b('justify', '☰', 'ضبط') + b('rtl', 'RTL', 'اتجاه الفقرة: من اليمين إلى اليسار') + b('ltr', 'LTR', 'اتجاه الفقرة: من اليسار إلى اليمين') + b('adir', 'Auto', 'اتجاه تلقائي حسب أول حرف')) +
    g(b('ul', '•≡', 'قائمة نقطية') + b('ol', '1≡', 'قائمة مرقمة') + b('indp', '⇥', 'زيادة المسافة البادئة') + b('indm', '⇤', 'إنقاص المسافة البادئة') + b('spc', '↕', 'التباعد بين الأسطر والفقرات')) +
    g(b('table', '▦', 'الجداول')) +
    g(`<button class="st-b prim" data-c="ex" title="إضافة تمرين جديد">＋ تمرين</button><button class="st-b" data-c="img" title="إدراج صورة (PNG, JPG, SVG)">🖼 صورة</button><button class="st-b" data-c="fig" title="رسم شكل هندسي">△ شكل</button><button class="st-b" data-c="tbx" title="مربع نص داخل تدفق المحتوى">▭ مربع نص</button><button class="st-b" data-c="fbx" title="مربع نص حر عائم: يوضع ويُسحب ويُدوَّر في أي مكان من الصفحة">⬚ مربع نص حر</button><button class="st-b" data-c="fim" title="صورة حرة: تُسحب وتُدوَّر وتُحجَّم في أي مكان من الصفحة">🖼 صورة حرة</button><button class="st-b" data-c="vt" title="جدول إشارات أو تغيرات">⊞ إشارات/تغيرات</button><button class="st-b" data-c="pgb" title="فاصل صفحة">⤓ صفحة</button><button class="st-b" data-c="colb" title="فاصل عمود">⫴ عمود</button>`) +
    g(`<button class="st-b prim" data-c="mi" title="إدراج معادلة داخل النص (Alt+=)">∑ معادلة</button><button class="st-b" data-c="mb" title="معادلة مستقلة في سطر خاص">∑ مستقلة</button><button class="st-b" data-c="tex" title="إدراج من LaTeX">LaTeX</button><button class="st-b" data-c="pal" id="stpb" title="لوحة المعادلات والرموز">لوحة الرموز</button>`) +
    g(`<input type="range" id="stzm" min="40" max="160" value="100" title="التكبير" style="width:80px"><span class="st-muted" id="stzv">100%</span><button class="st-b" data-c="set" title="إعدادات الوثيقة">⚙ إعدادات</button><button class="st-b" data-c="fm" title="إدارة الخطوط">الخطوط</button>`);
}
async function openDoc(id) {
  try {
    await Promise.all([loadCore(), loadPrefs()]);
    const doc = (await api('/docs/' + id)).doc;
    let content = doc.content || { v: 1, settings: {}, doc: null }, restored = false;
    try {   // نسخة احتياطية محلية أحدث من المحفوظة (إغلاق مفاجئ أو انقطاع)
      const bk = JSON.parse(localStorage.getItem(bkKey(id)) || 'null');
      if (bk && bk.ver === doc.ver && JSON.stringify(bk.content) !== JSON.stringify(content)) {
        if (await sure('وُجدت نسخة غير محفوظة من ' + fdate(bk.t) + '. هل تريد استعادتها؟')) { content = bk.content; restored = true; } else localStorage.removeItem(bkKey(id));
      }
    } catch (e) { /* */ }
    (doc.mode === 'free' ? mountFree : mountEditor)(doc, content, restored);
  } catch (e) { fail(e); }
}
function mountEditor(doc, content, restored) {
  const set = { dir: PR.dir, arFont: PR.arFont, frFont: PR.frFont, size: PR.size, ...(content.settings || {}) };
  set.page = window.StudioPages.normPage(set.page); set.theme = window.StudioLayout.normTheme(set.theme); set.ex = window.StudioLayout.normEx(set.ex); set.pdf = { size: '', orient: '', margin: '', bw: false, ...(set.pdf || {}) };
  ED = { id: doc.id, kind: doc.kind, title: doc.title, meta: doc.meta, ver: doc.ver, set, header: content.header || null, tab: 'sym', dirty: !!restored, rev: 0, saving: false, tm: 0, ed: null, panel: innerWidth > 900, cat: 0 };
  const usedFonts = new Set([set.arFont, set.frFont]); JSON.stringify([content.doc || {}, content.design || {}], (k, v) => { if (k === 'fontFamily' && v) usedFonts.add(nameOfStack(v)); return v; });
  usedFonts.forEach(useFont);
  $('#app').innerHTML = `<div class="st-wrap"><div class="st-ed">
   <div class="st-top"><button class="st-b" data-c="back">→ الأعمال</button><input class="st-in st-title" id="stti" value="${h(doc.title)}" aria-label="اسم العمل"><span class="st-muted">${KIND[doc.kind]}</span><span class="st-ss" id="stss" role="status"></span><button class="st-b" data-c="tpls" title="اختيار تصميم الصفحة">🎨 تصاميم الصفحات</button><button class="st-b" data-c="hdr">ترويسة</button><button class="st-b" data-c="prev">معاينة الصفحات</button><button class="st-b" data-c="exp">تصدير</button><button class="st-b prim" data-c="save">حفظ</button></div>
   <div class="st-tb" id="sttb">${tbHTML()}</div>
   <div class="st-body"><div class="st-work" id="stwk"><div class="st-zoomwrap"><div class="st-sheet" id="stsh"><div id="sthdr" class="st-hdrv" title="انقر لتعديل الترويسة"></div><div id="stmt"></div></div></div></div>
   <aside class="st-side" id="stsd"><div class="st-tabs" id="stmain"></div><div class="st-tabs" id="sttabs"></div><div class="st-pal" id="stpl"></div><div class="st-ptip" id="stpt">انقر رمزاً لإدراجه (Shift = معادلة مستقلة). داخل المعادلة: / كسر، ^ أس، _ مؤشر، sqrt جذر، Tab للفراغ التالي، → للخروج من الأس.</div></aside></div></div></div>`;
  applyDocStyle();
  const core = window.StudioCore;
  ED.ed = core.createEditor($q('#stmt'), {
    content: content.doc || undefined, dir: set.dir,
    onUpdate: () => { touch(); if (ED && ED.tab === 'ex') drawSideSoon(); }, onTransaction: () => syncTb(), onSelection: () => { syncTb(); if (ED && ED.tab === 'pr') { const t = selTarget(), k = t ? t.node.type.name + '@' + t.pos : ''; if (k !== ED.propKey) { ED.propKey = k; drawSideSoon(); } } },
  });
  const pm = $q('#stmt .ProseMirror'); if (pm) { pm.setAttribute('data-ph', 'اكتب هنا…'); pm.addEventListener('focus', () => { ED.act = null; syncTb(); }); }
  // مربعات النص الحرة (عائمة، مستقلة عن التمارين والأعمدة)
  ED.fb = window.StudioFloat.mount({
    sheet: $q('#stsh'), boxes: content.boxes || [], dims: () => window.StudioPages.dims(ED.set.page), dir: () => ED.set.dir, scroller: () => $q('#stwk'),
    touch, syncTb, setActive: e => { ED.act = e; }, pickImage: pickFloatImage, confirm: m => sure(m),
    onSelect: it => { if (it) { ED.panel = true; $q('#stsd').classList.remove('hid'); ED.tab = 'fb'; } else if (ED.tab === 'fb') ED.tab = 'sym'; drawSide(); },
    onChange: () => { if (ED.tab === 'fb') ED.fb.sync($q('#stpl')); },
  });
  applyDocStyle();   // الأعمدة والاتجاه بعد وجود عنصر المحرر
  wire(); drawSide(); syncTb(); setStatus(restored ? 'dirty' : 'saved');
  if (!ED.header) { window.StudioHeader.defaultFor(doc.kind).then(m => { if (!ED) return; ED.header = m; drawHeaderView(); touch(); }).catch(() => { ED.header = window.StudioHeader.defaultModel(doc.kind); drawHeaderView(); }); } else drawHeaderView();
  if (innerWidth < 900) fitZoom();
  if (restored) { touch(); toast('تمت استعادة النسخة غير المحفوظة', 'ok'); }
  ED.ed.commands.focus('end');
  const wk = $q('#stwk'); if (wk) wk.scrollTop = 0;
}
function docVars() { const x = ED.set; return { '--st-ar': stackOf(x.arFont), '--st-fr': stackOf(x.frFont), '--st-sz': (x.size || 14) + 'pt', ...(window.StudioLayout ? window.StudioLayout.layoutVars(x) : {}) }; }
function applyDocStyle() {
  const s = ED.set, sh = $q('#stsh'); if (!sh) return;
  const v = docVars(); for (const k in v) sh.style.setProperty(k, v[k]);
  const p = window.StudioPages.normPage(s.page), [W, H] = window.StudioPages.dims(p);
  sh.style.width = W + 'mm'; sh.style.minHeight = H + 'mm'; sh.style.padding = `${p.m.t}mm ${p.m.r}mm ${p.m.b}mm ${p.m.l}mm`;
  if (window.StudioLayout) { window.StudioLayout.decorateSheet(sh, p, s.theme); sh.classList.toggle('st-keepex', !s.ex || s.ex.keep !== false); }   // حدود الصفحة ولون الورقة تظهر مباشرة أثناء التحرير
  const pm = $q('#stmt .ProseMirror'); if (pm) { pm.setAttribute('dir', s.dir || 'rtl'); pm.style.columnCount = 'auto'; pm.style.columnGap = ''; pm.style.columnRule = 'none'; }   // لا أعمدة CSS متوازنة في التحرير: كانت توزّع التمارين بالتساوي بدل التسلسل العمودي
  { const wk = $q('#stwk'); let nb = $q('#stcn'); if (wk && !nb) { nb = document.createElement('div'); nb.id = 'stcn'; nb.className = 'st-cn'; wk.insertBefore(nb, wk.firstChild); nb.onclick = e => { if (e.target.closest('[data-pv]')) openPreview(); }; }
    if (nb) { nb.hidden = !(p.cols > 1); nb.innerHTML = p.cols > 1 ? `▥ الصفحة مقسّمة إلى <b>${p.cols}</b> أعمدة: يمتلئ العمود الأول بالتمارين بترتيبها ثم الثاني، ولا ينقسم التمرين بين عمودين. التوزيع الفعلي في المعاينة وPDF. <button class="st-b" data-pv>معاينة الصفحات</button>` : ''; } }
  $q('#sthdr').setAttribute('dir', s.dir || 'rtl');
  if (ED.fb) ED.fb.relayout();
}
function drawHeaderView() {
  const hv = $q('#sthdr'); if (!hv || !ED.header) return;
  hv.style.display = ED.set.page.hdr === 'none' ? 'none' : '';
  hv.innerHTML = window.StudioHeader.renderHeader(ED.header, { kind: ED.kind, title: ED.title, meta: ED.meta });
}
function fitZoom() { const wk = $q('#stwk'), sh = $q('#stsh'); if (!wk || !sh) return; const k = Math.min(1, (wk.clientWidth - 12) / sh.offsetWidth); if (k < 1) { sh.style.zoom = k; $q('#stzm').value = Math.round(k * 100); $q('#stzv').textContent = Math.round(k * 100) + '%'; } }
const build = () => (ED.mode === 'free' ? { v: 2, settings: ED.set, design: ED.dz.toJSON() } : { v: 2, settings: ED.set, header: ED.header, doc: ED.ed.getJSON(), boxes: ED.fb ? ED.fb.toJSON() : [] });
const destroyEd = E => { try { if (E.dz) E.dz.destroy(); } catch (e) { /* */ } try { if (E.fb) E.fb.destroy(); } catch (e) { /* */ } try { E.ed.destroy(); } catch (e) { /* */ } };
function setStatus(k, extra) {
  const e = $q('#stss'); if (!e) return; e.className = 'st-ss';
  const T = { saved: ['✓ تم الحفظ ' + (extra || ''), 'ok'], saving: ['جارٍ الحفظ…', ''], dirty: ['تعديلات غير محفوظة', ''], offline: ['تعذّر الحفظ — نسخة محفوظة على جهازك، سأعيد المحاولة', 'er'], conflict: ['تعارض: عُدّل العمل في مكان آخر', 'er'] }[k];
  e.textContent = T[0]; if (T[1]) e.classList.add(T[1]);
}
function touch() {
  if (!ED) return; ED.dirty = true; ED.rev++; setStatus('dirty');
  try { localStorage.setItem(bkKey(ED.id), JSON.stringify({ t: Date.now(), ver: ED.ver, content: build(), title: ED.title })); } catch (e) { /* ممتلئ */ }
  clearTimeout(ED.tm); ED.tm = setTimeout(() => save(), 1500);
}
async function save(manual) {
  const E = ED; if (!E || E.saving || (!E.dirty && !manual)) return;
  E.saving = true; setStatus('saving'); const r0 = E.rev;
  try {
    const r = await api('/docs/' + E.id, 'PUT', { title: E.title, meta: E.meta, content: build(), ver: E.ver });
    E.ver = r.doc.ver; E.saving = false;
    const li = LIB && LIB.find(x => x.id === E.id); if (li) Object.assign(li, r.doc);
    if (E.rev === r0) { E.dirty = false; try { localStorage.removeItem(bkKey(E.id)); } catch (e) { /* */ } if (ED === E) setStatus('saved', new Date().toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit' })); }
    else if (ED === E) { clearTimeout(E.tm); E.tm = setTimeout(() => save(), 300); }
    else return;
    if (ED === E) { try { const bk = JSON.parse(localStorage.getItem(bkKey(E.id)) || 'null'); if (bk) { bk.ver = E.ver; localStorage.setItem(bkKey(E.id), JSON.stringify(bk)); } } catch (e) { /* */ } }
  } catch (e) {
    E.saving = false; if (ED !== E) return;
    if (e.status === 401) return fail(e);
    if (e.status === 409) { setStatus('conflict'); return conflictDialog(); }
    setStatus('offline'); clearTimeout(E.tm); E.tm = setTimeout(() => save(), 8000);
  }
}
window.addEventListener('online', () => { if (ED && ED.dirty) save(); });
window.addEventListener('beforeunload', e => { if (ED && ED.dirty) { e.preventDefault(); e.returnValue = ''; } });
function conflictDialog() {
  modal(`<h3>تعارض في الحفظ</h3><p>عُدّل هذا العمل من جهاز أو نافذة أخرى بعد فتحه هنا. اختر ما تريد:</p><div class="st-ft"><button class="st-b" data-r>تحميل النسخة المحفوظة (وتجاهل تعديلاتي هنا)</button><button class="st-b prim" data-o>الاحتفاظ بنسختي واستبدال المحفوظة</button></div>`, (m, close) => {
    $q('[data-o]', m).onclick = async () => { try { const d = (await api('/docs/' + ED.id)).doc; ED.ver = d.ver; close(); save(true); } catch (e) { fail(e); } };
    $q('[data-r]', m).onclick = async () => { const id = ED.id; ED.dirty = false; try { localStorage.removeItem(bkKey(id)); } catch (e) { /* */ } close(); await closeEditor(true); openDoc(id); };
  });
}
async function closeEditor(silent) {
  if (!ED) return; clearTimeout(ED.tm);
  if (ED.dirty) await save(true);
  if (ED && ED.dirty && !silent) { if (!(await sure('تعذّر حفظ آخر التعديلات على الخادم (محفوظة على جهازك). الخروج الآن؟'))) return; }
  closePop(); destroyEd(ED); ED = null;
  if (!silent) homeView();
}

/* ---------- ربط الشريط ---------- */
function wire() {
  const E = ED, ed = () => AE(), root = $q('.st-ed');
  const ch = () => { const c = ed().chain().focus(); return E.mode === 'free' && E.dz && !E.dz.isEditing() && E.dz.selectedTextEditor() === ed() ? c.selectAll() : c; };   // نص محدد غير قيد التحرير: التنسيق على كامله
  const sizeNow = () => parseFloat((ed().getAttributes('textStyle').fontSize || '').replace('pt', '')) || E.set.size;
  const setSize = n => ch().setFontSize(Math.max(6, Math.min(120, Math.round(n * 2) / 2)) + 'pt').run();
  // في الوضع الحر: المعادلة تُدرج في مربع النص المحدد، وإن لم يوجد يُنشأ مربع نص جديد لها
  const target = () => { if (E.mode !== 'free') return ed(); const t = E.dz.selectedTextEditor(); if (t) { E.ed = t; return t; } const it = E.dz.addText({ type: 'doc', content: [{ type: 'paragraph' }] }); const rt = E.dz.runtime.get(it.id); E.ed = rt.ed; return rt.ed; };
  const CMD = {
    back: () => closeEditor(), save: () => save(true), undo: () => ch().undo().run(), redo: () => ch().redo().run(),
    bold: () => ch().toggleBold().run(), italic: () => ch().toggleItalic().run(), underline: () => ch().toggleUnderline().run(), strike: () => ch().toggleStrike().run(),
    sub: () => ch().toggleSubscript().run(), sup: () => ch().toggleSuperscript().run(),
    right: () => ch().setTextAlign('right').run(), center: () => ch().setTextAlign('center').run(), left: () => ch().setTextAlign('left').run(), justify: () => ch().setTextAlign('justify').run(),
    rtl: () => ch().setDir('rtl').run(), ltr: () => ch().setDir('ltr').run(), adir: () => ch().setDir('auto').run(),
    ul: () => ch().toggleBulletList().run(), ol: () => ch().toggleOrderedList().run(),
    indp: () => { if (ed().isActive('listItem')) return ch().sinkListItem('listItem').run(); const c = parseFloat(ed().getAttributes('paragraph').indent) || 0; ch().setIndent((c + 1) + 'cm').run(); },
    indm: () => { if (ed().isActive('listItem')) return ch().liftListItem('listItem').run(); const c = parseFloat(ed().getAttributes('paragraph').indent) || 0; ch().setIndent(c > 1 ? (c - 1) + 'cm' : null).run(); },
    szm: () => setSize(sizeNow() - 1), szp: () => setSize(sizeNow() + 1),
    mi: () => window.StudioCore.insertMath(target(), '', false), mb: () => window.StudioCore.insertMath(target(), '', true),
    tex: () => texDialog(), pal: () => { E.panel = !E.panel; $q('#stsd').classList.toggle('hid', !E.panel); syncTb(); },
    font: e => fontPop(e), spc: e => spcPop(e), table: e => tablePop(e), set: () => settingsDialog(), fm: () => fontManager(),
    ex: () => { const L = window.StudioCore.exList(E.ed), cur = exIndexAtSel(); window.StudioCore.addExercise(E.ed, cur >= 0 ? cur : (L.length ? L.length - 1 : null)); ED.tab = 'ex'; drawSide(); },
    img: () => (E.mode === 'free' ? E.dz.addImg() : pickImage()), fig: () => (E.mode === 'free' ? E.dz.addFig() : editFigure(null)),
    tbx: () => (E.mode === 'free' ? E.dz.addText() : ch().insertContent({ type: 'textBox', content: [{ type: 'paragraph' }] }).run()),
    pgb: () => ch().insertContent({ type: 'pageBreak' }).run(), colb: () => ch().insertContent({ type: 'columnBreak' }).run(),
    vt: () => editVT(null), tpls: () => tplModal(),
    fbx: () => (E.mode === 'free' ? E.dz.addText() : E.fb.add()),
    fim: async () => { if (E.mode === 'free') return CMD.img(); const m = await pickFloatImage(); if (m) E.fb.addImage(m.src, m.ar); },
    hdr: () => (E.mode === 'free' ? E.dz.addHdr() : headerDialog()), prev: () => (E.mode === 'free' ? togglePreviewFree() : openPreview()), exp: () => (E.mode === 'free' ? exportFree() : exportDialog()),
  };
  root.addEventListener('mousedown', e => { const b = e.target.closest('.st-b,.st-pb'); if (b && !e.target.closest('input,select,label')) e.preventDefault(); });
  root.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b || !root.contains(b)) return; const f = CMD[b.dataset.c]; if (f) f(b); });
  const ti = $q('#stti'); ti.oninput = () => { E.title = ti.value.trim() || 'بدون عنوان'; drawHeaderView(); touch(); };
  root.addEventListener('st-edit-vt', e => editVT(e.detail.pos));
  if (E.mode !== 'free') { $q('#sthdr').onclick = () => headerDialog(); $q('#stmt').addEventListener('st-edit-figure', e => editFigure(e.detail.pos)); }
  $q('#sthd').onchange = e => { const v = e.target.value; v === 'p' ? ch().setParagraph().run() : ch().setHeading({ level: +v }).run(); };
  $q('#stsz').onchange = e => { const n = parseFloat(e.target.value); if (n > 0) setSize(n); ed().commands.focus(); };
  $q('#stcol').oninput = e => ch().setColor(e.target.value).run();
  $q('#sthl').oninput = e => ch().setHighlight({ color: e.target.value }).run();
  $q('#stzm').oninput = e => { const z = +e.target.value; if (E.mode === 'free') { E.dz.setZoom(z / 100); return; } $q('#stsh').style.zoom = z / 100; $q('#stzv').textContent = z + '%'; };
  $q('#stsd').classList.toggle('hid', !E.panel);
  root.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(true); }
    if (e.altKey && (e.key === '=' || e.code === 'Equal') && !window.StudioCore.activeMathField()) { e.preventDefault(); CMD.mi(); }
  });
  $q('#stpl').addEventListener('click', e => { const b = e.target.closest('.st-pb'); if (!b) return; window.StudioCore.insertMath(target(), b.dataset.l, !!(e.shiftKey)); });
}
const AE = () => (ED && ED.act && !ED.act.isDestroyed ? ED.act : ED && ED.ed);   // محرر النص النشط: مربع نص حر قيد التحرير أو المحرر الرئيسي
function syncTb() {
  if (!ED || !ED.ed || !$q('#sttb')) return; const ed = AE();
  const A = { bold: 'bold', italic: 'italic', underline: 'underline', strike: 'strike', sub: 'subscript', sup: 'superscript', ul: 'bulletList', ol: 'orderedList' };
  for (const k in A) { const b = $q(`[data-c=${k}]`); if (b) b.classList.toggle('on', ed.isActive(A[k])); }
  for (const a of ['right', 'center', 'left', 'justify']) { const b = $q(`[data-c=${a}]`); if (b) b.classList.toggle('on', ed.isActive({ textAlign: a })); }
  const pa = ed.getAttributes(ed.isActive('heading') ? 'heading' : 'paragraph'), dr = pa.dir || 'auto';
  ['rtl', 'ltr'].forEach(d => $q(`[data-c=${d}]`).classList.toggle('on', dr === d)); $q('[data-c=adir]').classList.toggle('on', dr === 'auto');
  $q('#stpb').classList.toggle('on', ED.panel);
  const hd = $q('#sthd'); if (hd && document.activeElement !== hd) hd.value = ed.isActive('heading') ? String(ed.getAttributes('heading').level) : 'p';
  const ts = ed.getAttributes('textStyle'), fn = nameOfStack(ts.fontFamily) || '', sz = $q('#stsz');
  $q('#stfn').textContent = fn || 'الخط الافتراضي'; if (sz && document.activeElement !== sz) sz.value = parseFloat((ts.fontSize || '').replace('pt', '')) || ED.set.size;
  const u = $q('[data-c=undo]'), r = $q('[data-c=redo]'); u.disabled = !ed.can().undo(); r.disabled = !ed.can().redo();
}

/* ---------- لوحة الرموز ---------- */
function drawPalTabs() {
  const t = $q('#sttabs'); t.innerHTML = PAL.map((c, i) => `<button class="st-b ${i === ED.cat ? 'on' : ''}" data-i="${i}">${c[0]}</button>`).join('');
  $$('[data-i]', t).forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => { ED.cat = +b.dataset.i; drawPalTabs(); drawPal(); }; });
}
function drawPal() {
  const core = window.StudioCore, el = $q('#stpl');
  el.innerHTML = PAL[ED.cat][1].map(it => `<button class="st-pb ${it[3] ? 'w' : ''}" data-l="${h(it[1])}" title="${h(it[2] || it[0])}">${core.latexToMarkup(prevL(it[0]), false)}</button>`).join('');
}

/* ---------- LaTeX → معادلة ---------- */
function texDialog() {
  const ed = AE(), sel = ed.state.selection, node = sel.node && /^math/.test(sel.node.type.name) ? sel.node : null;
  modal(`<h3>إدراج معادلة من LaTeX</h3><textarea class="st-in st-ta" id="stta" placeholder="\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}">${h(node ? node.attrs.latex : '')}</textarea><p class="st-muted">المعاينة (تُدرج معادلة قابلة للتحرير البصري وليست صورة):</p><div class="st-prev" id="stpv"></div><div class="st-pr"><label><input type="radio" name="stm" value="i" ${node && node.type.name === 'mathBlock' ? '' : 'checked'}> داخل النص</label><label><input type="radio" name="stm" value="b" ${node && node.type.name === 'mathBlock' ? 'checked' : ''}> معادلة مستقلة</label></div><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b prim" data-o>${node ? 'تحديث' : 'إدراج'}</button></div>`, (m, close) => {
    const ta = $q('#stta', m), pv = $q('#stpv', m), draw = () => { try { pv.innerHTML = ta.value.trim() ? window.StudioCore.latexToMarkup(ta.value, false) : '<span class="st-muted">…</span>'; } catch (e) { pv.textContent = 'صيغة غير صالحة'; } };
    ta.oninput = draw; draw(); $q('[data-x]', m).onclick = close;
    $q('[data-o]', m).onclick = () => {
      const v = ta.value.trim(); if (!v) return; const block = $q('[name=stm]:checked', m).value === 'b'; close();
      if (node) { ed.chain().focus().command(({ tr, state }) => { tr.delete(state.selection.from, state.selection.to); return true; }).run(); }
      ed.chain().focus().insertContent({ type: block ? 'mathBlock' : 'math', attrs: { latex: v } }).run();
    };
  });
}

/* ---------- قوائم الخط والتباعد والجدول ---------- */
function fontPop(anchor) {
  const ed = ED.ed;
  const draw = (p, tab, q) => {
    const up = [...UP].map(([n, u]) => ({ n, lang: u.lang, cat: 'مرفوع', up: true }));
    const pool = tab === 'up' ? up : tab === 'all' ? [...F, ...up] : [...F, ...up].filter(f => f.lang === tab || (f.up && f.lang === 'both'));
    const list = pool.filter(f => !q || f.n.toLowerCase().includes(q));
    const box = $q('.st-fonts', p);
    box.innerHTML = list.map(f => `<div class="st-fi" data-n="${h(f.n)}"><span class="fpv" data-pv="${h(f.n)}" style="font-family:${h(f.up ? `'${f.n}'` : stackOf(f.n))}">${f.lang === 'fr' ? 'Abc 123 Équation' : 'أبجد هوز 123'}</span><small>${h(f.n)} · ${h(f.cat)}</small></div>`).join('') || '<p class="st-muted">لا نتائج</p>';
    // معاينة كسولة: لا يُحمَّل الخط إلا إذا بقي ظاهراً 300ms (التمرير السريع لا يجلب عشرات الخطوط)
    const tms = new WeakMap(), io = new IntersectionObserver(es => es.forEach(e => {
      const el = e.target;
      if (e.isIntersecting) tms.set(el, setTimeout(() => { useFont(el.dataset.pv); io.unobserve(el); }, 300));
      else clearTimeout(tms.get(el));
    }), { root: box });
    $$('[data-pv]', box).forEach(x => io.observe(x));
    $$('.st-fi', box).forEach(x => x.onclick = () => { const n = x.dataset.n; useFont(n); ed.chain().focus().setFontFamily(UP.has(n) ? `'${n}',sans-serif` : stackOf(n)).run(); closePop(); });
  };
  pop(anchor, `<div class="st-pr"><input class="st-in" id="stfq" placeholder="بحث عن خط…" style="flex:1"><button class="st-b" id="stfr" title="العودة إلى خط الوثيقة الافتراضي">افتراضي</button></div><div class="st-pr"><select class="st-sel" id="stft"><option value="all">كل الخطوط</option><option value="ar">عربية</option><option value="fr">فرنسية</option><option value="up">المرفوعة</option></select></div><div class="st-fonts"></div>`, p => {
    let tab = 'all', q = ''; draw(p, tab, q);
    $q('#stfq', p).oninput = e => { q = e.target.value.trim().toLowerCase(); draw(p, tab, q); }; $q('#stft', p).onchange = e => { tab = e.target.value; draw(p, tab, q); };
    $q('#stfr', p).onclick = () => { ed.chain().focus().unsetFontFamily().run(); closePop(); }; $q('#stfq', p).focus();
  });
}
function spcPop(anchor) {
  const ed = AE(), pa = ed.getAttributes(ed.isActive('heading') ? 'heading' : 'paragraph');
  pop(anchor, `<h4>الفقرات والتباعد</h4><div class="st-pr"><label>تباعد الأسطر</label><select class="st-sel" id="splh"><option value="">افتراضي</option>${['1', '1.15', '1.3', '1.5', '1.8', '2', '2.5'].map(v => `<option ${pa.lh === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
   <div class="st-pr"><label>قبل الفقرة (px)</label><input class="st-in" id="spb" type="number" min="0" max="200" style="width:5rem" value="${parseFloat(pa.spaceBefore) || 0}"></div><div class="st-pr"><label>بعد الفقرة (px)</label><input class="st-in" id="spa" type="number" min="0" max="200" style="width:5rem" value="${parseFloat(pa.spaceAfter) || 0}"></div>
   <div class="st-pr"><label>إزاحة (cm)</label><input class="st-in" id="spi" type="number" min="0" max="15" step="0.5" style="width:5rem" value="${parseFloat(pa.indent) || 0}"></div><div class="st-ft"><button class="st-b prim" id="spok">تطبيق</button></div>`, p => {
    $q('#spok', p).onclick = () => {
      const n = (id, u) => { const v = parseFloat($q(id, p).value); return v > 0 ? v + u : null; };
      ed.chain().focus().setLineH($q('#splh', p).value || null).setSpaceBefore(n('#spb', 'px')).setSpaceAfter(n('#spa', 'px')).setIndent(n('#spi', 'cm')).run(); closePop();
    };
  });
}
function tablePop(anchor) {
  const ed = AE(), inT = ed.isActive('table');
  const bt = (c, t, dis) => `<button class="st-b" data-t="${c}" ${dis && !inT ? 'disabled' : ''}>${t}</button>`;
  pop(anchor, `<h4>إدراج جدول</h4><div class="st-pr"><label>الصفوف</label><input class="st-in" id="tr" type="number" min="1" max="30" value="3" style="width:4.5rem"><label style="min-width:auto">الأعمدة</label><input class="st-in" id="tc" type="number" min="1" max="12" value="3" style="width:4.5rem"><button class="st-b prim" data-t="ins">إدراج</button></div>
   <h4>تعديل الجدول</h4><div class="st-pr">${bt('rb', 'صف قبل', 1)}${bt('ra', 'صف بعد', 1)}${bt('rd', 'حذف الصف', 1)}</div><div class="st-pr">${bt('cb', 'عمود قبل', 1)}${bt('ca', 'عمود بعد', 1)}${bt('cd', 'حذف العمود', 1)}</div><div class="st-pr">${bt('mg', 'دمج الخلايا', 1)}${bt('sp', 'تقسيم الخلية', 1)}${bt('hr', 'صف عناوين', 1)}${bt('td', 'حذف الجدول', 1)}</div>
   <h4>الحدود والألوان</h4><div class="st-pr"><label>الحدود</label><select class="st-sel" id="tbd"><option value="all">كل الحدود</option><option value="outer">إطار خارجي فقط</option><option value="h">أفقية فقط</option><option value="none">بدون حدود</option></select></div>
   <div class="st-pr"><label>السمك / اللون</label><select class="st-sel" id="tbw">${['0.5px', '1px', '1.5px', '2px', '3px'].map(w => `<option ${w === '1px' ? 'selected' : ''}>${w}</option>`).join('')}</select><input type="color" id="tbc" value="#222222" style="width:2.4rem;height:2rem"></div>
   <div class="st-pr"><label>خلفية الخلية</label><input type="color" id="tcb" value="#eeeeee" style="width:2.4rem;height:2rem"><button class="st-b" data-t="cbn">بدون</button></div>
   <div class="st-pr"><label>إخفاء حد الخلية</label>${[['t', 'أعلى'], ['b', 'أسفل'], ['r', 'يمين'], ['l', 'يسار']].map(([s, n]) => `<button class="st-b" data-t="s${s}">${n}</button>`).join('')}</div>`, p => {
    const run = c => ed.chain().focus()[c]().run(), bdApply = () => ed.chain().focus().setTableBorders($q('#tbd', p).value, $q('#tbw', p).value, $q('#tbc', p).value).run();
    if (inT) { const a = ed.getAttributes('table'); $q('#tbd', p).value = a.bd || 'all'; $q('#tbw', p).value = a.bw || '1px'; $q('#tbc', p).value = a.bc || '#222222'; }
    $q('#tbd', p).onchange = bdApply; $q('#tbw', p).onchange = bdApply; $q('#tbc', p).oninput = bdApply;
    $q('#tcb', p).oninput = e => ed.chain().focus().setCellBg(e.target.value).run();
    $$('[data-t]', p).forEach(b => b.onclick = () => {
      const t = b.dataset.t, M = { rb: 'addRowBefore', ra: 'addRowAfter', rd: 'deleteRow', cb: 'addColumnBefore', ca: 'addColumnAfter', cd: 'deleteColumn', mg: 'mergeCells', sp: 'splitCell', hr: 'toggleHeaderRow', td: 'deleteTable' };
      if (t === 'ins') { const r = Math.max(1, Math.min(30, +$q('#tr', p).value || 3)), c = Math.max(1, Math.min(12, +$q('#tc', p).value || 3)); ed.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: false }).run(); closePop(); }
      else if (M[t]) { run(M[t]); if (t === 'td') closePop(); }
      else if (t === 'cbn') ed.chain().focus().setCellBg(null).run();
      else if (t[0] === 's') ed.chain().focus().toggleCellSide(t[1]).run();
    });
  });
}

/* ---------- إعدادات الوثيقة وإدارة الخطوط ---------- */
function fontOpts(lang, cur) {
  const all = [...F.filter(f => f.lang === lang).map(f => f.n), ...[...UP].filter(([, u]) => u.lang === lang || u.lang === 'both').map(([n]) => n)];
  return all.map(n => `<option ${n === cur ? 'selected' : ''}>${h(n)}</option>`).join('');
}
function settingsDialog() {
  const s = ED.set;
  modal(`<h3>إعدادات الوثيقة</h3><div class="st-fg"><label>الاتجاه العام<select class="st-sel" id="sdr"><option value="rtl" ${s.dir === 'rtl' ? 'selected' : ''}>من اليمين إلى اليسار (عربي)</option><option value="ltr" ${s.dir === 'ltr' ? 'selected' : ''}>من اليسار إلى اليمين (فرنسي)</option></select></label>
   <label>حجم الخط الأساسي (نقطة)<input class="st-in" id="ssz" type="number" min="8" max="40" step="0.5" value="${s.size}"></label>
   <label>الخط العربي الافتراضي<select class="st-sel" id="sar">${fontOpts('ar', s.arFont)}</select></label><label>الخط الفرنسي الافتراضي<select class="st-sel" id="sfr">${fontOpts('fr', s.frFont)}</select></label></div>
   <p class="st-muted">يُطبَّق الخطان معاً: الحروف اللاتينية والأرقام بالخط الفرنسي والحروف العربية بالخط العربي داخل الفقرة نفسها.</p>
   <div class="st-pr"><label style="min-width:auto"><input type="checkbox" id="sdf"> اعتماد هذه الإعدادات لأعمالي الجديدة</label></div><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b prim" data-o>تطبيق</button></div>`, (m, close) => {
    $q('[data-x]', m).onclick = close;
    $q('[data-o]', m).onclick = async () => {
      Object.assign(s, { dir: $q('#sdr', m).value, size: +$q('#ssz', m).value || 14, arFont: $q('#sar', m).value, frFont: $q('#sfr', m).value });
      [s.arFont, s.frFont].forEach(useFont); if (ED.mode === 'free') ED.dz.applyVars(); else applyDocStyle(); touch();
      if ($q('#sdf', m).checked) { PR = { ...PR, dir: s.dir, size: s.size, arFont: s.arFont, frFont: s.frFont }; try { await api('/prefs', 'PUT', { prefs: PR }); } catch (e) { fail(e); } }
      close();
    };
  });
}
function fontManager() {
  const draw = m => {
    $q('#sfl', m).innerHTML = [...UP].map(([n, u]) => `<div class="st-fi"><span>${h(n)} <small>${u.fmt.toUpperCase()} · ${{ ar: 'عربي', fr: 'فرنسي', both: 'كلاهما' }[u.lang]}</small></span><button class="st-b dng" data-d="${h(n)}">حذف</button></div>`).join('') || '<p class="st-muted">لا توجد خطوط مرفوعة.</p>';
    $$('[data-d]', m).forEach(b => b.onclick = async () => { const n = b.dataset.d; if (!(await sure(`حذف الخط «${n}»؟ ستعود النصوص المستعملة له إلى خط احتياطي.`))) return; try { await api('/fonts/' + UP.get(n).id, 'DELETE'); UP.delete(n); draw(m); } catch (e) { fail(e); } });
  };
  modal(`<h3>إدارة الخطوط</h3><p class="st-muted">الخطوط المتاحة ${F.length} خطاً (عربية وفرنسية) تُحمَّل عند الاستعمال فقط. يمكنك رفع خطوطك الخاصة (WOFF, WOFF2, TTF, OTF — حتى 3 ميغابايت). ارفع فقط خطوطاً تملك ترخيص استعمالها.</p>
   <div class="st-fg"><label>ملف الخط<input class="st-in" type="file" id="sff" accept=".woff,.woff2,.ttf,.otf"></label><label>اسم الخط<input class="st-in" id="sfn"></label><label>اللغة<select class="st-sel" id="sfg"><option value="both">عربي وفرنسي</option><option value="ar">عربي</option><option value="fr">فرنسي</option></select></label></div>
   <p class="st-err" id="sfe"></p><div class="st-ft" style="justify-content:flex-start"><button class="st-b prim" id="sfu">رفع الخط</button></div><h3 style="margin-top:1rem">الخطوط المرفوعة</h3><div id="sfl"></div><div class="st-ft"><button class="st-b" data-x>إغلاق</button></div>`, (m, close) => {
    draw(m); $q('[data-x]', m).onclick = close;
    $q('#sff', m).onchange = e => { const f = e.target.files[0]; if (f && !$q('#sfn', m).value) $q('#sfn', m).value = f.name.replace(/\.[^.]+$/, ''); };
    $q('#sfu', m).onclick = async () => {
      const f = $q('#sff', m).files[0], err = $q('#sfe', m); err.textContent = '';
      if (!f) return void (err.textContent = 'اختر ملف خط'); const fmt = (f.name.split('.').pop() || '').toLowerCase(), name = $q('#sfn', m).value.trim();
      if (!name) return void (err.textContent = 'اكتب اسم الخط'); if (f.size > 3e6) return void (err.textContent = 'الملف أكبر من 3 ميغابايت'); if (FBN(name) || UP.has(name)) return void (err.textContent = 'اسم مستعمل، اختر اسماً آخر');
      try {
        const buf = new Uint8Array(await f.arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        const lang = $q('#sfg', m).value, r = await api('/fonts', 'POST', { name, fmt, lang, data: btoa(bin) });
        UP.set(name, { id: r.id, fmt, lang, loaded: false }); await loadUploaded(name); draw(m); $q('#sff', m).value = ''; $q('#sfn', m).value = ''; toast('تم رفع الخط', 'ok');
      } catch (e) { err.textContent = e.message; }
    };
  });
}

/* ---------- اللوحة الجانبية: رموز / تمارين / خصائص / صفحة ---------- */
let sideT = 0;
const drawSideSoon = () => { clearTimeout(sideT); sideT = setTimeout(() => ED && drawSide(), 160); };
function drawSide() {
  if (ED.mode === 'free') return drawSideFree();
  const T = [['sym', 'الرموز'], ['ex', 'التمارين'], ['pr', 'الخصائص'], ['pg', 'التصميم']]; if (ED.fb && ED.fb.selected()) T.push(['fb', ED.fb.selected().t === 'img' ? 'الصورة' : 'مربع النص']); else if (ED.tab === 'fb') ED.tab = 'sym';
  $q('#stmain').innerHTML = T.map(([k, n]) => `<button class="st-b ${ED.tab === k ? 'on' : ''}" data-st="${k}">${n}</button>`).join('');
  $$('[data-st]', $q('#stmain')).forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => { ED.tab = b.dataset.st; drawSide(); }; });
  const sym = ED.tab === 'sym'; $q('#sttabs').style.display = sym ? '' : 'none'; $q('#stpt').style.display = sym ? '' : 'none';
  if (sym) { drawPalTabs(); drawPal(); $q('#stpl').className = 'st-pal'; }
  else { $q('#stpl').className = 'st-sp'; if (ED.tab === 'fb') ED.fb.panel($q('#stpl')); else ({ ex: drawEx, pr: drawProps, pg: drawPageTab })[ED.tab](); if (ED.tab === 'pg') $q('#stpl').className = 'st-dsg'; }
}
function exIndexAtSel() { const ed = ED.ed, $f = ed.state.selection.$from; for (let d = $f.depth; d > 0; d--) if ($f.node(d).type.name === 'exercise') { let i = -1; ed.state.doc.forEach((n, off) => { if (n.type.name === 'exercise' && off <= $f.before(d)) i++; }); return i; } return -1; }
const EXLABELS = ['تمرين', 'نشاط', 'تطبيق', 'مسألة', 'وضعية إدماجية'];
function drawEx() {
  const core = window.StudioCore, L = core.exList(ED.ed), el = $q('#stpl');
  el.innerHTML = `<div class="st-pr"><button class="st-b prim" data-sa="add">＋ إضافة تمرين</button></div>` + (L.length ? L.map((x, i) => { const a = x.node.attrs, t = x.node.textContent.trim().slice(0, 46); return `<div class="st-exi" draggable="true" data-i="${i}"><span class="dh" title="اسحب لإعادة الترتيب">☰</span><span class="exn" data-sa="go"><b>${h(a.label)} ${h(a.num || i + 1)}</b><small>${h(t) || '—'}</small></span><span class="st-act"><button class="st-b ic" data-sa="up" title="أعلى">↑</button><button class="st-b ic" data-sa="dn" title="أسفل">↓</button><button class="st-b ic" data-sa="cp" title="نسخ">⧉</button><button class="st-b ic" data-sa="cf" title="خصائص التمرين">⚙</button><button class="st-b ic dng" data-sa="rm" title="حذف">✕</button></span></div>`; }).join('') : '<p class="st-muted">لا توجد تمارين بعد. التمرين عنصر مستقل بعنوان وترقيم تلقائيين، ويمكن نقله بين الأعمدة والصفحات بالسحب هنا.</p>');
  let drag = -1;
  el.onclick = e => {
    const b = e.target.closest('[data-sa]'); if (!b) return; const it = b.closest('.st-exi'), i = it ? +it.dataset.i : -1, a = b.dataset.sa;
    if (a === 'add') core.addExercise(ED.ed, L.length ? L.length - 1 : null);
    else if (a === 'go') core.gotoExercise(ED.ed, i); else if (a === 'up') core.moveExercise(ED.ed, i, i - 1); else if (a === 'dn') core.moveExercise(ED.ed, i, i + 1);
    else if (a === 'cp') core.copyExercise(ED.ed, i); else if (a === 'rm') { sure('حذف هذا التمرين بمحتواه؟').then(ok => { if (ok) core.deleteExercise(ED.ed, i); drawEx(); }); return; }
    else if (a === 'cf') return exCfg(b, i);
    drawEx();
  };
  el.ondragstart = e => { const it = e.target.closest('.st-exi'); if (it) { drag = +it.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(drag)); } };
  el.ondragover = e => { if (e.target.closest('.st-exi')) e.preventDefault(); };
  el.ondrop = e => { const it = e.target.closest('.st-exi'); if (!it || drag < 0) return; e.preventDefault(); core.moveExercise(ED.ed, drag, +it.dataset.i); drag = -1; drawEx(); };
}
function exCfg(anchor, i) {
  const core = window.StudioCore, a = core.exList(ED.ed)[i].node.attrs, std = EXLABELS.includes(a.label);
  pop(anchor, `<h4>خصائص التمرين</h4><div class="st-pr"><label>التسمية</label><select class="st-sel" id="exl">${EXLABELS.map(l => `<option ${l === a.label ? 'selected' : ''}>${l}</option>`).join('')}<option value="__c" ${std ? '' : 'selected'}>اسم مخصص…</option></select></div><div class="st-pr" id="exlc" style="display:${std ? 'none' : ''}"><label>الاسم</label><input class="st-in" id="exlt" value="${h(std ? '' : a.label)}"></div>
   <div class="st-pr"><label>إظهار العنوان</label><input type="checkbox" id="exs" ${a.showTitle ? 'checked' : ''}></div><div class="st-pr"><label>الرقم يدوياً</label><input class="st-in" id="exn" style="width:6rem" placeholder="تلقائي" value="${h(a.num)}"></div>
   <div class="st-pr"><label>النجوم (الصعوبة)</label><select class="st-sel" id="exst">${[0, 1, 2, 3, 4, 5].map(n => `<option value="${n}" ${a.stars === n ? 'selected' : ''}>${n ? '★'.repeat(n) : 'بدون'}</option>`).join('')}</select></div><div class="st-ft"><button class="st-b" id="exfx" title="إطار/لون/خط فاصل/تنقيط لهذا التمرين فقط">تنسيق عرض التمرين…</button><button class="st-b prim" id="exok">تطبيق</button></div>`, p => {
    $q('#exfx', p).onclick = () => { closePop(); exFxDialog(i); };
    $q('#exl', p).onchange = e => { $q('#exlc', p).style.display = e.target.value === '__c' ? '' : 'none'; };
    $q('#exok', p).onclick = () => { const sel = $q('#exl', p).value, label = sel === '__c' ? ($q('#exlt', p).value.trim() || 'تمرين') : sel; core.updateExercise(ED.ed, i, { label, showTitle: $q('#exs', p).checked, num: $q('#exn', p).value.trim(), stars: +$q('#exst', p).value }); closePop(); drawEx(); };
  });
}
/* خصائص العنصر المحدد: صورة / شكل / مربع نص */
function selTarget() {
  const ed = ED.ed, sel = ed.state.selection;
  if (sel.node && ['image', 'figure', 'textBox'].includes(sel.node.type.name)) return { node: sel.node, pos: sel.from };
  for (let d = sel.$from.depth; d > 0; d--) if (sel.$from.node(d).type.name === 'textBox') return { node: sel.$from.node(d), pos: sel.$from.before(d) };
  return null;
}
function setAttrs(at) {
  const t = selTarget(); if (!t) return; const tr = ED.ed.state.tr.setNodeMarkup(t.pos, undefined, { ...t.node.attrs, ...at });
  if (t.node.type.name !== 'textBox') tr.setSelection(window.StudioCore.NodeSelection.create(tr.doc, t.pos));   // يبقى العنصر محدداً أثناء تعديل خصائصه
  ED.ed.view.dispatch(tr);
}
function drawProps() {
  const el = $q('#stpl'), t = selTarget();
  ED.propKey = t ? t.node.type.name + '@' + t.pos : '';
  if (!t) { el.innerHTML = '<p class="st-muted">حدّد صورة أو شكلاً هندسياً أو مربع نص لتعديل خصائصه (الحجم، التدوير، الألوان، الالتفاف…).</p>'; return; }
  const a = t.node.attrs, ty = t.node.type.name, num = (id, label, v, min, max, step) => `<div class="st-pr"><label>${label}</label><input class="st-in" id="${id}" type="number" value="${v}" min="${min}" max="${max}" step="${step || 1}" style="width:5.5rem"></div>`;
  let body = '';
  if (ty === 'image') body = `<h4>الصورة</h4>${num('pw', 'العرض (px)', Math.round(a.w), 20, 1600)}${num('prt', 'التدوير (°)', a.rot, -180, 180)}${num('pop', 'الشفافية %', Math.round(a.op * 100), 5, 100)}<div class="st-pr"><label>التفاف النص</label><select class="st-sel" id="pwr">${[['inline', 'داخل السطر'], ['left', 'عائمة يساراً'], ['right', 'عائمة يميناً']].map(([v, n]) => `<option value="${v}" ${a.wrap === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div><h4>القص (% من كل جهة)</h4><div class="st-pr">${['أعلى', 'يمين', 'أسفل', 'يسار'].map((n, i) => `<label style="min-width:auto">${n}<input class="st-in" data-cr="${i}" type="number" min="0" max="80" value="${a.crop[i]}" style="width:3.8rem"></label>`).join('')}</div><div class="st-pr"><button class="st-b" id="prp">استبدال الصورة</button></div>`;
  else if (ty === 'figure') body = `<h4>الشكل الهندسي</h4>${num('pw', 'العرض (px)', Math.round(a.w), 40, 1200)}<div class="st-pr"><button class="st-b prim" id="pfe">تعديل الرسم</button></div><p class="st-muted">يمكنك أيضاً النقر المزدوج على الشكل.</p>`;
  else body = `<h4>مربع النص</h4><div class="st-pr"><label>العرض</label><select class="st-sel" id="tw">${['100%', '75%', '60%', '50%', '40%', '33%', '25%'].map(w => `<option ${a.w === w ? 'selected' : ''}>${w}</option>`).join('')}</select></div><div class="st-pr"><label>الموضع</label><select class="st-sel" id="tfl">${[['none', 'كتلة كاملة'], ['center', 'وسط'], ['left', 'عائم يساراً'], ['right', 'عائم يميناً']].map(([v, n]) => `<option value="${v}" ${a.fl === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div><div class="st-pr"><label>الخلفية</label><input type="color" id="tbg" value="${a.bg === 'transparent' ? '#ffffff' : a.bg}"><label style="min-width:auto">الحدود</label><input type="color" id="tbc2" value="${a.bc}"></div>${num('tbw', 'سمك الحدود', a.bw, 0, 8, 0.5)}${num('trd', 'استدارة الزوايا', a.rad, 0, 40)}${num('tpd', 'الحشو الداخلي', a.pad, 0, 40)}${num('trt', 'التدوير (°)', a.rot, -45, 45)}`;
  body += `<div class="st-pr"><button class="st-b dng" id="pdel">حذف العنصر</button></div>`;
  el.innerHTML = body;
  const on = (id, f) => { const e = $q('#' + id, el); if (e) e.oninput = e.onchange = () => f(e.value); };
  on('pw', v => setAttrs({ w: Math.max(20, +v || 200) })); on('prt', v => setAttrs({ rot: +v || 0 })); on('pop', v => setAttrs({ op: Math.min(1, Math.max(.05, (+v || 100) / 100)) })); on('pwr', v => setAttrs({ wrap: v }));
  $$('[data-cr]', el).forEach(i => i.oninput = () => { const c = [...a.crop]; $$('[data-cr]', el).forEach(x => { c[+x.dataset.cr] = Math.max(0, Math.min(80, +x.value || 0)); }); setAttrs({ crop: c }); });
  on('tw', v => setAttrs({ w: v })); on('tfl', v => setAttrs({ fl: v })); on('tbg', v => setAttrs({ bg: v })); on('tbc2', v => setAttrs({ bc: v })); on('tbw', v => setAttrs({ bw: +v || 0 })); on('trd', v => setAttrs({ rad: +v || 0 })); on('tpd', v => setAttrs({ pad: +v || 0 })); on('trt', v => setAttrs({ rot: +v || 0 }));
  const pe = $q('#pfe', el); if (pe) pe.onclick = () => editFigure(t.pos);
  const pr = $q('#prp', el); if (pr) pr.onclick = () => pickImage(true);
  $q('#pdel', el).onclick = () => { const x = selTarget(); if (x) { ED.ed.view.dispatch(ED.ed.state.tr.delete(x.pos, x.pos + x.node.nodeSize)); ED.ed.view.focus(); } };
}
/* الصور */
function pickFloatImage() {   // صورة من الجهاز لمربع نص أو كعنصر حر؛ تُحفظ بجودتها (حتى 2000px) دون ضغط إضافي
  return new Promise(res => {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml';
    f.oncancel = () => res(null);
    f.onchange = async () => {
      const file = f.files[0]; if (!file) return res(null);
      try { const src = await window.StudioHeader.readImage(file, 2000), im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('ملف الصورة غير صالح')); im.src = src; }); res({ src, ar: (im.naturalWidth || 1) / (im.naturalHeight || 1) }); }
      catch (e) { toast(e.message, 'er', 5000); res(null); }
    };
    f.click();
  });
}
function pickImage(replace) {
  const f = document.createElement('input'); f.type = 'file'; f.accept = '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml';
  f.onchange = async () => {
    const file = f.files[0]; if (!file) return;
    try {
      const src = await window.StudioHeader.readImage(file, 1600), im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('ملف الصورة غير صالح')); im.src = src; });
      const ar = (im.naturalWidth || im.width || 1) / (im.naturalHeight || im.height || 1), t = selTarget();
      if (replace && t && t.node.type.name === 'image') setAttrs({ src, ar }); else ED.ed.chain().focus().insertContent({ type: 'image', attrs: { src, ar, w: Math.min(320, im.naturalWidth || 320) } }).run();
    } catch (e) { toast(e.message, 'er', 5000); }
  };
  f.click();
}
function editVT(pos) {
  if (!window.StudioVT) return toast('محرر الجداول غير متاح', 'er');
  const ed = pos != null ? ED.ed : (ED.mode === 'free' ? (ED.dz.selectedTextEditor() || (() => { const it = ED.dz.addText({ type: 'doc', content: [{ type: 'paragraph' }] }); return ED.dz.runtime.get(it.id).ed; })()) : ED.ed), node = pos != null ? ed.state.doc.nodeAt(pos) : null;
  window.StudioVT.edit(node && node.type.name === 'varTable' ? node.attrs.model : '', model => {
    if (node && ed.state.doc.nodeAt(pos) && ed.state.doc.nodeAt(pos).type.name === 'varTable') ed.view.dispatch(ed.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, model }));
    else ed.chain().focus().insertContent({ type: 'varTable', attrs: { model } }).run();
  });
}
function editFigure(pos) {
  if (!window.StudioGeo) return toast('محرر الرسم الهندسي غير متاح', 'er');
  const ed = ED.ed, node = pos != null ? ed.state.doc.nodeAt(pos) : null;
  window.StudioGeo.edit(node && node.type.name === 'figure' ? node.attrs.scene : '', (scene, w) => {
    if (pos != null && ed.state.doc.nodeAt(pos) && ed.state.doc.nodeAt(pos).type.name === 'figure') ed.view.dispatch(ed.state.tr.setNodeMarkup(pos, undefined, { scene, w: w || node.attrs.w }));
    else ed.chain().focus().insertContent({ type: 'figure', attrs: { scene, w: w || 260 } }).run();
  });
}
/* ===================== لوحة التصميم (الصفحة + القوالب + الأعمدة + التمارين + الحدود + الخطوط والألوان + PDF) ===================== */
const LYT = () => window.StudioLayout;
const getPath = (o, p) => p.split('.').reduce((c, k) => (c == null ? undefined : c[k]), o);
function setPath(o, p, v) { const ks = p.split('.'); let c = o; ks.slice(0, -1).forEach(k => { if (c[k] == null || typeof c[k] !== 'object') c[k] = {}; c = c[k]; }); c[ks[ks.length - 1]] = v; }
function normAll() { const PG = window.StudioPages, L = LYT(); ED.set.page = PG.normPage(ED.set.page); ED.set.theme = L.normTheme(ED.set.theme); ED.set.ex = L.normEx(ED.set.ex); }
const LV = { tok: 0, tok2: 0, tm: 0, prev: null };   // المعاينة المباشرة؛ prev = قالب قيد المعاينة قبل اعتماده

/* التصميم الفعلي للمعاينة: الإعدادات الحالية، أو الإعدادات مع قالب لم يُعتمد بعد */
function currentDesign(prevId) {
  const L = LYT(), PG = window.StudioPages, b = { page: JSON.parse(JSON.stringify(ED.set.page)), theme: JSON.parse(JSON.stringify(ED.set.theme || {})), ex: ED.set.ex };
  const tid = prevId === undefined ? LV.prev : prevId;
  if (tid) L.applyTemplate(b, tid, ED.set.dir);
  b.page = PG.normPage(b.page); b.theme = L.normTheme(b.theme); b.ex = L.normEx(b.ex); return b;
}
const varsFor = d => ({ ...docVars(), ...LYT().layoutVars({ theme: d.theme, ex: d.ex }) });
function liveSoon(ms) { clearTimeout(LV.tm); LV.tm = setTimeout(refreshLive, ms == null ? 170 : ms); }
async function refreshLive(boxSel, prevId, maxH) {
  const sel = typeof boxSel === 'string' ? boxSel : '#lvb', box = $q(sel); if (!box || !ED || ED.mode === 'free') return; const tok = sel === '#lvb' ? ++LV.tok : ++LV.tok2;
  try {
    const PG = window.StudioPages, d = currentDesign(sel === '#lvb' ? undefined : prevId), pm = $q('#stmt .ProseMirror'); if (!pm) return;
    [ED.set.arFont, ED.set.frFont].forEach(useFont); await document.fonts.ready;
    const header = ED.header && d.page.hdr !== 'none' ? window.StudioHeader.renderHeader(ED.header, { kind: ED.kind, title: ED.title, meta: ED.meta }) : '';
    const r = await PG.paginate({ dom: pm, set: d.page, header, dir: ED.set.dir, vars: varsFor(d), theme: d.theme, keepEx: d.ex.keep !== false, maxPages: 1, boxes: ED.fb ? ED.fb.boxes() : [] });
    if (tok !== (sel === '#lvb' ? LV.tok : LV.tok2) || !$q(sel)) return;
    const pg = r.pages[0]; box.innerHTML = ''; box.appendChild(pg);
    const k = Math.min(1, (box.clientWidth - 14) / (r.W * PG.MM), (maxH || 280) / (r.H * PG.MM)); pg.style.zoom = k;
    const t = sel === '#lvb' && $q('#lvt'); if (t) t.textContent = 'المعاينة المباشرة — الصفحة 1' + (r.truncated ? ' (من عدة صفحات)' : '');
  } catch (e) { if (box) box.textContent = 'تعذّرت المعاينة: ' + (e.message || ''); }
}

function drawPageTab() {
  const L = LYT(), PG = window.StudioPages, el = $q('#stpl'), S = ED.set, p = S.page, th = S.theme, ex = S.ex, ls = p.orient === 'landscape', dir = S.dir;
  ED.open = ED.open || new Set(['page']);
  el.className = 'st-dsg';
  const sec = (id, title, body) => `<details class="st-sec" data-s="${id}" ${ED.open.has(id) ? 'open' : ''}><summary>${title}</summary><div class="st-sb">${body}</div></details>`;
  const nv = v => (v == null ? '' : v);
  const fN = (k, label, v, min, max, step, ph) => `<label class="st-pgl">${label}<input class="st-in" type="number" data-k="${k}" value="${nv(v)}" min="${min}" max="${max}" step="${step || 1}"${ph != null ? ` placeholder="${h(ph)}" data-null="1"` : ''}></label>`;
  const fC = (k, label, v, reset) => `<div class="st-pgl"><span>${label}${reset ? ` <button class="st-rs" data-reset="${k}" title="العودة للافتراضي">↺</button>` : ''}</span><input type="color" data-k="${k}" value="${v}"></div>`;
  const fK = (k, label, v, rd) => `<label class="st-pgl ck"><input type="checkbox" data-k="${k}" ${v ? 'checked' : ''}${rd ? ' data-rd="1"' : ''}> ${label}</label>`;
  const fS = (k, label, opts, cur, rd) => `<label class="st-pgl">${label}<select class="st-sel" data-k="${k}"${rd ? ' data-rd="1"' : ''}>${opts.map(([v, t]) => `<option value="${h(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${h(t)}</option>`).join('')}</select></label>`;
  const SIZES = [['A4', 'A4'], ['A3', 'A3'], ['A5', 'A5'], ['Letter', 'Letter'], ['custom', 'مخصص']];
  const d = currentDesign(), prevName = LV.prev ? (L.PAGE_TPL.find(t => t.id === LV.prev) || {}).name : '';

  const live = '';   // المعاينة المباشرة أُزيلت من اللوحة؛ المعاينة الكاملة من زر «معاينة الصفحات» والقوالب من نافذة «تصاميم الصفحات»


  const page = `<div class="st-pgg">${fS('page.size', 'الحجم', SIZES, p.size, 1)}${fS('page.orient', 'الاتجاه', [['portrait', 'عمودي'], ['landscape', 'أفقي']], p.orient, 1)}${p.size === 'custom' ? fN('page.w', 'العرض mm', p.w, 60, 1000) + fN('page.h', 'الارتفاع mm', p.h, 60, 1500) : ''}${fS('page.hdr', 'الترويسة', [['first', 'الصفحة الأولى'], ['all', 'كل الصفحات'], ['none', 'بدون']], p.hdr)}</div>
    <h5>ترقيم الصفحات والتذييل</h5><div class="st-pgg">${fK('page.num.on', 'ترقيم الصفحات', p.num.on)}${fS('page.num.pos', 'موضع الرقم', [['center', 'وسط'], ['left', 'يسار'], ['right', 'يمين']], p.num.pos)}${fS('page.num.fmt', 'الصيغة', [['n', '1'], ['np', 'صفحة 1'], ['nN', '1 / 5'], ['npN', 'صفحة 1 من 5']], p.num.fmt)}</div>
    <label class="st-pgl" style="margin-top:.4rem">نص التذييل<input class="st-in" data-k="page.footer" value="${h(p.footer)}" placeholder="مثال: الأستاذ … — بالتوفيق"></label>
    <div class="st-pr" style="margin-top:.5rem"><button class="st-b prim" data-act="hdr">تعديل الترويسة</button><button class="st-b" data-act="meta">بيانات العمل</button></div>`;

  const cols = `<div class="st-pgg">${fS('page.cols', 'عدد الأعمدة', [1, 2, 3].filter(k => k <= (ls ? 3 : 2)).map(k => [k, k]), p.cols)}${fN('page.gap', 'المسافة بينها mm', p.gap, 0, 40, 0.5)}${fK('page.rule', 'خط فاصل بين الأعمدة', p.rule)}${fK('ex.keep', 'لا تقسّم التمرين بين عمودين إن اتسع في عمود', ex.keep)}</div>
    <p class="st-muted" style="margin:.4rem 0 0">التوزيع عمودي: يمتلئ العمود الأول بالتمارين بترتيبها قبل الانتقال إلى الثاني. التمرين الأطول من عمود كامل يُقسَّم عند حدود فقراته.</p>`;

  // الحدود: لكل جهة تفعيل + سمك + بعد عن حافة الورقة؛ والهوامش مستقلة عنها
  const need = L.minMargins(p.border), bad = L.SIDES.filter(k => p.border.on && p.border[k].on && p.m[k] < need[k]);
  const sideRows = L.SIDES.map(k => `<b>${L.SIDE_NAME[k]}</b><input type="checkbox" data-k="page.border.${k}.on" ${p.border[k].on ? 'checked' : ''} title="إظهار حد هذه الجهة"><input class="st-in" type="number" data-k="page.border.${k}.w" value="${p.border[k].w}" min="0" max="12" step="0.5" title="السمك px"><input class="st-in" type="number" data-k="page.border.${k}.off" value="${p.border[k].off}" min="0" max="80" step="0.5" title="البعد عن حافة الورقة mm">`).join('');
  const bord = `<h5>الهوامش (mm) — مساحة المحتوى</h5><div class="st-pgg">${fN('page.m.t', 'أعلى', p.m.t, 0, 80, 0.5)}${fN('page.m.b', 'أسفل', p.m.b, 0, 80, 0.5)}${fN('page.m.r', 'يمين', p.m.r, 0, 80, 0.5)}${fN('page.m.l', 'يسار', p.m.l, 0, 80, 0.5)}</div>
    <h5>حدود الصفحة</h5><div class="st-pgg">${fK('page.border.on', 'إظهار حدود الصفحة', p.border.on, 1)}${fS('page.border.style', 'النوع', L.BORDER_STYLES, p.border.style)}${fC('page.border.color', 'اللون', p.border.color)}${fN('page.border.radius', 'استدارة الزوايا mm', p.border.radius, 0, 40, 0.5)}</div>
    <h5>لكل الجهات دفعة واحدة</h5><div class="st-pgg"><label class="st-pgl">السمك px<input class="st-in" type="number" data-all="w" min="0" max="12" step="0.5" placeholder="تطبيق"></label><label class="st-pgl">البعد عن الحافة mm<input class="st-in" type="number" data-all="off" min="0" max="80" step="0.5" placeholder="تطبيق"></label></div>
    <h5>كل جهة بمفردها</h5><div class="st-sidr"><span></span><span class="st-muted">إظهار</span><span class="st-muted">السمك px</span><span class="st-muted">البعد mm</span>${sideRows}</div>
    ${bad.length ? `<div class="st-warn">الحد قريب جداً من المحتوى في: ${bad.map(k => L.SIDE_NAME[k]).join('، ')}. <button class="st-b" data-act="fitm">ضبط الهوامش تلقائياً</button></div>` : ''}
    <p class="st-muted" style="margin:.3rem 0 0">النوع «مزدوجة» يحتاج سمكاً ٣px فأكثر ليظهر الخطان. تُطبَّق هذه الإعدادات نفسها عند التصدير.</p>`;

  const fonts = `<div class="st-pgg"><label class="st-pgl">الخط العربي<select class="st-sel" data-k="arFont">${fontOpts('ar', S.arFont)}</select></label><label class="st-pgl">الخط الفرنسي<select class="st-sel" data-k="frFont">${fontOpts('fr', S.frFont)}</select></label>${fN('size', 'حجم الخط pt', S.size, 8, 40, 0.5)}${fS('theme.decor', 'الزخرفة', L.DECORS, th.decor)}${fC('theme.accent', 'اللون الأساسي', th.accent)}${fC('theme.ink', 'لون النص', th.ink)}${fC('theme.paper', 'لون الورقة', th.paper)}</div>
    <p class="st-muted" style="margin:.4rem 0 0">اللون الأساسي يتبعه الزخرفة وعناوين التمارين الملوّنة. لون الورقة الأبيض هو الأنسب للطباعة.</p>`;

  const exs = `<div class="st-pgg">${fN('ex.gap', 'المسافة بين التمارين mm', ex.gap, 0, 40, 0.5, 'تلقائي')}</div>
    <h5>خط فاصل أسفل كل تمرين</h5><div class="st-pgg">${fK('ex.sep.on', 'تفعيل الخط', ex.sep.on, 1)}${ex.sep.on ? fS('ex.sep.style', 'النمط', L.SEP_STYLES, ex.sep.style) + fC('ex.sep.color', 'اللون', ex.sep.color) + fN('ex.sep.w', 'السمك px', ex.sep.w, 0.25, 6, 0.25) + fN('ex.sep.m', 'المسافة فوقه mm', ex.sep.m, 0, 20, 0.5) : ''}</div>
    <h5>تنقيط فقرات التمرين</h5><div class="st-pgg">${fK('ex.bul.on', 'تفعيل التنقيط', ex.bul.on, 1)}${ex.bul.on ? fS('ex.bul.ch', 'الرمز', L.BULLETS.map(c => [c, c]), ex.bul.ch) + fC('ex.bul.color', 'لونه', ex.bul.color || th.ink, 1) : ''}</div>
    <p class="st-muted" style="margin:.4rem 0 0">الخط والتنقيط اختياريان ويمكن إيقافهما نهائياً. لتجاوز الإعداد لتمرين واحد: تبويب «التمارين» ← ⚙ ← «تنسيق عرض التمرين».</p>`;

  const frames = `<div class="st-exg">${L.EX_STYLES.map(s => `<button class="st-exc ${ex.style === s.id ? 'on' : ''}" data-act="exs:${s.id}">${L.exDemo({ style: s.id }, th)}<small>${h(s.name)}</small></button>`).join('')}</div>
    <div class="st-pgg" style="margin-top:.5rem">${fK('ex.frame', 'إطار التمرين مفعّل', ex.frame, 1)}</div>
    ${ex.frame ? `<h5>تخصيص الإطار (اتركه فارغاً للقيمة الافتراضية للتصميم)</h5><div class="st-pgg">${fC('ex.bc', 'لون الإطار', ex.bc && ex.bc !== 'transparent' ? ex.bc : L.presetHex(ex.style, 'bc', th), 1)}${fC('ex.bg', 'لون الخلفية', ex.bg && ex.bg !== 'transparent' ? ex.bg : L.presetHex(ex.style, 'bg', th), 1)}${fN('ex.bw', 'سمك الإطار px', ex.bw, 0, 8, 0.5, 'تلقائي')}${fN('ex.r', 'نصف قطر الزوايا mm', ex.r, 0, 20, 0.5, 'تلقائي')}${fN('ex.pad', 'المسافة الداخلية mm', ex.pad, 0, 20, 0.5, 'تلقائي')}${fN('ex.gap', 'المسافة الخارجية mm', ex.gap, 0, 40, 0.5, 'تلقائي')}</div>` : ''}
    <div class="st-pr" style="margin-top:.5rem"><button class="st-b" data-act="clearfx">إزالة التخصيصات الفردية من كل التمارين</button></div>
    <p class="st-muted" style="margin:.3rem 0 0">تصميم التمرين مستقل عن تصميم الصفحة: يمكنك مثلاً صفحة بيضاء مع تمارين داخل إطارات ملوّنة.</p>`;

  const pdf = S.pdf || {};
  const pdfs = `<div class="st-pgg">${fS('pdf.size', 'حجم الورق', [['', 'كما في الوثيقة'], ['A4', 'A4'], ['A5', 'A5'], ['A3', 'A3'], ['Letter', 'Letter']], pdf.size || '')}${fS('pdf.orient', 'الاتجاه', [['', 'كما في الوثيقة'], ['portrait', 'عمودي'], ['landscape', 'أفقي']], pdf.orient || '')}${fN('pdf.margin', 'هوامش موحّدة mm', pdf.margin === '' ? null : pdf.margin, 0, 60, 0.5, 'كما في الوثيقة')}${fK('pdf.bw', 'أبيض وأسود (توفير الحبر)', pdf.bw)}</div>
    <div class="st-pr" style="margin-top:.5rem"><button class="st-b prim" data-act="export">تصدير…</button></div>
    <p class="st-muted" style="margin:.3rem 0 0">ملف PDF متجه حقيقي: النص قابل للتحديد والنسخ، والخطوط مضمَّنة، والإطارات والزخارف والمعادلات متجهة، بلا أي صورة للصفحة. يُنشأ من نفس صفحات المعاينة عبر «حفظ كـ PDF» في نافذة الطباعة.</p>`;

  el.innerHTML = live +
    sec('page', '📄 إعدادات الصفحة', page) + sec('cols', '▥ إعدادات الأعمدة', cols) +
    sec('bord', '🔲 الحدود والهوامش', bord) + sec('font', '🅰 الخطوط والألوان', fonts) + sec('exs', '📝 إعدادات التمارين', exs) +
    sec('frm', '🗂 تصاميم إطارات التمارين', frames) + sec('pdf', '⬇ إعدادات تصدير PDF', pdfs);

  // فتح/طي الأقسام يُحفظ أثناء الجلسة
  $$('details.st-sec', el).forEach(dt => { dt.ontoggle = () => { dt.open ? ED.open.add(dt.dataset.s) : ED.open.delete(dt.dataset.s); }; });
  const after = (k, redraw) => {
    normAll(); applyDocStyle(); if (/^(page|dir|size)/.test(k)) drawHeaderView();
    if (k === 'arFont' || k === 'frFont') { [ED.set.arFont, ED.set.frFont].forEach(useFont); liveSoon(900); }
    touch(); if (redraw) drawPageTab(); else liveSoon();
  };
  const onEv = e => {
    const t = e.target, k = t.dataset && t.dataset.k; if (!k) return;
    const isChoice = t.tagName === 'SELECT' || t.type === 'checkbox';
    if (isChoice && e.type === 'input') return;            // القوائم والمربعات تُعالَج عند change فقط
    if (!isChoice && e.type === 'change' && t.type !== 'color') return;   // الحقول النصية/الرقمية تُعالَج أثناء الكتابة
    let v;
    if (t.type === 'checkbox') v = t.checked;
    else if (t.type === 'number') { if (t.value === '') { if (!t.dataset.null) return; v = null; } else { v = +t.value; if (!isFinite(v)) return; } }
    else v = t.value;
    if (k === 'page.num.pos' || k === 'page.num.fmt' || k === 'page.hdr' || k === 'page.orient' || k === 'page.size' || k === 'page.cols' || k === 'pdf.size' || k === 'pdf.orient') v = String(v).trim();
    if (k === 'page.cols') v = +v;
    if (k === 'pdf.margin' && v == null) v = '';
    if (k === 'page.border.on' && v && !L.borderVisible({ ...ED.set.page.border, on: true })) { const b = ED.set.page.border; L.SIDES.forEach(s => { if (!(b[s].w > 0)) b[s].w = 1; b[s].on = true; }); }
    if (k === 'page.size' && v === 'custom' && !(+ED.set.page.w > 0)) { setPath(ED.set, 'page.w', 210); setPath(ED.set, 'page.h', 297); }
    setPath(ED.set, k, v); LV.prev = LV.prev && /^(page|theme)\./.test(k) ? null : LV.prev;
    after(k, !!t.dataset.rd || k === 'page.border.on');
  };
  el.oninput = onEv; el.onchange = onEv;
  el.onclick = async e => {
    const rs = e.target.closest('[data-reset]'); if (rs) { setPath(ED.set, rs.dataset.reset, null); after(rs.dataset.reset, true); return; }
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a.startsWith('tpl:')) { LV.prev = a.slice(4); drawPageTab(); return; }
    if (a === 'tpl-no') { LV.prev = null; drawPageTab(); return; }
    if (a === 'tpl-ok') { L.applyTemplate(ED.set, LV.prev, ED.set.dir); LV.prev = null; after('page.tpl', true); return; }
    if (a.startsWith('exs:')) { ED.set.ex = { ...ED.set.ex, style: a.slice(4), bc: null, bg: null, bw: null, r: null, pad: null, frame: true }; after('ex.style', true); return; }
    if (a === 'fitm') { const n = L.minMargins(ED.set.page.border), m = ED.set.page.m; L.SIDES.forEach(s => { m[s] = Math.max(m[s], n[s]); }); after('page.m', true); return; }
    if (a === 'clearfx') { sure('إزالة تنسيق العرض الخاص من كل التمارين وإرجاعها لإعدادات الوثيقة؟').then(ok => { if (!ok) return; const ed = ED.ed, core = window.StudioCore; core.exList(ed).forEach((x, i) => { if (x.node.attrs.fx) core.updateExercise(ed, i, { fx: '' }); }); touch(); liveSoon(); toast('أُزيلت التخصيصات الفردية', 'ok', 1800); }); return; }
    if (a === 'full') return openPreview();
    if (a === 'export') return exportDialog();
    if (a === 'hdr') return headerDialog();
    if (a === 'meta') return metaDialog();
  };
  // «لكل الجهات»: يطبّق القيمة على الجهات الأربع
  $$('[data-all]', el).forEach(i => { i.oninput = () => { if (i.value === '') return; const v = +i.value; if (!isFinite(v)) return; L.SIDES.forEach(s => setPath(ED.set, `page.border.${s}.${i.dataset.all}`, v)); after('page.border', false); $$(`[data-k$=".${i.dataset.all}"]`, el).forEach(x => { if (/^page\.border\.[trbl]\./.test(x.dataset.k)) x.value = v; }); }; i.onchange = null; });
}

/* نافذة «تصاميم الصفحات»: بطاقات مصغّرة + معاينة حيّة على صفحتك؛ الاختيار يطبّق التصميم ويغلق النافذة.
   لا تغيّر أي إعداد آخر (التمارين/الأعمدة/الحدود/الهوامش تبقى كما هي عدا ما يحدده القالب نفسه كما كان). */
function tplModal() {
  if ($q('.st-tpm')) return;
  const L = LYT(), cur = ED.set.page.tpl || 'classic', dir = ED.set.dir; let sel = cur;
  const ov = document.createElement('div'); ov.className = 'st-tpm st-wrap'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'تصاميم الصفحات');
  ov.innerHTML = `<div class="st-tpd"><div class="st-tph"><b>تصاميم الصفحات</b><span class="st-muted">انقر بطاقة لمعاينتها على صفحتك، ثم «تطبيق» (أو انقر مرتين)</span><button class="st-b ic" data-tx="close" title="إغلاق دون تغيير" aria-label="إغلاق">✕</button></div>
   <div class="st-tpb"><div class="st-tpgrid">${L.PAGE_TPL.map(t => `<button class="st-tpc ${t.id === cur ? 'on' : ''}" data-tid="${t.id}" title="${h(t.desc)}"><span>${L.miniPage(t, dir)}</span><small><b>${h(t.name)}</b>${t.id === cur ? '<em>✓ الحالي</em>' : ''}</small></button>`).join('')}</div>
   <div class="st-tpv"><div class="st-lvh"><span id="tpn"></span></div><div class="st-lvb" id="tpvb"></div><p class="st-muted" id="tpd" style="margin:.4rem 0 0"></p></div></div>
   <div class="st-ft st-tpf"><button class="st-b" data-tx="close">إغلاق بدون تغيير</button><button class="st-b prim" data-tx="ok" id="tpok">تطبيق</button></div></div>`;
  document.body.appendChild(ov);
  const kd = e => { if (e.key === 'Escape' && !document.querySelector('.st-mod')) close(); };
  const close = () => { ov.remove(); document.removeEventListener('keydown', kd); LV.tok2++; };
  document.addEventListener('keydown', kd);
  const show = id => {
    sel = id; const t = L.PAGE_TPL.find(x => x.id === id);
    $$('.st-tpc', ov).forEach(c => c.classList.toggle('pv', c.dataset.tid === id));
    $q('#tpn', ov).textContent = 'معاينة: ' + t.name + (id === cur ? ' (الحالي)' : ''); $q('#tpd', ov).textContent = t.desc;
    $q('#tpok', ov).textContent = id === cur ? 'إبقاء التصميم الحالي' : 'تطبيق';
    refreshLive('#tpvb', id, 360);
  };
  const apply = id => { close(); if (id !== cur) { L.applyTemplate(ED.set, id, ED.set.dir); normAll(); applyDocStyle(); drawHeaderView(); touch(); } if (ED.tab === 'pg') drawPageTab(); liveSoon(0); };
  ov.onclick = e => {
    if (e.target === ov || e.target.closest('[data-tx=close]')) return close();
    if (e.target.closest('[data-tx=ok]')) return apply(sel);
    const c = e.target.closest('[data-tid]'); if (c) show(c.dataset.tid);
  };
  ov.ondblclick = e => { const c = e.target.closest('[data-tid]'); if (c) apply(c.dataset.tid); };
  show(cur); const f = $q('.st-tpc.on', ov) || $q('.st-tpc', ov); if (f) f.focus();
}

/* تنسيق عرض تمرين واحد (تجاوزات اختيارية فوق إعدادات الوثيقة) — تُخزَّن في خاصية fx للتمرين */
function exFxDialog(i) {
  const L = LYT(), core = window.StudioCore, node = core.exList(ED.ed)[i].node, fx = L.fxParse(node.attrs.fx), th = ED.set.theme, g = ED.set.ex;
  const nv = v => (v == null ? '' : v), tri = (id, cur, labels) => `<select class="st-sel" id="${id}">${[['', 'افتراضي (حسب الوثيقة)'], ['1', labels[0]], ['0', labels[1]]].map(([v, t]) => `<option value="${v}" ${(cur === true ? '1' : cur === false ? '0' : '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const sp = fx.sep || {}, bl = fx.bul || {};
  modal(`<h3>تنسيق عرض ${h(node.attrs.label)} ${h(node.attrs.num || i + 1)}</h3><p class="st-muted">اتركه «افتراضي» ليتبع إعدادات الوثيقة. لا يؤثر هذا على محتوى التمرين.</p>
   <div class="st-fg"><label>تصميم البطاقة<select class="st-sel" id="fxs"><option value="">افتراضي (حسب الوثيقة)</option>${L.EX_STYLES.map(s => `<option value="${s.id}" ${fx.style === s.id ? 'selected' : ''}>${h(s.name)}</option>`).join('')}</select></label>
   <label>الإطار${tri('fxf', fx.frame, ['مفعّل', 'ملغى'])}</label>
   <label>لون الإطار<input type="color" id="fxbc" value="${fx.bc && fx.bc !== 'transparent' ? fx.bc : L.presetHex(fx.style || g.style, 'bc', th)}" data-set="${fx.bc ? 1 : 0}"></label>
   <label>لون الخلفية<input type="color" id="fxbg" value="${fx.bg && fx.bg !== 'transparent' ? fx.bg : L.presetHex(fx.style || g.style, 'bg', th)}" data-set="${fx.bg ? 1 : 0}"></label>
   <label>سمك الإطار px<input class="st-in" type="number" id="fxbw" min="0" max="8" step="0.5" value="${nv(fx.bw)}" placeholder="افتراضي"></label>
   <label>نصف قطر الزوايا mm<input class="st-in" type="number" id="fxr" min="0" max="20" step="0.5" value="${nv(fx.r)}" placeholder="افتراضي"></label>
   <label>المسافة الداخلية mm<input class="st-in" type="number" id="fxpad" min="0" max="20" step="0.5" value="${nv(fx.pad)}" placeholder="افتراضي"></label>
   <label>المسافة الخارجية mm<input class="st-in" type="number" id="fxgap" min="0" max="40" step="0.5" value="${nv(fx.gap)}" placeholder="افتراضي"></label>
   <label>خط أسفل التمرين${tri('fxsp', sp.on, ['خط ظاهر', 'بدون خط'])}</label>
   <label>لون ونمط الخط<span style="display:flex;gap:.3rem"><input type="color" id="fxspc" value="${sp.color || '#000000'}" style="flex:none;width:2.4rem"><select class="st-sel" id="fxsps">${L.SEP_STYLES.map(([v, t]) => `<option value="${v}" ${sp.style === v ? 'selected' : ''}>${t}</option>`).join('')}</select></span></label>
   <label>سمك الخط px<input class="st-in" type="number" id="fxspw" min="0.25" max="6" step="0.25" value="${nv(sp.w)}" placeholder="1"></label>
   <label>التنقيط${tri('fxbl', bl.on, ['مفعّل', 'معطّل'])}</label>
   <label>رمز التنقيط<select class="st-sel" id="fxbc2">${L.BULLETS.map(c => `<option ${bl.ch === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
   <div class="st-ft"><button class="st-b dng" data-rs>إعادة للافتراضي</button><span style="flex:1"></span><button class="st-b" data-x>إلغاء</button><button class="st-b prim" data-o>تطبيق</button></div>`, (m, close) => {
    ['fxbc', 'fxbg'].forEach(id => { const c = $q('#' + id, m); c.oninput = () => { c.dataset.set = 1; }; });
    const tv = id => ({ '': undefined, '1': true, '0': false }[$q('#' + id, m).value]), nn = id => { const v = $q('#' + id, m).value; return v === '' ? undefined : +v; };
    $q('[data-x]', m).onclick = close;
    $q('[data-rs]', m).onclick = () => { core.updateExercise(ED.ed, i, { fx: '' }); close(); touch(); drawEx(); liveSoon(); };
    $q('[data-o]', m).onclick = () => {
      const o = {}, put = (k, v) => { if (v !== undefined && !(typeof v === 'number' && isNaN(v))) o[k] = v; };
      put('style', $q('#fxs', m).value || undefined); put('frame', tv('fxf'));
      if ($q('#fxbc', m).dataset.set === '1') put('bc', $q('#fxbc', m).value); if ($q('#fxbg', m).dataset.set === '1') put('bg', $q('#fxbg', m).value);
      put('bw', nn('fxbw')); put('r', nn('fxr')); put('pad', nn('fxpad')); put('gap', nn('fxgap'));
      const so = tv('fxsp'); if (so !== undefined) o.sep = so ? { on: true, color: $q('#fxspc', m).value, style: $q('#fxsps', m).value, w: nn('fxspw') || 1, m: g.sep.m } : { on: false };
      const bo = tv('fxbl'); if (bo !== undefined) o.bul = bo ? { on: true, ch: $q('#fxbc2', m).value } : { on: false };
      core.updateExercise(ED.ed, i, { fx: Object.keys(o).length ? JSON.stringify(o) : '' }); close(); touch(); drawEx(); liveSoon();
    };
  });
}

function headerDialog() { window.StudioHeader.editHeader(ED.kind, { title: ED.title, meta: ED.meta }, ED.header, m => { ED.header = m; drawHeaderView(); touch(); }); }
const META = { exam: [['examType', 'نوع الامتحان'], ['level', 'المستوى'], ['cls', 'القسم'], ['subject', 'المادة'], ['term', 'الفصل'], ['season', 'الموسم الدراسي'], ['school', 'المؤسسة'], ['duration', 'المدة'], ['total', 'العلامة الكاملة'], ['date', 'التاريخ'], ['teacher', 'اسم الأستاذ']], series: [['level', 'المستوى'], ['subject', 'المادة'], ['axis', 'المحور'], ['unit', 'الوحدة التعليمية'], ['season', 'الموسم الدراسي'], ['teacher', 'اسم الأستاذ'], ['school', 'المؤسسة'], ['description', 'وصف مختصر']], exercise: [['level', 'المستوى'], ['subject', 'المادة'], ['teacher', 'اسم الأستاذ'], ['school', 'المؤسسة'], ['season', 'الموسم الدراسي']] };
function metaDialog() {
  modal(`<h3>بيانات العمل</h3><div class="st-fg">${META[ED.kind].map(([k, n]) => `<label>${n}<input class="st-in" data-k="${k}" value="${h(ED.meta[k] || '')}"></label>`).join('')}</div><p class="st-muted">تُستعمل هذه البيانات تلقائياً في الترويسة.</p><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b prim" data-o>حفظ</button></div>`, (m, close) => {
    $q('[data-x]', m).onclick = close; $q('[data-o]', m).onclick = () => { $$('[data-k]', m).forEach(i => { ED.meta[i.dataset.k] = i.value.trim(); }); close(); drawHeaderView(); touch(); };
  });
}

/* ---------- المعاينة المقسّمة إلى صفحات + التصدير ---------- */
async function buildPages(setOv, dz) {
  const PG = window.StudioPages, ae = document.activeElement; if (ae && ae.tagName === 'MATH-FIELD') { ae.blur(); await new Promise(r => setTimeout(r, 140)); }
  const set = setOv || ED.set.page, theme = (dz && dz.theme) || ED.set.theme, exs = (dz && dz.ex) || ED.set.ex;
  const header = ED.header && set.hdr !== 'none' ? window.StudioHeader.renderHeader(ED.header, { kind: ED.kind, title: ED.title, meta: ED.meta }) : '';
  [ED.set.arFont, ED.set.frFont].forEach(useFont); await document.fonts.ready;
  return PG.paginate({ dom: $q('#stmt .ProseMirror'), set, header, dir: ED.set.dir, vars: { ...docVars(), ...window.StudioLayout.layoutVars({ theme, ex: exs }) }, theme, keepEx: exs.keep !== false, boxes: ED.fb ? ED.fb.boxes() : [] });
}
async function openPreview() {
  const box = $q('.st-ed'); if (!box || $q('.st-pv')) return; toast('جارٍ تجهيز المعاينة…', 'ok', 1200);
  const { pages, W, H } = await buildPages(), PG = window.StudioPages;
  const pv = document.createElement('div'); pv.className = 'st-pv st-wrap';
  pv.innerHTML = `<div class="st-top"><button class="st-b" data-pv="close">← عودة للتحرير</button><button class="st-b ic" data-pv="p" title="الصفحة السابقة">▶</button><span id="pvn" class="st-muted" style="min-width:5rem;text-align:center"></span><button class="st-b ic" data-pv="n" title="الصفحة التالية">◀</button><label class="st-muted">التكبير <select class="st-sel" id="pvz">${[50, 75, 100, 125, 150].map(z => `<option>${z}%</option>`).join('')}<option value="fit" selected>ملاءمة العرض</option></select></label><span style="flex:1"></span><button class="st-b prim" data-pv="exp">تصدير…</button></div><div class="st-pvs" id="pvs"></div>`;
  box.appendChild(pv); const sc = $q('#pvs', pv), holders = [];
  pages.forEach((p, i) => { const hd = document.createElement('div'); hd.className = 'st-pvp'; hd.dataset.i = i; hd.appendChild(p); sc.appendChild(hd); holders.push(hd); });
  const zoom = v => { const k = v === 'fit' ? Math.min(1, (sc.clientWidth - 30) / (W * PG.MM)) : parseInt(v) / 100; holders.forEach(h2 => { h2.firstChild.style.zoom = k; }); };
  const upd = () => { let cur = 0; holders.forEach((h2, i) => { if (h2.offsetTop - sc.scrollTop - sc.clientHeight * 0.4 <= 0) cur = i; }); $q('#pvn', pv).textContent = `${cur + 1} / ${pages.length}`; return cur; };
  zoom('fit'); upd(); sc.onscroll = upd; $q('#pvz', pv).onchange = e => zoom(e.target.value);
  const go = d => { const c = upd(), t = Math.max(0, Math.min(pages.length - 1, c + d)); holders[t].scrollIntoView({ block: 'start' }); };
  const kd = e => { if (e.key === 'Escape' && !document.querySelector('.st-mod')) close(); };
  const close = () => { pv.remove(); document.removeEventListener('keydown', kd); }; document.addEventListener('keydown', kd);
  pv.onclick = e => { const b = e.target.closest('[data-pv]'); if (!b) return; const a = b.dataset.pv; if (a === 'close') close(); else if (a === 'p') go(-1); else if (a === 'n') go(1); else if (a === 'exp') exportDialog(); };
  pv.dataset.pages = pages.length;
}
function exportDialog() {
  const p = ED.set.page, pd = ED.set.pdf || {}, sizeOpt = (id, cur) => `<select class="st-sel" id="${id}"><option value="">كما في الوثيقة</option>${['A4', 'A3', 'A5', 'Letter'].map(k => `<option ${k === cur ? 'selected' : ''}>${k}</option>`).join('')}</select>`;
  modal(`<h3>تصدير الوثيقة</h3><div class="st-fg"><label class="wd">الصيغة<select class="st-sel" id="xf"><option value="pdf">PDF عالي الجودة (متجه — يحافظ على الخطوط والمعادلات)</option><option value="phone">PDF مناسب للهاتف (صفحة ضيقة بعمود واحد)</option><option value="png">صور PNG (صفحة لكل ملف)</option><option value="jpg">صور JPG (صفحة لكل ملف)</option></select></label>
   <label>الصفحات (مثال 1-3,5 — فارغ = الكل)<input class="st-in" id="xr" placeholder="الكل"></label><label>حجم الورق${sizeOpt('xs', pd.size)}</label><label>الاتجاه<select class="st-sel" id="xo"><option value="">كما في الوثيقة</option><option value="portrait" ${pd.orient === 'portrait' ? 'selected' : ''}>عمودي</option><option value="landscape" ${pd.orient === 'landscape' ? 'selected' : ''}>أفقي</option></select></label><label>الهوامش (mm)<input class="st-in" id="xm" type="number" min="0" max="60" placeholder="كما في الوثيقة" value="${pd.margin === '' || pd.margin == null ? '' : pd.margin}"></label><label class="st-pgl ck" style="flex-direction:row;align-items:center;gap:.4rem"><input type="checkbox" id="xbw" ${pd.bw ? 'checked' : ''}> أبيض وأسود (توفير الحبر)</label><label>دقة الصور (DPI)<select class="st-sel" id="xd"><option>96</option><option>150</option><option selected>200</option><option>300</option></select></label><label>جودة JPG<select class="st-sel" id="xq"><option value="0.7">متوسطة</option><option value="0.85">جيدة</option><option value="0.95" selected>عالية</option></select></label></div>
   <p class="st-muted" id="xh">PDF متجه: تُفتح نافذة الطباعة — اختر الوجهة «حفظ كـ PDF» (الصفحات بحجمها الحقيقي وبلا هوامش إضافية). النص قابل للتحديد والخطوط مضمَّنة ولا تُحوَّل الصفحة إلى صورة. اسم الملف المقترح هو اسم العمل.</p><p class="st-err" id="xe"></p><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b" data-pr>طباعة مباشرة</button><button class="st-b prim" data-o>تصدير</button></div>`, (m, close) => {
    $q('[data-x]', m).onclick = close;
    const run = async (fmt) => {
      const btn = $$('button', m).filter(b => b.dataset.o !== undefined || b.dataset.pr !== undefined); btn.forEach(b => { b.disabled = true; });
      try { await doExport({ fmt, range: $q('#xr', m).value, size: $q('#xs', m).value, orient: $q('#xo', m).value, margin: $q('#xm', m).value, bw: $q('#xbw', m).checked, dpi: +$q('#xd', m).value, q: +$q('#xq', m).value }); close(); }
      catch (e) { $q('#xe', m).textContent = e.message; btn.forEach(b => { b.disabled = false; }); }
    };
    $q('[data-o]', m).onclick = () => run($q('#xf', m).value); $q('[data-pr]', m).onclick = () => run('pdf');
  });
}
async function doExport(o) {
  const PG = window.StudioPages; let set = JSON.parse(JSON.stringify(ED.set.page));
  if (o.fmt === 'phone') set = { ...set, size: 'custom', w: 110, h: 196, orient: 'portrait', cols: 1, rule: false, m: { t: 8, r: 8, b: 8, l: 8 }, gap: 4 };
  if (o.size) { set.size = o.size; } if (o.orient) { set.orient = o.orient; if (set.size === 'custom') { const [a, b] = [set.w, set.h]; if ((o.orient === 'landscape') !== (a > b)) { set.w = b; set.h = a; } } }
  if (o.margin !== '' && o.margin != null && !isNaN(+o.margin)) { const v = +o.margin; set.m = { t: v, r: v, b: v, l: v }; }
  let dz = null;
  if (o.bw) {   // أبيض وأسود: ألوان الصفحة والتمارين تتحول إلى الأسود/الأبيض (يوفّر الحبر ويبقى التصميم نفسه)
    const th = { ...ED.set.theme, accent: '#000000', ink: '#000000', paper: '#ffffff' }, e0 = ED.set.ex;
    dz = { theme: th, ex: { ...e0, bc: e0.bc ? '#000000' : null, bg: e0.bg && e0.bg !== 'transparent' ? '#ffffff' : e0.bg, sep: { ...e0.sep, color: '#000000' }, bul: { ...e0.bul, color: null } } };
    set.border = { ...set.border, color: '#000000' };
  }
  set = PG.normPage(set);
  const { pages, W, H } = await buildPages(set, dz), idx = PG.parseRange(o.range, pages.length);
  if (!idx.length) throw new Error('نطاق الصفحات غير صالح');
  const sel = idx.map(i => pages[i]), base = (ED.title || 'document').replace(/[\\/:*?"<>|]+/g, '_');
  if (o.fmt === 'pdf' || o.fmt === 'phone') { await PG.printPages(sel, W, H, base); return; }
  const bad = unloadedFonts();   // الصور تُرسم بعزل عن الصفحة: إن لم يكن الخط محمّلاً فعلاً ستختلف عن المعاينة، فنُنبّه قبل التصدير
  if (bad.length && !(await sure('لم تُحمَّل هذه الخطوط بعد (ربما لا يوجد اتصال بالإنترنت): ' + bad.join('، ') + '. ستظهر الصور بخط بديل يختلف عن المعاينة. المتابعة؟'))) throw new Error('أُلغي التصدير');
  for (let k = 0; k < sel.length; k++) { const url = await PG.rasterize(sel[k], W, H, o.fmt, o.dpi, o.q); PG.download(url, `${base}-${idx[k] + 1}.${o.fmt}`); await new Promise(r => setTimeout(r, 350)); }
}
function usedFontNames() {
  const n = new Set([ED.set.arFont, ED.set.frFont]); JSON.stringify(build(), (k, v) => { if (k === 'fontFamily' && v) n.add(nameOfStack(v)); return v; });
  if (ED.header && ED.header.style && ED.header.style.font) n.add(ED.header.style.font); return [...n].filter(Boolean);
}
function unloadedFonts() {
  const faces = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, ''));
  return usedFontNames().filter(n => { const u = UP.get(n); if (u) return !u.loaded || !faces.includes(n); const f = FBN(n); if (!f || !f.g) return false; return !faces.includes(f.g); });
}

/* ===================== وضع التصميم الحر ===================== */
function mountFree(doc, content, restored) {
  const set = { dir: PR.dir, arFont: PR.arFont, frFont: PR.frFont, size: PR.size, ...(content.settings || {}) }; set.page = window.StudioPages.normPage(set.page);
  const core = window.StudioCore, dummy = core.createEditor(document.createElement('div'), { dir: set.dir });
  ED = { id: doc.id, kind: doc.kind, mode: 'free', title: doc.title, meta: doc.meta, ver: doc.ver, set, header: null, tab: 'ly', dirty: !!restored, rev: 0, saving: false, tm: 0, ed: dummy, dz: null, panel: innerWidth > 900, cat: 0 };
  const used = new Set([set.arFont, set.frFont]); JSON.stringify(content.design || {}, (k, v) => { if (k === 'fontFamily' && v) used.add(nameOfStack(v)); return v; }); used.forEach(useFont);
  $('#app').innerHTML = `<div class="st-wrap st-free"><div class="st-ed"><div class="st-top"><button class="st-b" data-c="back">→ الأعمال</button><input class="st-in st-title" id="stti" value="${h(doc.title)}" aria-label="اسم العمل"><span class="st-muted">${KIND[doc.kind]} · تصميم حر</span><span class="st-ss" id="stss" role="status"></span><button class="st-b" data-c="hdr">＋ ترويسة</button><button class="st-b" data-c="prev" id="stpvb">معاينة</button><button class="st-b" data-c="exp">تصدير</button><button class="st-b prim" data-c="save">حفظ</button></div>
   <div class="st-tb" id="sttb">${tbHTML()}</div><div class="st-body"><div class="st-work" id="stwk" style="padding:0"></div><aside class="st-side" id="stsd"><div class="st-tabs" id="stmain"></div><div class="st-tabs" id="sttabs"></div><div class="st-pal" id="stpl"></div><div class="st-ptip" id="stpt">أدرج معادلة داخل مربع نص محدد: انقر رمزاً، أو Alt+=.</div></aside></div></div></div>`;
  ED.dz = window.StudioDesign.mount({
    host: $q('#stwk'), design: content.design || null, vars: docVars, touch, title: () => ED.title, meta: () => ED.meta, dir: () => ED.set.dir,
    setEditor: e => { if (ED) ED.ed = e; }, syncTb, sideRefresh: () => drawSideSoon(), toast: (...a) => toast(...a), zoomChanged: z => { const r = $q('#stzm'), v = $q('#stzv'); if (r) { r.value = Math.round(z * 100); v.textContent = Math.round(z * 100) + '%'; } },
  });
  wire(); drawSide(); syncTb(); setStatus(restored ? 'dirty' : 'saved'); if (restored) { touch(); toast('تمت استعادة النسخة غير المحفوظة', 'ok'); }
  const zr = $q('#stzm'); zr.min = 10; zr.max = 200;
}
function drawSideFree() {
  const T = [['ly', 'الطبقات'], ['pr', 'الخصائص'], ['cv', 'اللوحة'], ['sym', 'الرموز']];
  $q('#stmain').innerHTML = T.map(([k, n]) => `<button class="st-b ${ED.tab === k ? 'on' : ''}" data-st="${k}">${n}</button>`).join('');
  $$('[data-st]', $q('#stmain')).forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => { ED.tab = b.dataset.st; drawSide(); }; });
  const sym = ED.tab === 'sym', el = $q('#stpl'); $q('#sttabs').style.display = sym ? '' : 'none'; $q('#stpt').style.display = sym ? '' : 'none';
  if (sym) { drawPalTabs(); drawPal(); el.className = 'st-pal'; el.onclick = null; return; }
  el.className = 'st-sp'; const sc = el.scrollTop; ED.dz.side(ED.tab, el); el.onclick = ev => ED.dz.sideClick(ev); el.scrollTop = sc;
}
function togglePreviewFree() { const on = !$q('.st-ed').classList.contains('dz-previewing'); $q('.st-ed').classList.toggle('dz-previewing', on); ED.dz.setPreview(on); $q('#stpvb').textContent = on ? '← عودة للتحرير' : 'معاينة'; $q('#stpvb').classList.toggle('on', on); }
function exportFree() {
  const [W, H] = ED.dz.size();
  modal(`<h3>تصدير التصميم</h3><div class="st-fg"><label class="wd">الصيغة<select class="st-sel" id="xf"><option value="png">PNG عالي الدقة (للنشر)</option><option value="jpg">JPG</option><option value="svg">SVG (متجه عند الإمكان)</option><option value="pdf">PDF متجه (طباعة)</option></select></label><label>المقياس<select class="st-sel" id="xk"><option value="1">×1 (${W}×${H})</option><option value="2" selected>×2 (${W * 2}×${H * 2})</option><option value="3">×3 (${W * 3}×${H * 3})</option></select></label><label>جودة JPG<select class="st-sel" id="xq"><option value="0.8">جيدة</option><option value="0.92" selected>عالية</option><option value="1">قصوى</option></select></label></div><p class="st-err" id="xe"></p><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b prim" data-o>تصدير</button></div>`, (m, close) => {
    $q('[data-x]', m).onclick = close;
    $q('[data-o]', m).onclick = async () => {
      const b = $q('[data-o]', m); b.disabled = true;
      try { await doExportFree({ fmt: $q('#xf', m).value, k: +$q('#xk', m).value, q: +$q('#xq', m).value }); close(); } catch (e) { $q('#xe', m).textContent = e.message; b.disabled = false; }
    };
  });
}
async function doExportFree(o) {
  const PG = window.StudioPages; usedFontNames().forEach(useFont); await document.fonts.ready; const { el, W, H } = ED.dz.page(), base = (ED.title || 'design').replace(/[\\/:*?"<>|]+/g, '_');
  if (o.fmt === 'pdf') { await PG.printPages([el], W, H); return; }
  const bad = unloadedFonts(); if (bad.length && !(await sure('لم تُحمَّل هذه الخطوط بعد: ' + bad.join('، ') + '. ستظهر الصورة بخط بديل يختلف عن المعاينة. المتابعة؟'))) throw new Error('أُلغي التصدير');
  const url = await PG.rasterize(el, W, H, o.fmt, 96 * o.k, o.q); PG.download(url, `${base}.${o.fmt}`);
}
window.STU = { h, $q, $$, api, modal, ask, sure, pop, closePop, toast: (...a) => toast(...a), F, UP, fontOpts: (...a) => fontOpts(...a), stackOf, useFont, fail, get ED() { return ED; }, buildPages, doExport, selTarget, unloadedFonts, doExportFree, touch: () => touch() };
})();
