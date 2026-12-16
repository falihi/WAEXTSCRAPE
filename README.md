# WAEXTSCRAPE — WA Data with Config Editor

Ekstensi browser **Chrome Manifest V3 (MV3)** untuk mengekstrak data lead/chat dari **WhatsApp Web** (`https://web.whatsapp.com/*`) melalui **Chrome Side Panel**, dilengkapi input manual (*SOA, Kota, Provinsi, TS*), akhiran pesan (*message suffix*), editor konfigurasi CRUD bawaan, serta ekspor sekali klik dalam format **TSV** siap tempel ke Google Sheets / Excel.

---

## Daftar Isi

1. [Fitur Utama](#1-fitur-utama)
2. [Arsitektur & Alur Data](#2-arsitektur--alur-data)
3. [Struktur Repositori](#3-struktur-repositori)
4. [Instalasi (Load Unpacked)](#4-instalasi-load-unpacked)
5. [Cara Penggunaan](#5-cara-penggunaan)
6. [Konfigurasi & Prioritas Override](#6-konfigurasi--prioritas-override)
7. [Format Ekspor TSV](#7-format-ekspor-tsv)
8. [Pengujian & Verifikasi](#8-pengujian--verifikasi)
9. [Troubleshooting & Runbook Operasional](#9-troubleshooting--runbook-operasional)
10. [Deep Tech Review (Multi-POV Audit v4.2)](#10-deep-tech-review-multi-pov-audit-v42)

---

## 1. Fitur Utama

- **Ekstraksi Chat WhatsApp Web (ISOLATED World):** Membaca nomor/username (`@username`), nama kontak/push name (`~Nama`), tanggal chat (`data-pre-plain-text` format ID `14.30` maupun EN `14:30` / `2:30 PM`), serta seluruh teks pesan pada panel percakapan aktif tanpa bentrok dengan runtime JS WhatsApp Web.
- **Fallback Cerdas untuk Kontak Tersimpan:** Jika `aria-label` compose box berisi nama kontak (bukan nomor), ekstensi otomatis melakukan fallback ke atribut `@data-id` (`@c.us`) atau `data-pre-plain-text` untuk mengambil nomor telepon asli.
- **Input Manual & Akhiran Pesan:** Mendukung pemilihan **SOA** (*Source of Acquisition*), **TS** (*Telesales*), **Akhiran Pesan** (*message suffix*), serta input bebas **Kota** dan **Provinsi**.
- **CRUD Config Editor Bawaan:** Ubah daftar `messageSuffixes`, `soaList`, dan `tsList` langsung dari Side Panel. Perubahan disimpan ke `chrome.storage.local` dan dibackup otomatis (best-effort) ke file `config.json` via `chrome.downloads` (Base64 `data:` URL agar aman di MV3 Service Worker).
- **Koleksi Lokal & Ekspor TSV:** Menyimpan hingga `1000` entri di `chrome.storage.local` (`MAX_COLLECTED_DATA = 1000`), mendukung **Copy All (TSV)** untuk paste langsung ke spreadsheet, serta **Clear Data** dengan konfirmasi.
- **Side Panel Kontekstual:** Side Panel otomatis aktif hanya pada origin `https://web.whatsapp.com` dan dinonaktifkan pada tab lain.

---

## 2. Arsitektur & Alur Data

```text
[WhatsApp Web Tab]
       │  (DOM: compose-box aria-label, conversation-panel-wrapper, copyable-text, data-id)
       ▼
[background.js — MV3 Service Worker]
  ├─ chrome.tabs.onUpdated        ──► Aktifkan/nonaktifkan Side Panel per tab (WA_ORIGIN)
  ├─ chrome.scripting.executeScript (ISOLATED world: extractWADataWithManual)
  ├─ getConfig()                  ──► Precedence: chrome.storage.local > config.json > FALLBACK_CONFIG
  └─ saveConfigWithDownload()     ──► Simpan ke chrome.storage.local + best-effort backup config.json
       │  (chrome.runtime.sendMessage: extractWAData / waDataResult / getConfig / saveConfig / clearStorage)
       ▼
[sidepanel.html + sidepanel.js — WADataWithManualInput]
  ├─ Form Input Manual (SOA, TS, Suffix, Kota, Provinsi)
  ├─ CRUD Config Editor (messageSuffixes, soaList, tsList)
  ├─ Result Preview & Local Collection (max 1000 rows)
  └─ Clipboard Export (TSV 10 kolom)
```

---

## 3. Struktur Repositori

```text
WAEXTSCRAPE/
├── README.md
└── WASCRAPE/                      # Folder ekstensi Chrome (Load Unpacked dari sini)
    ├── manifest.json              # Konfigurasi Chrome Extension Manifest V3
    ├── background.js              # Service Worker: routing message, config loader, XPath extractor
    ├── sidepanel.html             # UI Side Panel & CRUD Config Editor
    ├── sidepanel.js               # Controller UI, validasi, koleksi data, TSV export, CRUD editor
    ├── config.json                # Konfigurasi default utama (messageSuffixes, soaList, tsList)
    ├── config-asli.json           # Salinan backup/referensi konfigurasi lama
    ├── content-wa.js              # Legacy auto-collector (saat ini dinonaktifkan; punya idempotency guard)
    ├── icons/                     # Ikon ekstensi (16, 32, 48, 128 px + master icon.png)
    └── tests/
        └── verify.mjs             # Script verifikasi statis & unit test (Node.js ESM)
```

---

## 4. Instalasi (Load Unpacked)

1. Clone atau unduh repositori ini.
2. Buka Google Chrome (atau Chromium/Edge/Brave) dan masuk ke `chrome://extensions/`.
3. Aktifkan **Developer mode** di pojok kanan atas.
4. Klik **Load unpacked** lalu pilih folder `WASCRAPE/` (bukan root repo).
5. Pin ekstensi **WA Data with Config Editor** di toolbar Chrome untuk akses cepat.

### Izin (`permissions`) yang Digunakan
| Permission | Fungsi |
|---|---|
| `sidePanel` | Menampilkan UI ekstensi di panel samping khusus tab WhatsApp Web. |
| `activeTab` | Mengakses tab aktif saat tombol ekstraksi diklik. |
| `scripting` | Menjalankan fungsi ekstraksi DOM (`extractWADataWithManual`) di *ISOLATED world*. |
| `storage` | Menyimpan hasil edit konfigurasi (`editedConfig`) dan koleksi data lokal. |
| `downloads` | Mengunduh backup otomatis `config.json` saat konfigurasi disimpan. |
| `host_permissions` | Dibatasi ketat hanya ke `https://web.whatsapp.com/*`. |

---

## 5. Cara Penggunaan

1. Buka [WhatsApp Web](https://web.whatsapp.com/) dan klik salah satu percakapan.
2. Klik ikon ekstensi **WA Data with Config Editor** di toolbar Chrome untuk membuka Side Panel.
3. Pilih **SOA** dan **Akhiran Pesan** (wajib agar tombol ekstraksi aktif), lalu isi **TS**, **Kota**, dan **Provinsi** jika diperlukan.
4. Klik **Ambil Data WA**:
   - Ekstensi mengekstrak `tanggal`, `nama`, `nomor`, dan `pesan` (+ akhiran) dari chat aktif.
   - Jika berhasil (minimal ada `nomor` atau `nama`), data langsung ditambahkan ke tabel koleksi lokal.
5. Klik **Copy All** untuk menyalin seluruh koleksi dalam format TSV, lalu tempel (`Ctrl+V`) ke Google Sheets / Excel.
6. Klik **Edit Config** untuk menambah/mengubah/menghapus daftar `messageSuffixes`, `soaList`, atau `tsList`. Gunakan **Reset Storage** jika ingin kembali ke isi `config.json` bawaan.

---

## 6. Konfigurasi & Prioritas Override

`getConfig()` di [background.js](WASCRAPE/background.js#L222-L279) menerapkan urutan prioritas **per-key** (bukan overwrite total):

1. **`chrome.storage.local` (`editedConfig`)** — Prioritas tertinggi (hasil edit user via CRUD Editor).
2. **`WASCRAPE/config.json`** — Sumber default utama yang dibundle di dalam ekstensi.
3. **`FALLBACK_CONFIG` di `background.js`** — Fallback darurat hanya jika `config.json` gagal di-fetch atau key tertentu kosong.

### Skema `config.json`
```json
{
  "messageSuffixes": [
    { "id": 1, "name": "PB", "text": " - Minta Katalog PB" }
  ],
  "soaList": [
    { "id": 1, "name": "Robot", "value": "SEO Robot" }
  ],
  "tsList": [
    { "id": 1, "name": "Hapipi-TS-JKT", "value": "Hapipi-TS-JKT" }
  ]
}
```

---

## 7. Format Ekspor TSV

Tombol **Copy All** menghasilkan data berpemisah tab (`\t`) dengan 10 kolom standar:

| # | Kolom | Sumber |
|---|---|---|
| 1 | `No` | Urutan baris (1..N) |
| 2 | `Tanggal` | Atribut `data-pre-plain-text` pesan pertama |
| 3 | `SOA` | Pilihan dropdown SOA |
| 4 | `Nama` | Push name (`~Nama`) atau nama kontak tersimpan |
| 5 | `Email` | Default `-` (kolom placeholder untuk kompatibilitas sheet) |
| 6 | `Nomor` | `aria-label` compose box / fallback `@data-id` / `data-pre-plain-text` |
| 7 | `Kota` | Input manual |
| 8 | `Provinsi` | Input manual |
| 9 | `Pesan` | Gabungan teks pesan (` - `) + akhiran pesan terpilih |
| 10 | `TS` | Pilihan dropdown TS |

---

## 8. Pengujian & Verifikasi

Jalankan suite verifikasi statis & unit test (membutuhkan Node.js v20+):

```bash
node WASCRAPE/tests/verify.mjs
```

Cakupan pengujian pada [verify.mjs](WASCRAPE/tests/verify.mjs):
- Validasi struktur `manifest.json` (MV3, tanpa `web_accessible_resources` yang mengekspos `config.json`) dan `config.json`.
- Audit hygiene & keamanan statis: tidak memakai `world: "MAIN"`, tidak memakai `unescape()`, tidak ada inline `onclick=` (MV3 CSP), hanya satu `#copy-all-btn`, dan `window.__WA_COLLECTOR_LOADED__` guard aktif di `content-wa.js`.
- Unit test `utf8ToBase64` (termasuk Unicode/emoji), regex tanggal multi-locale (ID `14.30` & EN `14:30` / `2:30 PM`), dan `escapeHtml` terhadap payload XSS.

---

## 9. Troubleshooting & Runbook Operasional

| Gejala | Penyebab Umum | Tindakan Pemulihan |
|---|---|---|
| Side Panel tidak muncul / nonaktif | Tab aktif bukan `https://web.whatsapp.com` | Pindah ke tab WhatsApp Web dan refresh halaman. |
| Error *"Tidak ada data nomor atau nama yang ditemukan"* | Belum ada chat yang dibuka atau struktur DOM WhatsApp Web berubah | Klik salah satu percakapan hingga compose box muncul, lalu coba lagi. |
| Nomor kosong pada kontak tersimpan | Pesan masuk tidak memiliki atribut `@data-id` (`@c.us`) atau `data-pre-plain-text` dengan `+` | Scroll chat agar pesan masuk ter-render di DOM, lalu ekstrak ulang. |
| Edit config tidak berubah setelah edit `config.json` manual | Override `editedConfig` masih tersimpan di `chrome.storage.local` | Klik tombol **Reset Storage** di Side Panel, lalu reload ekstensi. |
| Backup `config.json` tidak terunduh | Izin download diblokir atau setting Chrome *Ask where to save* | Data tetap aman tersimpan di `chrome.storage.local`; cek console Service Worker untuk warning. |

---

## 10. Deep Tech Review (Multi-POV Audit v4.2)

Bagian ini mendokumentasikan hasil audit teknis mendalam terhadap kode `WASCRAPE/` pada kondisi saat ini.

### Phase 1 — Context & Alignment

- **SDLC Stage:** Engineering & QA → Pre-Production Stabilization (ekstensi fungsional penuh, belum dikemas ke Chrome Web Store).
- **Non-Goals:** Tidak melakukan pengiriman pesan otomatis (blast/bot), tidak menyinkronkan langsung ke API CRM/database eksternal, dan tidak menyimpan kredensial WhatsApp.
- **Data Grain:** 1 baris koleksi = 1 kali aksi ekstraksi chat aktif (bukan per pesan individual; seluruh pesan yang ter-render digabung dengan pemisah `" - "`).
- **Kebijakan Hold vs Fallback:**
  - *Nomor kontak:* **Fallback terukur** (`aria-label` → `@data-id` `@c.us` → `data-pre-plain-text`). Jika tetap tidak valid, dikosongkan (*hold*) agar tidak tertukar dengan nama kontak.
  - *Config:* **Fallback berjenjang** (`storage.local` → `config.json` → `FALLBACK_CONFIG` per-key).
  - *Validasi ekstraksi:* **Hold** jika `nomor` dan `nama` keduanya kosong (`hasValidData = false`).
- **File & Symbol Anchors:**
  - [manifest.json](WASCRAPE/manifest.json) — MV3 manifest & permissions
  - [background.js](WASCRAPE/background.js) — `getConfig`, `saveEditedConfigList`, `saveConfigWithDownload`, `extractDataFromActiveTab`, `extractWADataWithManual`
  - [sidepanel.js](WASCRAPE/sidepanel.js) — `WADataWithManualInput`, `renderCrudTable`, `copyAllData`, `extractData`, `escapeTSV`
  - [content-wa.js](WASCRAPE/content-wa.js) — Legacy collector (non-aktif)
  - [tests/verify.mjs](WASCRAPE/tests/verify.mjs) — Static & unit verification

### Phase 2 — Multi-POV Board Review

1. **CTO / Staff Architect:**
   - Arsitektur MV3 sudah bersih: pemisahan Service Worker vs Side Panel jelas, eksekusi DOM menggunakan *ISOLATED world*, dan kompleksitas ekstraksi/render `O(N)` terikat oleh `MAX_COLLECTED_DATA = 1000`.
   - **Temuan:** Masih terdapat artefak legacy (`content-wa.js` yang tidak lagi di-inject, `config-asli.json`, serta entri dummy `"tes"` di `config.json` baris 40, 302, 409) dan duplikasi entri `PMinimalisMurah` (`id: 33` dan `id: 41`) di `config.json`.
2. **PM / BA:**
   - Alur kerja CS/Telesales jelas (pilih SOA + Suffix → Ekstrak → Copy TSV).
   - **Temuan:** Belum ada mekanisme deteksi duplikat saat CS tidak sengaja menekan **Ambil Data WA** dua kali pada chat yang sama.
3. **Frontend & Browser-SDK:**
   - `sidepanel.js` sudah bebas inline `onclick=` (patuh MV3 CSP), menggunakan `escapeHtml()` saat merender hasil, dan memiliki guard `isEditorDirty` saat berpindah kategori CRUD.
   - **Temuan:** XPath WhatsApp Web (`data-testid='conversation-compose-box-input'`, `conversation-panel-wrapper`, `copyable-text`) rentan terhadap update DOM WhatsApp Web. Selain itu, `config.json` punya suffix tanpa spasi awal (`"- Minta Katalog PB"`) sedangkan `FALLBACK_CONFIG` pakai spasi awal (`" - Minta Katalog PB"`), berpotensi menyebabkan inkonsistensi format teks pesan.
4. **UI / UX:**
   - Panel sudah menampilkan state loading (`⏳ Mengambil Data WA...`), error actionable, indikator fallback (`(dari data-id)`), serta konfirmasi untuk aksi destruktif (`clearAllData`, `reset-storage-btn`).
   - **Temuan:** `sidepanel.html` menggunakan `outline: none` pada `input:focus, select:focus` (diganti `border-color` saja) yang mengurangi visibilitas fokus keyboard pada tema kontras tinggi; belum ada dukungan `prefers-reduced-motion` atau filter pencarian pada tabel koleksi saat data mendekati ratusan baris.
5. **SecOps:**
   - **Positif:** `host_permissions` dibatasi hanya ke `https://web.whatsapp.com/*`, `config.json` tidak diekspos via `web_accessible_resources`, `escapeHtml` melindungi render DOM dari XSS, dan tidak ada panggilan jaringan ke server eksternal.
   - **Temuan:** Data PII pelanggan (nama, nomor telepon, isi chat) disimpan dalam plaintext di `chrome.storage.local` tanpa TTL/auto-purge, serta `console.log` di `background.js` dan `sidepanel.js` masih aktif untuk debug.
6. **QA / SDET:**
   - `tests/verify.mjs` sudah memverifikasi manifest, hygiene statis, `utf8ToBase64`, regex tanggal, dan `escapeHtml`.
   - **Temuan:** Fungsi `utf8ToBase64` dan `escapeHtml` di `verify.mjs` masih berupa salinan lokal (bukan import langsung dari modul sumber), sehingga perubahan di `background.js`/`sidepanel.js` tidak otomatis teruji oleh `verify.mjs`.
7. **DevOps / SRE:**
   - Distribusi saat ini manual (*Load Unpacked*). Tidak ada pipeline CI/CD atau versioning otomatis pada `manifest.json` (`"version": "1.0"`).
8. **Support / Ops:**
   - Pesan error di UI sudah ramah user non-teknis (Bahasa Indonesia). Namun belum ada tombol ekspor log diagnostik ringan (tanpa PII) jika XPath gagal setelah update WhatsApp Web.

### Phase 3 — Failure Modes & Remah-Remah Sweep

| Failure Mode | Evidence | Impact | Status |
|---|---|---|---|
| **Data dummy `tes` & duplikat `PMinimalisMurah` di `config.json`** | [config.json](WASCRAPE/config.json#L39-L42), [L206-L209](WASCRAPE/config.json#L206-L209), [L246-L249](WASCRAPE/config.json#L246-L249), [L301-L304](WASCRAPE/config.json#L301-L304), [L408-L411](WASCRAPE/config.json#L408-L411) | Dropdown produksi tercemar opsi `tes` dan duplikat SOA. | `verified (static)` |
| **Inkonsistensi spasi suffix (`config.json` vs `FALLBACK_CONFIG`)** | `"- Minta Katalog PB"` vs `" - Minta Katalog PB"` | Pesan gabungan bisa menempel tanpa spasi (`"Halo- Minta Katalog PB"`). | `verified (static)` |
| **WhatsApp Web DOM / XPath drift** | `extractWADataWithManual` di [background.js](WASCRAPE/background.js#L374-L384) | Ekstraksi gagal sebagian/total saat WA Web merilis pembaruan UI. | `inferred` |
| **Duplikasi baris koleksi pada double-click** | `handleResult` → `addToCollection` tanpa cek duplikat nomor+pesan | Data ganda ikut terekspor ke TSV/spreadsheet. | `inferred` |
| **PII bertahan tanpa TTL di `chrome.storage.local`** | `collectedData` disimpan permanen hingga user klik Clear | Risiko kebocoran data pelanggan di komputer operasional bersama. | `verified (static)` |
| **Unit test `verify.mjs` tidak mengimpor modul asli & belum dijalankan di host ini** | [tests/verify.mjs](WASCRAPE/tests/verify.mjs#L30-L57); `node` tidak tersedia di PATH environment audit | Risiko drift antara fungsi di test dan kode produksi. | `belum dites (runtime)` |

### Phase 4 — Action Matrix (Matriks Eisenhower)

| Priority | Eisenhower | Role | Action | Effort | NFR | DoD | Rollback |
|---|---|---|---|---|---|---|---|
| **P0** | Q1 Do First | PM/BA + Frontend | Bersihkan entri dummy `tes` & duplikat `PMinimalisMurah` di `config.json`, serta seragamkan spasi awal `messageSuffixes`. | S (15m) | Data Integrity | Tidak ada opsi `tes`/duplikat di dropdown; format pesan konsisten. | Revert `config.json` dari Git. |
| **P1** | Q2 Schedule | Frontend + QA | Ekstrak helper murni (`utf8ToBase64`, `escapeHtml`, `extractTargetFromAriaLabel`, `isPhoneOrUsername`) ke modul shared agar `tests/verify.mjs` mengimpor langsung dari source. | M (1–2h) | Maintainability | `node WASCRAPE/tests/verify.mjs` lulus dengan import langsung. | Kembalikan helper inline jika MV3 bundler/import bermasalah. |
| **P1** | Q2 Schedule | PM/BA + Frontend | Tambahkan deduplikasi opsional (berdasarkan `nomor + tanggal + pesan`) atau peringatan saat data identik sudah ada di koleksi. | S (30m) | Reliability | Double-click tidak menghasilkan baris ganda tanpa konfirmasi. | Hapus guard dedup di `addToCollection`. |
| **P1** | Q2 Schedule | SecOps + Ops | Tambahkan opsi auto-clear / retention (mis. hapus otomatis koleksi > 24 jam) dan matikan `console.log` debug untuk rilis produksi. | S (30m) | Privacy / PII | Tidak ada PII menumpuk lintas hari di PC bersama. | Nonaktifkan flag retention di `sidepanel.js`. |
| **P2** | Q3 Delegate | CTO / SRE | Hapus atau arsipkan file legacy `content-wa.js` dan `config-asli.json` setelah konfirmasi tidak dipakai lagi, serta tambahkan GitHub Actions untuk menjalankan `verify.mjs`. | S (30m) | Hygiene / CI | Repo bersih dari dead code; CI hijau di setiap PR. | Restore file dari commit Git sebelumnya. |
| **Discard** | Q4 Eliminate | — | Mengaktifkan kembali auto-inject `content-wa.js` tanpa konsumen data. | n/a | Memory Safety | Tetap nonaktif (mencegah multi-injection memory leak). | n/a |

---

### Risiko Tersisa & Legacy Sunset
- **Ketergantungan DOM WhatsApp Web:** Karena ekstensi membaca DOM secara langsung, pembaruan besar WhatsApp Web tetap berisiko mematahkan XPath; disarankan melakukan smoke test berkala setiap awal pekan.
- **Legacy Sunset:** `WASCRAPE/content-wa.js` dan `WASCRAPE/config-asli.json` saat ini tidak digunakan di alur runtime utama dan aman untuk dihapus pada rilis pembersihan berikutnya.
