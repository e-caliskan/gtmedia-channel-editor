/* node test.js [your.bin]   Without an argument a synthetic database is generated. */
const fs = require('fs'), assert = require('assert');
const Codec = require('./src/codec.js');
const CSV = require('./src/csv.js');
const { detectLang } = require('./src/i18n.js');
const schema = require('./src/schema.json');

function synthetic() {
  const L = Codec.buildLayout(schema);
  const rec = (sec, obj) => Codec.setMany(L, sec, { uid: 0, raw: new Uint8Array(L[sec].nodeSize) }, obj);
  const head = new Uint8Array(64);
  head.set(Buffer.from('*^_^*DB(^o^)'));
  const dv = new DataView(head.buffer);
  dv.setUint32(0x10, L.sat.nodeSize, true); dv.setUint32(0x18, L.tp.nodeSize, true); dv.setUint32(0x20, L.pg.nodeSize, true);
  const sat = [rec('sat', { id: 1908, name: 'Test Sat', lnb_low: 9750, lnb_high: 10600 })];
  const tp = [1, 2, 3].map(i => rec('tp', { id: i, sat_id: 1908, frq: 11000 + i, sym: 27500, pol: i % 2 }));
  const pg = Array.from({ length: 40 }, (_, i) => rec('pg', { id: 100 + i, sat_id: 1908, tp_id: 1 + (i % 3), name: 'CH ' + (i + 1), tv_flag: i % 4 ? 1 : 0, s_id: 500 + i, default_order: i + 1, volume: 10 }));
  return Codec.serialize({ L, head, tail: new Uint8Array(100 + 16 * 48), sat, tp, pg, fav: ['Movies', 'News'], favOk: true, favBase: 100 });
}

const orig = process.argv[2] ? new Uint8Array(fs.readFileSync(process.argv[2])) : synthetic();
let n = 0; const ok = m => console.log('  ok', ++n, m);

const db = Codec.parse(orig, schema);
assert(db.crcOk); ok('CRC verified');
console.log('   satellites', db.sat.length, 'TPs', db.tp.length, 'channels', db.pg.length);
assert(Buffer.from(Codec.serialize(db)).equals(Buffer.from(orig))); ok('unchanged database is written byte for byte');

const g = (r, k) => Codec.get(db.L, 'pg', r, k);
const names = db.pg.map(r => g(r, 'name'));
const db2 = Object.assign({}, db, { pg: db.pg.slice(), fav: db.fav.slice() });
db2.pg[0] = Codec.set(db.L, 'pg', db2.pg[0], 'name', 'TEST ĞÜŞİÖÇ');
db2.pg[1] = Codec.setMany(db.L, 'pg', db2.pg[1], { hide_flag: 1, lck_flag: 1, fav: 5 });
db2.pg.splice(0, 0, ...db2.pg.splice(10, 3));
db2.pg.splice(20, 2);
db2.fav[0] = 'Filmler';
const back = Codec.parse(Codec.serialize(db2), schema);
const bg = (i, k) => Codec.get(back.L, 'pg', back.pg[i], k);
assert(back.crcOk);
assert.strictEqual(back.pg.length, db.pg.length - 2);
assert.strictEqual(bg(0, 'name'), names[10]);
assert.strictEqual(bg(3, 'name'), 'TEST ĞÜŞİÖÇ');
assert.strictEqual(bg(4, 'hide_flag'), 1);
assert.strictEqual(bg(4, 'fav'), 5);
back.pg.forEach((r, i) => assert.strictEqual(bg(i, 'default_order'), i + 1));
assert.strictEqual(back.fav[0], 'Filmler');
ok('rename, flags, move, delete, order numbers and favorite names survive a reload');

const a = db.pg[1].raw, c = Codec.set(db.L, 'pg', db.pg[1], 'volume', 7).raw;
let diff = 0; for (let i = 0; i < a.length; i++) for (let k = 0; k < 8; k++) if (((a[i] >> k) & 1) !== ((c[i] >> k) & 1)) diff++;
assert(diff <= 5); ok('writing one field leaves neighbouring bits alone');

assert.throws(() => Codec.parse(orig.slice(0, 1000), schema));
const bad = new Uint8Array(orig); bad[0] = 0; assert.throws(() => Codec.parse(bad, schema), /signature/); ok('damaged files are rejected');

const t = Codec.addTp(db, { satId: Codec.get(db.L, 'sat', db.sat[0], 'id'), frq: 12207, pol: 0, sym: 27500 });
const added = Codec.parse(Codec.serialize(Object.assign({}, db, { tp: db.tp.concat(t) })), schema);
const last = k => Codec.get(added.L, 'tp', added.tp[added.tp.length - 1], k);
assert(added.crcOk);
assert.strictEqual(added.tp.length, db.tp.length + 1);
assert.strictEqual(added.pg.length, db.pg.length);
assert.deepStrictEqual([last('frq'), last('pol'), last('sym')], [12207, 0, 27500]);
assert.strictEqual(last('id'), Math.max(...db.tp.map(r => Codec.get(db.L, 'tp', r, 'id'))) + 1);
ok('added transponder survives a reload');

const sat = Codec.addSat(db, { name: 'New Sat', deg: -30, fromId: Codec.get(db.L, 'sat', db.sat[0], 'id') });
const withSat = Codec.parse(Codec.serialize(Object.assign({}, db, { sat: [sat].concat(db.sat) })), schema);
const first = k => Codec.get(withSat.L, 'sat', withSat.sat[0], k);
assert(withSat.crcOk);
assert.strictEqual(withSat.sat.length, db.sat.length + 1);
assert.strictEqual(first('name'), 'New Sat');
assert.strictEqual(Codec.degrees(first('longtitude')), -30);
assert.strictEqual(first('lnb_low'), Codec.get(db.L, 'sat', db.sat[0], 'lnb_low'));
assert.strictEqual(withSat.pg.length, db.pg.length);
ok('added satellite at the top of the list survives a reload');

const rows = [['a', 'b'], ['x;y,z', 'q"u'], ['ğüş', '']];
for (const d of [';', ',']) assert.deepStrictEqual(CSV.parse('﻿' + CSV.stringify(rows, d)).rows, rows);
ok('CSV round trip');

assert.strictEqual(detectLang(null, ['tr-TR', 'en']), 'tr');
assert.strictEqual(detectLang(null, ['de-DE', 'en-US']), 'en');
assert.strictEqual(detectLang(null, ['de-DE']), 'en');
assert.strictEqual(detectLang(null, []), 'en');
assert.strictEqual(detectLang('tr', ['en-US']), 'tr');
ok('language detection (default English)');
console.log('ALL TESTS PASSED');
