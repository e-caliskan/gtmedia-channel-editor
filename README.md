# GTMedia Channel Editor / Kanal Düzenleyici — V8 Finder 2

**▶ https://e-caliskan.github.io/gtmedia-channel-editor/**

[English](#english) · [Türkçe](#türkçe)

---

## English

A free, browser-based **channel list editor for GTMedia V8 Finder 2** satellite finders (`.bin` user database). It replaces the old Windows "DB Editor" tool. One HTML file, no installation, no server: **your file never leaves your computer.**

### Supported devices

| Device | Status |
|---|---|
| GTMedia / Freesat **V8 Finder 2** | ✅ Tested on a real device |
| Other devices using the **"V8 Pro2"** record layout (e.g. GTMedia V8 Pro2) | ⚠️ Expected to work, **not tested** |
| V7 series, V8 Nova, V8 Honor, V8 Golden, V8 Super, V8X, TT Pro and others | ❌ Different layout, not supported (the file is rejected) |

### Features

- Reorder channels (drag & drop, move to position, permanent sorting)
- Rename, batch find/replace, delete, hide, lock, skip
- Favorite groups and their names
- Edit satellites and transponders, add and reorder transponders
- Search and multi-select filters
- Export / import CSV (Excel)
- Undo / redo
- Saves over the opened file, with an optional backup (Chrome / Edge)
- English and Turkish, chosen from the browser language (default English)

### How to use

1. Export the user database (`.bin`) from your device.
2. Open the [web app](https://e-caliskan.github.io/gtmedia-channel-editor/), or download `KanalEditoru.html` and double-click it.
3. **Open…** your `.bin`, edit, **Save**, and load it back to the device.

> **Keep a backup of your original file.** This is an unofficial tool, not affiliated with GTMedia or Freesat, provided without any warranty. The favorite-group bit mapping has not been verified on a device.

### Development

```
node build.js          # src/ -> docs/index.html and KanalEditoru.html
node test.js           # tests with a generated database (or: node test.js your.bin)
node serve.js your.bin # http://localhost:5173
```

`src/schema.json` describes the record bit layout. `schema.js` can generate it from a device configuration XML.

---

## Türkçe

**GTMedia V8 Finder 2** uydu bulucu için ücretsiz, tarayıcıda çalışan **kanal listesi düzenleyici** (`.bin` kullanıcı veritabanı). Eski Windows "DB Editor" programının yerini tutar. Tek bir HTML dosyasıdır; kurulum ve sunucu gerektirmez, **dosyanız bilgisayarınızdan çıkmaz.**

### Desteklenen cihazlar

| Cihaz | Durum |
|---|---|
| GTMedia / Freesat **V8 Finder 2** | ✅ Gerçek cihazda denendi |
| **"V8 Pro2"** kayıt düzenini kullanan diğer cihazlar (ör. GTMedia V8 Pro2) | ⚠️ Çalışması beklenir, **denenmedi** |
| V7 serisi, V8 Nova, V8 Honor, V8 Golden, V8 Super, V8X, TT Pro ve diğerleri | ❌ Farklı düzen, desteklenmiyor (dosya reddedilir) |

### Özellikler

- Kanal sıralama (sürükle-bırak, konuma taşı, kalıcı sıralama)
- Ad değiştirme, toplu bul/değiştir, silme, gizleme, kilitleme, atlama
- Favori grupları ve grup adları
- Uydu ve transponder düzenleme, transponder ekleme ve sıralama
- Arama ve çoklu seçimli filtre
- CSV (Excel) dışa / içe aktarma
- Geri al / ileri al
- Açılan dosyanın üzerine kaydetme, isteğe bağlı yedek (Chrome / Edge)
- Türkçe ve İngilizce; dil tarayıcıdan seçilir (varsayılan İngilizce)

### Kullanım

1. Cihazınızdan kullanıcı veritabanını (`.bin`) alın.
2. [Web uygulamasını](https://e-caliskan.github.io/gtmedia-channel-editor/) açın ya da `KanalEditoru.html` dosyasını indirip çift tıklayın.
3. **Aç…** ile `.bin` dosyanızı seçin, düzenleyin, **Kaydet**, cihaza geri yükleyin.

> **Orijinal dosyanızın yedeğini alın.** Bu resmî olmayan bir araçtır; GTMedia veya Freesat ile bağlantısı yoktur ve hiçbir garanti verilmez. Favori grubu bit eşlemesi cihazda doğrulanmamıştır.

---

**Keywords / Anahtar kelimeler:** GTMedia V8 Finder 2, GTMedia V8 Pro2, Freesat, channel list editor, DB editor, satellite finder, satfinder, Turksat, uydu bulucu, kanal listesi düzenleme, kanal editörü, uydu kanal sıralama

## License / Lisans

[MIT](LICENSE)
