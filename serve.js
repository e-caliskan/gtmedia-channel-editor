// Local dev server: node serve.js [sample.bin]  ->  http://localhost:5173
const http = require('http'), fs = require('fs'), path = require('path');
const sample = process.argv[2];
http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  const f = u === '/' ? path.join(__dirname, 'docs', 'index.html') : u === '/sample.bin' ? sample : null;
  if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end('not found'); }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(5173, '127.0.0.1', () => console.log('http://localhost:5173'));
