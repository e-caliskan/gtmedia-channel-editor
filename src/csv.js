/* Küçük CSV okuyucu/yazıcı. Excel (Türkçe) ayracı ';' ile uyumlu; ',' ve sekme de okunur. */
(function (root) {
  'use strict';
  function stringify(rows, delim) {
    delim = delim || ';';
    const q = v => {
      v = v === null || v === undefined ? '' : String(v);
      return (v.includes(delim) || v.includes('"') || v.includes('\n') || v.includes('\r') || /^\s|\s$/.test(v)) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    return rows.map(r => r.map(q).join(delim)).join('\r\n') + '\r\n';
  }
  function detectDelim(text) {
    const first = text.split(/\r?\n/, 1)[0] || '';
    const cnt = c => first.split(c).length - 1;
    const best = [';', ',', '\t'].map(c => [c, cnt(c)]).sort((a, b) => b[1] - a[1])[0];
    return best[1] > 0 ? best[0] : ';';
  }
  function parse(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    const delim = detectDelim(text), rows = [];
    let row = [], f = '', inQ = false, i = 0;
    while (i < text.length) {
      const c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i += 2; continue; } inQ = false; i++; continue; }
        f += c; i++; continue;
      }
      if (c === '"' && f === '') { inQ = true; i++; continue; }
      if (c === delim) { row.push(f); f = ''; i++; continue; }
      if (c === '\r' || c === '\n') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); f = ''; i++;
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = []; continue;
      }
      f += c; i++;
    }
    if (f !== '' || row.length) { row.push(f); if (row.length > 1 || row[0] !== '') rows.push(row); }
    return { delim, rows };
  }
  const api = { stringify, parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CSV = api;
})(typeof self !== 'undefined' ? self : this);
