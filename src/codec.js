/* GTMedia V7/V8 UserDB (.bin) okuma/yazma katmanı.
 * Biçim (V8 Pro2 / 0618 yapılandırması ile doğrulandı):
 *   [0x00..0x3F]  başlık (64 bayt): imza "*^_^*DB(^o^)", data_len, düğüm boyutları/sayıları, crc ...
 *   uydular   : sat_cnt  x sat_node_size
 *   4 bayt    : tp_cnt
 *   TP'ler    : tp_cnt   x tp_node_size
 *   4 bayt    : pg_cnt
 *   kanallar  : pg_cnt   x pg_node_size
 *   kuyruk    : ssdata_len bayt (içinde 16 favori grup adı, 48 bayt UTF-16LE x 16 en sonda)
 * Alanlar kayıt içinde LSB-önce bit paketli; XML'deki offset özniteliği "alandan önce atlanan bit"tir.
 * CRC = CRC-32/MPEG-2 (poly 04C11DB7, init FFFFFFFF, xorout 0) üzerinde [64, 64+data_len).
 */
(function (root) {
  'use strict';
  var MAGIC = '*^_^*DB(^o^)';
  var HEAD = 64;
  var FAV_COUNT = 16, FAV_STRIDE = 48;

  var CRC_TAB = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = (n << 24) >>> 0;
      for (var k = 0; k < 8; k++) c = (c & 0x80000000) ? (((c << 1) ^ 0x04C11DB7) >>> 0) : ((c << 1) >>> 0);
      t[n] = c;
    }
    return t;
  })();
  function crc32mpeg2(buf, start, end) {
    var c = 0xFFFFFFFF;
    for (var i = start; i < end; i++) c = (CRC_TAB[((c >>> 24) ^ buf[i]) & 255] ^ (c << 8)) >>> 0;
    return c >>> 0;
  }

  function getBits(raw, bit, size) {
    var v = 0, mul = 1;
    for (var i = 0; i < size;) {
      var p = bit + i, sh = p & 7, take = Math.min(8 - sh, size - i);
      v += ((raw[p >> 3] >> sh) & ((1 << take) - 1)) * mul;
      mul *= (1 << take);
      i += take;
    }
    return v;
  }
  function setBits(raw, bit, size, value) {
    value = Math.max(0, Math.floor(value));
    for (var i = 0; i < size;) {
      var p = bit + i, sh = p & 7, take = Math.min(8 - sh, size - i);
      var mask = ((1 << take) - 1) << sh;
      var part = (Math.floor(value / Math.pow(2, i)) % (1 << take)) << sh;
      raw[p >> 3] = (raw[p >> 3] & ~mask) | part;
      i += take;
    }
  }
  function getText(raw, bit, size) {
    var s = '', a = bit >> 3, n = size >> 4;
    for (var i = 0; i < n; i++) {
      var c = raw[a + i * 2] | (raw[a + i * 2 + 1] << 8);
      if (!c) break;
      s += String.fromCharCode(c);
    }
    return s;
  }
  function setText(raw, bit, size, str) {
    var a = bit >> 3, n = size >> 4;
    for (var i = 0; i < n; i++) {
      var c = i < str.length ? str.charCodeAt(i) : 0;
      raw[a + i * 2] = c & 255;
      raw[a + i * 2 + 1] = c >> 8;
    }
  }

  /* schema: {sat:{size,fields:[{name,bit,size,type,opts,...}]}, tp:..., pg:...} */
  function buildLayout(schema) {
    var L = {};
    ['sat', 'tp', 'pg'].forEach(function (k) {
      var f = {};
      schema[k].fields.forEach(function (x) { f[x.name] = x; });
      L[k] = { nodeSize: schema[k].size / 8, fields: schema[k].fields, f: f };
    });
    return L;
  }

  function get(L, section, rec, name) {
    var d = L[section].f[name];
    if (!d) throw new Error('Unknown field: ' + section + '.' + name);
    return d.type === 'Text' ? getText(rec.raw, d.bit, d.size) : getBits(rec.raw, d.bit, d.size);
  }
  /* Kayıtlar değişmez kabul edilir: set yeni bir kayıt döndürür (uid korunur). */
  function set(L, section, rec, name, value) {
    var d = L[section].f[name];
    if (!d) throw new Error('Unknown field: ' + section + '.' + name);
    var raw = new Uint8Array(rec.raw);
    if (d.type === 'Text') setText(raw, d.bit, d.size, String(value));
    else {
      var max = d.size >= 32 ? 4294967295 : (Math.pow(2, d.size) - 1);
      setBits(raw, d.bit, d.size, Math.min(max, Math.max(0, +value || 0)));
    }
    return { uid: rec.uid, raw: raw };
  }
  function setMany(L, section, rec, obj) {
    var r = rec;
    for (var k in obj) r = set(L, section, r, k, obj[k]);
    return r;
  }

  function fail(en, tr) { var e = new Error(en); e.tr = tr; throw e; }

  var uidSeq = 1;
  function parse(buf, schema) {
    var b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    var L = buildLayout(schema);
    if (b.length < HEAD) fail('The file is too small.', 'Dosya çok küçük.');
    var magic = '';
    for (var i = 0; i < MAGIC.length; i++) magic += String.fromCharCode(b[i]);
    if (magic !== MAGIC) fail('This is not a GTMedia UserDB file (signature mismatch).', 'Bu bir GTMedia UserDB dosyası değil (imza uyuşmuyor).');
    var dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    var u32 = function (o) { return dv.getUint32(o, true); };
    var h = {
      dataLen: u32(0x0c), satN: u32(0x10), satC: u32(0x14), tpN: u32(0x18), tpC: u32(0x1c),
      pgN: u32(0x20), pgC: u32(0x24), crc: u32(0x30), ssLen: u32(0x34)
    };
    if (h.satN !== L.sat.nodeSize || h.tpN !== L.tp.nodeSize || h.pgN !== L.pg.nodeSize)
      fail('Record sizes do not match this layout (satellite ' + h.satN + ', TP ' + h.tpN + ', channel ' + h.pgN + ' bytes; expected ' + L.sat.nodeSize + ' / ' + L.tp.nodeSize + ' / ' + L.pg.nodeSize + '). It may come from a different model.',
        'Kayıt boyutları bu yapılandırmayla uyuşmuyor (uydu ' + h.satN + ', TP ' + h.tpN + ', kanal ' + h.pgN + ' bayt; beklenen ' + L.sat.nodeSize + ' / ' + L.tp.nodeSize + ' / ' + L.pg.nodeSize + '). Farklı model dosyası olabilir.');
    var expLen = h.satC * h.satN + 4 + h.tpC * h.tpN + 4 + h.pgC * h.pgN;
    if (expLen !== h.dataLen || HEAD + h.dataLen + h.ssLen !== b.length)
      fail('File length does not match the header; the file is damaged or in a different format.', 'Dosya uzunluğu başlıktaki değerlerle uyuşmuyor; dosya bozuk veya farklı biçimde.');
    var calc = crc32mpeg2(b, HEAD, HEAD + h.dataLen);
    var o = HEAD;
    function take(n, c, sz) {
      var a = [];
      for (var i = 0; i < c; i++) { a.push({ uid: uidSeq++, raw: b.slice(o, o + sz) }); o += sz; }
      return a;
    }
    var sat = take(0, h.satC, h.satN);
    var tpCnt = u32(o); o += 4;
    var tp = take(0, h.tpC, h.tpN);
    var pgCnt = u32(o); o += 4;
    if (tpCnt !== h.tpC || pgCnt !== h.pgC) fail('Section counters do not match the header.', 'Bölüm sayaçları başlıkla uyuşmuyor.');
    var pg = take(0, h.pgC, h.pgN);
    var tail = b.slice(o, o + h.ssLen);
    var fav = [];
    var favBase = tail.length - FAV_COUNT * FAV_STRIDE;
    var favOk = favBase >= 0;
    if (favOk) for (var g = 0; g < FAV_COUNT; g++) fav.push(getText(tail, (favBase + g * FAV_STRIDE) * 8, FAV_STRIDE * 8));
    return {
      L: L, head: b.slice(0, HEAD), tail: tail, sat: sat, tp: tp, pg: pg,
      fav: fav, favOk: favOk, favBase: favBase, crcStored: h.crc, crcOk: calc === h.crc, crcCalc: calc
    };
  }

  /* New transponder record. Radio settings (22 kHz, tuner type) are copied from the
   * closest existing one, preferably on the same satellite and polarization. */
  var newUid = -1;
  function addTp(db, t) {
    var v = function (r, k) { return get(db.L, 'tp', r, k); };
    var best = null, score = Infinity, maxId = 0;
    db.tp.forEach(function (r) {
      maxId = Math.max(maxId, v(r, 'id'));
      var s = Math.abs(v(r, 'frq') - t.frq) + (v(r, 'sat_id') === t.satId ? 0 : 1e6) + (v(r, 'pol') === t.pol ? 0 : 1e4);
      if (s < score) { score = s; best = r; }
    });
    if (!best || maxId >= 65535) fail('Cannot add a transponder to this file.', 'Bu dosyaya transponder eklenemiyor.');
    return setMany(db.L, 'tp', { uid: newUid--, raw: best.raw }, {
      id: maxId + 1, sat_id: t.satId, frq: t.frq, sym: t.sym, pol: t.pol,
      nit_pid: 0, pat_version: 0, is_scramble: 0, mark_sts: 0, emm_num: 0, pls_num: 0
    });
  }

  /* Position is stored as degrees x 50; 0x4000 marks a western longitude. */
  function degrees(raw) { return raw & 0x4000 ? -(raw & 0x3fff) / 50 : raw / 50; }
  function rawPosition(deg) { return Math.round(Math.abs(deg) * 50) + (deg < 0 ? 0x4000 : 0); }
  /* New satellite: LNB and switch settings are copied from the satellite with id fromId. */
  function addSat(db, s) {
    var maxId = 0, src = null;
    db.sat.forEach(function (r) {
      var id = get(db.L, 'sat', r, 'id'); maxId = Math.max(maxId, id); if (id === s.fromId) src = r;
    });
    if (!src || maxId >= 65535) fail('Cannot add a satellite to this file.', 'Bu dosyaya uydu eklenemiyor.');
    return setMany(db.L, 'sat', { uid: newUid--, raw: src.raw }, { id: maxId + 1, name: s.name, longtitude: rawPosition(s.deg) });
  }

  function serialize(db) {
    var L = db.L, satN = L.sat.nodeSize, tpN = L.tp.nodeSize, pgN = L.pg.nodeSize;
    var dataLen = db.sat.length * satN + 4 + db.tp.length * tpN + 4 + db.pg.length * pgN;
    var out = new Uint8Array(HEAD + dataLen + db.tail.length);
    out.set(db.head, 0);
    var dv = new DataView(out.buffer);
    dv.setUint32(0x0c, dataLen, true);
    dv.setUint32(0x14, db.sat.length, true);
    dv.setUint32(0x1c, db.tp.length, true);
    dv.setUint32(0x24, db.pg.length, true);
    var o = HEAD, i;
    for (i = 0; i < db.sat.length; i++) { out.set(db.sat[i].raw, o); o += satN; }
    dv.setUint32(o, db.tp.length, true); o += 4;
    for (i = 0; i < db.tp.length; i++) { out.set(db.tp[i].raw, o); o += tpN; }
    dv.setUint32(o, db.pg.length, true); o += 4;
    var pgDef = L.pg.f.default_order;
    for (i = 0; i < db.pg.length; i++) {
      var raw = db.pg[i].raw;
      if (pgDef && getBits(raw, pgDef.bit, pgDef.size) !== i + 1) {
        raw = new Uint8Array(raw);
        setBits(raw, pgDef.bit, pgDef.size, i + 1);
      }
      out.set(raw, o); o += pgN;
    }
    var tail = new Uint8Array(db.tail);
    if (db.favOk) for (var g = 0; g < FAV_COUNT; g++) setText(tail, (db.favBase + g * FAV_STRIDE) * 8, FAV_STRIDE * 8, db.fav[g] || '');
    out.set(tail, o);
    dv.setUint32(0x34, tail.length, true);
    dv.setUint32(0x30, crc32mpeg2(out, HEAD, HEAD + dataLen), true);
    return out;
  }

  var api = {
    parse: parse, serialize: serialize, get: get, set: set, setMany: setMany, addTp: addTp, addSat: addSat, degrees: degrees,
    buildLayout: buildLayout, crc32mpeg2: crc32mpeg2, getBits: getBits, setBits: setBits,
    FAV_COUNT: FAV_COUNT
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Codec = api;
})(typeof self !== 'undefined' ? self : this);
