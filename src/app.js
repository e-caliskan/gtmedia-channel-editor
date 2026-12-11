'use strict';
/* global Codec, CSV, SCHEMA, T, LANG, LANG_KEY */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const collator = new Intl.Collator('tr', { numeric: true, sensitivity: 'base' });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Case-insensitive match that treats I/İ/ı/i alike, in both languages
const fold = s => s.toLocaleLowerCase('tr').replace(/ı/g, 'i');

/* ------------------------------------------------------------------ durum */
const S = {
  db: null, file: '', dirty: false, tab: 'pg', sel: new Set(), anchor: -1,
  sort: { pg: null, sat: null, tp: null }, q: '', ftypes: new Set(), fsat: 'all',
  undo: [], redo: [], maps: null, view: [], byUid: new Map(), vt: null, favLoaded: false
};
const G = (sec, rec, name) => Codec.get(S.db.L, sec, rec, name);
const P = (sec, rec, name, v) => Codec.set(S.db.L, sec, rec, name, v);
const PM = (sec, rec, obj) => Codec.setMany(S.db.L, sec, rec, obj);

// [English, Türkçe]
const LABEL = {
  name: ['Name', 'Ad'], v_pid: ['Video PID', 'Video PID'], p_pid: ['PCR PID', 'PCR PID'], a_pid1: ['Audio 1 PID', 'Ses 1 PID'],
  a_type1: ['Audio 1 type', 'Ses 1 türü'], a_pid2: ['Audio 2 PID', 'Ses 2 PID'], a_type2: ['Audio 2 type', 'Ses 2 türü'],
  audio_track: ['Audio track', 'Ses kanalı'], s_id: ['Service ID (SID)', 'Servis ID (SID)'], volume: ['Volume', 'Ses seviyesi'],
  hide_flag: ['Hidden', 'Gizli'], lck_flag: ['Locked', 'Kilitli'], skp_flag: ['Skip', 'Atla'], tv_flag: ['TV (off = radio)', 'TV (kapalı = radyo)'],
  service_type: ['Service type', 'Servis türü'], video_type: ['Video type', 'Video türü'], is_scramble: ['Scrambled', 'Şifreli'],
  orig_net_id: ['Original network ID', 'Orijinal ağ ID'], ts_id: ['TS ID', 'TS ID'], lcn: ['LCN', 'LCN'], ca_system_id: ['CA system ID', 'CA sistem ID'],
  pmt_pid: ['PMT PID', 'PMT PID'], id: ['ID', 'ID'], sat_id: ['Satellite ID', 'Uydu ID'], tp_id: ['TP ID', 'TP ID'],
  default_order: ['Default order', 'Varsayılan sıra'], audio_channel: ['Audio channel no', 'Ses kanal no'], audio_ch_num: ['Audio count', 'Ses sayısı'],
  is_audio_channel_modify: ['Audio channel changed', 'Ses kanalı değişti'], plp_id: ['PLP ID', 'PLP ID'], plp_index: ['PLP index', 'PLP sırası'],
  ecm_num: ['ECM count', 'ECM sayısı'], bq_flag: ['BQ flag', 'BQ bayrağı'], longtitude: ['Position (raw: degrees×50, +16384 = West)', 'Konum (ham: derece×50, +16384 = Batı)'],
  lnb_type: ['LNB type', 'LNB türü'], lnb_low: ['LNB low (MHz)', 'LNB alt (MHz)'], lnb_high: ['LNB high (MHz)', 'LNB üst (MHz)'], '22K': ['22 kHz', '22 kHz'],
  v12: ['12V', '12V'], diseqc_type: ['DiSEqC', 'DiSEqC'], diseqc_port: ['DiSEqC port', 'DiSEqC portu'], diseqc11_type: ['DiSEqC 1.1', 'DiSEqC 1.1'],
  'diseqc_port1.1': ['DiSEqC 1.1 port', 'DiSEqC 1.1 portu'], lnb_power: ['LNB power', 'LNB gücü'], motor_type: ['Motor', 'Motor'], tuner_index: ['Tuner', 'Tuner'],
  position: ['Motor position', 'Pozisyon'], toneburst: ['Toneburst', 'Toneburst'], positioner_type: ['Positioner', 'Konumlayıcı'], scan_mode: ['Scan mode', 'Tarama modu'],
  frq: ['Frequency (MHz)', 'Frekans (MHz)'], sym: ['Symbol rate', 'Sembol hızı'], pol: ['Polarization', 'Polarizasyon'], is_on22k: ['22 kHz', '22 kHz'],
  pls_num: ['PLS', 'PLS'], nit_pid: ['NIT PID', 'NIT PID'], pat_version: ['PAT version', 'PAT sürümü'], nim_type: ['NIM type', 'NIM türü'],
  nim_modulate: ['Modulation', 'Modülasyon'], mark_sts: ['Mark', 'İşaret'], fav: ['Favorite', 'Favori']
};
const labelOf = k => (LABEL[k] ? T(...LABEL[k]) : k);
const LOCKED = { pg: ['id', 'sat_id', 'tp_id', 'default_order'], tp: ['id', 'sat_id'], sat: ['id'] };

/* ------------------------------------------------------------- yardımcılar */
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms);
}
function popMenu(anchor, items) {
  closeMenu();
  const m = document.createElement('div'); m.className = 'menu'; m.id = 'popmenu';
  items.forEach(it => {
    if (it === '-') { m.appendChild(document.createElement('hr')); return; }
    const b = document.createElement('button'); b.textContent = it.label;
    b.onclick = () => { closeMenu(); it.fn(); }; m.appendChild(b);
  });
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.min(r.left, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = Math.min(r.bottom + 4, innerHeight - m.offsetHeight - 8) + 'px';
  // Menü dışına basınca kapat; menü içindeki basış kapatmamalı, yoksa tıklama hedefe ulaşmaz.
  const outside = e => { if (m.contains(e.target)) return; document.removeEventListener('mousedown', outside, true); closeMenu(); };
  setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
}
function closeMenu() { const m = $('#popmenu'); if (m) m.remove(); }
function modal({ title, body, ok = T('OK', 'Tamam'), onOk, onCancel, cancel = T('Cancel', 'Vazgeç') }) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal"><h3>${esc(title)}</h3><div class="mbody">${body}</div><div class="row">` +
    `<button class="btn" data-x="c">${esc(cancel)}</button><button class="btn primary" data-x="o">${esc(ok)}</button></div></div>`;
  let done = false;
  const close = () => { bg.remove(); if (!done && onCancel) onCancel(); };
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  bg.querySelector('[data-x=c]').onclick = close;
  const go = () => { if (onOk(bg) !== false) { done = true; close(); } };
  bg.querySelector('[data-x=o]').onclick = go;
  bg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') go(); if (e.key === 'Escape') close(); });
  $('#modalRoot').appendChild(bg);
  const f = bg.querySelector('input,select'); if (f) { f.focus(); if (f.select) f.select(); }
}
const optLabel = (f, v) => { const o = (f.opts || []).find(x => x[0] === v); return o ? o[1] : String(v); };

/* ----------------------------------------------------------- geçmiş (undo) */
const snap = () => ({ sat: S.db.sat, tp: S.db.tp, pg: S.db.pg, fav: S.db.fav });
function commit(label, fn) {
  const d = S.db; if (!d) return;
  S.undo.push({ label, s: snap() }); if (S.undo.length > 200) S.undo.shift(); S.redo = [];
  d.sat = d.sat.slice(); d.tp = d.tp.slice(); d.pg = d.pg.slice(); d.fav = d.fav.slice();
  fn(d); S.dirty = true; afterChange(); toast(label);
}
function undo() {
  const e = S.undo.pop(); if (!e) return;
  S.redo.push({ label: e.label, s: snap() }); Object.assign(S.db, e.s); S.dirty = true; afterChange(); toast(T('Undone: ', 'Geri alındı: ') + e.label);
}
function redo() {
  const e = S.redo.pop(); if (!e) return;
  S.undo.push({ label: e.label, s: snap() }); Object.assign(S.db, e.s); S.dirty = true; afterChange(); toast(T('Redone: ', 'İleri alındı: ') + e.label);
}

/* --------------------------------------------------------------- dosya aç/kaydet */
async function openFile(file, handle) {
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    const db = Codec.parse(buf, SCHEMA);
    S.handle = handle || null; S.orig = buf; S.backupAsked = false;
    S.db = db; S.file = file.name; S.dirty = false; S.sel.clear(); S.anchor = -1; S.undo = []; S.redo = [];
    S.sort = { pg: null, sat: null, tp: null }; S.q = ''; S.ftypes = new Set(); S.fsat = 'all'; S.tab = 'pg';
    buildMaps();
    const bn = $('#banner');
    bn.className = 'banner bad'; bn.textContent = crcWarning(); bn.hidden = db.crcOk;
    $('#empty').hidden = true; $('#work').hidden = false; $('#tabs').hidden = false;
    $('#btnSave').disabled = false; $('#btnSaveAs').disabled = false;
    setTab('pg'); toast(T('File opened: ', 'Dosya açıldı: ') + file.name);
  } catch (err) {
    alert(T('Could not open the file:\n', 'Dosya açılamadı:\n') + errText(err));
  }
}
const BIN_TYPES = [{ description: 'GTMedia DB', accept: { 'application/octet-stream': ['.bin'] } }];
async function writeHandle(h, blob) {
  if (h.queryPermission && (await h.queryPermission({ mode: 'readwrite' })) !== 'granted' &&
    h.requestPermission && (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error(T('Write permission was not granted.', 'Dosyaya yazma izni verilmedi.'));
  const w = await h.createWritable(); await w.write(blob); await w.close();
}
function askOverwrite() { // ilk kayıtta: orijinalin üzerine yazılacağını söyle, yedek önerir
  return new Promise(res => modal({
    title: T('The file will be overwritten', 'Dosyanın üzerine yazılacak'), ok: T('Overwrite', 'Üzerine yaz'),
    body: '<p><b>' + esc(S.file) + '</b> ' + T('will be replaced with your edited version.', 'dosyası düzenlediğiniz haliyle değiştirilecek.') + '</p>' +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="m_bak" checked> ' + T('Download a backup of the original first (recommended)', 'Önce orijinalin yedeğini indir (önerilir)') + '</label>' +
      '<p class="muted">' + T('The backup goes to your downloads folder as', 'Yedek, indirilenler klasörüne şu adla iner:') + ' <code>' + esc(backupName()) + '</code>. ' +
      T('You are asked only once per opened file.', 'Bu soru her açılan dosya için yalnızca bir kez sorulur.') + '</p>',
    onOk: bg => {
      if (bg.querySelector('#m_bak').checked) download(new Blob([S.orig], { type: 'application/octet-stream' }), backupName());
      res(true);
    },
    onCancel: () => res(false)
  }));
}
async function saveFile(asNew) {
  if (!S.db) return;
  const out = Codec.serialize(S.db);
  const check = Codec.parse(out, SCHEMA); // kendi çıktımızı yeniden okuyup doğrula
  if (!check.crcOk || check.pg.length !== S.db.pg.length || check.tp.length !== S.db.tp.length || check.sat.length !== S.db.sat.length) {
    alert(T('Verification of the output failed; nothing was written.', 'Kayıt doğrulaması başarısız oldu, dosya yazılmadı.')); return;
  }
  const blob = new Blob([out], { type: 'application/octet-stream' });
  try {
    if (asNew !== true && S.handle) {
      if (!S.backupAsked) { if (!(await askOverwrite())) return; S.backupAsked = true; }
      await writeHandle(S.handle, blob);
    } else if (window.showSaveFilePicker) {
      const h = await showSaveFilePicker({ suggestedName: S.file, types: BIN_TYPES });
      await writeHandle(h, blob); S.handle = h; S.file = h.name; S.backupAsked = true;
    } else {
      download(blob, S.file);
      S.dirty = false; renderHeader();
      toast(T('This browser cannot overwrite files, so the file was downloaded. Copy it over the old one (Chrome/Edge recommended).', 'Bu tarayıcı dosyanın üzerine yazamıyor; dosya indirildi. Eskisinin yerine kopyalayın (Chrome/Edge önerilir).'), 6000); return;
    }
    S.dirty = false; renderHeader(); toast(T('Saved: ', 'Kaydedildi: ') + S.file + ' (' + out.length.toLocaleString(LANG) + T(' bytes, CRC valid)', ' bayt, CRC geçerli)'));
  } catch (e) { if (e.name !== 'AbortError') alert(T('Could not save: ', 'Kaydedilemedi: ') + errText(e)); }
}
async function pickAndOpen() {
  if (!window.showOpenFilePicker) { $('#file').click(); return; }
  try {
    const [h] = await showOpenFilePicker({ types: BIN_TYPES });
    await openFile(await h.getFile(), h);
  } catch (e) {
    if (e.name === 'AbortError') return;
    if (e.name === 'SecurityError') { $('#file').click(); return; }
    alert(T('Could not pick the file: ', 'Dosya seçilemedi: ') + e.message);
  }
}

/* ----------------------------------------------------------------- türetilmiş veri */
function buildMaps() {
  const d = S.db, m = { satById: new Map(), tpById: new Map(), tpPerSat: new Map(), chPerTp: new Map(), chPerSat: new Map() };
  S.byUid = new Map();
  const inc = (mp, k) => mp.set(k, (mp.get(k) || 0) + 1);
  d.sat.forEach(r => { m.satById.set(G('sat', r, 'id'), r); S.byUid.set(r.uid, { sec: 'sat', rec: r }); });
  d.tp.forEach(r => { m.tpById.set(G('tp', r, 'id'), r); inc(m.tpPerSat, G('tp', r, 'sat_id')); S.byUid.set(r.uid, { sec: 'tp', rec: r }); });
  d.pg.forEach(r => { inc(m.chPerTp, G('pg', r, 'tp_id')); inc(m.chPerSat, G('pg', r, 'sat_id')); S.byUid.set(r.uid, { sec: 'pg', rec: r }); });
  S.maps = m;
}
const satName = id => { const r = S.maps.satById.get(id); return r ? G('sat', r, 'name').trim() : '#' + id; };
const polTxt = v => (v === 1 ? 'V' : 'H');
function tpText(id) {
  const r = S.maps.tpById.get(id); if (!r) return '#' + id;
  return G('tp', r, 'frq') + ' ' + polTxt(G('tp', r, 'pol')) + ' ' + G('tp', r, 'sym');
}
function favChips(v) {
  const out = [];
  for (let i = 0; i < Codec.FAV_COUNT; i++) if ((v >> i) & 1) out.push(i);
  return out;
}

const COLS = {
  pg: [
    { k: 'chk', w: '34px', t: '' },
    { k: 'no', w: '56px', t: '#', sv: r => r.idx },
    { k: 'name', w: 'minmax(200px,2fr)', t: ['Channel name', 'Kanal adı'], sv: r => r.name },
    { k: 'type', w: '84px', t: ['Type', 'Tür'], sv: r => (r.tv ? 0 : 1) },
    { k: 'sat', w: 'minmax(120px,1fr)', t: ['Satellite', 'Uydu'], sv: r => r.sat },
    { k: 'tp', w: '150px', t: ['Frequency', 'Frekans'], sv: r => r.frq * 10 + r.polv },
    { k: 'sid', w: '64px', t: 'SID', sv: r => r.sid },
    { k: 'vp', w: '64px', t: 'V-PID', sv: r => r.vpid },
    { k: 'ap', w: '64px', t: 'A-PID', sv: r => r.apid },
    { k: 'flags', w: '150px', t: ['Status', 'Durum'], sv: r => r.hide * 4 + r.lck * 2 + r.skp },
    { k: 'fav', w: '140px', t: ['Favorite', 'Favori'], sv: r => r.fav }
  ],
  sat: [
    { k: 'chk', w: '34px', t: '' },
    { k: 'no', w: '56px', t: '#', sv: r => r.idx },
    { k: 'name', w: 'minmax(200px,2fr)', t: ['Satellite name', 'Uydu adı'], sv: r => r.name },
    { k: 'lng', w: '110px', t: ['Position', 'Konum'], sv: r => Codec.degrees(r.lng) },
    { k: 'lnb', w: '150px', t: 'LNB', sv: r => r.low },
    { k: 'ntp', w: '90px', t: ['TP count', 'TP sayısı'], sv: r => r.ntp },
    { k: 'nch', w: '90px', t: ['Channels', 'Kanal'], sv: r => r.nch }
  ],
  tp: [
    { k: 'chk', w: '34px', t: '' },
    { k: 'no', w: '56px', t: '#', sv: r => r.idx },
    { k: 'sat', w: 'minmax(160px,2fr)', t: ['Satellite', 'Uydu'], sv: r => r.sat },
    { k: 'frq', w: '100px', t: ['Frequency', 'Frekans'], sv: r => r.frq },
    { k: 'pol', w: '60px', t: 'Pol.', sv: r => r.polv },
    { k: 'sym', w: '100px', t: ['Symbol', 'Sembol'], sv: r => r.sym },
    { k: 'nch', w: '90px', t: ['Channels', 'Kanal'], sv: r => r.nch }
  ]
};

function baseRows() {
  const d = S.db, m = S.maps;
  if (S.tab === 'pg') {
    return d.pg.map((rec, idx) => {
      const tpr = m.tpById.get(G('pg', rec, 'tp_id'));
      return {
        uid: rec.uid, rec, idx: idx + 1, name: G('pg', rec, 'name'), tv: G('pg', rec, 'tv_flag'),
        scr: G('pg', rec, 'is_scramble'), satId: G('pg', rec, 'sat_id'), sat: satName(G('pg', rec, 'sat_id')),
        tpTxt: tpText(G('pg', rec, 'tp_id')), frq: tpr ? G('tp', tpr, 'frq') : 0, polv: tpr ? G('tp', tpr, 'pol') : 0,
        sid: G('pg', rec, 's_id'), vpid: G('pg', rec, 'v_pid'), apid: G('pg', rec, 'a_pid1'),
        hide: G('pg', rec, 'hide_flag'), lck: G('pg', rec, 'lck_flag'), skp: G('pg', rec, 'skp_flag'), fav: G('pg', rec, 'fav')
      };
    });
  }
  if (S.tab === 'sat') {
    return d.sat.map((rec, idx) => {
      const id = G('sat', rec, 'id'), lng = G('sat', rec, 'longtitude');
      return {
        uid: rec.uid, rec, idx: idx + 1, id, name: G('sat', rec, 'name').trim(), lng, low: G('sat', rec, 'lnb_low'), high: G('sat', rec, 'lnb_high'),
        ntp: m.tpPerSat.get(id) || 0, nch: m.chPerSat.get(id) || 0
      };
    });
  }
  return d.tp.map((rec, idx) => {
    const sid = G('tp', rec, 'sat_id'), id = G('tp', rec, 'id');
    return {
      uid: rec.uid, rec, idx: idx + 1, id, satId: sid, sat: satName(sid), frq: G('tp', rec, 'frq'), polv: G('tp', rec, 'pol'),
      sym: G('tp', rec, 'sym'), nch: m.chPerTp.get(id) || 0
    };
  });
}
function computeView() {
  let rows = baseRows();
  const q = fold(S.q.trim());
  if (S.tab === 'pg') {
    if (S.fsat !== 'all') rows = rows.filter(r => String(r.satId) === S.fsat);
    const groups = activeFilters();
    if (groups.length) rows = rows.filter(r => groups.every(g => g.some(p => p(r))));
    if (q) rows = rows.filter(r => fold(r.name).includes(q) || String(r.sid) === q || r.tpTxt.startsWith(q) || fold(r.sat).includes(q));
  } else if (S.tab === 'sat') {
    if (q) rows = rows.filter(r => fold(r.name).includes(q));
  } else {
    if (S.fsat !== 'all') rows = rows.filter(r => String(r.satId) === S.fsat);
    if (q) rows = rows.filter(r => String(r.frq).startsWith(q) || fold(r.sat).includes(q));
  }
  const so = S.sort[S.tab];
  if (so) {
    const col = COLS[S.tab].find(c => c.k === so.k);
    const dir = so.dir;
    rows = rows.map((r, i) => [r, i]).sort((a, b) => {
      const x = col.sv(a[0]), y = col.sv(b[0]);
      const c = typeof x === 'string' ? collator.compare(x, y) : x - y;
      return (c * dir) || (a[1] - b[1]);
    }).map(x => x[0]);
  }
  S.view = rows;
}
/* Çoklu filtre: aynı grup içinde "veya", gruplar arasında "ve". */
const FPRED = { tv: r => r.tv === 1, radio: r => r.tv === 0, enc: r => r.scr === 1, free: r => r.scr === 0, hide: r => r.hide === 1, lock: r => r.lck === 1, skip: r => r.skp === 1, nofav: r => r.fav === 0 };
const filterGroups = () => [
  { t: T('Type', 'Tür'), items: [['tv', 'TV'], ['radio', T('Radio', 'Radyo')]] },
  { t: T('Encryption', 'Şifreleme'), items: [['enc', T('Scrambled', 'Şifreli')], ['free', T('Free to air', 'Şifresiz')]] },
  { t: T('Status', 'Durum'), items: [['hide', T('Hidden', 'Gizli')], ['lock', T('Locked', 'Kilitli')], ['skip', T('Skipped', 'Atlanan')]] },
  { t: T('Favorite', 'Favori'), items: [['nofav', T('No favorite', 'Favorisiz')], ...S.db.fav.map((n, i) => ['fav' + i, n])] }
];
function activeFilters() {
  const pred = k => FPRED[k] || (r => ((r.fav >> (+k.slice(3))) & 1) === 1);
  return filterGroups().map(g => g.items.filter(([k]) => S.ftypes.has(k)).map(([k]) => pred(k))).filter(g => g.length);
}
const filterLabel = () => T('Filter: ', 'Filtre: ') + (S.ftypes.size ? S.ftypes.size + T(' selected', ' seçili') : T('All', 'Tümü')) + ' ▾';
function toggleFilterPanel(anchor) {
  if ($('#popmenu')) { closeMenu(); return; }
  const m = document.createElement('div'); m.className = 'menu filt'; m.id = 'popmenu';
  m.innerHTML = filterGroups().map(g => '<div class="fh">' + esc(g.t) + '</div>' + g.items.map(([k, n]) =>
    '<label><input type="checkbox" data-fk="' + k + '" ' + (S.ftypes.has(k) ? 'checked' : '') + '> ' + esc(n) + '</label>').join('')).join('') +
    '<hr><button data-clear>' + T('Clear filter', 'Filtreyi temizle') + '</button><div class="fn">' + T('Choices in one group combine with “or”, different groups with “and”.', 'Aynı gruptakiler “veya”, farklı gruplar “ve” ile birleşir.') + '</div>';
  m.addEventListener('change', e => {
    const k = e.target.dataset.fk; if (!k) return;
    e.target.checked ? S.ftypes.add(k) : S.ftypes.delete(k); anchor.textContent = filterLabel(); refresh();
  });
  m.addEventListener('click', e => {
    if (e.target.dataset.clear !== undefined) { S.ftypes.clear(); $$('input', m).forEach(i => { i.checked = false; }); anchor.textContent = filterLabel(); refresh(); }
  });
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.min(r.left, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = Math.min(r.bottom + 4, innerHeight - m.offsetHeight - 8) + 'px';
  const outside = e => { if (m.contains(e.target) || anchor.contains(e.target)) return; document.removeEventListener('mousedown', outside, true); closeMenu(); };
  setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
}
// Channels move only in the unfiltered list; satellites freely; transponders also within one satellite.
const canReorder = () => S.q === '' && !S.sort[S.tab] &&
  ((S.tab === 'pg' && S.ftypes.size === 0 && S.fsat === 'all') || S.tab === 'tp' || S.tab === 'sat');
const inScope = r => S.tab !== 'tp' || S.fsat === 'all' || String(G('tp', r, 'sat_id')) === S.fsat;
/* Reorder the records in scope among their own slots; all others stay where they are. */
function rearrange(d, fn) {
  const next = fn(d[S.tab].filter(inScope)); let i = 0;
  d[S.tab] = d[S.tab].map(r => (inScope(r) ? next[i++] : r));
}

/* ----------------------------------------------------------------- sanal tablo */
function VTable(host) {
  const rh = 30; let rows = [], cols = [], drag = false, dropIdx = -1;
  host.innerHTML = '<div class="vt" tabindex="0"><div class="vt-wrap"><div class="vt-head"></div><div class="vt-inner"><div class="dropline" hidden></div><div class="vt-rows"></div></div></div></div>';
  const sc = host.firstChild, wrap = sc.firstChild, head = wrap.children[0], inner = wrap.children[1], line = inner.children[0], box = inner.children[1];
  const minWidth = cs => cs.reduce((a, c) => a + (+(/(\d+)px/.exec(c.w) || [0, 0])[1]), 0);
  function cellHtml(c, r, sel) {
    const sec = S.tab;
    switch (c.k) {
      case 'chk': return `<div><input type="checkbox" data-chk ${sel ? 'checked' : ''}></div>`;
      case 'no': return `<div class="num">${r.idx}</div>`;
      case 'name': return `<div title="${esc(r.name)}">${esc(r.name)}</div>`;
      case 'type': return `<div><span class="badge ${r.tv ? 'tv' : 'rad'}">${r.tv ? 'TV' : T('RADIO', 'RADYO')}</span></div>`;
      case 'sat': return `<div>${esc(r.sat)}</div>`;
      case 'tp': return `<div>${esc(r.tpTxt)}</div>`;
      case 'sid': return `<div>${r.sid}</div>`;
      case 'vp': return `<div>${r.vpid || ''}</div>`;
      case 'ap': return `<div>${r.apid || ''}</div>`;
      case 'flags': return `<div>${r.scr ? `<span class="badge enc">${T('SCRAMBLED', 'ŞİFRELİ')}</span>` : ''}${r.hide ? `<span class="badge w">${T('HIDDEN', 'GİZLİ')}</span>` : ''}${r.lck ? `<span class="badge w">${T('LOCK', 'KİLİT')}</span>` : ''}${r.skp ? `<span class="badge w">${T('SKIP', 'ATLA')}</span>` : ''}</div>`;
      case 'fav': {
        const ch = favChips(r.fav), fn = i => esc((S.db.fav[i] || 'fav' + (i + 1)).slice(0, 8));
        return `<div>${ch.slice(0, 2).map(i => `<span class="badge fav">${fn(i)}</span>`).join('')}${ch.length > 2 ? `<span class="badge">+${ch.length - 2}</span>` : ''}</div>`;
      }
      case 'lng': { const d = Codec.degrees(r.lng); return `<div>${Math.abs(d).toFixed(1)}° ${d < 0 ? T('W', 'B') : T('E', 'D')}</div>`; }
      case 'lnb': return `<div>${r.low} / ${r.high}</div>`;
      case 'ntp': return `<div>${r.ntp}</div>`;
      case 'nch': return `<div>${r.nch}</div>`;
      case 'frq': return `<div>${r.frq}</div>`;
      case 'pol': return `<div>${polTxt(r.polv)}</div>`;
      case 'sym': return `<div>${r.sym}</div>`;
    }
    return '<div></div>';
  }
  function render() {
    const st = sc.scrollTop - 32, h = sc.clientHeight;
    const first = Math.max(0, Math.floor(st / rh) - 8), last = Math.min(rows.length, Math.ceil((st + h) / rh) + 8);
    const tpl = cols.map(c => c.w).join(' ');
    let html = '';
    for (let i = first; i < last; i++) {
      const r = rows[i], sel = S.sel.has(r.uid);
      const dim = S.tab === 'pg' && r.hide ? ' dim' : '';
      html += `<div class="vt-row${sel ? ' sel' : ''}${dim}" data-i="${i}" style="top:${i * rh}px;grid-template-columns:${tpl}" ${drag ? 'draggable="true"' : ''}>` +
        cols.map(c => cellHtml(c, r, sel)).join('') + '</div>';
    }
    box.innerHTML = html;
  }
  function renderHead() {
    const tpl = cols.map(c => c.w).join(' ');
    head.style.gridTemplateColumns = tpl;
    const so = S.sort[S.tab];
    head.innerHTML = cols.map(c => {
      const on = so && so.k === c.k;
      return `<div data-k="${c.k}" class="${on ? 'sorted' : ''}">${c.k === 'chk' ? '<input type="checkbox" data-all>' : esc(Array.isArray(c.t) ? T(...c.t) : c.t) + (on ? (so.dir > 0 ? ' ▲' : ' ▼') : '')}</div>`;
    }).join('');
  }
  let raf = 0;
  sc.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); });
  new ResizeObserver(() => render()).observe(sc);
  head.addEventListener('click', e => {
    if (e.target.matches('[data-all]')) {
      const allSel = rows.length && rows.every(r => S.sel.has(r.uid));
      rows.forEach(r => (allSel ? S.sel.delete(r.uid) : S.sel.add(r.uid))); selChanged(); return;
    }
    const k = e.target.closest('[data-k]')?.dataset.k; if (!k || k === 'chk') return;
    const so = S.sort[S.tab];
    if (!so || so.k !== k) S.sort[S.tab] = { k, dir: 1 }; else if (so.dir === 1) so.dir = -1; else S.sort[S.tab] = null;
    refresh();
  });
  box.addEventListener('mousedown', e => {
    const row = e.target.closest('.vt-row'); if (!row) return;
    const i = +row.dataset.i, r = rows[i];
    if (e.target.matches('[data-chk]') || e.ctrlKey || e.metaKey) { S.sel.has(r.uid) ? S.sel.delete(r.uid) : S.sel.add(r.uid); S.anchor = i; if (e.target.matches('[data-chk]')) e.preventDefault(); }
    else if (e.shiftKey && S.anchor >= 0) {
      const a = Math.min(S.anchor, i), b = Math.max(S.anchor, i); S.sel.clear(); for (let j = a; j <= b; j++) S.sel.add(rows[j].uid);
    } else if (!(S.sel.has(r.uid) && S.sel.size > 1 && drag)) { S.sel.clear(); S.sel.add(r.uid); S.anchor = i; }
    selChanged();
  });
  box.addEventListener('dblclick', e => {
    const row = e.target.closest('.vt-row'); if (!row || e.target.matches('[data-chk]')) return;
    const r = rows[+row.dataset.i]; if (r && ('name' in r)) renameOne(r.uid);
  });
  box.addEventListener('dragstart', e => {
    const row = e.target.closest('.vt-row'); if (!row) return;
    const r = rows[+row.dataset.i];
    if (!S.sel.has(r.uid)) { S.sel.clear(); S.sel.add(r.uid); selChanged(); }
    e.dataTransfer.setData('text/plain', 'rows'); e.dataTransfer.effectAllowed = 'move';
    sc.dataset.dragging = '1';
  });
  sc.addEventListener('dragover', e => {
    if (!sc.dataset.dragging) return; e.preventDefault();
    const y = e.clientY - inner.getBoundingClientRect().top;
    dropIdx = clamp(Math.round(y / rh), 0, rows.length);
    line.style.top = dropIdx * rh - 1 + 'px'; line.hidden = false;
  });
  sc.addEventListener('drop', e => {
    if (!sc.dataset.dragging) return; e.preventDefault(); line.hidden = true; delete sc.dataset.dragging;
    dropToIndex(dropIdx);
  });
  sc.addEventListener('dragend', () => { line.hidden = true; delete sc.dataset.dragging; });
  sc.addEventListener('dragleave', e => { if (!sc.contains(e.relatedTarget)) line.hidden = true; });
  return {
    set(newRows, newCols, canDrag) {
      rows = newRows; cols = newCols; drag = canDrag;
      wrap.style.minWidth = minWidth(cols) + 'px';
      inner.style.height = Math.max(rows.length * rh, 1) + 'px';
      renderHead(); render();
      let em = sc.querySelector('.vt-empty'); if (em) em.remove();
      if (!rows.length) { em = document.createElement('div'); em.className = 'vt-empty'; em.style.cssText = 'position:absolute;top:40px;left:0;right:0'; em.textContent = T('No records in this view.', 'Bu görünümde kayıt yok.'); sc.appendChild(em); }
    },
    redraw() { renderHead(); render(); },
    scrollTo(i) {
      const top = i * rh, vh = sc.clientHeight - 32;
      if (top < sc.scrollTop) sc.scrollTop = top; else if (top + rh > sc.scrollTop + vh) sc.scrollTop = top + rh - vh;
    },
    focus() { sc.focus(); }
  };
}

/* ----------------------------------------------------------------- işlemler */
function selectedPg() { return S.db.pg.filter(r => S.sel.has(r.uid)); }
function moveSel(target) { // target: seçili olmayanlar arasındaki ekleme indeksi
  rearrange(S.db, list => {
    const sel = list.filter(r => S.sel.has(r.uid)), rest = list.filter(r => !S.sel.has(r.uid));
    rest.splice(clamp(target, 0, rest.length), 0, ...sel); return rest;
  });
}
function dropToIndex(vi) {
  if (!canReorder()) { toast(T('Turn off search, filters and column sorting to reorder by dragging.', 'Sürükleyerek sıralamak için aramayı, filtreyi ve sütun sıralamasını kapatın.')); return; }
  let target = 0; for (let i = 0; i < vi; i++) if (!S.sel.has(S.view[i].uid)) target++;
  commit(S.sel.size + T(' record(s) moved', ' kayıt taşındı'), () => moveSel(target));
}
function stepMove(delta) {
  if (!canReorder()) { toast(T('Turn off search, filters and column sorting to move records.', 'Taşımak için aramayı, filtreyi ve sütun sıralamasını kapatın.')); return; }
  const pos = S.view.map((r, i) => (S.sel.has(r.uid) ? i : -1)).filter(i => i >= 0); if (!pos.length) return;
  let target;
  if (delta < 0) { const first = pos[0]; let rest = 0; for (let i = 0; i < first; i++) rest++; target = Math.max(0, rest - 1); }
  else { const last = pos[pos.length - 1]; let rest = 0; for (let i = 0; i <= last + 1 && i < S.view.length; i++) if (!S.sel.has(S.view[i].uid)) rest++; target = rest; }
  commit(delta < 0 ? T('Moved up', 'Yukarı taşındı') : T('Moved down', 'Aşağı taşındı'), () => moveSel(target));
}
function moveEdge(top) {
  if (!S.sel.size || !canReorder()) return;
  commit(top ? T('Moved to top', 'En üste taşındı') : T('Moved to bottom', 'En alta taşındı'), () => moveSel(top ? 0 : Infinity));
}
function gotoPosition() {
  if (!S.sel.size) return;
  if (!canReorder()) { toast(T('Turn off search, filters and column sorting to move records.', 'Taşımak için aramayı, filtreyi ve sütun sıralamasını kapatın.')); return; }
  modal({
    title: T('Move to position', 'Konuma taşı'), ok: T('Move', 'Taşı'),
    body: `<div class="frm"><label>${T('Position number', 'Sıra numarası')}</label><input type="number" id="m_pos" min="1" max="${S.view.length}" value="1"></div><p class="muted">${T('Selected records are placed starting at this position (1 = top of the list shown).', 'Seçili kayıtlar bu sıradan başlayarak yerleştirilir (1 = görünen listenin en üstü).')}</p>`,
    onOk: bg => { const v = +bg.querySelector('#m_pos').value; if (!(v >= 1)) return false; commit(T('Moved to position (', 'Konuma taşındı (') + v + ')', () => moveSel(v - 1)); }
  });
}
function addTransponder() {
  const d = S.db, cur = S.fsat;
  const sats = d.sat.map(r => [G('sat', r, 'id'), G('sat', r, 'name').trim()]);
  modal({
    title: T('Add transponder', 'Transponder ekle'), ok: T('Add', 'Ekle'),
    body: `<div class="frm"><label>${T('Satellite', 'Uydu')}</label><select id="m_sat">${sats.map(([id, n]) => `<option value="${id}"${String(id) === cur ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>` +
      `<label>${T('Frequency (MHz)', 'Frekans (MHz)')}</label><input type="number" id="m_frq" min="3000" max="13000" placeholder="12207">` +
      `<label>${T('Polarization', 'Polarizasyon')}</label><select id="m_pol"><option value="0">H</option><option value="1">V</option></select>` +
      `<label>${T('Symbol rate', 'Sembol hızı')}</label><input type="number" id="m_sym" min="1000" max="60000" value="27500"></div>` +
      `<p class="muted">${T('This adds an empty transponder. Load the file on the device and scan it to find its channels.', 'Boş bir transponder eklenir. Kanallarını bulmak için dosyayı cihaza yükleyip bu transponderi taratın.')}</p>`,
    onOk: bg => {
      const t = { satId: +bg.querySelector('#m_sat').value, frq: +bg.querySelector('#m_frq').value, pol: +bg.querySelector('#m_pol').value, sym: +bg.querySelector('#m_sym').value };
      if (!Number.isInteger(t.frq) || t.frq < 3000 || t.frq > 13000 || !Number.isInteger(t.sym) || t.sym < 1000 || t.sym > 60000) {
        alert(T('Enter a frequency between 3000 and 13000 MHz and a symbol rate between 1000 and 60000.', 'Frekans 3000–13000 MHz, sembol hızı 1000–60000 arasında olmalı.')); return false;
      }
      const near = d.tp.filter(r => G('tp', r, 'sat_id') === t.satId && G('tp', r, 'pol') === t.pol && Math.abs(G('tp', r, 'frq') - t.frq) <= 20);
      const txt = r => tpText(G('tp', r, 'id')) + ' (' + (S.maps.chPerTp.get(G('tp', r, 'id')) || 0) + T(' channels)', ' kanal)');
      if (near.some(r => G('tp', r, 'frq') === t.frq && G('tp', r, 'sym') === t.sym)) { alert(T('This transponder is already in the list.', 'Bu transponder listede zaten var.')); return false; }
      if (near.length && !confirm(T('Very close transponder(s) on this satellite:\n', 'Bu uyduda çok yakın transponder var:\n') + near.map(txt).join('\n') +
        T('\n\nIf its channels have moved to the new frequency, change that frequency instead. Add a new one anyway?', '\n\nKanalları yeni frekansa taşındıysa onun frekansını değiştirmeniz daha doğru. Yine de yeni transponder eklensin mi?'))) return false;
      let rec;
      try { rec = Codec.addTp(d, t); } catch (e) { alert(errText(e)); return false; }
      S.q = ''; $('#q').value = '';
      S.sel.clear(); S.sel.add(rec.uid);
      commit(T('Transponder added', 'Transponder eklendi'), x => x.tp.push(rec));
      S.fsat = String(t.satId); $('#fsat').value = S.fsat; refresh();
      const i = S.view.findIndex(r => r.uid === rec.uid);
      if (i >= 0) { S.anchor = i; S.vt.scrollTo(i); S.vt.redraw(); }
    }
  });
}
function addSatellite() {
  const d = S.db, sats = d.sat.map(r => [G('sat', r, 'id'), G('sat', r, 'name').trim()]);
  const picked = d.sat.find(r => S.sel.has(r.uid)), from = picked ? G('sat', picked, 'id') : sats[0] && sats[0][0];
  modal({
    title: T('Add satellite', 'Uydu ekle'), ok: T('Add', 'Ekle'),
    body: `<div class="frm"><label>${T('Name', 'Ad')}</label><input type="text" id="m_sname" maxlength="${d.L.sat.f.name.size / 16}">` +
      `<label>${T('Position (degrees)', 'Konum (derece)')}</label><input type="number" id="m_deg" min="0" max="180" step="0.1" placeholder="42">` +
      `<label>${T('Direction', 'Yön')}</label><select id="m_dir"><option value="1">${T('East', 'Doğu')}</option><option value="-1">${T('West', 'Batı')}</option></select>` +
      `<label>${T('Copy LNB settings from', 'LNB ayarlarını şuradan kopyala')}</label><select id="m_from">${sats.map(([id, n]) => `<option value="${id}"${id === from ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>` +
      `<p class="muted">${T('The satellite is added without transponders. Add them on the Transponders tab.', 'Uydu transpondersiz eklenir. Transponderlerini Transponderler sekmesinden ekleyin.')}</p>`,
    onOk: bg => {
      const name = bg.querySelector('#m_sname').value.trim(), raw = bg.querySelector('#m_deg').value, deg = +raw;
      if (!name || raw === '' || !(deg >= 0 && deg <= 180)) { alert(T('Enter a name and a position between 0 and 180 degrees.', 'Bir ad ve 0–180 derece arasında bir konum girin.')); return false; }
      if (sats.some(([, n]) => fold(n) === fold(name))) { alert(T('A satellite with this name is already in the list.', 'Bu adda bir uydu listede zaten var.')); return false; }
      let rec;
      try { rec = Codec.addSat(d, { name, deg: deg * +bg.querySelector('#m_dir').value, fromId: +bg.querySelector('#m_from').value }); } catch (e) { alert(errText(e)); return false; }
      S.q = ''; $('#q').value = ''; S.sort.sat = null;
      S.sel.clear(); S.sel.add(rec.uid);
      commit(T('Satellite added', 'Uydu eklendi'), x => x.sat.push(rec));
      const i = S.view.findIndex(r => r.uid === rec.uid);
      if (i >= 0) { S.anchor = i; S.vt.scrollTo(i); S.vt.redraw(); }
    }
  });
}
function deleteSel() {
  if (!S.sel.size) return;
  const n = S.sel.size;
  if (S.tab === 'pg') commit(n + T(' channel(s) deleted', ' kanal silindi'), d => { d.pg = d.pg.filter(r => !S.sel.has(r.uid)); S.sel.clear(); });
  else if (S.tab === 'tp') {
    const ids = new Set([...S.sel].map(u => G('tp', S.byUid.get(u).rec, 'id')));
    const nch = S.db.pg.filter(r => ids.has(G('pg', r, 'tp_id'))).length;
    if (!confirm(T(`Delete ${n} transponder(s)` + (nch ? ` and their ${nch} channel(s)` : '') + '? (Can be undone)',
      `${n} transponder silinecek` + (nch ? ` ve bunlara bağlı ${nch} kanal da silinecek` : '') + '. Devam edilsin mi? (Geri alınabilir)'))) return;
    commit(n + T(' TP(s) deleted', ' TP silindi'), d => {
      d.pg = d.pg.filter(r => !ids.has(G('pg', r, 'tp_id'))); d.tp = d.tp.filter(r => !S.sel.has(r.uid)); S.sel.clear();
    });
  } else if (S.tab === 'sat') {
    const ids = new Set([...S.sel].map(u => G('sat', S.byUid.get(u).rec, 'id')));
    const ntp = S.db.tp.filter(r => ids.has(G('tp', r, 'sat_id'))).length, nch = S.db.pg.filter(r => ids.has(G('pg', r, 'sat_id'))).length;
    if (!confirm(T(`Delete ${n} satellite(s), ${ntp} transponder(s) and ${nch} channel(s)? (Can be undone)`,
      `${n} uydu silinecek; ${ntp} transponder ve ${nch} kanal da silinecek. Devam edilsin mi? (Geri alınabilir)`))) return;
    commit(n + T(' satellite(s) deleted', ' uydu silindi'), d => {
      d.pg = d.pg.filter(r => !ids.has(G('pg', r, 'sat_id'))); d.tp = d.tp.filter(r => !ids.has(G('tp', r, 'sat_id')));
      d.sat = d.sat.filter(r => !S.sel.has(r.uid)); S.sel.clear();
    });
  }
}
function setFlag(field, val, label) {
  if (!S.sel.size) return;
  commit(label + ' (' + S.sel.size + ')', d => { d.pg = d.pg.map(r => (S.sel.has(r.uid) ? P('pg', r, field, val) : r)); });
}
function setFav(i, on) {
  if (!S.sel.size) return;
  commit((on ? T('Added to group: ', 'Gruba eklendi: ') : T('Removed from group: ', 'Gruptan çıkarıldı: ')) + (S.db.fav[i] || 'fav' + (i + 1)), d => {
    d.pg = d.pg.map(r => {
      if (!S.sel.has(r.uid)) return r;
      let v = G('pg', r, 'fav'); v = on ? (v | (1 << i)) : (v & ~(1 << i)); return P('pg', r, 'fav', v >>> 0);
    });
  });
}
function renameOne(uid) {
  const e = S.byUid.get(uid); if (!e) return; const { sec, rec } = e, f = S.db.L[sec].f.name;
  modal({
    title: T('Rename', 'Yeniden adlandır'), ok: T('Save', 'Kaydet'),
    body: `<div class="frm"><label>${T('New name', 'Yeni ad')}</label><input type="text" id="m_name" maxlength="${f.size / 16}" value="${esc(G(sec, rec, 'name'))}"></div>`,
    onOk: bg => {
      const v = bg.querySelector('#m_name').value; if (!v.trim()) return false;
      commit(T('Name changed', 'Ad değiştirildi'), d => { d[sec] = d[sec].map(r => (r.uid === uid ? P(sec, r, 'name', v) : r)); });
    }
  });
}
function findReplace() {
  const scopeSel = S.sel.size > 0;
  modal({
    title: T('Batch rename', 'Toplu yeniden adlandır'), ok: T('Apply', 'Uygula'),
    body: `<div class="frm"><label>${T('Find', 'Bul')}</label><input type="text" id="m_find"><label>${T('Replace with', 'Yerine')}</label><input type="text" id="m_rep">` +
      `<label>${T('Options', 'Seçenekler')}</label><div><label style="color:var(--text)"><input type="checkbox" id="m_re"> ${T('Regular expression', 'Düzenli ifade')}</label> ` +
      `<label style="color:var(--text)"><input type="checkbox" id="m_cs"> ${T('Case sensitive', 'Büyük/küçük harf duyarlı')}</label></div></div>` +
      `<p class="muted">${T('Scope: ', 'Kapsam: ')}${scopeSel ? S.sel.size + T(' selected channel(s)', ' seçili kanal') : S.view.length + T(' channel(s) in view', ' kanal (görünümdeki)')}. ${T('To add a prefix: find', 'Başa ekleme için Bul:')} <code>^</code>, ${T('replace with', 'Yerine:')} <code>HD </code> ${T('(regular expression on).', '(düzenli ifade açık).')}</p>`,
    onOk: bg => {
      const find = bg.querySelector('#m_find').value, rep = bg.querySelector('#m_rep').value;
      if (!find) return false;
      let rx; try { rx = new RegExp(bg.querySelector('#m_re').checked ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g' + (bg.querySelector('#m_cs').checked ? '' : 'i')); } catch (e) { alert(T('Invalid expression: ', 'Geçersiz ifade: ') + e.message); return false; }
      const scope = new Set(scopeSel ? S.sel : S.view.map(r => r.uid)); let n = 0;
      const maxLen = S.db.L.pg.f.name.size / 16;
      commit(T('Batch rename', 'Toplu yeniden adlandırma'), d => {
        d.pg = d.pg.map(r => {
          if (!scope.has(r.uid)) return r;
          const old = G('pg', r, 'name'), nw = old.replace(rx, rep).slice(0, maxLen);
          if (nw === old) return r; n++; return P('pg', r, 'name', nw);
        });
      });
      toast(n + T(' channel(s) renamed', ' kanal yeniden adlandırıldı'));
    }
  });
}
const SORTS = [
  [['By name (A → Z)', 'Ada göre (A → Z)'], (a, b) => collator.compare(a.name, b.name)],
  [['By name (Z → A)', 'Ada göre (Z → A)'], (a, b) => collator.compare(b.name, a.name)],
  [['By satellite, frequency, name', 'Uydu, frekans, ada göre'], (a, b) => collator.compare(a.sat, b.sat) || (a.frq - b.frq) || (a.polv - b.polv) || collator.compare(a.name, b.name)],
  [['TV first, then radio', 'TV önce, radyo sonra'], (a, b) => (b.tv - a.tv)],
  [['Free-to-air first', 'Şifresizler önce'], (a, b) => (a.scr - b.scr)]
];
const TP_SORTS = [
  [['By frequency (low → high)', 'Frekansa göre (küçük → büyük)'], (a, b) => collator.compare(a.sat, b.sat) || (a.frq - b.frq) || (a.polv - b.polv)],
  [['By frequency (high → low)', 'Frekansa göre (büyük → küçük)'], (a, b) => collator.compare(a.sat, b.sat) || (b.frq - a.frq) || (a.polv - b.polv)],
  [['By polarization, frequency', 'Polarizasyon, frekansa göre'], (a, b) => collator.compare(a.sat, b.sat) || (a.polv - b.polv) || (a.frq - b.frq)]
];
const SAT_SORTS = [
  [['By name (A → Z)', 'Ada göre (A → Z)'], (a, b) => collator.compare(a.name, b.name)],
  [['By name (Z → A)', 'Ada göre (Z → A)'], (a, b) => collator.compare(b.name, a.name)],
  [['By position (west → east)', 'Konuma göre (batı → doğu)'], (a, b) => Codec.degrees(a.lng) - Codec.degrees(b.lng)],
  [['By position (east → west)', 'Konuma göre (doğu → batı)'], (a, b) => Codec.degrees(b.lng) - Codec.degrees(a.lng)]
];
const applyRank = (d, rank) => rearrange(d, list => list.slice().sort((a, b) => rank.get(a.uid) - rank.get(b.uid)));
function permSort([names, cmp]) {
  const rows = baseRows().filter(r => inScope(r.rec));
  const rank = new Map(rows.map((r, i) => [r, i]).sort((a, b) => cmp(a[0], b[0]) || (a[1] - b[1])).map((x, i) => [x[0].uid, i]));
  commit(T('Sorted: ', 'Kalıcı sıralama: ') + T(...names), d => applyRank(d, rank));
  S.sort[S.tab] = null; refresh();
}
function permView() {
  const filtered = S.q || (S.tab === 'pg' && (S.ftypes.size || S.fsat !== 'all'));
  if (!S.sort[S.tab] || filtered) { toast(T('Sort by clicking a column header first, and turn search and filters off.', 'Önce bir sütun başlığına tıklayarak sıralayın; arama ve filtreleri kapatın.'), 3500); return; }
  const rank = new Map(S.view.map((r, i) => [r.uid, i]));
  commit(T('Table order applied', 'Tablodaki sıra kalıcı yapıldı'), d => applyRank(d, rank));
  S.sort[S.tab] = null; refresh();
}

/* ----------------------------------------------------------------- CSV aktar / al */
const csvHead = () => T(['No', 'ID', 'Name', 'Type', 'Satellite', 'Frequency', 'Pol', 'Symbol', 'SID', 'Video PID', 'Audio PID', 'Scrambled', 'Hidden', 'Locked', 'Skip', 'Favorites'],
  ['Sıra', 'ID', 'Ad', 'Tür', 'Uydu', 'Frekans', 'Pol', 'Sembol', 'SID', 'Video PID', 'Ses PID', 'Şifreli', 'Gizli', 'Kilitli', 'Atla', 'Favoriler']);
// Excel's list separator follows the system locale: ';' where the decimal mark is a comma
const csvDelim = () => ((1.5).toLocaleString().includes(',') ? ';' : ',');
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function exportCsv(scope) {
  const pos = new Map(S.db.pg.map((r, i) => [r.uid, i + 1]));
  const recs = scope === 'view' ? S.view.map(r => r.rec) : S.db.pg;
  const rows = [csvHead()];
  recs.forEach(r => {
    const tpr = S.maps.tpById.get(G('pg', r, 'tp_id')), fv = G('pg', r, 'fav');
    rows.push([
      pos.get(r.uid), G('pg', r, 'id'), G('pg', r, 'name'), G('pg', r, 'tv_flag') ? 'TV' : T('Radio', 'Radyo'), satName(G('pg', r, 'sat_id')),
      tpr ? G('tp', tpr, 'frq') : '', tpr ? polTxt(G('tp', tpr, 'pol')) : '', tpr ? G('tp', tpr, 'sym') : '',
      G('pg', r, 's_id'), G('pg', r, 'v_pid'), G('pg', r, 'a_pid1'), G('pg', r, 'is_scramble'),
      G('pg', r, 'hide_flag'), G('pg', r, 'lck_flag'), G('pg', r, 'skp_flag'), favChips(fv).map(i => S.db.fav[i]).join('|')
    ]);
  });
  const base = S.file.replace(/\.bin$/i, '');
  download(new Blob(['﻿' + CSV.stringify(rows, csvDelim())], { type: 'text/csv;charset=utf-8' }), base + T('_channels.csv', '_kanallar.csv'));
  toast(recs.length + T(' channel(s) downloaded as CSV (opens in Excel)', ' kanal CSV olarak indirildi (Excel ile açılır)'));
}
async function importCsv(file) {
  let text; try { text = await file.text(); } catch (e) { alert(T('Could not read the CSV: ', 'CSV okunamadı: ') + e.message); return; }
  if (text.includes('�')) { alert(T('The CSV has unreadable characters. In Excel, save it as "CSV UTF-8".', 'CSV dosyasında okunamayan karakterler var. Excel\'de "CSV UTF-8 (virgülle ayrılmış)" olarak kaydedin.')); return; }
  const rows = CSV.parse(text).rows;
  if (rows.length < 2) { alert(T('The CSV looks empty.', 'CSV boş görünüyor.')); return; }
  const H = rows[0].map(h => h.trim().toLowerCase()), col = (...n) => H.findIndex(h => n.includes(h)); // accepts either language
  const iId = col('id');
  if (iId < 0) { alert(T('The CSV has no "ID" column. Use a file created with "Export CSV" in this app.', 'CSV içinde "ID" sütunu yok. Önce bu uygulamadan "CSV\'ye aktar" ile aldığınız dosyayı kullanın.')); return; }
  const iName = col('ad', 'name'), iTur = col('tür', 'type'), iFav = col('favoriler', 'favorites');
  const flagCols = [[['gizli', 'hidden'], 'hide_flag'], [['kilitli', 'locked'], 'lck_flag'], [['atla', 'skip'], 'skp_flag']].map(([n, f]) => [col(...n), f]).filter(x => x[0] >= 0);
  const byId = new Map(); let dupDb = false;
  S.db.pg.forEach(r => { const id = G('pg', r, 'id'); if (byId.has(id)) dupDb = true; byId.set(id, r); });
  if (dupDb) { alert(T('This file has duplicate channel IDs, so CSV import cannot be used.', 'Bu dosyada yinelenen kanal ID\'leri var; CSV içe alma kullanılamaz.')); return; }
  const favIdx = new Map(S.db.fav.map((n, i) => [fold(n.trim()), i]));
  const asBool = v => { v = fold(String(v || '').trim()); return ['1', 'evet', 'e', 'yes', 'y', 'true', 'x'].includes(v) ? 1 : ['0', '', 'hayir', 'h', 'no', 'n', 'false'].includes(v) ? 0 : null; };
  const maxLen = S.db.L.pg.f.name.size / 16;
  const plan = [], seen = new Set(); let missing = 0, dupRows = 0, trunc = 0, bad = 0; const unkFav = new Set();
  for (let k = 1; k < rows.length; k++) {
    const c = rows[k], idTxt = (c[iId] || '').trim(), rec = /^\d+$/.test(idTxt) ? byId.get(+idTxt) : null;
    if (!rec) { missing++; continue; }
    if (seen.has(rec.uid)) { dupRows++; continue; } seen.add(rec.uid);
    const upd = {};
    if (iName >= 0) {
      let nm = c[iName] ?? ''; if (nm.length > maxLen) { nm = nm.slice(0, maxLen); trunc++; }
      if (!nm.trim()) bad++; else if (nm !== G('pg', rec, 'name')) upd.name = nm;
    }
    if (iTur >= 0) {
      const t = fold((c[iTur] || '').trim()), v = t === 'tv' ? 1 : (t === 'radyo' || t === 'radio') ? 0 : null;
      if (v === null) bad++; else if (v !== G('pg', rec, 'tv_flag')) upd.tv_flag = v;
    }
    flagCols.forEach(([i, f]) => { const v = asBool(c[i]); if (v === null) bad++; else if (v !== G('pg', rec, f)) upd[f] = v; });
    if (iFav >= 0) {
      let v = 0, ok = true;
      (c[iFav] || '').split('|').map(s => s.trim()).filter(Boolean).forEach(n => {
        const i = favIdx.get(fold(n));
        if (i !== undefined) v |= 1 << i; else if (/^\d+$/.test(n) && +n >= 1 && +n <= Codec.FAV_COUNT) v |= 1 << (+n - 1); else { unkFav.add(n); ok = false; }
      });
      if (ok && v !== G('pg', rec, 'fav')) upd.fav = v >>> 0;
    }
    plan.push({ rec, upd });
  }
  if (!plan.length) { alert(T('No CSV row matched a channel in this file. (The CSV may belong to a different .bin file.)', 'CSV içindeki hiçbir satır bu dosyadaki kanallarla eşleşmedi. (Farklı bir .bin dosyasının CSV\'si olabilir.)')); return; }
  const changed = plan.filter(p => Object.keys(p.upd).length).length;
  const matchedUids = new Set(plan.map(p => p.rec.uid));
  const cur = S.db.pg.filter(r => matchedUids.has(r.uid)).map(r => r.uid), nw = plan.map(p => p.rec.uid);
  const orderDiff = cur.some((u, i) => u !== nw[i]);
  const notInCsv = S.db.pg.length - plan.length;
  const li = t => `<li>${t}</li>`;
  const warn = [];
  if (missing) warn.push(missing + T(' row(s) did not match and will be ignored', ' satır eşleşmedi, atlanacak'));
  if (dupRows) warn.push(dupRows + T(' duplicate row(s) will be ignored', ' yinelenen satır atlanacak'));
  if (trunc) warn.push(trunc + T(` name(s) will be cut to ${maxLen} characters`, ` ad ${maxLen} karaktere kısaltılacak`));
  if (bad) warn.push(bad + T(' invalid/empty value(s) will be ignored', ' geçersiz/boş değer yok sayılacak'));
  if (unkFav.size) warn.push(T('Rows with unknown favorite names keep their favorites: ', 'Bilinmeyen favori adı olan satırların favorisi değişmeyecek: ') + [...unkFav].slice(0, 5).map(esc).join(', '));
  modal({
    title: T('Import from CSV', 'CSV\'den içe al'), ok: T('Apply', 'Uygula'),
    body: `<ul style="margin:0 0 10px 18px;padding:0">${li('<b>' + plan.length + '</b> ' + T('channel(s) matched', 'kanal eşleşti'))}${li('<b>' + changed + '</b> ' + T('channel(s) have name/flag/favorite changes', 'kanalda ad/bayrak/favori değişikliği var'))}${li(T('Order ', 'Sıralama ') + (orderDiff ? T('<b>changes</b>', '<b>değişiyor</b>') : T('is unchanged', 'aynı')))}` +
      warn.map(w => `<li style="color:var(--warn)">${w}</li>`).join('') + '</ul>' +
      `<div class="frm" style="grid-template-columns:24px 1fr"><input type="checkbox" id="c_data" ${changed ? 'checked' : ''}><label style="color:var(--text)">${T('Apply name, type, hidden/locked/skip and favorites', 'Ad, tür, gizli/kilitli/atla ve favorileri uygula')}</label>` +
      `<input type="checkbox" id="c_ord" ${orderDiff ? 'checked' : ''}><label style="color:var(--text)">${T('Apply the order from the CSV', 'CSV\'deki sıralamayı uygula')}</label>` +
      `<input type="checkbox" id="c_del" ${''}><label style="color:var(--bad)">${T(`Delete the ${notInCsv} channel(s) missing from the CSV`, `CSV'de olmayan ${notInCsv} kanalı sil`)}</label></div>` +
      `<p class="muted" style="margin-top:10px">${T('Channels are matched by the “ID” column. Satellite, frequency and PID columns are for information only. This can be undone.', 'Kanallar “ID” sütunuyla eşleştirilir. Uydu, frekans, PID gibi sütunlar yalnızca bilgi içindir, içe alınmaz. İşlem geri alınabilir.')}</p>`,
    onOk: bg => {
      const oData = bg.querySelector('#c_data').checked, oOrd = bg.querySelector('#c_ord').checked, oDel = bg.querySelector('#c_del').checked;
      if (oDel && !confirm(T(`${notInCsv} channel(s) will be deleted. Are you sure? (Can be undone)`, `${notInCsv} kanal silinecek. Emin misiniz? (Geri alınabilir)`))) return false;
      commit(T('CSV imported', 'CSV içe aktarıldı'), d => {
        const upd = new Map(plan.map(p => [p.rec.uid, p.upd]));
        let list = d.pg.map(r => { const u = upd.get(r.uid); return (oData && u && Object.keys(u).length) ? PM('pg', r, u) : r; });
        if (oDel) list = list.filter(r => matchedUids.has(r.uid));
        if (oOrd) { // eşleşen kanallar, kendi aralarında CSV sırasına dizilir; diğerleri yerinde kalır
          const byUid = new Map(list.map(r => [r.uid, r])), seq = nw.map(u => byUid.get(u)).filter(Boolean); let k = 0;
          list = list.map(r => (matchedUids.has(r.uid) ? seq[k++] : r));
        }
        d.pg = list; S.sel.clear();
      });
    }
  });
}
const csvIn = document.createElement('input');
csvIn.type = 'file'; csvIn.accept = '.csv,text/csv,text/plain'; csvIn.hidden = true;
csvIn.onchange = e => { if (e.target.files[0]) importCsv(e.target.files[0]); e.target.value = ''; };
document.body.appendChild(csvIn);

/* ----------------------------------------------------------------- arayüz çizimi */
function setTab(t) {
  S.tab = t; S.sel.clear(); S.anchor = -1; S.q = ''; S.ftypes = new Set(); S.fsat = 'all';
  $$('#tabs .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  if (t === 'fav') { $('#toolbar').innerHTML = ''; $('#tableHost').innerHTML = ''; S.vt = null; renderFavTab(); return; }
  $('#detail').style.display = '';
  $('#tableHost').innerHTML = ''; S.vt = VTable($('#tableHost'));
  buildToolbar(); refresh();
}
function satOptions() {
  const m = S.maps, used = [...m.satById.keys()].filter(id => (m.chPerSat.get(id) || 0) + (m.tpPerSat.get(id) || 0) > 0);
  return `<option value="all">${T('All satellites', 'Tüm uydular')}</option>` + used.map(id => `<option value="${id}">${esc(satName(id))}</option>`).join('');
}
const moveButtons = () => {
  const btn = (act, label, need, title = '') => `<button class="btn sm" data-act="${act}" data-need="${need}" title="${esc(title)}">${label}</button>`;
  return `<span class="grp">${btn('top', '⤒', 'reorder', T('To top (Alt+Home)', 'En üste (Alt+Home)'))}${btn('up', '↑', 'reorder', T('Up (Alt+↑)', 'Yukarı (Alt+↑)'))}${btn('down', '↓', 'reorder', T('Down (Alt+↓)', 'Aşağı (Alt+↓)'))}${btn('bottom', '⤓', 'reorder', T('To bottom (Alt+End)', 'En alta (Alt+End)'))}${btn('goto', T('Move to…', 'Konuma taşı…'), 'sel')}</span>`;
};
function buildToolbar() {
  const tb = $('#toolbar');
  const btn = (act, label, need, cls = '', title = '') => `<button class="btn sm ${cls}" data-act="${act}" data-need="${need}" title="${esc(title)}">${label}</button>`;
  let h = `<input type="search" id="q" placeholder="${S.tab === 'pg' ? T('Search channel, SID, frequency…', 'Kanal, SID, frekans ara…') : S.tab === 'sat' ? T('Search satellite…', 'Uydu ara…') : T('Search frequency or satellite…', 'Frekans veya uydu ara…')}" value="${esc(S.q)}">`;
  if (S.tab !== 'sat') h += `<select id="fsat">${satOptions()}</select>`;
  if (S.tab === 'pg') {
    h += `<button class="btn sm" id="ftypeBtn" data-act="filter" data-need="db">${filterLabel()}</button>`;
    h += moveButtons();
    h += `<span class="grp">${btn('hide', T('Hide', 'Gizle'), 'sel')}${btn('unhide', T('Unhide', 'Göster'), 'sel')}${btn('lock', T('Lock', 'Kilitle'), 'sel')}${btn('unlock', T('Unlock', 'Kilidi aç'), 'sel')}${btn('skip', T('Skip', 'Atla'), 'sel')}${btn('unskip', T('Unskip', 'Atlama'), 'sel')}</span>`;
    h += `<span class="grp">${btn('favmenu', T('★ Favorite ▾', '★ Favori ▾'), 'sel')}${btn('rename', T('Batch rename…', 'Toplu ad…'), 'db')}${btn('sortmenu', T('Sort ▾', 'Sırala ▾'), 'db')}</span>`;
    h += `<span class="grp">${btn('csvexp', T('⇩ Export CSV ▾', '⇩ CSV\'ye aktar ▾'), 'db', '', T('CSV that opens in Excel', 'Excel ile açılabilen CSV'))}${btn('csvimp', T('⇧ Import CSV…', '⇧ CSV\'den al…'), 'db', '', T('Load an edited CSV back', 'Düzenlenmiş CSV\'yi geri yükle'))}</span>`;
  }
  if (S.tab === 'sat') h += moveButtons() + `<span class="grp">${btn('sortmenu', T('Sort ▾', 'Sırala ▾'), 'db')}</span><span class="grp">${btn('addsat', T('＋ Add satellite…', '＋ Uydu ekle…'), 'db')}</span>`;
  if (S.tab === 'tp') h += moveButtons() + `<span class="grp">${btn('sortmenu', T('Sort ▾', 'Sırala ▾'), 'db')}</span>`;
  if (S.tab === 'tp') h += `<span class="grp">${btn('addtp', T('＋ Add transponder…', '＋ Transponder ekle…'), 'db')}</span>`;
  h += `<span class="grp">${btn('del', T('🗑 Delete', '🗑 Sil'), 'sel', 'danger', 'Delete')}</span><span class="info" id="tbinfo"></span>`;
  tb.innerHTML = h;
  $('#fsat') && ($('#fsat').value = S.fsat);
}
function updateToolbarState() {
  const sel = S.sel.size > 0, ro = sel && canReorder();
  $$('#toolbar [data-need]').forEach(b => { const n = b.dataset.need; b.disabled = n === 'sel' ? !sel : n === 'reorder' ? !ro : false; });
  const info = $('#tbinfo'); if (info) info.textContent = S.view.length + T(' record(s) shown', ' kayıt görünüyor') + (S.sel.size ? ' · ' + S.sel.size + T(' selected', ' seçili') : '');
}
function renderHeader() {
  const d = S.db;
  $('#btnUndo').disabled = !S.undo.length; $('#btnRedo').disabled = !S.redo.length;
  $('#btnUndo').title = S.undo.length ? T('Undo: ', 'Geri al: ') + S.undo[S.undo.length - 1].label : 'Ctrl+Z';
  if (!d) { $('#fileInfo').textContent = ''; return; }
  const tv = d.pg.filter(r => G('pg', r, 'tv_flag')).length;
  $('#fileInfo').innerHTML = `<b>${esc(S.file)}</b> · ${tv} TV · ${d.pg.length - tv} ${T('radio', 'radyo')}` + (S.dirty ? ` · <span class="dirty">${T('● not saved', '● kaydedilmedi')}</span>` : '');
  $('#cPg').textContent = d.pg.length; $('#cSat').textContent = d.sat.length; $('#cTp').textContent = d.tp.length;
}
function refresh() {
  if (!S.db || S.tab === 'fav') return;
  computeView();
  const cols = COLS[S.tab];
  S.vt.set(S.view, cols, canReorder());
  updateToolbarState(); renderDetail(); renderHeader();
}
function selChanged() { S.vt && S.vt.redraw(); updateToolbarState(); renderDetail(); }
function afterChange() {
  buildMaps();
  for (const u of [...S.sel]) if (!S.byUid.has(u)) S.sel.delete(u);
  if (S.tab === 'fav') { renderFavTab(); renderHeader(); return; }
  const fs = $('#fsat'); if (fs) { const v = fs.value; fs.innerHTML = satOptions(); fs.value = [...fs.options].some(o => o.value === v) ? v : 'all'; S.fsat = fs.value; }
  refresh();
}

/* ----------------------------------------------------------------- ayrıntı paneli */
function fieldRow(sec, rec, f, locked) {
  const v = G(sec, rec, f.name), lab = labelOf(f.name), id = `f_${f.name}`;
  const dis = (f.readonly || locked) ? 'disabled' : '';
  let inp;
  if (f.type === 'Text') inp = `<input type="text" id="${id}" data-f="${esc(f.name)}" maxlength="${f.size / 16}" value="${esc(v)}" ${dis}>`;
  else if (f.type === 'Combobox' && f.opts) {
    const has = f.opts.some(o => o[0] === v);
    inp = `<select id="${id}" data-f="${esc(f.name)}" ${dis}>${has ? '' : `<option value="${v}" selected>(${T('value', 'değer')} ${v})</option>`}` +
      f.opts.map(o => `<option value="${o[0]}" ${o[0] === v ? 'selected' : ''}>${esc(o[1])}</option>`).join('') + '</select>';
  } else if (f.size === 1) inp = `<input type="checkbox" id="${id}" data-f="${esc(f.name)}" ${v ? 'checked' : ''} ${dis}>`;
  else {
    const max = f.max !== undefined ? f.max : (f.size >= 32 ? 4294967295 : Math.pow(2, f.size) - 1);
    inp = `<input type="number" id="${id}" data-f="${esc(f.name)}" min="${f.min || 0}" max="${max}" value="${v}" ${dis}>`;
  }
  return `<label for="${id}">${esc(lab)}</label>${inp}`;
}
function renderDetail() {
  const box = $('#detail'); if (!S.db) { box.innerHTML = ''; return; }
  const n = S.sel.size;
  if (n === 0) { box.innerHTML = '<p class="muted">' + T('Select a row to edit it.<br><br>Multi-select: Ctrl/Shift+click, Ctrl+A.<br>Double-click to rename.<br>Drag channels to reorder.', 'Düzenlemek için listeden bir satır seçin.<br><br>Çoklu seçim: Ctrl/Shift+tık, Ctrl+A.<br>Ad değiştirmek için çift tıklayın.<br>Kanalları sürükleyerek sıralayabilirsiniz.') + '</p>'; return; }
  if (n > 1) { box.innerHTML = `<h3>${n} ${T('records selected', 'kayıt seçili')}</h3><p class="muted">${T('Use the toolbar above for batch actions. Select a single row to edit it.', 'Toplu işlemler için üstteki araç çubuğunu kullanın. Tek tek düzenlemek için tek satır seçin.')}</p>`; return; }
  const e = S.byUid.get([...S.sel][0]); if (!e) { box.innerHTML = ''; return; }
  const { sec, rec } = e, L = S.db.L[sec];
  const usable = L.fields.filter(f => f.size <= 32 && !/reserve/i.test(f.name) && !(sec === 'pg' && f.name === 'fav'));
  const main = usable.filter(f => f.open && !LOCKED[sec].includes(f.name)).sort((a, b) => (a.order ?? 1e3) - (b.order ?? 1e3));
  const adv = usable.filter(f => !f.open || LOCKED[sec].includes(f.name));
  const title = sec === 'pg' ? G(sec, rec, 'name') : sec === 'sat' ? G(sec, rec, 'name').trim() : tpText(G(sec, rec, 'id'));
  let h = `<h3>${esc(title)}</h3><div class="frm" data-sec="${sec}" data-uid="${rec.uid}">` + main.map(f => fieldRow(sec, rec, f, false)).join('') + '</div>';
  if (sec === 'pg') {
    const v = G(sec, rec, 'fav');
    h += '<details open><summary>' + T('Favorite groups', 'Favori grupları') + '</summary><div class="favgrid">' +
      S.db.fav.map((nm, i) => `<label><input type="checkbox" data-fav="${i}" ${((v >> i) & 1) ? 'checked' : ''}> ${esc(nm)}</label>`).join('') + '</div></details>';
    h += `<p class="muted" style="margin-top:12px">${T('Satellite', 'Uydu')}: ${esc(satName(G(sec, rec, 'sat_id')))}<br>TP: ${esc(tpText(G(sec, rec, 'tp_id')))}</p>`;
  }
  h += `<details><summary>${T('Advanced fields', 'Gelişmiş alanlar')}</summary><div class="frm" data-sec="${sec}" data-uid="${rec.uid}" style="margin-top:8px">` + adv.map(f => fieldRow(sec, rec, f, LOCKED[sec].includes(f.name))).join('') + '</div></details>';
  box.innerHTML = h;
}
$('#detail').addEventListener('change', e => {
  const t = e.target, frm = t.closest('[data-sec]'), uid = t.closest('[data-uid]') && +t.closest('[data-uid]').dataset.uid;
  if (t.dataset.fav !== undefined) {
    const i = +t.dataset.fav, id = [...S.sel][0]; const en = S.byUid.get(id); if (!en) return;
    let v = G('pg', en.rec, 'fav'); v = t.checked ? (v | (1 << i)) : (v & ~(1 << i));
    commit(T('Favorite group changed', 'Favori grubu değişti'), d => { d.pg = d.pg.map(r => (r.uid === id ? P('pg', r, 'fav', v >>> 0) : r)); });
    return;
  }
  if (!frm || !t.dataset.f) return;
  const sec = frm.dataset.sec, f = S.db.L[sec].f[t.dataset.f], en = S.byUid.get(uid); if (!en) return;
  let v = t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.tagName === 'SELECT' ? +t.value : f.type === 'Text' ? t.value : +t.value;
  const upd = { [f.name]: v };
  (f.triggers || []).forEach(tr => { if (v >= tr.from && v <= tr.to) upd[tr.name] = tr.value; });
  commit(labelOf(f.name) + T(' changed', ' değişti'), d => { d[sec] = d[sec].map(r => (r.uid === uid ? PM(sec, r, upd) : r)); });
});

/* ----------------------------------------------------------------- favori sekmesi */
function renderFavTab() {
  $('#detail').style.display = 'none';
  const host = $('#tableHost'); const d = S.db;
  if (!d.favOk) { host.innerHTML = '<div class="vt-empty">' + T('No favorite group names found in this file.', 'Bu dosyada favori grup adları bulunamadı.') + '</div>'; return; }
  const cnt = d.fav.map((_, i) => d.pg.filter(r => (G('pg', r, 'fav') >> i) & 1).length);
  host.innerHTML = '<div class="vt"><div class="favlist"><h3>' + T('Favorite group names', 'Favori grup adları') + '</h3><div class="frm">' +
    d.fav.map((n, i) => `<span class="muted">${i + 1}</span><input type="text" data-favname="${i}" maxlength="23" value="${esc(n)}"><span class="muted">${cnt[i]} ${T('ch.', 'kanal')}</span>`).join('') +
    '</div><p class="muted" style="margin-top:14px">' + T('To add a channel to a group, select it on the Channels tab and use “★ Favorite” or the right panel. The group-number-to-bit mapping (group 1 = lowest bit) has not been verified on a device.',
      'Bir kanalı gruba eklemek için Kanallar sekmesinde seçip “★ Favori” menüsünü veya sağdaki paneli kullanın. Grup numarası ↔ bit eşlemesi (grup 1 = en düşük bit) cihazda doğrulanmamıştır.') + '</p></div></div>';
  $('#toolbar').innerHTML = '<span class="info" style="margin-left:0">' + T('Names can be up to 23 characters.', 'Adlar en fazla 23 karakter olabilir.') + '</span>';
}
$('#tableHost').addEventListener('change', e => {
  const i = e.target.dataset.favname; if (i === undefined) return;
  commit(T('Favorite group name changed', 'Favori grup adı değişti'), d => { d.fav[+i] = e.target.value; });
});

/* ----------------------------------------------------------------- olaylar */
$('#toolbar').addEventListener('input', e => {
  if (e.target.id === 'q') { clearTimeout(S.qt); S.qt = setTimeout(() => { S.q = e.target.value; refresh(); }, 120); }
});
$('#toolbar').addEventListener('change', e => {
  if (e.target.id === 'fsat') { S.fsat = e.target.value; refresh(); }
});
$('#toolbar').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  switch (b.dataset.act) {
    case 'top': moveEdge(true); break; case 'bottom': moveEdge(false); break;
    case 'up': stepMove(-1); break; case 'down': stepMove(1); break;
    case 'goto': gotoPosition(); break;
    case 'hide': setFlag('hide_flag', 1, T('Hidden', 'Gizlendi')); break; case 'unhide': setFlag('hide_flag', 0, T('Unhidden', 'Gösterildi')); break;
    case 'lock': setFlag('lck_flag', 1, T('Locked', 'Kilitlendi')); break; case 'unlock': setFlag('lck_flag', 0, T('Unlocked', 'Kilit açıldı')); break;
    case 'skip': setFlag('skp_flag', 1, T('Skip on', 'Atlama açıldı')); break; case 'unskip': setFlag('skp_flag', 0, T('Skip off', 'Atlama kapatıldı')); break;
    case 'del': deleteSel(); break;
    case 'addtp': addTransponder(); break;
    case 'addsat': addSatellite(); break;
    case 'rename': findReplace(); break;
    case 'favmenu': popMenu(b, [...S.db.fav.map((n, i) => ({ label: '＋ ' + n, fn: () => setFav(i, true) })), '-', ...S.db.fav.map((n, i) => ({ label: '－ ' + n, fn: () => setFav(i, false) }))]); break;
    case 'sortmenu': popMenu(b, [...({ pg: SORTS, tp: TP_SORTS, sat: SAT_SORTS })[S.tab].map(so => ({ label: T(...so[0]), fn: () => permSort(so) })), '-', { label: T('Keep the current table order', 'Tablodaki sırayı kalıcı yap'), fn: permView }]); break;
    case 'csvexp': popMenu(b, [{ label: T('All channels (', 'Tüm kanallar (') + S.db.pg.length + ')', fn: () => exportCsv('all') }, { label: T('Channels in view (', 'Görünümdeki kanallar (') + S.view.length + ')', fn: () => exportCsv('view') }]); break;
    case 'csvimp': csvIn.click(); break;
    case 'filter': toggleFilterPanel(b); break;
  }
});
$('#tabs').addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) setTab(t.dataset.tab); });
$('#btnOpen').onclick = pickAndOpen;
$('#file').onchange = e => { if (e.target.files[0]) openFile(e.target.files[0]); e.target.value = ''; };
$('#btnSave').onclick = () => saveFile(); $('#btnSaveAs').onclick = () => saveFile(true); $('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('dragover'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dragover'); });
addEventListener('drop', async e => {
  document.body.classList.remove('dragover');
  const dt = e.dataTransfer, f = dt && dt.files[0]; if (!f) return;
  e.preventDefault();
  const it = dt.items && dt.items[0]; let hp = null;
  if (it && it.getAsFileSystemHandle) hp = it.getAsFileSystemHandle(); // dosya tutamacı: aynı dosyaya kaydetmek için
  if (S.dirty && !confirm(T('There are unsaved changes. Open the new file anyway?', 'Kaydedilmemiş değişiklikler var. Yeni dosya açılsın mı?'))) return;
  let h = null; try { h = hp ? await hp : null; if (h && h.kind !== 'file') h = null; } catch (err) { h = null; }
  openFile(f, h);
});
addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('keydown', e => {
  const tg = e.target, typing = tg.matches && tg.matches('input[type=text],input[type=search],input[type=number],textarea,select');
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && e.key.toLowerCase() === 's') { e.preventDefault(); saveFile(e.shiftKey); return; }
  if (typing || !S.db) return;
  if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (S.tab === 'fav') return;
  if (ctrl && e.key.toLowerCase() === 'a') { e.preventDefault(); S.view.forEach(r => S.sel.add(r.uid)); selChanged(); return; }
  if (e.key === 'Delete') { e.preventDefault(); deleteSel(); return; }
  if (e.altKey) {
    if (e.key === 'ArrowUp') { e.preventDefault(); stepMove(-1); } else if (e.key === 'ArrowDown') { e.preventDefault(); stepMove(1); }
    else if (e.key === 'Home') { e.preventDefault(); moveEdge(true); } else if (e.key === 'End') { e.preventDefault(); moveEdge(false); }
    return;
  }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault(); if (!S.view.length) return;
    const cur = S.view.findIndex(r => S.sel.has(r.uid));
    let i = cur < 0 ? 0 : clamp(cur + (e.key === 'ArrowDown' ? 1 : -1), 0, S.view.length - 1);
    if (!e.shiftKey) S.sel.clear(); S.sel.add(S.view[i].uid); S.anchor = i; S.vt.scrollTo(i); selChanged();
  }
  if (e.key === 'F2' && S.sel.size === 1) renameOne([...S.sel][0]);
});

/* ----------------------------------------------------------------- language / dil */
const crcWarning = () => T('Warning: the CRC stored in the file does not match its content. The file may be damaged; you can still edit it, and the CRC is recalculated on save.',
  'Uyarı: dosyadaki CRC değeri içeriğe uymuyor. Dosya bozuk olabilir; yine de düzenleyebilirsiniz, kaydederken CRC yeniden hesaplanır.');
const errText = e => (LANG === 'tr' && e.tr) || e.message;
const backupName = () => S.file.replace(/\.bin$/i, '') + T('_backup.bin', '_yedek.bin');
function applyStatic() {
  document.documentElement.lang = LANG;
  document.title = T('GTMedia Channel Editor – V8 Finder 2', 'GTMedia Kanal Düzenleyici – V8 Finder 2');
  const set = (sel, v) => { $(sel).textContent = v; };
  set('#brandName', T('Channel Editor', 'Kanal Düzenleyici'));
  set('#btnOpen', T('📂 Open…', '📂 Aç…'));
  set('#btnSave', T('💾 Save', '💾 Kaydet'));
  set('#btnSaveAs', T('Save as…', 'Farklı kaydet…'));
  set('#btnUndo', T('↶ Undo', '↶ Geri al'));
  set('#btnRedo', T('↷ Redo', '↷ İleri al'));
  $('#btnSave').title = T('Overwrites the opened file (Ctrl+S)', 'Açılan dosyanın üzerine yazar (Ctrl+S)');
  $('#btnSaveAs').title = T('Save to another file (Ctrl+Shift+S)', 'Başka bir dosyaya kaydet (Ctrl+Shift+S)');
  set('#tabPg', T('Channels', 'Kanallar'));
  set('#tabSat', T('Satellites', 'Uydular'));
  set('#tabTp', T('Transponders', 'Transponderler'));
  set('#tabFav', T('Favorite groups', 'Favori grupları'));
  set('#dropBig', T('Drop your GTMedia channel file (.bin) here', 'GTMedia kanal dosyasını (.bin) buraya sürükleyin'));
  set('#dropOr', T('or press “Open…” above', 'veya yukarıdaki “Aç…” düğmesine basın'));
  set('#dropHint', T('Tested with GTMedia V8 Finder 2 (“V8 Pro2” record layout). Your file never leaves your computer; everything runs in the browser. Unofficial tool – keep a backup.',
    'GTMedia V8 Finder 2 ile denendi (“V8 Pro2” kayıt düzeni). Dosyanız bilgisayarınızdan çıkmaz; her şey tarayıcıda çalışır. Resmî olmayan bir araçtır – yedek alın.'));
}
$('#lang').value = LANG;
$('#lang').onchange = e => {
  LANG = e.target.value;
  try { localStorage.setItem(LANG_KEY, LANG); } catch (err) { /* private mode */ }
  applyStatic(); closeMenu();
  if (S.db) {
    $('#banner').textContent = crcWarning();
    if (S.tab === 'fav') renderFavTab(); else { buildToolbar(); refresh(); }
  }
  renderHeader();
};
applyStatic();
renderHeader();
