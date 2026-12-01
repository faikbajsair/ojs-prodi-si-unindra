# SemnasRistekSI — OJS Program Studi Sistem Informasi UNINDRA (White-Label CMS)

Aplikasi **Open Journal Systems (OJS)** modern, responsif (Desktop, Tablet, Mobile), ramah pemula, dan berarsitektur **White-Label CMS** dengan konsep **Zero-Recurring-Cost** (Frontend statis di Vercel + Backend RESTful Google Apps Script + Database Google Spreadsheet + Penyimpanan File Google Drive).

---

## Fitur Utama

1. **Identitas Visual Khas UNINDRA & White-Label CMS:**
   - Palet default terinspirasi Logo Resmi UNINDRA: **Sky Blue (`#89CFF0`)**, **Academic Navy (`#0F2C59`)**, dan **Torch Gold (`#F5B82E`)**.
   - Seluruh warna tema, logo kampus, nama jurnal, ISSN, alamat redaksi, link template, hingga pejabat penandatangan LoA dapat diubah **real-time tanpa coding** melalui Dashboard **White-Label CMS** (siap diperjualbelikan/diadaptasi untuk kampus atau instansi lain).
2. **Portal Publik Jurnal (`index.html`):**
   - Hero section, *Current Issue*, pencarian artikel real-time (judul, penulis, kata kunci, abstrak), *Archives* per Volume/Nomor, *Focus & Scope*, *Editorial Team*, *Author Guidelines*, dan *Download Template*.
   - Halaman detail artikel dilengkapi tombol baca/unduh PDF, **Cite This Article** otomatis (**APA, IEEE, BibTeX**), serta **Google Scholar Meta Tags** dinamis (`citation_title`, `citation_author`, `citation_doi`, `citation_pdf_url`, dll).
3. **Dashboard Penulis (Author):**
   - **Submission Wizard 3 Langkah Mudah** (Metadata → Upload File `.docx/.pdf` ke Google Drive → Konfirmasi).
   - **Visual Status Tracker** 6 tahap (*Submitted → Desk Eval → Review → Revisi → Accepted → Published*).
   - Upload revisi naskah dan **Unduh LoA (Letter of Acceptance) Resmi dalam format PDF** siap cetak saat status `accepted`/`published`.
4. **Dashboard Reviewer (Double-Blind Peer Review):**
   - Identitas penulis disembunyikan secara otomatis di sisi API & tampilan.
   - Formulir penilaian terstruktur, rekomendasi keputusan, catatan untuk penulis & editor, serta **Unduh E-Sertifikat Reviewer (PDF)** otomatis setelah review selesai.
5. **Dashboard Editor / Kaprodi / Sekprodi:**
   - Ringkasan KPI, manajemen naskah, input skor plagiasi, penugasan reviewer, publikasi ke Volume/Issue + auto-DOI, manajemen Volume/Issue, serta **Manajemen Pengguna & Dosen**.
6. **Ramah Pemula (Anti-Bingung):**
   - **Interactive Guided Tour** langkah-demi-langkah otomatis saat pertama kali masuk dashboard (disesuaikan per role).
   - **Pusat Bantuan (Help Center Modal)** berisi alur submit visual, panduan reviewer, dan FAQ.

---

## Struktur Folder Proyek (MVC)

```text
├── index.html                           # Portal Publik Jurnal
├── dashboard.html                       # Dashboard RBAC & White-Label CMS
├── vercel.json                          # Routing bersih & security headers Vercel
├── README.md                            # Panduan instalasi & deployment
├── backend-gas/
│   └── Code.gs                          # Backend REST API Google Apps Script
└── assets/
    ├── img/
    │   └── logo-unindra.png             # Logo resmi Universitas Indraprasta PGRI (UNINDRA)
    ├── css/
    │   └── style.css                    # Stylesheet + CSS Variables White-Label
    └── js/
        ├── config.js                    # URL Web App GAS & konfigurasi default
        ├── models/                      # Layer komunikasi API & data (ApiService, Auth, CMS, Journal)
        ├── views/                       # Layer UI, Modal, Guided Tour, Help Center, PDF LoA & Sertifikat
        └── controllers/                 # Orchestrator PublicController & DashboardController
```

---

## Akun Default Pengelola (Hasil Seeding Awal)

| Jabatan | Nama | Username | Password Default | Role |
| :--- | :--- | :--- | :--- | :--- |
| Ketua Program Studi (Editor-in-Chief) | **Bu Za'imatun** | `kaprodi.si` | `UnindraSI2026!` | `kaprodi` |
| Sekretaris Program Studi (Managing Editor) | **Bu Dwi Marlina** | `sekprodi.si` | `UnindraSI2026!` | `sekprodi` |

> **Catatan Keamanan:** Segera ganti password default setelah login pertama kali melalui menu **Profil & Keamanan** di Dashboard.

> **Mode Uji Coba Langsung (Demo Mode):** Sebelum Anda mengisi `GAS_WEB_APP_URL` di `assets/js/config.js`, aplikasi otomatis berjalan menggunakan *Demo LocalStorage Engine* sehingga seluruh fitur (Author, Reviewer, Kaprodi, Sekprodi, CMS White-Label, dan PDF LoA) sudah dapat diuji coba langsung di browser.

---

## Panduan Langkah demi Langkah Setup & Deployment

### Bagian 1: Setup Google Spreadsheet & Deploy Google Apps Script (Backend)

1. Buka [Google Sheets](https://sheets.new) menggunakan akun Google resmi pengelola jurnal (misal: `jurnal.si@unindra.ac.id`), lalu beri nama file: **`DB_OJS_SI_UNINDRA`**.
2. Pada menu atas Spreadsheet, klik **Extensions** → **Apps Script**.
3. Hapus seluruh kode bawaan di editor `Code.gs`, lalu salin & tempel seluruh isi file [`backend-gas/Code.gs`](backend-gas/Code.gs).
4. Klik ikon **Save** (atau `Ctrl+S` / `Cmd+S`), beri nama proyek Apps Script: **`OJS SI UNINDRA API`**.
5. Pada dropdown pemilihan fungsi di toolbar atas Apps Script, pilih **`setupDatabase`**, lalu klik **Run**.
   - Saat muncul pop-up **Authorization required**, klik **Review Permissions** → pilih akun Google Anda → klik **Advanced** → **Go to OJS SI UNINDRA API (unsafe)** → **Allow**.
   - Fungsi ini otomatis membuat 6 tab sheet (`CMS_Config`, `Users`, `Issues`, `Submissions`, `Reviews`, `Logs`), membuat folder Google Drive `OJS_SI_UNINDRA_STORAGE`, serta men-seeding akun **Bu Za'imatun (`kaprodi.si`)** dan **Bu Dwi Marlina (`sekprodi.si`)**.
6. *(Opsional)* Jika ingin mengisi 1 edisi perdana dan 1 contoh artikel terpublikasi, pilih fungsi **`seedDemoContent`** lalu klik **Run**.
7. Klik tombol **Deploy** (kanan atas) → **New deployment**.
   - Klik ikon gerigi (*Select type*) → pilih **Web app**.
   - **Description:** `OJS SI UNINDRA API v1`
   - **Execute as:** `Me (email Anda)`
   - **Who has access:** `Anyone`
   - Klik **Deploy**, lalu **Salin (Copy) Web app URL** yang berakhiran `/exec`.

---

### Bagian 2: Menghubungkan URL GAS ke Frontend (`config.js`)

1. Buka file [`assets/js/config.js`](assets/js/config.js).
2. Tempelkan Web app URL dari Langkah 7 ke variabel `GAS_WEB_APP_URL`:

```javascript
export const APP_CONFIG = {
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxx/exec',
  ...
};
```

3. Simpan file. Sekarang Frontend sudah terhubung penuh secara real-time dengan Google Spreadsheet & Google Drive Anda!

> **Tips Update GAS:** Jika suatu saat Anda mengubah kode di `Code.gs`, lakukan **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy** agar URL Web App tidak berubah.

---

### Bagian 3: Push ke GitHub & Deploy ke Vercel (Gratis)

1. Inisialisasi Git dan push proyek ke repositori GitHub Anda:

```bash
git init
git add .
git commit -m "Initial release: OJS Prodi SI UNINDRA White-Label CMS"
git branch -M main
git remote add origin https://github.com/USERNAME_ANDA/ojs-si-unindra.git
git push -u origin main
```

2. Buka [vercel.com](https://vercel.com) dan login menggunakan akun GitHub Anda.
3. Klik **Add New... → Project**, pilih repositori `ojs-si-unindra`, lalu klik **Import**.
4. Pada pengaturan Build:
   - **Framework Preset:** `Other`
   - **Build Command:** *(kosongkan)*
   - **Output Directory:** *(kosongkan / `.`)*
5. Klik **Deploy**. Dalam beberapa detik aplikasi OJS sudah online dengan SSL HTTPS gratis!

---

### Bagian 4: Cara Memasang Custom Subdomain Resmi UNINDRA (`ojs-si.unindra.ac.id`)

1. Buka Dashboard proyek Anda di **Vercel** → tab **Settings** → **Domains**.
2. Masukkan subdomain resmi: **`ojs-si.unindra.ac.id`**, lalu klik **Add**.
3. Vercel akan menampilkan record DNS yang perlu ditambahkan. Minta tim IT / Puskom UNINDRA menambahkan record berikut pada DNS panel domain `unindra.ac.id`:
   - **Type:** `CNAME`
   - **Name / Host:** `ojs-si`
   - **Value / Target:** `cname.vercel-dns.com`
   - **TTL:** `Auto` atau `3600`
4. Setelah propagasi DNS selesai (biasanya 5–30 menit), Vercel otomatis menerbitkan sertifikat **SSL HTTPS** untuk `https://ojs-si.unindra.ac.id`.

---

## Menjalankan Secara Lokal untuk Pengembangan

Karena frontend menggunakan ES6 Modules (`type="module"`), jalankan menggunakan server statis lokal (jangan membuka `file://` langsung):

```bash
# Menggunakan Python 3
python3 -m http.server 8080

# Atau menggunakan Node.js (npx)
npx serve .
```

Lalu buka `http://localhost:8080` di browser Anda.
