const fs = require('fs');
const path = require('path');

const root = process.cwd();
const skip = new Set(['node_modules', 'dist', '.expo', 'android', 'ios', 'assets', 'reports']);
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!skip.has(e.name)) walk(path.join(d, e.name)); }
    else if (/\.(tsx?|jsx?)$/.test(e.name)) files.push(path.join(d, e.name));
  }
})(root);

const colors = {};
const fonts = {};
const perFile = {};
function bump(obj, key, file) {
  (obj[key] = obj[key] || { count: 0, files: new Set() });
  obj[key].count++;
  obj[key].files.add(path.relative(root, file).replace(/\\/g, '/'));
}
let alertCalls = 0, hapticsCalls = 0, shadowBlocks = 0, rgbaCount = 0;
const alertFiles = {};
const hapticsFiles = {};
const shadowFiles = {};
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const rel = path.relative(root, f).replace(/\\/g, '/');
  perFile[rel] = {};
  for (const m of src.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) bump(colors, m[0].toLowerCase(), f);
  for (const m of src.matchAll(/rgba?\([^)]*\)/g)) rgbaCount++;
  for (const m of src.matchAll(/fontFamily:\s*'([^']+)'/g)) bump(fonts, m[1], f);
  const a = (src.match(/\balert\s*\(/g) || []).length;
  if (a) { alertCalls += a; alertFiles[rel] = a; }
  const h = (src.match(/Haptics\./g) || []).length;
  if (h) { hapticsCalls += h; hapticsFiles[rel] = h; }
  const s = (src.match(/(shadowColor|shadowOpacity|elevation):/g) || []).length;
  if (s > 2) { shadowBlocks += s; shadowFiles[rel] = s; }
}

const top = (obj, n) => Object.entries(obj).sort((a, b) => b[1].count - a[1].count).slice(0, n);
console.log('=== TOP HARDCODED HEX COLORS ===');
for (const [c, v] of top(colors, 20)) console.log(`${String(v.count).padStart(4)}x  ${c}  (${v.files.size} files)`);
console.log('\n=== HARDCODED fontFamily ===');
for (const [c, v] of top(fonts, 10)) console.log(`${String(v.count).padStart(4)}x  ${c}  (${v.files.size} files)`);
console.log('\nrgba() literals total:', rgbaCount);
console.log('\n=== alert() CALLS ===');
console.log('total:', alertCalls, Object.keys(alertFiles).length, 'files');
console.log(Object.entries(alertFiles).sort((a,b)=>b[1]-a[1]).map(([f,n])=>`${n} ${f}`).join('\n'));
console.log('\n=== Haptics CALLS ===');
console.log('total:', hapticsCalls, Object.keys(hapticsFiles).length, 'files');
console.log(Object.entries(hapticsFiles).sort((a,b)=>b[1]-a[1]).map(([f,n])=>`${n} ${f}`).join('\n'));
console.log('\n=== INLINE SHADOW PROPS ===');
console.log(Object.entries(shadowFiles).sort((a,b)=>b[1]-a[1]).map(([f,n])=>`${n} ${f}`).join('\n'));

console.log('\n=== FILES PER TOTAL HEX COLOR USES (top 20) ===');
const perFileColors = {};
for (const [c, v] of Object.entries(colors)) for (const f of v.files) perFileColors[f] = (perFileColors[f] || 0) + 1;
console.log(Object.entries(perFileColors).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([f,n])=>`${String(n).padStart(3)} ${f}`).join('\n'));
