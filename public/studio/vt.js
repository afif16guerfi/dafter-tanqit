/* ===== جداول الإشارات والتغيرات (رياضيات) =====
   نموذج JSON: { xs:[...قيم x...], rows:[ {t:'sign', label, signs:[+/-] (n-1), marks:['0'|'|'|''] (n-2)} | {t:'var', label, vals:[...n], pos:['h'|'l'...n]} ] }
   يُرسم SVG متجهاً (يبقى واضحاً في الطباعة)، ويُعاد تحريره بالنقر المزدوج. */
(function () {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DEF = () => ({ v: 1, xs: ['-∞', '-1', '2', '+∞'], rows: [{ t: 'sign', label: "f'(x)", signs: ['+', '-', '+'], marks: ['0', '0'] }, { t: 'var', label: 'f(x)', vals: ['-∞', '3', '-4', '+∞'], pos: ['l', 'h', 'l', 'h'] }] });
const parse = m => { try { const o = typeof m === 'string' ? JSON.parse(m) : m; if (o && Array.isArray(o.xs) && Array.isArray(o.rows) && o.xs.length >= 2) return o; } catch (e) { /* افتراضي */ } return DEF(); };
const fixSign = s => String(s).replace(/^-$/, '−').replace(/^\+$/, '+');
function render(model, opts = {}) {
  const m = parse(model), n = m.xs.length, LW = 86, CW = Math.max(70, opts.cw || 84), W = LW + CW * n, RH = { sign: 40, var: 92 }, XH = 36;
  const px = i => LW + CW * (i + 0.5), ink = '#111';
  let H = XH; m.rows.forEach(r => { H += RH[r.t] || 40; });
  let o = `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="#fff" stroke="${ink}" stroke-width="1.4"/><line x1="${LW}" y1="0" x2="${LW}" y2="${H}" stroke="${ink}" stroke-width="1.4"/><line x1="0" y1="${XH}" x2="${W}" y2="${XH}" stroke="${ink}" stroke-width="1.4"/>`;
  const T = (x, y, s, o2 = {}) => `<text x="${x}" y="${y}" text-anchor="${o2.a || 'middle'}" dominant-baseline="central" font-size="${o2.s || 16}" fill="${ink}" ${o2.i === false ? '' : 'font-style="italic"'} style="direction:ltr;unicode-bidi:isolate">${esc(s)}</text>`;
  o += T(LW / 2, XH / 2, 'x') + m.xs.map((x, i) => T(px(i) + (i === 0 ? -CW * 0.18 : i === n - 1 ? CW * 0.18 : 0), XH / 2, x, { i: false })).join('');
  let y = XH;
  m.rows.forEach(r => {
    const h = RH[r.t] || 40; o += T(LW / 2, y + h / 2, r.label || '', { s: 16 }) + `<line x1="0" y1="${y + h}" x2="${W}" y2="${y + h}" stroke="${ink}" stroke-width="1.4"/>`;
    if (r.t === 'sign') {
      // خطوط عمودية عند القيم الداخلية (نقاط التغير)
      for (let i = 1; i < n - 1; i++) { const mk = (r.marks || [])[i - 1] || ''; if (mk === '|') o += `<line x1="${px(i) - 2}" y1="${y}" x2="${px(i) - 2}" y2="${y + h}" stroke="${ink}"/><line x1="${px(i) + 2}" y1="${y}" x2="${px(i) + 2}" y2="${y + h}" stroke="${ink}"/>`; else o += `<line x1="${px(i)}" y1="${y}" x2="${px(i)}" y2="${y + h}" stroke="${ink}" stroke-dasharray="${mk === '0' ? '' : '2 4'}" stroke-width="1"/>`; if (mk === '0') o += `<rect x="${px(i) - 9}" y="${y + h / 2 - 10}" width="18" height="20" fill="#fff" stroke="none"/>` + T(px(i), y + h / 2, '0', { i: false }); }
      for (let i = 0; i < n - 1; i++) o += T((px(i) + px(i + 1)) / 2, y + h / 2, fixSign((r.signs || [])[i] || ''), { s: 20, i: false });
    } else {
      for (let i = 1; i < n - 1; i++) o += `<line x1="${px(i)}" y1="${y}" x2="${px(i)}" y2="${y + h}" stroke="${ink}" stroke-dasharray="2 4" stroke-width="1"/>`;
      const ty = y + 20, by = y + h - 20, pos = r.pos || [];
      for (let i = 0; i < n; i++) { const hi = (pos[i] || 'h') === 'h', yy = hi ? ty : by, v = (r.vals || [])[i]; if (v !== undefined && v !== '') o += `<rect x="${px(i) - 20}" y="${yy - 11}" width="40" height="22" fill="#fff"/>` + T(px(i), yy, v, { i: false }); }
      for (let i = 0; i < n - 1; i++) { const a = (pos[i] || 'h') === 'h', b = (pos[i + 1] || 'h') === 'h', x1 = px(i) + 22, x2 = px(i + 1) - 22, y1 = a ? ty + 12 : by - 12, y2 = b ? ty + 12 : by - 12; if (a === b) o += `<line x1="${x1}" y1="${y1 - (a ? 12 : -12) * 0 }" x2="${x2}" y2="${y2}" stroke="${ink}" stroke-width="1.5"/>`; else { const yy1 = a ? ty + 10 : by - 10, yy2 = b ? ty + 10 : by - 10, dx = x2 - x1, dy = yy2 - yy1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L; o += `<line x1="${x1}" y1="${yy1}" x2="${x2}" y2="${yy2}" stroke="${ink}" stroke-width="1.5"/><path d="M${x2 - ux * 9 - uy * 4} ${yy2 - uy * 9 + ux * 4} L${x2} ${yy2} L${x2 - ux * 9 + uy * 4} ${yy2 - uy * 9 - ux * 4}" fill="none" stroke="${ink}" stroke-width="1.5"/>`; } }
    }
    y += h;
  });
  const w = opts.width || W;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${w}" height="${w * H / W}" style="max-width:100%;height:auto" font-family="inherit">${o}</svg>`;
}
function edit(modelStr, onDone) {
  const U = window.STU, m = JSON.parse(JSON.stringify(parse(modelStr))), { modal } = U;
  const draw = body => {
    const n = m.xs.length;
    body.innerHTML = `<div class="st-fg"><label class="wd">قيم x (مفصولة بفواصل، الأولى والأخيرة هما طرفا المجال)<input class="st-in" id="vtx" value="${esc(m.xs.join(', '))}"></label></div>
     ${m.rows.map((r, ri) => `<div class="st-card" style="padding:.6rem;margin:.5rem 0" data-r="${ri}"><div class="st-pr"><b>${r.t === 'sign' ? 'سطر إشارة' : 'سطر تغيرات'}</b><input class="st-in" data-f="label" value="${esc(r.label)}" style="width:7rem" placeholder="f'(x)"><button class="st-b dng" data-del="${ri}">حذف السطر</button></div>
       ${r.t === 'sign' ? `<div class="st-pr"><label style="min-width:auto">الإشارات (${n - 1})</label>${Array.from({ length: n - 1 }, (_, i) => `<select class="st-sel" data-s="${i}">${['+', '-', ''].map(v => `<option ${((r.signs || [])[i] || '') === v ? 'selected' : ''} value="${v}">${v || '—'}</option>`).join('')}</select>`).join('')}</div><div class="st-pr"><label style="min-width:auto">عند النقاط (${Math.max(0, n - 2)})</label>${Array.from({ length: Math.max(0, n - 2) }, (_, i) => `<select class="st-sel" data-k="${i}">${[['0', '0'], ['|', '‖ غير معرّف'], ['', 'بدون']].map(([v, t]) => `<option value="${v}" ${((r.marks || [])[i] || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`).join('')}</div>`
        : `<div class="st-pr">${Array.from({ length: n }, (_, i) => `<span style="display:flex;flex-direction:column;gap:2px"><input class="st-in" data-v="${i}" value="${esc((r.vals || [])[i] || '')}" style="width:4.6rem" placeholder="قيمة"><select class="st-sel" data-p="${i}"><option value="h" ${((r.pos || [])[i] || 'h') === 'h' ? 'selected' : ''}>أعلى</option><option value="l" ${(r.pos || [])[i] === 'l' ? 'selected' : ''}>أسفل</option></select></span>`).join('')}</div>`}</div>`).join('')}
     <div class="st-pr"><button class="st-b" id="vts">＋ سطر إشارة</button><button class="st-b" id="vtv">＋ سطر تغيرات</button></div><div class="st-prev" id="vtp"></div>`;
    const prev = () => { body.querySelector('#vtp').innerHTML = render(m, { width: Math.min(640, 86 + 84 * n) }); };
    const readX = () => { const xs = body.querySelector('#vtx').value.split(/[,،;]+/).map(s => s.trim()).filter(Boolean); if (xs.length >= 2) { m.xs = xs; const k = xs.length; m.rows.forEach(r => { if (r.t === 'sign') { r.signs = Array.from({ length: k - 1 }, (_, i) => (r.signs || [])[i] || '+'); r.marks = Array.from({ length: Math.max(0, k - 2) }, (_, i) => (r.marks || [])[i] || '0'); } else { r.vals = Array.from({ length: k }, (_, i) => (r.vals || [])[i] || ''); r.pos = Array.from({ length: k }, (_, i) => (r.pos || [])[i] || 'h'); } }); } };
    body.querySelector('#vtx').onchange = () => { readX(); draw(body); };
    body.querySelectorAll('[data-r]').forEach(c => { const r = m.rows[+c.dataset.r]; c.querySelector('[data-f=label]').oninput = e => { r.label = e.target.value; prev(); }; c.querySelectorAll('[data-s]').forEach(s => { s.onchange = () => { r.signs[+s.dataset.s] = s.value; prev(); }; }); c.querySelectorAll('[data-k]').forEach(s => { s.onchange = () => { r.marks[+s.dataset.k] = s.value; prev(); }; }); c.querySelectorAll('[data-v]').forEach(s => { s.oninput = () => { r.vals[+s.dataset.v] = s.value; prev(); }; }); c.querySelectorAll('[data-p]').forEach(s => { s.onchange = () => { r.pos[+s.dataset.p] = s.value; prev(); }; }); });
    body.querySelectorAll('[data-del]').forEach(b => { b.onclick = () => { m.rows.splice(+b.dataset.del, 1); draw(body); }; });
    body.querySelector('#vts').onclick = () => { m.rows.push({ t: 'sign', label: 'g(x)', signs: Array(n - 1).fill('+'), marks: Array(Math.max(0, n - 2)).fill('0') }); draw(body); };
    body.querySelector('#vtv').onclick = () => { m.rows.push({ t: 'var', label: 'f(x)', vals: Array(n).fill(''), pos: Array(n).fill('h') }); draw(body); };
    prev();
  };
  modal(`<h3>جدول إشارات / تغيرات</h3><div id="vtb"></div><div class="st-ft"><button class="st-b" data-x>إلغاء</button><button class="st-b prim" data-o>إدراج / حفظ</button></div>`, (mm, close) => {
    mm.firstElementChild.style.width = 'min(760px,98vw)'; draw(mm.querySelector('#vtb'));
    mm.querySelector('[data-x]').onclick = close; mm.querySelector('[data-o]').onclick = () => { close(); onDone(JSON.stringify(m)); };
  });
}
window.StudioVT = { render, edit, parse, DEF };
})();
