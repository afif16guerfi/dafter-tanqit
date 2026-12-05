// يبني حزمة المحرر (Tiptap + MathLive) إلى public/studio ويحدّث الخطوط وملف CSS الثابت.
// الاستعمال: cd studio-src && npm install && npm run build   (الناتج يُرفع مع المشروع، فلا حاجة لبناء على Render)
import { build } from 'esbuild';
import { cpSync, mkdirSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
const out = '../public/studio';
mkdirSync(out + '/fonts', { recursive: true });
await build({
  entryPoints: ['entry.js'], bundle: true, minify: true, format: 'iife', target: 'es2020',
  outfile: out + '/studio.bundle.js', legalComments: 'none', logLevel: 'info',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const ml = 'node_modules/mathlive';
for (const f of readdirSync(ml + '/fonts')) copyFileSync(`${ml}/fonts/${f}`, `${out}/fonts/${f}`);
copyFileSync(ml + '/mathlive-static.css', out + '/mathlive-static.css');
console.log('done');
