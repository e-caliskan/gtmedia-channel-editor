/* conf/*.xml dosyalarından bit düzeni şemasını üretir. */
const fs = require('fs');

function parseSchema(xmlPath) {
  const xml = fs.readFileSync(xmlPath, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const out = {};
  for (const sec of ['sat', 'tp', 'pg']) {
    const m = xml.match(new RegExp('<' + sec + '\\s([^>]*)>([\\s\\S]*?)</' + sec + '>'));
    if (!m) throw new Error('XML içinde <' + sec + '> yok: ' + xmlPath);
    const size = +/size="(\d+)"/.exec(m[1])[1];
    const fields = [];
    let bit = 0;
    for (const e of m[2].matchAll(/<elem\s+([^>]*?)(\/>|>([\s\S]*?)<\/elem>)/g)) {
      const a = {};
      for (const x of e[1].matchAll(/(\w+)="([^"]*)"/g)) a[x[1]] = x[2];
      bit += +(a.offset || 0);
      const f = {
        name: a.name, bit, size: +a.size, type: a.type || 'Integer',
        def: a.default === undefined ? 0 : (a.type === 'Text' ? a.default : +a.default),
        open: a.open !== 'false', readonly: a.readonly === 'true',
        order: a.order === undefined ? null : +a.order
      };
      if (a.min !== undefined) f.min = +a.min;
      if (a.max !== undefined) f.max = +a.max;
      const body = e[3] || '';
      const opts = [...body.matchAll(/<opt\s+value="(-?\d+)"\s+name="([^"]*)"/g)].map(o => [+o[1], o[2]]);
      if (opts.length) f.opts = opts;
      const trg = [...body.matchAll(/<trigger\s+from="(\d+)"\s+to="(\d+)"\s+elem_name="([^"]+)"\s+value="(\d+)"/g)]
        .map(t => ({ from: +t[1], to: +t[2], name: t[3], value: +t[4] }));
      if (trg.length) f.triggers = trg;
      fields.push(f);
      bit += f.size;
    }
    out[sec] = { size, fields };
    if (bit > size) throw new Error(sec + ' alanları düğüm boyutunu aşıyor: ' + bit + ' > ' + size);
  }
  return out;
}
module.exports = { parseSchema };
