/* نواة محرر الاستوديو: Tiptap (نصوص غنية) + MathLive (معادلات قابلة للتحرير البصري المباشر).
   تُبنى إلى public/studio/studio.bundle.js وتُعرَّف عالمياً باسم StudioCore فقط. */
import { Editor, Node, Extension, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyleKit } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { TableKit } from '@tiptap/extension-table';
import { TextSelection, NodeSelection, Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { MathfieldElement, convertLatexToMarkup } from 'mathlive';

MathfieldElement.fontsDirectory = '/studio/fonts';
MathfieldElement.soundsDirectory = null;          // لا أصوات (تجنّب طلبات إضافية وCSP)
MathfieldElement.decimalSeparator = ',';          // الفاصلة العشرية الفرنسية/الجزائرية

const TXT_BLOCKS = ['paragraph', 'heading'];

/* ---------- اتجاه الكتابة + مسافات الفقرات (خصائص عامة على الفقرات والعناوين) ---------- */
const ParaAttrs = Extension.create({
  name: 'paraAttrs',
  addGlobalAttributes() {
    const st = (k, prop) => ({
      default: null,
      parseHTML: e => e.style[k] || null,
      renderHTML: a => (a[k] ? { style: `${prop}:${a[k]}` } : {}),
    });
    return [{
      types: TXT_BLOCKS,
      attributes: {
        // dir=auto افتراضياً: اتجاه الفقرة من أول حرف قوي، والمعادلات معزولة (isolate) فلا تقلب الاتجاه
        dir: { default: 'auto', parseHTML: e => e.getAttribute('dir') || 'auto', renderHTML: a => ({ dir: a.dir || 'auto' }) },
        spaceBefore: st('marginTop', 'margin-top'),
        spaceAfter: st('marginBottom', 'margin-bottom'),
        indent: st('marginInlineStart', 'margin-inline-start'),
        lh: st('lineHeight', 'line-height'),
      },
    }];
  },
  addCommands() {
    const set = (k, v) => ({ commands }) => TXT_BLOCKS.map(t => commands.updateAttributes(t, { [k]: v })).some(Boolean);
    return {
      setDir: d => set('dir', d),
      setSpaceBefore: v => set('spaceBefore', v),
      setSpaceAfter: v => set('spaceAfter', v),
      setIndent: v => set('indent', v),
      setLineH: v => set('lh', v),
    };
  },
});

/* ---------- خصائص الجداول: نمط الحدود (للجدول) + خلفية الخلية + إخفاء حدود جهات محددة ---------- */
const TableAttrs = Extension.create({
  name: 'tableAttrs',
  addGlobalAttributes() {
    return [
      { types: ['table'], attributes: {
        bd: { default: 'all', parseHTML: e => e.getAttribute('data-bd') || 'all', renderHTML: a => ({ 'data-bd': a.bd || 'all' }) },
        bw: { default: '1px', parseHTML: e => e.style.getPropertyValue('--bw') || '1px', renderHTML: a => ({ style: `--bw:${a.bw || '1px'}` }) },
        bc: { default: '#222222', parseHTML: e => e.style.getPropertyValue('--bc') || '#222222', renderHTML: a => ({ style: `--bc:${a.bc || '#222222'}` }) },
      } },
      { types: ['tableCell', 'tableHeader'], attributes: {
        bg: { default: null, parseHTML: e => e.style.backgroundColor || null, renderHTML: a => (a.bg ? { style: `background-color:${a.bg}` } : {}) },
        // sides = أحرف من tblr: الجهات التي تُخفى حدودها (t أعلى، b أسفل، l يسار، r يمين)
        nb: { default: '', parseHTML: e => e.getAttribute('data-nb') || '', renderHTML: a => {
          if (!a.nb) return {};
          const m = { t: 'top', b: 'bottom', l: 'left', r: 'right' };
          return { 'data-nb': a.nb, style: [...a.nb].map(c => `border-${m[c]}:none`).join(';') };
        } },
      } },
    ];
  },
  addCommands() {
    return {
      setTableBorders: (bd, bw, bc) => ({ commands }) => commands.updateAttributes('table', { bd, ...(bw ? { bw } : {}), ...(bc ? { bc } : {}) }),
      setCellBg: c => ({ commands }) => commands.setCellAttribute('bg', c),
      toggleCellSide: side => ({ state, commands }) => {
        const { $from } = state.selection;
        let cell = null;
        for (let d = $from.depth; d > 0; d--) { const n = $from.node(d); if (n.type.name === 'tableCell' || n.type.name === 'tableHeader') { cell = n; break; } }
        const cur = (cell && cell.attrs.nb) || '';
        return commands.setCellAttribute('nb', cur.includes(side) ? cur.replace(side, '') : cur + side);
      },
    };
  },
});

/* ---------- عقدة المعادلة: مخزَّنة LaTeX (قابلة للتحرير الكامل)، تُعرض بصرياً، وتُحرَّر بحقل MathLive في مكانها ---------- */
let pendingEdit = false;   // يُرفع عند إدراج معادلة جديدة من لوحة الرموز/الاختصار فقط، فلا تسرق المعادلات المحمّلة التركيز
const mathHTML = (latex, block) => latex.trim()
  ? convertLatexToMarkup(latex, { defaultMode: block ? 'math' : 'inline-math' })
  : '<span class="st-math-empty">∑</span>';

function makeMathNode(block) {
  const name = block ? 'mathBlock' : 'math';
  return Node.create({
    name, group: block ? 'block' : 'inline', inline: !block, atom: true, selectable: true, draggable: false,
    addAttributes() { return { latex: { default: '' } }; },
    parseHTML() { return [{ tag: block ? 'div[data-math-block]' : 'span[data-math]', getAttrs: e => ({ latex: e.getAttribute('data-latex') || '' }) }]; },
    renderHTML({ node, HTMLAttributes }) {
      return [block ? 'div' : 'span', mergeAttributes(HTMLAttributes, { [block ? 'data-math-block' : 'data-math']: '', 'data-latex': node.attrs.latex, class: 'st-math' + (block ? ' st-math-block' : '') }), node.attrs.latex];
    },
    addKeyboardShortcuts() {
      return {
        Enter: () => {
          const { selection } = this.editor.state;
          if (selection.node && selection.node.type.name === name) {
            const dom = this.editor.view.nodeDOM(selection.from);
            if (dom && dom.__edit) { dom.__edit(); return true; }
          }
          return false;
        },
      };
    },
    addNodeView() {
      return ({ node, editor, getPos }) => {
        const dom = document.createElement(block ? 'div' : 'span');
        dom.className = 'st-math' + (block ? ' st-math-block' : '');
        dom.contentEditable = 'false';
        let cur = node.attrs.latex, mf = null, done = false;
        const autoEdit = pendingEdit; pendingEdit = false;
        const paint = () => { dom.setAttribute('data-latex', cur); dom.innerHTML = mathHTML(cur, block); };
        const after = off => {
          const p = getPos(); if (typeof p !== 'number') return;
          const sz = editor.state.doc.nodeAt(p)?.nodeSize || 1;
          const pos = off > 0 ? p + sz : p;
          editor.view.focus();
          try { editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(pos), off > 0 ? 1 : -1))); } catch (e) { /* موضع غير صالح */ }
        };
        const commit = off => {
          if (!mf || done) return; done = true;
          const v = mf.value.trim(); mf.remove(); mf = null;
          const p = getPos();
          if (typeof p !== 'number') return;
          if (!v) { editor.view.dispatch(editor.state.tr.delete(p, p + 1)); editor.view.focus(); return; }
          if (v !== cur) editor.view.dispatch(editor.state.tr.setNodeMarkup(p, undefined, { latex: v }));
          cur = v; paint(); after(off == null ? 1 : off);
        };
        const edit = () => {
          if (mf) return; done = false;
          mf = new MathfieldElement();
          mf.className = 'st-mf' + (block ? ' st-mf-block' : '');
          mf.value = cur;
          if (!block) mf.style.display = 'inline-block';
          dom.innerHTML = ''; dom.appendChild(mf); dom.classList.add('editing');
          mf.addEventListener('focusout', () => setTimeout(() => {
            if (mf && !mf.contains(document.activeElement) && document.activeElement !== mf && !document.querySelector('.ML__keyboard:hover')) { commit(1); dom.classList.remove('editing'); }
          }, 60));
          mf.addEventListener('keydown', e => {
            if (e.key === 'Escape' || (e.key === 'Enter' && (!block || e.ctrlKey || e.metaKey))) { e.preventDefault(); e.stopPropagation(); commit(1); dom.classList.remove('editing'); }
          });
          // الخروج بالسهم: أول سهم يغادر الأس/المؤشر/المقام داخل الحقل نفسه (يتولاه MathLive)، وعند بلوغ طرف الحقل فعلاً نخرج منه.
          // نتجاهل حدث move-out الأول إن كان المؤشر قد غادر للتو بنية متداخلة، لنسمح بمتابعة الكتابة بعد الأس.
          let armed = false;
          mf.addEventListener('input', () => { armed = false; });
          mf.addEventListener('move-out', e => {
            e.preventDefault(); const d = e.detail && e.detail.direction;
            if (!armed && (d === 'forward' || d === 'backward') && /[\^_]|\\frac|\\sqrt/.test(mf.value)) { armed = true; return; }   // الضغطة الأولى: تبقى داخل الحقل
            commit(d === 'backward' || d === 'upward' ? -1 : 1); dom.classList.remove('editing');
          });
          // MathLive يهيّئ نفسه بشكل غير متزامن: نكرّر طلب التركيز كي لا تضيع أولى الضغطات
          const fx = () => { if (mf && document.activeElement !== mf) mf.focus(); };
          mf.focus(); requestAnimationFrame(fx); setTimeout(fx, 60); setTimeout(fx, 160);
          // معادلة مبنية بفراغات (\placeholder): ننقل المؤشر إلى أول فراغ ليُملأ مباشرة (Tab للتالي)
          let jumped = false;
          const jump = () => { if (jumped || !mf || !/\\placeholder/.test(cur)) return; jumped = true; try { mf.executeCommand('moveToMathfieldStart'); mf.executeCommand('moveToNextPlaceholder'); } catch (e) { /* */ } };
          mf.addEventListener('mount', jump); setTimeout(jump, 220);
        };
        dom.__edit = edit; dom.__mf = () => mf;
        dom.addEventListener('mousedown', e => { if (mf && mf.contains(e.target)) return; e.preventDefault(); });
        dom.addEventListener('click', e => { if (!mf) { e.preventDefault(); edit(); } });
        paint();
        if (!cur.trim() || autoEdit) setTimeout(edit, 0);   // معادلة جديدة: ادخل التحرير فوراً
        return {
          dom,
          update(n) { if (n.type.name !== name) return false; if (!mf) { cur = n.attrs.latex; paint(); } return true; },
          selectNode() { dom.classList.add('sel'); },
          deselectNode() { dom.classList.remove('sel'); },
          stopEvent(e) { return !!mf && dom.contains(e.target); },
          ignoreMutation() { return true; },
          destroy() { mf = null; },
        };
      };
    },
  });
}


/* ---------- التمرين: عنصر مستقل (عنوان تلقائي الترقيم + محتوى) قابل للنقل والنسخ والحذف ---------- */
const STARS = n => (n > 0 ? ' ' + '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n)) : '');
const Exercise = Node.create({
  name: 'exercise', group: 'block', content: 'block+', defining: true, isolating: true,
  addAttributes() {
    return {
      label: { default: 'تمرين' }, num: { default: '' }, showTitle: { default: true }, stars: { default: 0 },
      fx: { default: '', rendered: false },   // تجاوزات تنسيق هذا التمرين (JSON) — تُفسَّر في StudioLayout.fxStyle
    };
  },
  parseHTML() { return [{ tag: 'section.st-ex', getAttrs: e => ({ label: e.getAttribute('data-label') || 'تمرين', num: e.getAttribute('data-num') || '', showTitle: e.getAttribute('data-show') !== '0', stars: +e.getAttribute('data-stars') || 0, fx: e.getAttribute('data-fx') || '' }) }]; },
  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs;
    return ['section', mergeAttributes(HTMLAttributes, { class: 'st-ex', 'data-label': a.label, 'data-num': a.num, 'data-show': a.showTitle ? '1' : '0', 'data-stars': a.stars, 'data-fx': a.fx || null, style: (window.StudioLayout ? window.StudioLayout.fxStyle(a.fx) : '') || null }), 0];
  },
  addProseMirrorPlugins() {
    // الترقيم التلقائي: عنوان كل تمرين يُحسب ويُعرض عبر ::before (data-hd) فيبقى متطابقاً في المعاينة والتصدير
    return [new Plugin({
      key: new PluginKey('exNumbering'),
      props: {
        decorations(state) {
          const ds = []; let n = 0;
          state.doc.forEach((node, off) => {
            if (node.type.name !== 'exercise') return;
            const a = node.attrs; n++;
            const num = a.num && a.num.trim() ? a.num.trim() : String(n);
            const hd = a.showTitle ? `${a.label} ${num} :${STARS(a.stars)}` : '';
            ds.push(Decoration.node(off, off + node.nodeSize, { 'data-hd': hd, 'data-n': String(n) }));
          });
          return DecorationSet.create(state.doc, ds);
        },
      },
    })];
  },
});
const exList = ed => { const r = []; ed.state.doc.forEach((n, off) => { if (n.type.name === 'exercise') r.push({ pos: off, node: n, index: r.length }); }); return r; };
function addExercise(ed, afterIndex, attrs) {
  const L = exList(ed), node = ed.schema.nodes.exercise.create({ label: 'تمرين', ...(attrs || {}) }, [ed.schema.nodes.paragraph.create()]);
  const at = afterIndex != null && L[afterIndex] ? L[afterIndex].pos + L[afterIndex].node.nodeSize : ed.state.doc.content.size;
  const tr = ed.state.tr.insert(at, node); tr.setSelection(TextSelection.near(tr.doc.resolve(at + 2))).scrollIntoView(); ed.view.dispatch(tr); ed.view.focus();
}
function moveExercise(ed, from, to) {
  const L = exList(ed), f = L[from]; if (!f || from === to) return;
  const tr = ed.state.tr.delete(f.pos, f.pos + f.node.nodeSize), L2 = []; tr.doc.forEach((n, off) => { if (n.type.name === 'exercise') L2.push({ pos: off, node: n }); });
  const at = to >= L2.length ? (L2.length ? L2[L2.length - 1].pos + L2[L2.length - 1].node.nodeSize : tr.doc.content.size) : L2[to].pos;
  tr.insert(at, f.node); ed.view.dispatch(tr);
}
function copyExercise(ed, i) { const L = exList(ed), f = L[i]; if (!f) return; const at = f.pos + f.node.nodeSize; ed.view.dispatch(ed.state.tr.insert(at, ed.schema.nodes.exercise.create({ ...f.node.attrs, num: '' }, f.node.content))); }
function deleteExercise(ed, i) { const L = exList(ed), f = L[i]; if (!f) return; const tr = ed.state.tr.delete(f.pos, f.pos + f.node.nodeSize); if (!tr.doc.childCount) tr.insert(0, ed.schema.nodes.paragraph.create()); ed.view.dispatch(tr); }
function updateExercise(ed, i, attrs) { const L = exList(ed), f = L[i]; if (!f) return; ed.view.dispatch(ed.state.tr.setNodeMarkup(f.pos, undefined, { ...f.node.attrs, ...attrs })); }
function gotoExercise(ed, i) { const L = exList(ed), f = L[i]; if (!f) return; const tr = ed.state.tr.setSelection(TextSelection.near(ed.state.doc.resolve(f.pos + 2))).scrollIntoView(); ed.view.dispatch(tr); ed.view.focus(); }

/* ---------- الصورة: مضمَّنة (data URL) داخل النص، قابلة للتحجيم بالسحب والقص والتدوير والشفافية والالتفاف ---------- */
const imgStyle = (a, box) => {
  const ar = a.ar || 1, w = a.w || 200, h = w / ar, [t, r, b, l] = a.crop || [0, 0, 0, 0];
  const vw = w * (1 - (l + r) / 100), vh = h * (1 - (t + b) / 100);
  box.style.cssText = `display:${a.wrap === 'left' || a.wrap === 'right' ? 'block' : 'inline-block'};position:relative;overflow:hidden;width:${vw}px;height:${vh}px;vertical-align:middle;opacity:${a.op == null ? 1 : a.op};transform:rotate(${a.rot || 0}deg);` +
    (a.wrap === 'left' ? 'float:left;margin:.2em .8em .2em 0;' : a.wrap === 'right' ? 'float:right;margin:.2em 0 .2em .8em;' : '');
  const im = box.querySelector('img'); im.style.cssText = `position:absolute;width:${w}px;height:${h}px;left:${-l / 100 * w}px;top:${-t / 100 * h}px;max-width:none;`;
};
const ImageNode = Node.create({
  name: 'image', group: 'inline', inline: true, atom: true, draggable: true,
  addAttributes() { return { src: { default: '' }, w: { default: 200 }, ar: { default: 1 }, rot: { default: 0 }, op: { default: 1 }, crop: { default: [0, 0, 0, 0] }, wrap: { default: 'inline' }, alt: { default: '' } }; },
  parseHTML() { return [{ tag: 'span.st-img', getAttrs: e => { const i = e.querySelector('img'); return i ? { src: i.getAttribute('src') } : false; } }]; },
  renderHTML({ node }) { return ['span', { class: 'st-img' }, ['img', { src: node.attrs.src, alt: node.attrs.alt }]]; },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement('span'); dom.className = 'st-img'; dom.contentEditable = 'false';
      dom.innerHTML = '<img draggable="false"><i class="st-hd" title="تغيير الحجم"></i>';
      const im = dom.querySelector('img'), hd = dom.querySelector('.st-hd'); let cur = node;
      const paint = () => { im.src = cur.attrs.src; im.alt = cur.attrs.alt || ''; imgStyle(cur.attrs, dom); dom.appendChild(hd); };
      hd.style.cssText = 'position:absolute;right:0;bottom:0;width:14px;height:14px;background:#22bfc7;border:2px solid #fff;cursor:nwse-resize;display:none;z-index:2;border-radius:3px';
      hd.addEventListener('mousedown', e => {
        e.preventDefault(); e.stopPropagation(); const x0 = e.clientX, w0 = cur.attrs.w; let nw = w0, raf = 0;
        const mv = ev => { nw = Math.max(20, Math.round(w0 + (ev.clientX - x0))); if (!raf) raf = requestAnimationFrame(() => { raf = 0; cur = cur.type.create({ ...cur.attrs, w: nw }); imgStyle(cur.attrs, dom); dom.appendChild(hd); }); };
        const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); const p = getPos(); if (typeof p === 'number') editor.view.dispatch(editor.state.tr.setNodeMarkup(p, undefined, { ...cur.attrs, w: nw })); };
        document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
      });
      paint();
      return {
        dom, update(n) { if (n.type.name !== 'image') return false; cur = n; paint(); return true; },
        selectNode() { dom.classList.add('sel'); hd.style.display = 'block'; }, deselectNode() { dom.classList.remove('sel'); hd.style.display = 'none'; },
        stopEvent(e) { return e.target === hd; }, ignoreMutation() { return true; },
      };
    };
  },
});

/* ---------- الشكل الهندسي: مشهد JSON يُرسم SVG متجهياً (StudioGeo) ويُعاد تحريره بالنقر المزدوج ---------- */
const FigureNode = Node.create({
  name: 'figure', group: 'inline', inline: true, atom: true, draggable: true,
  addAttributes() { return { scene: { default: '' }, w: { default: 260 } }; },
  parseHTML() { return [{ tag: 'span.st-fig', getAttrs: e => ({ scene: e.getAttribute('data-scene') || '', w: +e.getAttribute('data-w') || 260 }) }]; },
  renderHTML({ node }) { return ['span', { class: 'st-fig', 'data-scene': node.attrs.scene, 'data-w': node.attrs.w }]; },
  addNodeView() {
    return ({ node, getPos }) => {
      const dom = document.createElement('span'); dom.className = 'st-fig'; dom.contentEditable = 'false'; let cur = node;
      const paint = () => { dom.innerHTML = window.StudioGeo ? window.StudioGeo.render(cur.attrs.scene, { width: cur.attrs.w }) : ''; dom.title = 'انقر مرتين لتعديل الرسم'; };
      dom.addEventListener('dblclick', () => dom.dispatchEvent(new CustomEvent('st-edit-figure', { bubbles: true, detail: { pos: getPos() } })));
      paint();
      return { dom, update(n) { if (n.type.name !== 'figure') return false; cur = n; paint(); return true; }, selectNode() { dom.classList.add('sel'); }, deselectNode() { dom.classList.remove('sel'); }, ignoreMutation() { return true; } };
    };
  },
});


/* ---------- جدول الإشارات/التغيرات: كتلة ذرية بنموذج JSON يُرسم SVG (StudioVT) ---------- */
const VarTable = Node.create({
  name: 'varTable', group: 'block', atom: true, selectable: true, draggable: true,
  addAttributes() { return { model: { default: '' }, w: { default: 0 } }; },
  parseHTML() { return [{ tag: 'div.st-vt', getAttrs: e => ({ model: e.getAttribute('data-model') || '', w: +e.getAttribute('data-w') || 0 }) }]; },
  renderHTML({ node }) { return ['div', { class: 'st-vt', 'data-model': node.attrs.model, 'data-w': node.attrs.w }]; },
  addNodeView() {
    return ({ node, getPos }) => {
      const dom = document.createElement('div'); dom.className = 'st-vt'; dom.contentEditable = 'false'; let cur = node;
      const paint = () => { dom.innerHTML = window.StudioVT ? window.StudioVT.render(cur.attrs.model, cur.attrs.w ? { width: cur.attrs.w } : {}) : ''; dom.title = 'انقر مرتين لتعديل الجدول'; };
      dom.addEventListener('dblclick', () => dom.dispatchEvent(new CustomEvent('st-edit-vt', { bubbles: true, detail: { pos: getPos() } })));
      paint();
      return { dom, update(n) { if (n.type.name !== 'varTable') return false; cur = n; paint(); return true; }, selectNode() { dom.classList.add('sel'); }, deselectNode() { dom.classList.remove('sel'); }, ignoreMutation() { return true; } };
    };
  },
});

/* ---------- مربع النص (كتلة بإطار وخلفية وعرض وتدوير والتفاف) وفواصل الصفحات/الأعمدة ---------- */
const tbStyle = a => `width:${a.w || '100%'};background:${a.bg || 'transparent'};border:${a.bw || 0}px solid ${a.bc || '#222'};border-radius:${a.rad || 0}px;padding:${a.pad == null ? 8 : a.pad}px;` +
  (a.fl === 'left' ? 'float:left;margin:.2em .8em .2em 0;' : a.fl === 'right' ? 'float:right;margin:.2em 0 .2em .8em;' : a.fl === 'center' ? 'margin:.4em auto;' : 'margin:.4em 0;') + (a.rot ? `transform:rotate(${a.rot}deg);` : '');
const TextBox = Node.create({
  name: 'textBox', group: 'block', content: 'block+', defining: true, isolating: true,
  addAttributes() { return { w: { default: '100%' }, bg: { default: '#ffffff' }, bc: { default: '#222222' }, bw: { default: 1 }, rad: { default: 0 }, pad: { default: 8 }, fl: { default: 'none' }, rot: { default: 0 } }; },
  parseHTML() { return [{ tag: 'div.st-tbx' }]; },
  renderHTML({ node }) { return ['div', { class: 'st-tbx', style: tbStyle(node.attrs) }, 0]; },
});
const mkBreak = (name, label) => Node.create({
  name, group: 'block', atom: true, selectable: true,
  parseHTML() { return [{ tag: `div[data-brk=${name}]` }]; },
  renderHTML() { return ['div', { class: 'st-brk', 'data-brk': name, contenteditable: 'false' }, label]; },
});
const PageBreak = mkBreak('pageBreak', '— فاصل صفحة —'), ColumnBreak = mkBreak('columnBreak', '— فاصل عمود —');

/* ---------- إنشاء المحرر ---------- */
function createEditor(el, opts = {}) {
  return new Editor({
    element: el,
    content: opts.content || { type: 'doc', content: [{ type: 'paragraph' }] },
    editorProps: { attributes: { class: 'st-prose', dir: opts.dir || 'rtl', spellcheck: 'false' } },
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false, codeBlock: false, code: false, blockquote: false }),
      TextAlign.configure({ types: ['paragraph', 'heading'] }),
      TextStyleKit.configure({ lineHeight: false }),
      Highlight.configure({ multicolor: true }),
      Subscript, Superscript,
      TableKit.configure({ table: { resizable: true, HTMLAttributes: { class: 'st-table' } } }),
      ParaAttrs, TableAttrs, makeMathNode(false), makeMathNode(true), Exercise, ImageNode, FigureNode, VarTable, TextBox, PageBreak, ColumnBreak,
    ],
    onUpdate: opts.onUpdate, onSelectionUpdate: opts.onSelection, onTransaction: opts.onTransaction,
  });
}

/* إدراج معادلة: إن كان حقل معادلة قيد التحرير تُدرج فيه (أو يُستبدل المحدد)، وإلا تُنشأ عقدة جديدة وتدخل التحرير مباشرة */
function activeMathField() {
  const a = document.activeElement;
  return a && a.tagName === 'MATH-FIELD' ? a : null;
}
function insertMath(editor, latex, block) {
  const mf = activeMathField();
  if (mf) { mf.executeCommand(['insert', latex, { format: 'latex', focus: true, feedback: false }]); return 'field'; }
  const node = { type: block ? 'mathBlock' : 'math', attrs: { latex } };
  pendingEdit = true;
  editor.chain().focus().insertContent(node).run();
  return 'node';
}

window.StudioCore = {
  createEditor, insertMath, activeMathField, exList, addExercise, moveExercise, copyExercise, deleteExercise, updateExercise, gotoExercise, tbStyle, imgStyle, NodeSelection, TextSelection,
  latexToMarkup: (l, block) => mathHTML(l, !!block),
  MathfieldElement,
  version: '2.0',
};
