/* ===== نظام الترويسات: نموذج JSON قابل للتعديل (نصوص وألوان وخطوط وشعار ومواضع) يُرسم HTML ذاتي التنسيق =====
   لا صور ثابتة: المعاينة والتصدير يستعملان الدالة نفسها renderHeader فيتطابقان.  يعتمد على window.STU (يعرّفه studio.js). */
(function () {
'use strict';
const U = () => window.STU, h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATIC = { republic: 'الجمهورية الجزائرية الديمقراطية الشعبية', ministry: 'وزارة التربية الوطنية', directorate: 'مديرية التربية لولاية الوادي' };
const FIELDS = {
  exam: [['republic', 'الجمهورية'], ['ministry', 'الوزارة'], ['directorate', 'المديرية'], ['school', 'المؤسسة'], ['type', 'نوع الامتحان'], ['subject', 'المادة'], ['level', 'المستوى والقسم'], ['term', 'الفصل'], ['season', 'الموسم الدراسي'], ['duration', 'المدة'], ['mark', 'العلامة'], ['teacher', 'الأستاذ'], ['student', 'الاسم واللقب (للتلميذ)']],
  series: [['school', 'المؤسسة'], ['title', 'عنوان السلسلة'], ['level', 'المستوى'], ['subject', 'المادة'], ['axis', 'المحور'], ['unit', 'الوحدة التعليمية'], ['season', 'الموسم الدراسي'], ['teacher', 'الأستاذ']],
  exercise: [['title', 'العنوان'], ['level', 'المستوى'], ['subject', 'المادة'], ['teacher', 'الأستاذ'], ['school', 'المؤسسة'], ['season', 'الموسم الدراسي']],
};
const TPL = { classic: 'كلاسيكية رسمية', modern: 'عصرية', academic: 'أكاديمية', simple: 'بسيطة', framed: 'بإطار خارجي', grid: 'مقسمة إلى خانات', logo: 'مع شعار', free: 'تصميم حر' };
const pre = (t, p) => (t ? (new RegExp('^' + p).test(t) ? t : p + ' ' + t) : '');

function defaultModel(kind) {
  const all = FIELDS[kind].map(f => f[0]), on = new Set(kind === 'exam' ? ['republic', 'ministry', 'directorate', 'school', 'type', 'subject', 'level', 'season', 'duration', 'mark', 'student'] : kind === 'series' ? ['title', 'level', 'subject', 'axis', 'season', 'teacher'] : ['title', 'level', 'subject', 'teacher']);
  return {
    v: 1, tpl: kind === 'exam' ? 'classic' : kind === 'series' ? 'academic' : 'modern', show: Object.fromEntries(all.map(k => [k, on.has(k)])), text: {}, extra: [],
    style: { color: '#111111', accent: '#0f8a91', bg: '#ffffff', border: '#111111', bw: 1, font: '', size: 14, align: 'center' }, logo: { src: '', w: 70, pos: 'left' }, free: { h: 150, items: {} },
  };
}
const normModel = (m, kind) => { const d = defaultModel(kind); return { ...d, ...m, show: { ...d.show, ...(m && m.show) }, style: { ...d.style, ...(m && m.style) }, logo: { ...d.logo, ...(m && m.logo) }, free: { ...d.free, ...(m && m.free) }, text: { ...(m && m.text) }, extra: (m && m.extra) || [] }; };

function values(m, ctx) {
  const me = ctx.meta || {}, k = ctx.kind, v = {};
  const dyn = {
    type: me.examType, subject: me.subject, level: [me.level, me.cls].filter(Boolean).join(' - '), term: pre(me.term, 'الفصل'), season: pre(me.season, 'الموسم الدراسي :'),
    duration: pre(me.duration, 'المدة :'), mark: me.total ? 'العلامة : ' + me.total : '', teacher: pre(me.teacher, 'الأستاذ :'), school: pre(me.school, 'المؤسسة :'),
    title: ctx.title || '', axis: pre(me.axis, 'المحور :'), unit: pre(me.unit, 'الوحدة :'), student: 'الاسم واللقب : ................................ القسم : ........',
  };
  for (const [key] of FIELDS[k]) {
    if (!m.show[key]) { v[key] = ''; continue; }
    const o = (m.text[key] || '').trim();
    v[key] = o || (STATIC[key] || dyn[key] || '');
  }
  return v;
}
const logoImg = (m, extra) => (m.logo.src ? `<img src="${h(m.logo.src)}" alt="" style="width:${m.logo.w}px;height:auto;object-fit:contain;${extra || ''}">` : '');
const line = (t, st) => (t ? `<div style="${st || ''}">${h(t)}</div>` : '');

function renderHeader(model, ctx) {
  const m = normModel(model, ctx.kind), v = values(m, ctx), s = m.style, f = s.font ? U().stackOf(s.font) : 'inherit', ex = m.extra.filter(Boolean);
  const acc = s.accent, extraHTML = ex.map(t => line(t, 'font-size:.9em')).join('');
  const box = (inner, over) => `<div class="st-hdr" data-tpl="${m.tpl}" style="font-family:${f};font-size:${s.size}px;color:${s.color};background:${s.bg};text-align:${s.align};padding:10px 14px;box-sizing:border-box;line-height:1.55;${over || ''}">${inner}</div>`;
  const kindTitle = ctx.kind === 'exam' ? v.type : v.title;
  const meta1 = ['level', 'subject', 'term', 'season', 'duration', 'mark', 'teacher', 'axis', 'unit'].map(k => v[k]).filter(Boolean);
  const lg = logoImg(m), lgPos = m.logo.pos;
  let out = '';
  switch (m.tpl) {
    case 'modern':
      out = box(`<div style="display:flex;align-items:center;gap:12px;background:${acc};color:#fff;border-radius:10px;padding:10px 16px">${lg && lgPos !== 'right' ? `<div style="background:#fff;border-radius:8px;padding:4px">${lg}</div>` : ''}<div style="flex:1;font-size:1.5em;font-weight:800">${h(kindTitle || v.subject || '')}</div>${lg && lgPos === 'right' ? `<div style="background:#fff;border-radius:8px;padding:4px">${lg}</div>` : ''}</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:8px">${[v.subject, ...meta1.filter(x => x !== v.subject)].filter(Boolean).map(t => `<span style="background:${acc}22;border:1px solid ${acc};border-radius:99px;padding:1px 12px;font-size:.92em">${h(t)}</span>`).join('')}</div>${v.student ? line(v.student, 'margin-top:8px;text-align:start') : ''}${extraHTML}`); break;
    case 'academic':
      out = box(`<div style="text-align:center">${line(v.republic, 'font-weight:700')}${line(v.ministry)}${line(v.directorate)}</div>
        <div style="display:flex;justify-content:space-between;gap:10px;margin-top:6px;border-top:1px solid ${s.border};padding-top:6px"><div style="text-align:start">${line(v.school)}${line(v.level)}${line(v.subject)}${line(v.axis)}${line(v.unit)}</div><div style="text-align:end">${line(v.season)}${line(v.term)}${line(v.duration)}${line(v.mark)}${line(v.teacher)}</div></div>
        ${kindTitle ? `<div style="text-align:center;font-weight:800;font-size:1.35em;margin:8px 0 2px;border-top:${s.bw}px solid ${s.border};border-bottom:${s.bw}px solid ${s.border};padding:4px 0">${h(kindTitle)}</div>` : ''}${v.student ? line(v.student, 'margin-top:6px;text-align:start') : ''}${extraHTML}`, `border-bottom:${s.bw}px solid ${s.border}`); break;
    case 'simple':
      out = box(`${kindTitle ? `<div style="font-size:1.6em;font-weight:800">${h(kindTitle)}</div>` : ''}<div style="margin-top:2px">${h(meta1.join('  •  '))}</div>${v.student ? line(v.student, 'margin-top:6px;text-align:start') : ''}${extraHTML}`); break;
    case 'framed':
      out = box(`<div style="border:${Math.max(1, s.bw)}px solid ${s.border};border-radius:8px;padding:8px 12px"><div style="text-align:center">${line(v.republic, 'font-weight:700')}${line(v.ministry)}${line(v.directorate)}${line(v.school)}</div>${kindTitle ? `<div style="text-align:center;font-weight:800;font-size:1.4em;margin:6px 0;border:${s.bw}px solid ${s.border};padding:3px 8px;border-radius:6px;display:table;margin-inline:auto">${h(kindTitle)}</div>` : ''}<div style="text-align:center">${h(meta1.join('  |  '))}</div>${v.student ? line(v.student, 'margin-top:6px;text-align:start') : ''}${extraHTML}</div>`, `padding:6px`); break;
    case 'grid': {
      const cells = [v.school, v.level, v.subject, v.term, v.season, v.duration, v.mark, v.teacher].filter(Boolean), td = t => `<td style="border:${s.bw}px solid ${s.border};padding:4px 8px;text-align:center">${h(t)}</td>`;
      const rows = []; for (let i = 0; i < cells.length; i += 4) rows.push(`<tr>${cells.slice(i, i + 4).map(td).join('')}</tr>`);
      out = box(`<div style="text-align:center">${line(v.republic, 'font-weight:700')}${line(v.ministry)}${line(v.directorate)}</div>${kindTitle ? `<div style="text-align:center;font-weight:800;font-size:1.35em;margin:6px 0;background:${acc}22;border:${s.bw}px solid ${s.border};padding:3px">${h(kindTitle)}</div>` : ''}<table style="width:100%;border-collapse:collapse;table-layout:fixed">${rows.join('')}</table>${v.student ? line(v.student, 'margin-top:6px;text-align:start') : ''}${extraHTML}`); break;
    }
    case 'logo':
      out = box(`<div style="display:flex;align-items:center;gap:14px;${lgPos === 'right' ? 'flex-direction:row-reverse' : ''}">${lg ? `<div style="flex:none">${lg}</div>` : ''}<div style="flex:1;text-align:center">${line(v.republic, 'font-weight:700')}${line(v.ministry)}${line(v.directorate)}${line(v.school)}${kindTitle ? `<div style="font-weight:800;font-size:1.4em;margin-top:4px;color:${acc}">${h(kindTitle)}</div>` : ''}<div>${h(meta1.join('  |  '))}</div></div></div>${v.student ? line(v.student, 'margin-top:6px;text-align:start') : ''}${extraHTML}`, `border-bottom:${s.bw}px solid ${s.border}`); break;
    case 'free': {
      const items = []; const it = m.free.items;
      const keys = [...FIELDS[ctx.kind].map(x => x[0]).filter(k => v[k]), ...ex.map((_, i) => 'x' + i), ...(m.logo.src ? ['logo'] : [])];
      keys.forEach((k, i) => {
        const p = it[k] || { x: 50, y: 6 + (i % 6) * 22, fs: 100 };
        const body = k === 'logo' ? logoImg(m) : h(k[0] === 'x' && /^x\d+$/.test(k) ? ex[+k.slice(1)] : v[k]);
        items.push(`<div data-k="${k}" style="position:absolute;left:${p.x}%;top:${p.y}px;transform:translateX(-50%);white-space:nowrap;font-size:${p.fs}%;${p.b ? 'font-weight:800;' : ''}">${body}</div>`);
      });
      out = box(`<div style="position:relative;height:${m.free.h}px">${items.join('')}</div>`, `padding:0;border:${s.bw}px solid ${s.border}`); break;
    }
    default: // classic
      out = box(`<div style="text-align:center">${line(v.republic, 'font-weight:700')}</div><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><div style="text-align:start;flex:1">${line(v.ministry)}${line(v.directorate)}${line(v.school)}</div>${lg ? `<div style="flex:none">${lg}</div>` : ''}<div style="text-align:end;flex:1">${line(v.season)}${line(v.term)}${line(v.teacher)}</div></div>
        ${kindTitle ? `<div style="text-align:center;font-weight:800;font-size:1.4em;margin:6px 0 2px;border:${s.bw}px solid ${s.border};padding:3px 8px">${h(kindTitle)}${v.subject ? ' — ' + h(v.subject) : ''}</div>` : ''}<div style="display:flex;justify-content:space-around;gap:8px;flex-wrap:wrap;margin-top:4px">${[v.level, v.duration, v.mark, kindTitle ? '' : v.subject].filter(Boolean).map(t => `<span>${h(t)}</span>`).join('')}</div>${v.student ? line(v.student, 'margin-top:8px;text-align:start') : ''}${extraHTML}`, `border-bottom:${s.bw}px solid ${s.border}`);
  }
  return out;
}

/* ---------- قوالب محفوظة ---------- */
let TPLS = null;
async function loadTemplates(force) { if (TPLS && !force) return TPLS; try { TPLS = (await U().api('/templates')).list; } catch (e) { TPLS = TPLS || []; } return TPLS; }
async function defaultFor(kind) { const l = await loadTemplates(); const t = l.find(x => x.kind === kind && x.isDefault); return t ? normModel(JSON.parse(JSON.stringify(t.model)), kind) : defaultModel(kind); }

/* ---------- حوار تحرير الترويسة ---------- */
async function editHeader(kind, ctx0, model0, onApply) {
  const { $q, $$, modal, ask, sure, toast, F, UP, fontOpts } = U();
  let m = normModel(JSON.parse(JSON.stringify(model0 || defaultModel(kind))), kind), tpls = await loadTemplates(true);
  const ctx = { ...ctx0, kind };
  modal(`<h3>الترويسة — ${{ exam: 'الامتحان', series: 'السلسلة', exercise: 'التمرين المستقل' }[kind]}</h3><div id="shx" style="display:grid;grid-template-columns:minmax(260px,1fr) minmax(300px,1.3fr);gap:12px"><div id="shl" style="max-height:70vh;overflow:auto;padding-inline-end:6px"></div><div><div class="st-muted">المعاينة المباشرة</div><div id="shp" style="border:1px dashed var(--bd,#ccc);background:#fff;color:#111;overflow:hidden;margin-bottom:8px"></div><div id="sht"></div></div></div><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b prim" data-o>تطبيق على هذا العمل</button></div>`, (mm, close) => {
    mm.firstElementChild.style.width = 'min(1100px,98vw)';
    $q('#shx', mm).style.cssText += ';';
    if (innerWidth < 800) $q('#shx', mm).style.gridTemplateColumns = '1fr';
    const prev = () => { $q('#shp', mm).innerHTML = renderHeader(m, ctx); dragFree(); };
    function dragFree() {
      if (m.tpl !== 'free') return;
      const box = $q('#shp .st-hdr > div', mm); if (!box) return;
      $$('[data-k]', box).forEach(el => {
        el.style.cursor = 'move'; el.style.userSelect = 'none';
        el.onmousedown = e => {
          e.preventDefault(); const r = box.getBoundingClientRect(), k = el.dataset.k, p = m.free.items[k] || { x: parseFloat(el.style.left), y: parseFloat(el.style.top), fs: 100 };
          m.free.items[k] = p; const sx = e.clientX, sy = e.clientY, x0 = p.x, y0 = p.y;
          const mv = ev => { p.x = Math.max(0, Math.min(100, x0 + (ev.clientX - sx) / r.width * 100)); p.y = Math.max(0, Math.min(m.free.h - 16, y0 + (ev.clientY - sy))); el.style.left = p.x + '%'; el.style.top = p.y + 'px'; };
          const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); panel(); };
          document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
        };
      });
    }
    const inp = (id, label, val, type, extra) => `<label style="display:flex;flex-direction:column;gap:2px;font-size:.78rem;color:var(--mut,#667)">${label}<input class="st-in" id="${id}" type="${type || 'text'}" value="${h(val)}" ${extra || ''}></label>`;
    function panel() {
      const s = m.style, st = $q('#shl', mm), sc = st.scrollTop;
      st.innerHTML = `<h4 style="margin:.2rem 0">التصميم</h4><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${Object.entries(TPL).map(([k, n]) => `<button class="st-b ${m.tpl === k ? 'on' : ''}" data-tp="${k}" style="flex-direction:column;padding:3px;white-space:normal;font-size:.72rem"><span style="pointer-events:none;width:100%;overflow:hidden;height:46px;display:block;background:#fff;color:#111"><span style="display:block;transform:scale(.2);transform-origin:top right;width:500%">${renderHeader({ ...m, tpl: k }, ctx)}</span></span>${n}</button>`).join('')}</div>
       <h4 style="margin:.6rem 0 .2rem">العناصر (إظهار/إخفاء وتعديل النص)</h4>${FIELDS[kind].map(([k, n]) => `<div class="st-pr" style="margin:2px 0"><label style="min-width:auto;display:flex;gap:4px;align-items:center;flex:none;width:8.5rem"><input type="checkbox" data-sh="${k}" ${m.show[k] ? 'checked' : ''}>${n}</label><input class="st-in" style="flex:1" data-tx="${k}" placeholder="${STATIC[k] ? h(STATIC[k]) : 'تلقائي من بيانات العمل'}" value="${h(m.text[k] || '')}"></div>`).join('')}
       <h4 style="margin:.6rem 0 .2rem">أسطر إضافية</h4>${m.extra.map((t, i) => `<div class="st-pr" style="margin:2px 0"><input class="st-in" style="flex:1" data-ex="${i}" value="${h(t)}"><button class="st-b dng ic" data-exd="${i}">✕</button></div>`).join('')}<button class="st-b" data-exa>+ سطر</button>
       <h4 style="margin:.6rem 0 .2rem">الألوان والخطوط</h4><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${inp('hc', 'لون النص', s.color, 'color')}${inp('ha', 'لون التمييز', s.accent, 'color')}${inp('hb', 'الخلفية', s.bg, 'color')}${inp('hd', 'لون الحدود', s.border, 'color')}${inp('hw', 'سمك الحدود', s.bw, 'number', 'min=0 max=8 step=0.5')}${inp('hs', 'الحجم (px)', s.size, 'number', 'min=9 max=28')}</div>
       <div class="st-pr"><label style="min-width:auto">الخط</label><select class="st-sel" id="hf"><option value="">خط الوثيقة</option>${fontOpts('ar', s.font)}${fontOpts('fr', s.font)}</select><label style="min-width:auto">المحاذاة</label><select class="st-sel" id="hal">${[['center', 'وسط'], ['right', 'يمين'], ['left', 'يسار']].map(([v, n]) => `<option value="${v}" ${s.align === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
       <h4 style="margin:.6rem 0 .2rem">الشعار (أستاذ / مؤسسة)</h4><div class="st-pr"><input type="file" id="hlf" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"><button class="st-b dng" id="hld" ${m.logo.src ? '' : 'disabled'}>إزالة</button></div><div class="st-pr"><label>العرض</label><input type="range" id="hlw" min="30" max="220" value="${m.logo.w}"><select class="st-sel" id="hlp"><option value="left" ${m.logo.pos === 'left' ? 'selected' : ''}>يسار</option><option value="right" ${m.logo.pos === 'right' ? 'selected' : ''}>يمين</option></select></div>
       ${m.tpl === 'free' ? `<h4 style="margin:.6rem 0 .2rem">التصميم الحر</h4><p class="st-muted">اسحب العناصر في المعاينة لتحديد مواضعها.</p><div class="st-pr"><label>ارتفاع الترويسة</label><input type="range" id="hfh" min="80" max="320" value="${m.free.h}"></div>` : ''}`;
      st.scrollTop = sc;
      $$('[data-tp]', st).forEach(b => b.onclick = () => { m.tpl = b.dataset.tp; panel(); prev(); });
      $$('[data-sh]', st).forEach(c => c.onchange = () => { m.show[c.dataset.sh] = c.checked; prev(); });
      $$('[data-tx]', st).forEach(i => i.oninput = () => { m.text[i.dataset.tx] = i.value; prev(); });
      $$('[data-ex]', st).forEach(i => i.oninput = () => { m.extra[+i.dataset.ex] = i.value; prev(); });
      $$('[data-exd]', st).forEach(b => b.onclick = () => { m.extra.splice(+b.dataset.exd, 1); panel(); prev(); });
      $q('[data-exa]', st).onclick = () => { m.extra.push(''); panel(); prev(); };
      const bind = (id, fn) => { const e = $q('#' + id, st); if (e) e.oninput = () => { fn(e.value); prev(); }; };
      bind('hc', v => { s.color = v; }); bind('ha', v => { s.accent = v; }); bind('hb', v => { s.bg = v; }); bind('hd', v => { s.border = v; }); bind('hw', v => { s.bw = +v; }); bind('hs', v => { s.size = +v || 14; }); bind('hf', v => { s.font = v; }); bind('hal', v => { s.align = v; }); bind('hlw', v => { m.logo.w = +v; }); bind('hlp', v => { m.logo.pos = v; }); bind('hfh', v => { m.free.h = +v; });
      $q('#hld', st).onclick = () => { m.logo.src = ''; panel(); prev(); };
      $q('#hlf', st).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { m.logo.src = await readImage(f, 400); panel(); prev(); } catch (er) { toast(er.message, 'er'); } };
    }
    function tplPanel() {
      const l = tpls.filter(t => t.kind === kind), t = $q('#sht', mm);
      t.innerHTML = `<h4 style="margin:.2rem 0">القوالب المحفوظة</h4><div class="st-pr"><input class="st-in" id="htn" placeholder="اسم القالب" style="flex:1"><button class="st-b" id="hts">حفظ الترويسة الحالية كقالب</button></div>${l.map(x => `<div class="st-fi"><span>${h(x.name)} ${x.isDefault ? '<span class="st-tag">افتراضي</span>' : ''}</span><span class="st-act"><button class="st-b" data-ta="${x.id}">تطبيق</button><button class="st-b" data-tu="${x.id}" title="استبدال القالب بالترويسة الحالية">تحديث</button><button class="st-b" data-tr="${x.id}">اسم</button><button class="st-b" data-tc="${x.id}">نسخ</button><button class="st-b ${x.isDefault ? 'on' : ''}" data-td="${x.id}">${x.isDefault ? 'إلغاء الافتراضي' : 'افتراضي'}</button><button class="st-b dng" data-tx2="${x.id}">حذف</button></span></div>`).join('') || '<p class="st-muted">لا توجد قوالب بعد لهذا النوع.</p>'}`;
      const by = id => tpls.find(x => x.id === id), go = async f => { try { await f(); tpls = await loadTemplates(true); tplPanel(); } catch (e) { toast(e.message, 'er'); } };
      $q('#hts', t).onclick = () => go(async () => { const n = $q('#htn', t).value.trim() || 'قالب جديد'; await U().api('/templates', 'POST', { kind, name: n, model: m }); toast('تم حفظ القالب', 'ok'); });
      $$('[data-ta]', t).forEach(b => b.onclick = () => { m = normModel(JSON.parse(JSON.stringify(by(b.dataset.ta).model)), kind); panel(); prev(); });
      $$('[data-tu]', t).forEach(b => b.onclick = () => go(() => U().api('/templates/' + b.dataset.tu, 'PUT', { model: m })));
      $$('[data-tr]', t).forEach(b => b.onclick = async () => { const n = await ask('اسم القالب', by(b.dataset.tr).name); if (n) go(() => U().api('/templates/' + b.dataset.tr, 'PUT', { name: n })); });
      $$('[data-tc]', t).forEach(b => b.onclick = () => go(() => U().api('/templates', 'POST', { kind, name: by(b.dataset.tc).name + ' (نسخة)', model: by(b.dataset.tc).model })));
      $$('[data-td]', t).forEach(b => b.onclick = () => go(() => U().api('/templates/' + b.dataset.td, 'PUT', { isDefault: !by(b.dataset.td).isDefault })));
      $$('[data-tx2]', t).forEach(b => b.onclick = async () => { if (await sure('حذف هذا القالب؟')) go(() => U().api('/templates/' + b.dataset.tx2, 'DELETE')); });
    }
    panel(); prev(); tplPanel();
    $q('[data-x]', mm).onclick = close;
    $q('[data-o]', mm).onclick = () => { close(); onApply(m); };
  });
}

/* قراءة صورة وتصغيرها (PNG/JPG) أو قبول SVG كما هو */
function readImage(file, maxPx) {
  return new Promise((ok, no) => {
    if (file.size > 6e6) return no(new Error('الصورة كبيرة جداً (الحد 6 ميغابايت)'));
    const rd = new FileReader(); rd.onerror = () => no(new Error('تعذّرت قراءة الملف'));
    rd.onload = () => {
      if (/svg/.test(file.type) || /\.svg$/i.test(file.name)) { if (rd.result.length > 600000) return no(new Error('ملف SVG كبير جداً')); return ok(rd.result); }
      if (!/^image\/(png|jpe?g)$/.test(file.type)) return no(new Error('الصيغ المدعومة: PNG وJPG وSVG'));
      const im = new Image(); im.onerror = () => no(new Error('ملف الصورة غير صالح'));
      im.onload = () => {
        const k = Math.min(1, maxPx / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9));
      }; im.src = rd.result;
    }; rd.readAsDataURL(file);
  });
}
window.StudioHeader = { renderHeader, defaultModel, normModel, defaultFor, editHeader, loadTemplates, readImage, FIELDS };
})();
