/* node build.js -> docs/index.html (GitHub Pages) + KanalEditoru.html (offline copy). Same single file. */
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8').replace(/\r\n/g, '\n');
const rep = (s, key, val) => { if (!s.includes(key)) throw new Error('missing in template: ' + key); return s.replace(key, () => val); };
let html = src('index.html');
html = rep(html, '/*STYLE*/', src('style.css'));
html = rep(html, '/*SCHEMA*/', src('schema.json').trim());
html = rep(html, '/*I18N*/', src('i18n.js'));
html = rep(html, '/*CODEC*/', src('codec.js'));
html = rep(html, '/*CSV*/', src('csv.js'));
html = rep(html, '/*APP*/', src('app.js'));
fs.mkdirSync(path.join(__dirname, 'docs'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'docs', 'index.html'), html);
fs.writeFileSync(path.join(__dirname, 'KanalEditoru.html'), html);
console.log('docs/index.html + KanalEditoru.html written (' + (html.length / 1024).toFixed(0) + ' KB)');
