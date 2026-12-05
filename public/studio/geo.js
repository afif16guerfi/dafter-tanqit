/* ===== الرسم الهندسي المتجهي =====
   مشهد JSON (نقطة، قطعة، نصف مستقيم، مستقيم، سهم، مضلع، دائرة، قوس، زاوية، نص، مجسمات) يُرسم SVG متجهياً فيبقى واضحاً عند الطباعة والتكبير،
   ويُعاد تحريره بعد الإدراج (مقابض الرؤوس، تدوير، تحجيم، تجميع، ألوان، سمك، تسميات، قياسات، علامات تعامد وتوازٍ). */
(function () {
'use strict';
const D = { stroke: '#111111', sw: 1.6 }, PX_CM = 40;
const rad = a => a * Math.PI / 180, deg = r => r * 180 / Math.PI, f1 = n => Math.round(n * 100) / 100;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parse = sc => { try { const o = typeof sc === 'string' ? JSON.parse(sc) : sc; if (o && Array.isArray(o.items)) return o; } catch (e) { /* مشهد جديد */ } return { v: 1, w: 480, h: 340, items: [] }; };
let UID = 1; const nid = () => 'i' + Date.now().toString(36) + (UID++);

/* ---------- هندسة العناصر ---------- */
function keyPts(it) {
  switch (it.t) {
    case 'pt': return [[it.x, it.y]];
    case 'seg': return [[it.x1, it.y1], [it.x2, it.y2]];
    case 'poly': return it.pts;
    case 'ang': return [[it.vx, it.vy], [it.x1, it.y1], [it.x2, it.y2]];
    default: return [];
  }
}
function bbox(it) {
  let a;
  if (it.t === 'circ' || it.t === 'arc') a = [it.cx - it.r, it.cy - it.r, it.cx + it.r, it.cy + it.r];
  else if (it.t === 'txt') { const w = String(it.text || '').length * (it.size || 16) * 0.6; a = [it.x - w / 2, it.y - (it.size || 16), it.x + w / 2, it.y + (it.size || 16) * 0.3]; }
  else if (it.t === 'solid') { const d = Math.abs(it.d || 0) * 0.6; a = [it.x, it.y - d, it.x + it.w + d, it.y + it.h]; }
  else { const p = keyPts(it); if (!p.length) return [0, 0, 0, 0]; a = [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))]; if (it.t === 'pt') a = [a[0] - 5, a[1] - 5, a[2] + 5, a[3] + 5]; }
  return a;
}
function mapPts(it, fn) {
  if (it.t === 'pt') [it.x, it.y] = fn(it.x, it.y);
  else if (it.t === 'seg') { [it.x1, it.y1] = fn(it.x1, it.y1); [it.x2, it.y2] = fn(it.x2, it.y2); }
  else if (it.t === 'poly') it.pts = it.pts.map(p => fn(p[0], p[1]));
  else if (it.t === 'ang') { [it.vx, it.vy] = fn(it.vx, it.vy); [it.x1, it.y1] = fn(it.x1, it.y1); [it.x2, it.y2] = fn(it.x2, it.y2); }
  else if (it.t === 'circ' || it.t === 'arc') [it.cx, it.cy] = fn(it.cx, it.cy);
  else if (it.t === 'txt') [it.x, it.y] = fn(it.x, it.y);
  else if (it.t === 'solid') [it.x, it.y] = fn(it.x, it.y);
}
const mv = (it, dx, dy) => mapPts(it, (x, y) => [x + dx, y + dy]);
function rotIt(it, cx, cy, a) {
  const c = Math.cos(rad(a)), s = Math.sin(rad(a));
  if (it.t === 'solid') { const b = bbox(it), mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2, nx = cx + (mx - cx) * c - (my - cy) * s, ny = cy + (mx - cx) * s + (my - cy) * c; mv(it, nx - mx, ny - my); it.rot = ((it.rot || 0) + a) % 360; return; }
  mapPts(it, (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
  if (it.t === 'arc') { it.a1 += a; it.a2 += a; } if (it.t === 'txt') it.rot = ((it.rot || 0) + a) % 360;
}
function sclIt(it, cx, cy, k) {
  mapPts(it, (x, y) => [cx + (x - cx) * k, cy + (y - cy) * k]);
  if (it.r) it.r *= k; if (it.t === 'txt') it.size = (it.size || 16) * k; if (it.t === 'solid') { it.w *= k; it.h *= k; it.d = (it.d || 0) * k; }
}

/* ---------- الرسم ---------- */
const dashOf = d => (d === 'dash' ? '7 5' : d === 'dot' ? '1.5 5' : '');
function paint(it, closed) {
  const fill = closed && it.fill && it.fill !== 'none' ? it.fill : 'none', da = dashOf(it.dash);
  return `stroke="${it.stroke || D.stroke}" stroke-width="${it.sw || D.sw}" fill="${fill}" ${it.op != null && it.op < 1 ? `opacity="${it.op}"` : ''} ${da ? `stroke-dasharray="${da}"` : ''} stroke-linecap="round" stroke-linejoin="round"`;
}
const txt = (x, y, s, o = {}) => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="middle" dominant-baseline="central" font-size="${o.size || 15}" fill="${o.color || '#111'}" ${o.italic === false ? '' : 'font-style="italic"'} style="direction:ltr;unicode-bidi:isolate;paint-order:stroke;stroke:${o.halo || '#fff'};stroke-width:3px;stroke-linejoin:round" ${o.rot ? `transform="rotate(${o.rot} ${f1(x)} ${f1(y)})"` : ''}>${esc(s)}</text>`;
const unit = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L, L]; };
function segMarks(it) {
  const [ux, uy] = unit(it.x1, it.y1, it.x2, it.y2), mx = (it.x1 + it.x2) / 2, my = (it.y1 + it.y2) / 2, nx = -uy, ny = ux, c = it.stroke || D.stroke, sw = it.sw || D.sw;
  let o = '';
  if (/^[123]$/.test(it.mark || '')) for (let i = 0; i < +it.mark; i++) { const k = (i - (+it.mark - 1) / 2) * 5; o += `<line x1="${f1(mx + ux * k + nx * 5)}" y1="${f1(my + uy * k + ny * 5)}" x2="${f1(mx + ux * k - nx * 5)}" y2="${f1(my + uy * k - ny * 5)}" stroke="${c}" stroke-width="${sw}"/>`; }
  if (/^par[12]$/.test(it.mark || '')) for (let i = 0; i < +it.mark[3]; i++) { const k = (i - (+it.mark[3] - 1) / 2) * 6, bx = mx + ux * k, by = my + uy * k; o += `<path d="M${f1(bx - ux * 3 + nx * 4)} ${f1(by - uy * 3 + ny * 4)} L${f1(bx + ux * 3)} ${f1(by + uy * 3)} L${f1(bx - ux * 3 - nx * 4)} ${f1(by - uy * 3 - ny * 4)}" fill="none" stroke="${c}" stroke-width="${sw}"/>`; }
  if (it.lbl) o += txt(mx + nx * 13, my + ny * 13, it.lbl, { italic: false, size: it.lsz || 14 });
  return o;
}
function angleSVG(it) {
  const a1 = Math.atan2(it.y1 - it.vy, it.x1 - it.vx), a2 = Math.atan2(it.y2 - it.vy, it.x2 - it.vx), r = it.r || 22;
  let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  const mid = a1 + d / 2, sw = it.sw || D.sw, c = it.stroke || D.stroke;
  let o = '';
  if (it.right) { const u1 = [Math.cos(a1), Math.sin(a1)], u2 = [Math.cos(a2), Math.sin(a2)], k = r * 0.7; o = `<path d="M${f1(it.vx + u1[0] * k)} ${f1(it.vy + u1[1] * k)} L${f1(it.vx + (u1[0] + u2[0]) * k)} ${f1(it.vy + (u1[1] + u2[1]) * k)} L${f1(it.vx + u2[0] * k)} ${f1(it.vy + u2[1] * k)}" fill="${it.fill && it.fill !== 'none' ? it.fill : 'none'}" stroke="${c}" stroke-width="${sw}"/>`; }
  else { const sx = it.vx + r * Math.cos(a1), sy = it.vy + r * Math.sin(a1), ex = it.vx + r * Math.cos(a1 + d), ey = it.vy + r * Math.sin(a1 + d); o = `<path d="M${f1(sx)} ${f1(sy)} A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${f1(ex)} ${f1(ey)}" fill="none" stroke="${c}" stroke-width="${sw}"/>`; if (it.dbl) o += `<path d="M${f1(it.vx + (r - 4) * Math.cos(a1))} ${f1(it.vy + (r - 4) * Math.sin(a1))} A${r - 4} ${r - 4} 0 0 ${d > 0 ? 1 : 0} ${f1(it.vx + (r - 4) * Math.cos(a1 + d))} ${f1(it.vy + (r - 4) * Math.sin(a1 + d))}" fill="none" stroke="${c}" stroke-width="${sw}"/>`; }
  if (it.lbl) o += txt(it.vx + (r + 14) * Math.cos(mid), it.vy + (r + 14) * Math.sin(mid), it.lbl, { italic: false, size: it.lsz || 14 });
  return o;
}
function ell(cx, cy, rx, ry, c, sw, half) {   // نصف إهليلج: خلفي (متقطع) أو أمامي (متصل)
  const top = `M${f1(cx - rx)} ${f1(cy)} A${f1(rx)} ${f1(ry)} 0 0 1 ${f1(cx + rx)} ${f1(cy)}`, bot = `M${f1(cx - rx)} ${f1(cy)} A${f1(rx)} ${f1(ry)} 0 0 0 ${f1(cx + rx)} ${f1(cy)}`;
  return half === 'back' ? `<path d="${top}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-dasharray="5 4"/>` : half === 'front' ? `<path d="${bot}" fill="none" stroke="${c}" stroke-width="${sw}"/>` : `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="${c}" stroke-width="${sw}"/>`;
}
function solidSVG(it) {
  const { x, y, w, h } = it, d = it.d == null ? 50 : it.d, dx = d * 0.6, dy = -d * 0.6, c = it.stroke || D.stroke, sw = it.sw || D.sw, fill = it.fill && it.fill !== 'none' ? it.fill : 'none';
  const L = (a, b, hid) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${c}" stroke-width="${sw}" ${hid ? 'stroke-dasharray="5 4"' : ''} stroke-linecap="round"/>`;
  const poly = (ps, f) => `<polygon points="${ps.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}" fill="${f || 'none'}" stroke="none"/>`;
  let o = '', names = [];
  if (it.k === 'box') {
    const A = [x, y + h], B = [x + w, y + h], C = [x + w, y], Dd = [x, y], A2 = [A[0] + dx, A[1] + dy], B2 = [B[0] + dx, B[1] + dy], C2 = [C[0] + dx, C[1] + dy], D2 = [Dd[0] + dx, Dd[1] + dy];
    o = (fill !== 'none' ? poly([A, B, C, Dd], fill) + poly([Dd, C, C2, D2], fill) + poly([B, B2, C2, C], fill) : '') + [[A, B], [B, C], [C, Dd], [Dd, A], [Dd, D2], [C, C2], [B, B2], [D2, C2], [C2, B2]].map(e => L(e[0], e[1])).join('') + [[A, A2], [A2, B2], [A2, D2]].map(e => L(e[0], e[1], 1)).join('');
    names = [A, B, C, Dd, A2, B2, C2, D2];
  } else if (it.k === 'pyr') {
    const A = [x, y + h], B = [x + w, y + h], B2 = [B[0] + dx, B[1] + dy], A2 = [A[0] + dx, A[1] + dy], S = [x + w / 2 + dx / 2, y];
    o = (fill !== 'none' ? poly([A, B, S], fill) + poly([B, B2, S], fill) : '') + [[A, B], [B, B2], [S, A], [S, B], [S, B2]].map(e => L(e[0], e[1])).join('') + [[A, A2], [A2, B2], [S, A2]].map(e => L(e[0], e[1], 1)).join('');
    names = [A, B, B2, A2, S];
  } else if (it.k === 'prism') {
    const A = [x, y + h], B = [x + w, y + h], C = [x + w / 2, y], A2 = [A[0] + dx, A[1] + dy], B2 = [B[0] + dx, B[1] + dy], C2 = [C[0] + dx, C[1] + dy];
    o = (fill !== 'none' ? poly([A, B, C], fill) + poly([B, B2, C2, C], fill) : '') + [[A, B], [B, C], [C, A], [C, C2], [B, B2], [C2, B2]].map(e => L(e[0], e[1])).join('') + [[A, A2], [A2, B2], [A2, C2]].map(e => L(e[0], e[1], 1)).join('');
    names = [A, B, C, A2, B2, C2];
  } else if (it.k === 'cyl') {
    const rx = w / 2, ry = Math.max(6, Math.abs(d) * 0.22), cx = x + rx;
    o = (fill !== 'none' ? `<path d="M${x} ${y} L${x} ${y + h} A${rx} ${ry} 0 0 0 ${x + w} ${y + h} L${x + w} ${y} Z" fill="${fill}"/>` : '') + ell(cx, y, rx, ry, c, sw, 'full') + ell(cx, y + h, rx, ry, c, sw, 'front') + ell(cx, y + h, rx, ry, c, sw, 'back') + L([x, y], [x, y + h]) + L([x + w, y], [x + w, y + h]) + `<circle cx="${f1(cx)}" cy="${f1(y)}" r="1.8" fill="${c}"/>`;
    names = [[cx, y], [cx, y + h]];
  } else if (it.k === 'cone') {
    const rx = w / 2, ry = Math.max(6, Math.abs(d) * 0.22), cx = x + rx;
    o = (fill !== 'none' ? `<path d="M${cx} ${y} L${x} ${y + h} A${rx} ${ry} 0 0 0 ${x + w} ${y + h} Z" fill="${fill}"/>` : '') + L([cx, y], [x, y + h]) + L([cx, y], [x + w, y + h]) + ell(cx, y + h, rx, ry, c, sw, 'front') + ell(cx, y + h, rx, ry, c, sw, 'back') + L([cx, y], [cx, y + h], 1) + `<circle cx="${f1(cx)}" cy="${f1(y + h)}" r="1.8" fill="${c}"/>`;
    names = [[cx, y], [cx, y + h]];
  } else if (it.k === 'sph') {
    const r = w / 2, cx = x + r, cy = y + r, ry = Math.max(5, r * 0.3);
    o = `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${fill}" stroke="${c}" stroke-width="${sw}"/>` + ell(cx, cy, r, ry, c, sw, 'front') + ell(cx, cy, r, ry, c, sw, 'back') + `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="1.8" fill="${c}"/>`;
    names = [[cx, cy]];
  }
  const nm = (it.names || '').split(/[,،\s]+/).filter(Boolean);
  if (nm.length) { const bb = [x, y - Math.abs(d) * 0.6, x + w + Math.abs(d) * 0.6, y + h], cxm = (bb[0] + bb[2]) / 2, cym = (bb[1] + bb[3]) / 2; names.forEach((p, i) => { if (!nm[i]) return; const [ux, uy] = unit(cxm, cym, p[0], p[1]); o += txt(p[0] + ux * 13, p[1] + uy * 13, nm[i], { size: 15 }); }); }
  return it.rot ? `<g transform="rotate(${it.rot} ${f1(x + w / 2)} ${f1(y + h / 2)})">${o}</g>` : o;
}
function itemSVG(it, edit) {
  const hit = s => (edit ? s : '');
  switch (it.t) {
    case 'pt': return `<circle cx="${f1(it.x)}" cy="${f1(it.y)}" r="${it.r || 3}" fill="${it.stroke || D.stroke}"/>${it.name ? txt(it.x + 11, it.y - 11, it.name, { size: it.lsz || 16 }) : ''}${hit(`<circle cx="${f1(it.x)}" cy="${f1(it.y)}" r="9" fill="transparent"/>`)}`;
    case 'seg': {
      let a = [it.x1, it.y1], b = [it.x2, it.y2]; const [ux, uy] = unit(it.x1, it.y1, it.x2, it.y2);
      if (it.k === 'line') { a = [it.x1 - ux * 6000, it.y1 - uy * 6000]; b = [it.x1 + ux * 6000, it.y1 + uy * 6000]; } else if (it.k === 'ray') b = [it.x1 + ux * 6000, it.y1 + uy * 6000];
      let o = `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" ${paint(it)}/>`;
      if (it.k === 'arrow') { const s = 9, nx = -uy, ny = ux; o += `<path d="M${f1(it.x2 - ux * s + nx * s * 0.45)} ${f1(it.y2 - uy * s + ny * s * 0.45)} L${f1(it.x2)} ${f1(it.y2)} L${f1(it.x2 - ux * s - nx * s * 0.45)} ${f1(it.y2 - uy * s - ny * s * 0.45)}" fill="none" stroke="${it.stroke || D.stroke}" stroke-width="${it.sw || D.sw}" stroke-linecap="round" stroke-linejoin="round"/>`; }
      return o + segMarks(it) + hit(`<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="transparent" stroke-width="12"/>`);
    }
    case 'poly': {
      const pts = it.pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' '); let o = `<polygon points="${pts}" ${paint(it, true)}/>`;
      const cx = it.pts.reduce((s, p) => s + p[0], 0) / it.pts.length, cy = it.pts.reduce((s, p) => s + p[1], 0) / it.pts.length, nm = (it.names || '').split(/[,،\s]+/).filter(Boolean);
      nm.forEach((n, i) => { const p = it.pts[i]; if (!p) return; const [ux, uy] = unit(cx, cy, p[0], p[1]); o += txt(p[0] + ux * 13, p[1] + uy * 13, n, { size: it.lsz || 16 }); });
      if (it.sides) it.pts.forEach((p, i) => { const q = it.pts[(i + 1) % it.pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) / PX_CM, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, [ux, uy] = unit(cx, cy, mx, my); o += txt(mx + ux * 13, my + uy * 13, f1(Math.round(L * 10) / 10) + ' cm', { italic: false, size: 12 }); });
      if (it.rights) it.pts.forEach((p, i) => { if (it.rights.includes(i)) { const pr = it.pts[(i + it.pts.length - 1) % it.pts.length], nx = it.pts[(i + 1) % it.pts.length]; o += angleSVG({ vx: p[0], vy: p[1], x1: pr[0], y1: pr[1], x2: nx[0], y2: nx[1], r: 16, right: true, stroke: it.stroke, sw: Math.max(1, (it.sw || D.sw) * 0.8) }); } });
      return o;
    }
    case 'circ': return `<circle cx="${f1(it.cx)}" cy="${f1(it.cy)}" r="${f1(it.r)}" ${paint(it, true)}/>` + (it.center ? `<circle cx="${f1(it.cx)}" cy="${f1(it.cy)}" r="2.2" fill="${it.stroke || D.stroke}"/>` : '') + (it.name ? txt(it.cx + 10, it.cy - 10, it.name) : '');
    case 'arc': { const a1 = rad(it.a1), a2 = rad(it.a2); let d = (it.a2 - it.a1) % 360; if (d < 0) d += 360; return `<path d="M${f1(it.cx + it.r * Math.cos(a1))} ${f1(it.cy + it.r * Math.sin(a1))} A${f1(it.r)} ${f1(it.r)} 0 ${d > 180 ? 1 : 0} 1 ${f1(it.cx + it.r * Math.cos(a2))} ${f1(it.cy + it.r * Math.sin(a2))}" ${paint(it)}/>`; }
    case 'ang': return angleSVG(it) + hit(`<circle cx="${f1(it.vx)}" cy="${f1(it.vy)}" r="${(it.r || 22) + 4}" fill="transparent"/>`);
    case 'txt': { const b = bbox(it); return txt(it.x, it.y, it.text, { size: it.size || 16, color: it.stroke || D.stroke, italic: !!it.italic, rot: it.rot, halo: 'transparent' }) + hit(`<rect x="${f1(b[0])}" y="${f1(b[1])}" width="${f1(b[2] - b[0])}" height="${f1(b[3] - b[1])}" fill="transparent"/>`); }
    case 'solid': return solidSVG(it) + hit(`<rect x="${it.x}" y="${f1(it.y - Math.abs(it.d || 0) * 0.6)}" width="${it.w + Math.abs(it.d || 0) * 0.6}" height="${it.h + Math.abs(it.d || 0) * 0.6}" fill="transparent"/>`);
  }
  return '';
}
const viewBox = sc => sc.vb || [0, 0, sc.w || 480, sc.h || 340];
function render(scene, opts = {}) {
  const sc = parse(scene), [vx, vy, vw, vh] = viewBox(sc), w = opts.width || vw, h = w * vh / vw;
  const body = sc.items.filter(i => !i.hid).map(it => `<g${opts.edit ? ` data-id="${it.id}" class="gi"` : ''}>${itemSVG(it, opts.edit)}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${f1(w)}" height="${f1(h)}" ${opts.edit ? 'id="gsvg"' : ''} style="max-width:100%;height:auto" font-family="inherit">${opts.bgGrid || ''}${body}${opts.overlay || ''}</svg>`;
}
function contentBox(sc, pad) { const bs = sc.items.filter(i => !i.hid).map(bbox); if (!bs.length) return null; const x0 = Math.min(...bs.map(b => b[0])) - pad, y0 = Math.min(...bs.map(b => b[1])) - pad, x1 = Math.max(...bs.map(b => b[2])) + pad, y1 = Math.max(...bs.map(b => b[3])) + pad; return [Math.floor(x0), Math.floor(y0), Math.ceil(x1 - x0), Math.ceil(y1 - y0)]; }

/* ---------- المحرر ---------- */
const TOOLS = [['sel', 'تحديد', '⬚'], ['pt', 'نقطة', '•'], ['seg', 'قطعة مستقيمة', '／'], ['ray', 'نصف مستقيم', '↗'], ['line', 'مستقيم', '⟷'], ['arrow', 'سهم', '→'], ['tri', 'مثلث (3 نقر)', '△'], ['poly', 'مضلع (نقر ثم نقر مزدوج)', '⬠'], ['rect', 'مستطيل', '▭'], ['sq', 'مربع', '□'], ['rho', 'معين', '◇'], ['par', 'متوازي أضلاع', '▱'], ['reg', 'مضلع منتظم', '⬡'], ['circ', 'دائرة', '○'], ['arc', 'قوس (مركز، بداية، نهاية)', '◠'], ['ang', 'زاوية (3 نقر: طرف، رأس، طرف)', '∠'], ['txt', 'نص', 'T'], ['solid', 'مجسم', '⬢']];
function edit(sceneStr, onDone) {
  const U = window.STU, { ask, toast } = U;
  const sc = parse(sceneStr);
  if (sc.vb) { const [dx, dy, vw, vh] = sc.vb; sc.items.forEach(i => mv(i, -dx, -dy)); sc.w = Math.max(vw, 240); sc.h = Math.max(vh, 200); delete sc.vb; }
  const S = { sel: new Set(), tool: 'sel', snap: true, grid: true, undo: [], redo: [], draft: null, pts: [], nreg: 5, solid: 'box', zoom: 1, dirty: false, cur: null, guide: false };
  const root = document.createElement('div'); root.className = 'st-mod st-wrap st-geo'; document.body.appendChild(root);
  root.innerHTML = `<div class="st-gmd"><div class="st-top"><b>محرر الرسم الهندسي</b><button class="st-b ic" data-g="undo" title="تراجع (Ctrl+Z)">↶</button><button class="st-b ic" data-g="redo" title="إعادة (Ctrl+Y)">↷</button><label class="st-muted"><input type="checkbox" id="gsn" checked> التقاط</label><label class="st-muted"><input type="checkbox" id="ggr" checked> شبكة</label><label class="st-muted">العرض <input class="st-in" id="gw" type="number" min="100" max="1600" style="width:5rem" value="${sc.w}"></label><label class="st-muted">الارتفاع <input class="st-in" id="gh" type="number" min="100" max="1200" style="width:5rem" value="${sc.h}"></label><label class="st-muted">تكبير <input type="range" id="gz" min="40" max="200" value="100" style="width:80px"></label><span style="flex:1"></span><span class="st-muted" id="ghint"></span><button class="st-b" data-g="cancel">إلغاء</button><button class="st-b" data-g="svg" title="تنزيل الرسم بصيغة SVG">SVG</button><button class="st-b prim" data-g="ok">إدراج / حفظ</button></div><div class="st-gb"><div class="st-gt" id="gtl"></div><div class="st-gc" id="gcv"></div><div class="st-gp" id="gpp"></div></div></div>`;
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const snapshot = () => JSON.stringify(sc.items);
  S.last = snapshot();
  const commit = () => { S.undo.push(S.last); if (S.undo.length > 80) S.undo.shift(); S.redo = []; S.last = snapshot(); S.dirty = true; };
  const byId = id => sc.items.find(i => i.id === id), selItems = () => sc.items.filter(i => S.sel.has(i.id));
  const expand = ids => { const gs = new Set(ids.map(i => byId(i) && byId(i).g).filter(Boolean)); sc.items.forEach(i => { if (i.g && gs.has(i.g)) ids.push(i.id); }); return ids; };
  const usedNames = () => { const u = new Set(); sc.items.forEach(i => { if (i.name) u.add(i.name); (i.names || '').split(/[,،\s]+/).forEach(n => n && u.add(n)); }); return u; };
  const nextNames = n => { const u = usedNames(), out = []; let i = 0; while (out.length < n) { const nm = i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(65 + (i % 26)) + Math.floor(i / 26); if (!u.has(nm)) out.push(nm); i++; } return out; };
  const gridSVG = () => (S.grid ? `<defs><pattern id="gp1" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#e3e8ea" stroke-width=".6"/></pattern><pattern id="gp2" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#c9d3d6" stroke-width=".9"/></pattern></defs><rect width="${sc.w}" height="${sc.h}" fill="#fff"/><rect width="${sc.w}" height="${sc.h}" fill="url(#gp1)"/><rect width="${sc.w}" height="${sc.h}" fill="url(#gp2)"/><rect width="${sc.w}" height="${sc.h}" fill="none" stroke="#99a"/>` : `<rect width="${sc.w}" height="${sc.h}" fill="#fff" stroke="#bbb"/>`);
  const selBox = sel => { const bs = sel.map(bbox); return [Math.min(...bs.map(b => b[0])), Math.min(...bs.map(b => b[1])), Math.max(...bs.map(b => b[2])), Math.max(...bs.map(b => b[3]))]; };
  function handles(sel) {
    if (sel.length !== 1) return []; const it = sel[0], h = [];
    if (it.t === 'seg') h.push({ id: 'v:0', x: it.x1, y: it.y1 }, { id: 'v:1', x: it.x2, y: it.y2 });
    else if (it.t === 'poly') it.pts.forEach((p, i) => h.push({ id: 'v:' + i, x: p[0], y: p[1] }));
    else if (it.t === 'ang') h.push({ id: 'v:0', x: it.x1, y: it.y1 }, { id: 'v:1', x: it.vx, y: it.vy }, { id: 'v:2', x: it.x2, y: it.y2 });
    else if (it.t === 'circ') h.push({ id: 'r', x: it.cx + it.r, y: it.cy, cur: 'ew-resize' });
    else if (it.t === 'arc') h.push({ id: 'r', x: it.cx + it.r * Math.cos(rad(it.a2)), y: it.cy + it.r * Math.sin(rad(it.a2)) }, { id: 'a1', x: it.cx + it.r * Math.cos(rad(it.a1)), y: it.cy + it.r * Math.sin(rad(it.a1)) });
    else if (it.t === 'solid') h.push({ id: 'sw', x: it.x + it.w, y: it.y + it.h, cur: 'nwse-resize' }, { id: 'sd', x: it.x + it.w + (it.d == null ? 50 : it.d) * 0.6, y: it.y - (it.d == null ? 50 : it.d) * 0.6, cur: 'ne-resize' });
    return h;
  }
  function overlay() {
    let o = ''; const sel = selItems();
    if (S.draft) o += `<g opacity=".75" pointer-events="none">${itemSVG(S.draft, false)}</g>`;
    S.pts.forEach(p => { o += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#22bfc7" pointer-events="none"/>`; });
    if (['poly', 'tri'].includes(S.tool) && S.pts.length && S.cur) o += `<polyline points="${S.pts.concat([S.cur]).map(p => p.join(',')).join(' ')}" fill="none" stroke="#22bfc7" stroke-dasharray="4 3" pointer-events="none"/>`;
    if (S.cur && S.guide && S.tool !== 'sel') o += `<circle cx="${S.cur[0]}" cy="${S.cur[1]}" r="6" fill="none" stroke="#e67e22" stroke-width="1.5" pointer-events="none"/>`;
    if (!sel.length || S.tool !== 'sel') return o;
    sel.forEach(it => { const b = bbox(it); o += `<rect x="${b[0] - 3}" y="${b[1] - 3}" width="${b[2] - b[0] + 6}" height="${b[3] - b[1] + 6}" fill="none" stroke="#22bfc7" stroke-dasharray="4 3" pointer-events="none"/>`; });
    handles(sel).forEach(h => { o += `<rect data-h="${h.id}" x="${h.x - 5}" y="${h.y - 5}" width="10" height="10" rx="2" fill="#fff" stroke="#0f8a91" stroke-width="1.6" style="cursor:${h.cur || 'move'}"/>`; });
    const bb = selBox(sel), mx = (bb[0] + bb[2]) / 2; o += `<rect data-h="scale" x="${bb[2] + 3}" y="${bb[3] + 3}" width="10" height="10" fill="#22bfc7" style="cursor:nwse-resize"/><line x1="${mx}" y1="${bb[1] - 3}" x2="${mx}" y2="${bb[1] - 18}" stroke="#22bfc7" pointer-events="none"/><circle data-h="rotate" cx="${mx}" cy="${bb[1] - 22}" r="6" fill="#22bfc7" style="cursor:grab"/>`;
    return o;
  }
  const hint = () => ({ sel: 'انقر عنصراً لتحديده؛ اسحب المقابض لتعديل الرؤوس', poly: 'انقر الرؤوس، ثم نقرة مزدوجة (أو Enter) للإنهاء', tri: 'انقر ثلاث نقاط', arc: 'انقر: المركز، ثم بداية القوس، ثم نهايته', ang: 'انقر: طرف أول، ثم الرأس، ثم الطرف الثاني', txt: 'انقر لوضع النص', pt: 'انقر لوضع نقطة' }[S.tool] || 'اسحب في اللوحة للرسم');
  function drawCanvas() {
    $('#gcv').innerHTML = render(sc, { edit: true, bgGrid: gridSVG(), overlay: overlay(), width: sc.w * S.zoom });
    const el = $('#gsvg'); el.setAttribute('viewBox', `0 0 ${sc.w} ${sc.h}`); el.style.cssText = `width:${sc.w * S.zoom}px;height:${sc.h * S.zoom}px;max-width:none;background:#fff;touch-action:none;cursor:${S.tool === 'sel' ? 'default' : 'crosshair'}`;
  }
  function draw() { drawCanvas(); drawProps(); $('#ghint').textContent = hint(); $('[data-g=undo]').disabled = !S.undo.length; $('[data-g=redo]').disabled = !S.redo.length; }
  function undoRedo(from, to) { if (!from.length) return; to.push(snapshot()); sc.items = JSON.parse(from.pop()); S.last = snapshot(); S.sel = new Set([...S.sel].filter(id => byId(id))); draw(); }
  /* شريط الأدوات */
  $('#gtl').innerHTML = TOOLS.map(([k, n, ic]) => `<button class="st-b ic ${S.tool === k ? 'on' : ''}" data-tool="${k}" title="${n}" aria-label="${n}">${ic}</button>`).join('') + `<label class="st-muted" style="display:flex;flex-direction:column;font-size:.7rem">أضلاع<input class="st-in" id="gnr" type="number" min="3" max="12" value="5" style="width:3.4rem"></label><select class="st-sel" id="gsk" title="نوع المجسم" style="width:5.6rem"><option value="box">متوازي مستطيلات</option><option value="pyr">هرم</option><option value="prism">منشور</option><option value="cyl">أسطوانة</option><option value="cone">مخروط</option><option value="sph">كرة</option></select>`;
  const setTool = t => { S.tool = t; S.pts = []; S.draft = null; $$('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); if (t !== 'sel') S.sel.clear(); draw(); };
  $$('[data-tool]').forEach(b => { b.onclick = () => setTool(b.dataset.tool); });
  $('#gnr').oninput = e => { S.nreg = Math.max(3, Math.min(12, +e.target.value || 5)); }; $('#gsk').onchange = e => { S.solid = e.target.value; setTool('solid'); };
  $('#gsn').onchange = e => { S.snap = e.target.checked; }; $('#ggr').onchange = e => { S.grid = e.target.checked; draw(); }; $('#gz').oninput = e => { S.zoom = +e.target.value / 100; draw(); };
  $('#gw').onchange = e => { sc.w = Math.max(100, +e.target.value || 480); draw(); }; $('#gh').onchange = e => { sc.h = Math.max(100, +e.target.value || 340); draw(); };
  const pos = ev => {
    const r = $('#gsvg').getBoundingClientRect(); let x = (ev.clientX - r.left) / S.zoom, y = (ev.clientY - r.top) / S.zoom; S.guide = false;
    if (S.snap) { let best = null, bd = 9; sc.items.forEach(it => keyPts(it).forEach(p => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p; } })); if (best) { x = best[0]; y = best[1]; S.guide = true; } else { x = Math.round(x / 10) * 10; y = Math.round(y / 10) * 10; } }
    return [f1(x), f1(y)];
  };
  const base = () => ({ id: nid(), stroke: D.stroke, sw: D.sw });
  const add = it => { sc.items.push(it); S.sel = new Set([it.id]); commit(); };
  function poly4(kind, a, b) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), w = x1 - x0, h = y1 - y0;
    if (kind === 'rect') return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    if (kind === 'sq') { const s = Math.max(w, h), sx = b[0] >= a[0] ? 1 : -1, sy = b[1] >= a[1] ? 1 : -1; return [[a[0], a[1]], [a[0] + sx * s, a[1]], [a[0] + sx * s, a[1] + sy * s], [a[0], a[1] + sy * s]]; }
    if (kind === 'rho') return [[x0 + w / 2, y0], [x1, y0 + h / 2], [x0 + w / 2, y1], [x0, y0 + h / 2]];
    return [[x0 + w * 0.25, y0], [x1, y0], [x1 - w * 0.25, y1], [x0, y1]];
  }
  const regPoly = (c, p, n) => { const r = Math.hypot(p[0] - c[0], p[1] - c[1]), a0 = Math.atan2(p[1] - c[1], p[0] - c[0]); return Array.from({ length: n }, (_, i) => [f1(c[0] + r * Math.cos(a0 + i * 2 * Math.PI / n)), f1(c[1] + r * Math.sin(a0 + i * 2 * Math.PI / n))]); };
  const finishPoly = pts => { if (pts.length < 3) return; add({ ...base(), t: 'poly', pts: pts.map(p => [...p]), fill: 'none', names: nextNames(pts.length).join(',') }); S.pts = []; S.draft = null; draw(); };
  function makeNew(a, b, final) {
    const t = S.tool, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 6) return null;
    if (['seg', 'ray', 'line', 'arrow'].includes(t)) return { ...base(), t: 'seg', k: t, x1: a[0], y1: a[1], x2: b[0], y2: b[1] };
    if (['rect', 'sq', 'rho', 'par'].includes(t)) return { ...base(), t: 'poly', pts: poly4(t, a, b), fill: 'none', names: final ? nextNames(4).join(',') : '', rights: t === 'rect' || t === 'sq' ? [0, 1, 2, 3] : undefined };
    if (t === 'reg') return { ...base(), t: 'poly', pts: regPoly(a, b, S.nreg), fill: 'none', names: final ? nextNames(S.nreg).join(',') : '' };
    if (t === 'circ') return { ...base(), t: 'circ', cx: a[0], cy: a[1], r: L, fill: 'none', center: true, name: '' };
    if (t === 'solid') { const w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]); if (w < 12 || h < 12) return null; return { ...base(), t: 'solid', k: S.solid, x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w, h, d: 50, fill: 'none', names: '' }; }
    return null;
  }
  function handleDrag(d, p) {
    const sel = selItems(), id = d.id;
    if (id === 'scale' || id === 'rotate') {
      const orig = JSON.parse(d.snap), cx = (d.box[0] + d.box[2]) / 2, cy = (d.box[1] + d.box[3]) / 2, ox = id === 'scale' ? d.box[0] : cx, oy = id === 'scale' ? d.box[1] : cy;
      sel.forEach(it => { const o = orig.find(x => x.id === it.id); Object.keys(it).forEach(k => delete it[k]); Object.assign(it, JSON.parse(JSON.stringify(o))); });
      if (id === 'scale') { const k = Math.max(0.1, Math.hypot(p[0] - ox, p[1] - oy) / (Math.hypot(d.start[0] - ox, d.start[1] - oy) || 1)); sel.forEach(it => sclIt(it, ox, oy, k)); }
      else { let a = deg(Math.atan2(p[1] - cy, p[0] - cx)) - deg(Math.atan2(d.start[1] - cy, d.start[0] - cx)); if (S.snap) a = Math.round(a / 5) * 5; sel.forEach(it => rotIt(it, cx, cy, a)); }
      return;
    }
    const it = sel[0]; if (!it) return;
    if (id.startsWith('v:')) { const i = +id.slice(2); if (it.t === 'seg') { if (i === 0) [it.x1, it.y1] = p; else [it.x2, it.y2] = p; } else if (it.t === 'poly') it.pts[i] = [...p]; else if (it.t === 'ang') { if (i === 0) [it.x1, it.y1] = p; else if (i === 1) [it.vx, it.vy] = p; else [it.x2, it.y2] = p; } }
    else if (id === 'r') { it.r = Math.max(4, Math.hypot(p[0] - it.cx, p[1] - it.cy)); if (it.t === 'arc') it.a2 = f1(deg(Math.atan2(p[1] - it.cy, p[0] - it.cx))); }
    else if (id === 'a1') it.a1 = f1(deg(Math.atan2(p[1] - it.cy, p[0] - it.cx)));
    else if (id === 'sw') { it.w = Math.max(12, p[0] - it.x); it.h = Math.max(12, p[1] - it.y); }
    else if (id === 'sd') it.d = Math.max(-120, Math.min(160, (p[0] - it.x - it.w) / 0.6));
  }
  let drag = null;
  const cv = $('#gcv');
  cv.addEventListener('pointerdown', async ev => {
    const el = $('#gsvg'); if (!el || !el.contains(ev.target)) return; ev.preventDefault(); const p = pos(ev), t = S.tool;
    if (t === 'sel') {
      const hd = ev.target.closest && ev.target.closest('[data-h]');
      if (hd) { const sel = selItems(); drag = { kind: 'h', id: hd.dataset.h, start: p, snap: snapshot(), box: selBox(sel) }; cv.setPointerCapture(ev.pointerId); return; }
      const gi = ev.target.closest && ev.target.closest('.gi');
      if (gi) { const id = gi.dataset.id; if (ev.shiftKey) { S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); } else if (!S.sel.has(id)) S.sel = new Set([id]); S.sel = new Set(expand([...S.sel])); drag = { kind: 'move', start: p, last: p, moved: false }; cv.setPointerCapture(ev.pointerId); }
      else { if (!ev.shiftKey) S.sel.clear(); drag = { kind: 'marq', start: p }; cv.setPointerCapture(ev.pointerId); }
      draw(); return;
    }
    if (t === 'pt') { add({ ...base(), t: 'pt', x: p[0], y: p[1], name: nextNames(1)[0], r: 3 }); draw(); return; }
    if (t === 'txt') { const s = await ask('النص', ''); if (s) add({ ...base(), t: 'txt', x: p[0], y: p[1], text: s, size: 18 }); draw(); return; }
    if (t === 'tri') { S.pts.push(p); if (S.pts.length === 3) finishPoly(S.pts); else draw(); return; }
    if (t === 'poly') { if (S.pts.length >= 3 && Math.hypot(S.pts[0][0] - p[0], S.pts[0][1] - p[1]) < 8) { finishPoly(S.pts); return; } S.pts.push(p); draw(); return; }
    if (t === 'arc' || t === 'ang') {
      S.pts.push(p);
      if (S.pts.length === 3) {
        const [a, b, c] = S.pts;
        if (t === 'arc') add({ ...base(), t: 'arc', cx: a[0], cy: a[1], r: Math.hypot(b[0] - a[0], b[1] - a[1]), a1: f1(deg(Math.atan2(b[1] - a[1], b[0] - a[0]))), a2: f1(deg(Math.atan2(c[1] - a[1], c[0] - a[0]))) });
        else add({ ...base(), t: 'ang', x1: a[0], y1: a[1], vx: b[0], vy: b[1], x2: c[0], y2: c[1], r: 22, lbl: '' });
        S.pts = [];
      }
      draw(); return;
    }
    drag = { kind: 'new', start: p, cur: p }; S.draft = null; cv.setPointerCapture(ev.pointerId);
  });
  cv.addEventListener('pointermove', ev => {
    if (!$('#gsvg')) return; const p = pos(ev); S.cur = p;
    if (!drag) { if (S.pts.length || (S.tool !== 'sel' && S.guide)) drawCanvas(); return; }
    if (drag.kind === 'move') { const dx = p[0] - drag.last[0], dy = p[1] - drag.last[1]; if (dx || dy) { selItems().forEach(i => mv(i, dx, dy)); drag.last = p; drag.moved = true; drawCanvas(); } }
    else if (drag.kind === 'marq') { const x0 = Math.min(drag.start[0], p[0]), x1 = Math.max(drag.start[0], p[0]), y0 = Math.min(drag.start[1], p[1]), y1 = Math.max(drag.start[1], p[1]); S.sel = new Set(expand(sc.items.filter(i => { const b = bbox(i); return b[0] >= x0 && b[2] <= x1 && b[1] >= y0 && b[3] <= y1; }).map(i => i.id))); drawCanvas(); $('#gsvg').insertAdjacentHTML('beforeend', `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="rgba(34,191,199,.12)" stroke="#22bfc7" stroke-dasharray="4 3" pointer-events="none"/>`); }
    else if (drag.kind === 'h') { handleDrag(drag, p); drawCanvas(); }
    else if (drag.kind === 'new') { drag.cur = p; S.draft = makeNew(drag.start, p, false); drawCanvas(); }
  });
  const endDrag = () => {
    if (!drag) return; const d = drag; drag = null;
    if (d.kind === 'move' && d.moved) commit(); else if (d.kind === 'h') { if (snapshot() !== S.last) commit(); }
    else if (d.kind === 'new') { const it = makeNew(d.start, d.cur, true); S.draft = null; if (it) add(it); }
    draw();
  };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', () => { drag = null; S.draft = null; draw(); });
  cv.addEventListener('dblclick', () => { if (S.tool === 'poly' && S.pts.length >= 3) { S.pts.pop(); finishPoly(S.pts); } });
  /* لوحة الخصائص */
  function drawProps() {
    const el = $('#gpp'), sel = selItems(), it = sel[0];
    if (!sel.length) { el.innerHTML = '<p class="st-muted">لا عنصر محدد.<br>اختر أداة وارسم، أو حدّد عنصراً لتعديل لونه وسمكه وتسمياته. اسحب المقابض لتعديل الرؤوس والأحجام، والدائرة العلوية للتدوير.</p>'; return; }
    const one = sel.length === 1, num = (k, label, min, max, step) => `<div class="st-pr"><label>${label}</label><input class="st-in" data-p="${k}" type="number" value="${it[k] == null ? '' : it[k]}" min="${min}" max="${max}" step="${step || 1}" style="width:5rem"></div>`, tx = (k, label, ph) => `<div class="st-pr"><label>${label}</label><input class="st-in" data-p="${k}" value="${esc(it[k] == null ? '' : it[k])}" placeholder="${ph || ''}" style="flex:1"></div>`;
    let h = `<h4>${one ? { pt: 'نقطة', seg: 'مستقيم / قطعة', poly: 'مضلع', circ: 'دائرة', arc: 'قوس', ang: 'زاوية', txt: 'نص', solid: 'مجسم' }[it.t] : sel.length + ' عناصر'}</h4>
      <div class="st-pr"><label>لون الخط</label><input type="color" data-p="stroke" value="${it.stroke || D.stroke}"><label style="min-width:auto">السمك</label><input class="st-in" data-p="sw" type="number" min="0.5" max="10" step="0.5" value="${it.sw || D.sw}" style="width:4rem"></div>
      <div class="st-pr"><label>النمط</label><select class="st-sel" data-p="dash"><option value="">متصل</option><option value="dash" ${it.dash === 'dash' ? 'selected' : ''}>متقطع</option><option value="dot" ${it.dash === 'dot' ? 'selected' : ''}>منقط</option></select></div>`;
    if (['poly', 'circ', 'solid', 'ang'].includes(it.t)) h += `<div class="st-pr"><label>التعبئة</label><input type="color" data-p="fill" value="${it.fill && it.fill !== 'none' ? it.fill : '#cfeff1'}"><button class="st-b" data-a="nofill">بدون</button><label style="min-width:auto">شفافية</label><input class="st-in" data-p="op" type="number" min="0.1" max="1" step="0.1" value="${it.op == null ? 1 : it.op}" style="width:4rem"></div>`;
    if (one) {
      if (it.t === 'pt') h += tx('name', 'الاسم', 'A');
      if (it.t === 'poly') h += tx('names', 'أسماء الرؤوس', 'A,B,C') + `<div class="st-pr"><label>قياس الأضلاع</label><input type="checkbox" data-p="sides" ${it.sides ? 'checked' : ''}><span class="st-muted">(سم، كل 40px = 1سم)</span></div><div class="st-pr"><label>زوايا قائمة عند الرؤوس</label><input class="st-in" data-p="rights" value="${(it.rights || []).map(i => i + 1).join(',')}" placeholder="مثال: 1,3" style="flex:1"></div>`;
      if (it.t === 'seg') h += `<div class="st-pr"><label>النوع</label><select class="st-sel" data-p="k">${[['seg', 'قطعة'], ['ray', 'نصف مستقيم'], ['line', 'مستقيم'], ['arrow', 'سهم']].map(([v, n]) => `<option value="${v}" ${it.k === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>${tx('lbl', 'القياس / النص', 'مثال: 5 cm')}<div class="st-pr"><button class="st-b" data-a="autolen">قياس تلقائي</button></div><div class="st-pr"><label>علامة</label><select class="st-sel" data-p="mark"><option value="">بدون</option>${[['1', 'تساوٍ ×1'], ['2', 'تساوٍ ×2'], ['3', 'تساوٍ ×3'], ['par1', 'توازٍ ›'], ['par2', 'توازٍ ››']].map(([v, n]) => `<option value="${v}" ${it.mark === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
      if (it.t === 'ang') h += tx('lbl', 'قيس الزاوية', 'مثال: 60°') + `<div class="st-pr"><button class="st-b" data-a="autoang">قياس تلقائي</button><label style="min-width:auto"><input type="checkbox" data-p="right" ${it.right ? 'checked' : ''}> قائمة</label><label style="min-width:auto"><input type="checkbox" data-p="dbl" ${it.dbl ? 'checked' : ''}> قوس مزدوج</label></div>` + num('r', 'نصف القطر', 8, 80);
      if (it.t === 'circ') h += tx('name', 'اسم المركز', 'O') + `<div class="st-pr"><label>إظهار المركز</label><input type="checkbox" data-p="center" ${it.center ? 'checked' : ''}></div>` + num('r', 'نصف القطر', 3, 800);
      if (it.t === 'txt') h += tx('text', 'النص') + num('size', 'الحجم', 8, 80) + `<div class="st-pr"><label>مائل</label><input type="checkbox" data-p="italic" ${it.italic ? 'checked' : ''}></div>`;
      if (it.t === 'solid') h += tx('names', 'أسماء الرؤوس', 'A,B,C,D,E,F,G,H') + num('d', 'العمق', -120, 160, 5) + num('w', 'العرض', 12, 800) + num('h', 'الارتفاع', 12, 800);
    }
    h += `<h4>تنظيم</h4><div class="st-pr"><button class="st-b" data-a="dup">نسخ</button><button class="st-b" data-a="grp" ${sel.length > 1 ? '' : 'disabled'}>تجميع</button><button class="st-b" data-a="ugr">فك التجميع</button><button class="st-b dng" data-a="del">حذف</button></div><div class="st-pr"><button class="st-b" data-a="front">للأمام</button><button class="st-b" data-a="back">للخلف</button></div><div class="st-pr"><label>تدوير (°)</label><input class="st-in" id="grt" type="number" value="0" style="width:4.5rem"><button class="st-b" data-a="rot">طبّق</button></div><div class="st-pr"><label>تحجيم %</label><input class="st-in" id="gsc" type="number" value="100" min="10" max="500" style="width:4.5rem"><button class="st-b" data-a="scl">طبّق</button></div>
      ${sel.length > 1 ? `<div class="st-pr"><label>محاذاة</label>${[['al', 'يسار'], ['ac', 'وسط'], ['ar', 'يمين'], ['at', 'أعلى'], ['am', 'منتصف'], ['ab', 'أسفل']].map(([k, n]) => `<button class="st-b" data-a="${k}">${n}</button>`).join('')}</div>` : ''}`;
    el.innerHTML = h;
    $$('[data-p]').forEach(i => {
      const fire = live => setProp(i, live);
      if (i.type === 'checkbox' || i.tagName === 'SELECT') i.onchange = () => fire(false); else if (i.type === 'color') { i.oninput = () => fire(true); i.onchange = () => fire(false); } else { i.oninput = () => fire(true); i.onchange = () => fire(false); }
    });
  }
  function setProp(i, live) {
    const k = i.dataset.p, v = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? null : +i.value) : i.value;
    selItems().forEach(it => { if (k === 'rights') it.rights = String(v).split(/[,،\s]+/).map(n => +n - 1).filter(n => n >= 0); else if (v === '' || v === null) delete it[k]; else it[k] = v; });
    drawCanvas(); if (!live) { commit(); if (i.type === 'checkbox' || i.tagName === 'SELECT') drawProps(); }
  }
  $('#gpp').addEventListener('click', ev => {
    const a = ev.target.closest('[data-a]'); if (!a) return; const sel = selItems(), act = a.dataset.a;
    if (act === 'nofill') sel.forEach(i => { i.fill = 'none'; });
    else if (act === 'del') { sc.items = sc.items.filter(i => !S.sel.has(i.id)); S.sel.clear(); }
    else if (act === 'dup') { const cp = sel.map(i => ({ ...JSON.parse(JSON.stringify(i)), id: nid(), g: undefined })); cp.forEach(i => { mv(i, 14, 14); sc.items.push(i); }); S.sel = new Set(cp.map(i => i.id)); }
    else if (act === 'grp') { const g = 'g' + nid(); sel.forEach(i => { i.g = g; }); }
    else if (act === 'ugr') sel.forEach(i => { delete i.g; });
    else if (act === 'front') sc.items = sc.items.filter(i => !S.sel.has(i.id)).concat(sel);
    else if (act === 'back') sc.items = sel.concat(sc.items.filter(i => !S.sel.has(i.id)));
    else if (act === 'autolen') sel.forEach(i => { if (i.t === 'seg') i.lbl = f1(Math.round(Math.hypot(i.x2 - i.x1, i.y2 - i.y1) / PX_CM * 10) / 10) + ' cm'; });
    else if (act === 'autoang') sel.forEach(i => { if (i.t === 'ang') { let d = deg(Math.atan2(i.y2 - i.vy, i.x2 - i.vx) - Math.atan2(i.y1 - i.vy, i.x1 - i.vx)); d = Math.abs(((d % 360) + 540) % 360 - 180); i.lbl = Math.round(d) + '°'; i.right = Math.abs(d - 90) < 0.5; } });
    else if (act === 'rot' || act === 'scl') { const b = selBox(sel), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; if (act === 'rot') sel.forEach(i => rotIt(i, cx, cy, +$('#grt').value || 0)); else { const k = (+$('#gsc').value || 100) / 100; sel.forEach(i => sclIt(i, cx, cy, k)); } }
    else if (/^a[lcrtmb]$/.test(act)) { const b = selBox(sel); sel.forEach(i => { const q = bbox(i); if (act === 'al') mv(i, b[0] - q[0], 0); else if (act === 'ar') mv(i, b[2] - q[2], 0); else if (act === 'ac') mv(i, (b[0] + b[2]) / 2 - (q[0] + q[2]) / 2, 0); else if (act === 'at') mv(i, 0, b[1] - q[1]); else if (act === 'ab') mv(i, 0, b[3] - q[3]); else mv(i, 0, (b[1] + b[3]) / 2 - (q[1] + q[3]) / 2); }); }
    commit(); draw();
  });
  const finish = save => {
    document.removeEventListener('keydown', kd); root.remove();
    if (!save) return; const out = JSON.parse(JSON.stringify(sc)), bx = contentBox(out, 14); if (bx) { out.vb = bx; out.w = bx[2]; out.h = bx[3]; }
    onDone(JSON.stringify(out), Math.min(520, Math.round(out.w)));
  };
  root.addEventListener('click', ev => {
    const b = ev.target.closest('[data-g]'); if (!b) return; const a = b.dataset.g;
    if (a === 'undo') undoRedo(S.undo, S.redo); else if (a === 'redo') undoRedo(S.redo, S.undo);
    else if (a === 'cancel') { if (!S.dirty || confirm('تجاهل التعديلات على الرسم؟')) finish(false); }
    else if (a === 'ok') { if (!sc.items.length) { toast('الرسم فارغ', 'er'); return; } finish(true); }
    else if (a === 'svg') { const out = JSON.parse(JSON.stringify(sc)), bx = contentBox(out, 14); if (bx) out.vb = bx; const l = document.createElement('a'); l.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(render(out, {}).replace('font-family="inherit"', 'font-family="Times New Roman, serif"')); l.download = 'figure.svg'; document.body.appendChild(l); l.click(); l.remove(); }
  });
  function kd(e) {
    if (!document.body.contains(root)) return; const tg = e.target.tagName, k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undoRedo(S.undo, S.redo); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); undoRedo(S.redo, S.undo); return; }
    if (tg === 'INPUT' || tg === 'SELECT' || tg === 'TEXTAREA') return;
    if (e.key === 'Escape') { e.stopPropagation(); if (S.pts.length || S.tool !== 'sel') setTool('sel'); else { S.sel.clear(); draw(); } }
    else if (e.key === 'Enter' && S.tool === 'poly' && S.pts.length >= 3) finishPoly(S.pts);
    else if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel.size) { sc.items = sc.items.filter(i => !S.sel.has(i.id)); S.sel.clear(); commit(); draw(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'a') { e.preventDefault(); S.sel = new Set(sc.items.map(i => i.id)); draw(); }
    else if (e.key.startsWith('Arrow') && S.sel.size) { e.preventDefault(); const st = e.shiftKey ? 10 : 1, [dx, dy] = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key]; selItems().forEach(i => mv(i, dx, dy)); commit(); draw(); }
  }
  document.addEventListener('keydown', kd);
  window.__geo = { S, sc: () => sc };
  draw();
}
window.StudioGeo = { render, edit, parse, contentBox, PX_CM };
})();
