# PANENPULSE 2.0 — Agricultural Intelligence & Tomato Leaf Screening Platform

**Grow Smarter. Harvest Better.**

PANENPULSE adalah platform web terpadu berbasis **Edge AI (ONNX Runtime Web)**, **Visualisasi 3D Geospasial & Rumah Kaca (Three.js + MapLibre GL)**, dan **Integrasi Cuaca BMKG** untuk membantu petani tomat, Penyuluh Pertanian Lapangan (PPL), dan Dinas Pertanian memantau kesehatan tanaman, melakukan skrining awal penyakit daun langsung di browser, serta mengelola peringatan dini hama/penyakit secara terpusat.

---

## Ringkasan 3 Portal Ekosistem

| Portal | Rute Utama | Target Pengguna | Kapabilitas Inti |
| :--- | :--- | :--- | :--- |
| **Landing & Edukasi 3D** | `/` | Publik, Petani, Juri | **Lorong Inspeksi Daun 3D Interaktif** (6 titik kondisi daun tomat, simulasi suasana cuaca `Cerah · Senja · Hujan · Petir` lengkap dengan refleksi basah, awan, burung 3D, sinar volumetrik, dan tampilan kamera ponsel live), serta pratinjau edukasi agronomi. |
| **Portal Petani** | `/dashboard`, `/diagnosis`, `/kebun`, `/plants`, `/weather`, `/history`, `/insights`, `/diseases`, `/education` | Petani Tomat | Skrining daun 6 kelas langsung di browser (ONNX MobileNetV3Small), denah kebun interaktif & kanvas panorama kebun 7 mode cuaca, cuaca lokal **BMKG Open Data**, analitik agronomi, panduan obat dengan foto referensi, dan ekspor riwayat CSV/PDF. |
| **Portal Dinas Pertanian & PPL** | `/admin/*` (`overview`, `map`, `farms`, `curation`, `alerts`, `diseases`, `reports`, `settings`) | Dinas Pertanian / PPL | Command Center Eksekutif, **Peta 3D Geospasial Wilayah** (layer Satelit Esri, Topografi, Standar 3D), direktori kebun (Tabel & Kartu), ruang kurasi & verifikasi hasil scan AI, manajemen Peringatan Dini, katalog penyakit, dan generator laporan PDF resmi. |
| **Portal Super Admin** | `/super-admin/*` | Administrator Sistem | Manajemen akun pengguna, peran & izin (`farmer`, `ppl`, `admin_dinas`, `super_admin`), konfigurasi wilayah, dan audit keamanan akses (RLS). |

---

## Panduan Uji Cepat untuk Juri (Tanpa Setup Supabase)

Aplikasi ini mendukung **Mode Demo 1-Klik** sehingga seluruh fitur utama lintas portal dapat langsung diuji secara lokal tanpa perlu membuat proyek Supabase terlebih dahulu:

1. Jalankan server lokal (`npm install` lalu `npm run dev`) dan buka `http://localhost:5173/`.
2. **Eksplorasi Landing Page & Lorong 3D (`/`):**
   - Gulir ke bawah (atau klik **Mulai Susuri Lorong**) untuk masuk ke **Lorong Inspeksi Daun 3D**.
   - Coba tombol suasana cuaca di sudut kanan atas lorong (**Cerah · Senja · Hujan · Petir**) untuk melihat perubahan cahaya sinematik, burung 3D, hembusan angin, hujan 3D, petir, dan pantulan cahaya di lantai basah.
3. **Masuk ke Portal Petani (`/dashboard`):**
   - Klik **Masuk** di header atau buka `/login`, lalu klik **Masuk Mode Demo (Petani)** — langsung masuk ke `/dashboard` dengan kebun demo siap pakai, kanvas kebun hidup 7 mode, cuaca BMKG, dan skrining daun `/diagnosis`.
4. **Masuk ke Portal Dinas Pertanian & PPL (`/admin`):**
   - Dari `/login`, pilih **Demo Dinas Pertanian / PPL** untuk mengakses `/admin` (Command Center, Peta 3D Wilayah `/admin/map`, Direktori Kebun `/admin/farms`, Kurasi AI `/admin/curation`, Peringatan Dini `/admin/alerts`, dan Laporan `/admin/reports`).
5. **Integritas Data & Status AI:**
   - Jika berkas bobot model `public/models/panenpulse_mobilenetv3_small.onnx` belum tersedia di repositori lokal, halaman `/diagnosis` menampilkan status eksplisit **`AI Model Not Available`** — aplikasi tidak pernah memalsukan prediksi AI, skor akurasi, ataupun pembacaan cuaca.

---

## Instalasi Lokal (Step-by-Step)

### Prasyarat
- **Node.js** `>= 20.x` (disarankan LTS 20 atau 22)
- **npm** `>= 10.x`
- *(Opsional — untuk pelatihan ulang model AI)* **Python** `>= 3.10` + PyTorch

### 1. Clone Repositori & Instal Dependensi
```bash
git clone <url-repositori-anda>
cd panenpulse
npm install
```

### 2. Konfigurasi Variabel Lingkungan
Salin berkas `.env.example` menjadi `.env.local`:
```bash
# macOS / Linux
cp .env.example .env.local

# Windows (PowerShell)
Copy-Item .env.example .env.local
```

Isi variabel sesuai kebutuhan (untuk Mode Demo lokal, `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` boleh dibiarkan kosong):
```env
# Supabase (Hanya Public Anon Key — JANGAN pernah mengekspos service_role key)
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=

# Lokasi default BMKG & cuaca lokal (Lembang, Jawa Barat)
VITE_DEFAULT_BMKG_ADM4=32.17.01.2001
VITE_DEFAULT_LAT=-6.8117
VITE_DEFAULT_LON=107.6175
VITE_DEFAULT_LOCATION_NAME=Lembang, Jawa Barat
```

### 3. Jalankan Aplikasi (Development)
```bash
npm run dev
```
Buka browser di `http://localhost:5173/`.

### 4. Verifikasi Kualitas Kode & Build Produksi
Seluruh perintah berikut dapat dijalankan untuk memastikan kode bersih tanpa error TypeScript, ESLint, maupun kegagalan unit test:
```bash
npm run test       # Menjalankan seluruh unit test (Vitest)
npm run typecheck  # Pemeriksaan tipe TypeScript ketat (tsc --noEmit)
npm run lint       # Pemeriksaan kualitas kode (ESLint 9)
npm run build      # Build produksi Vite + TypeScript (dist/)
npm run preview    # Pratinjau lokal hasil build produksi
```

---

## Konfigurasi Database Supabase & Keamanan (Opsional — Mode Produksi)

Untuk mengaktifkan autentikasi akun (Email/Password & Google OAuth) serta sinkronisasi cloud multi-peran:

1. Buat proyek baru di [Supabase](https://supabase.com/).
2. Jalankan berkas skema dan migrasi SQL di **Supabase SQL Editor** secara berurutan:
   - `supabase/schema.sql` — tabel utama (`farms`, `plants`, `diagnosis_records`, `profiles`), indeks, dan kebijakan **Row Level Security (RLS)**.
   - `supabase/migrations/20261222_admin_dashboard.sql` — ekstensi peran (`farmer`, `ppl`, `admin_dinas`, `super_admin`), kurasi scan AI, dan peringatan dini wilayah.
3. Masukkan `Project URL` dan `anon public key` ke `.env.local` (jangan pernah memasukkan `service_role` key ke kode klien atau commit `.env*` ke Git).

---

## Pipeline AI Deteksi Penyakit Daun (6 Kelas)

Model berjalan **100% di sisi klien (Edge AI)** menggunakan **ONNX Runtime Web** (`onnxruntime-web`) sehingga tetap responsif tanpa biaya server inferensi GPU:

- **6 Kelas Deteksi:** `Healthy`, `Early Blight`, `Late Blight`, `Bacterial Spot`, `Leaf Mold`, `Target Spot`.
- **Arsitektur:** MobileNetV3-Small (`224×224`, normalisasi ImageNet).
- **Lokasi Berkas Model:** `public/models/panenpulse_mobilenetv3_small.onnx`.
- **Skrip Pelatihan & Ekspor:** tersedia di direktori `ml/` (`prepare_dataset.py`, `train_mobilenetv3.py`, `export_onnx.py`). Lihat `ml/README.md` untuk panduan lengkap pelatihan ulang menggunakan dataset lokal.

---

## Arsitektur & Struktur Proyek

```text
panenpulse/
├── public/
│   ├── icons/                  # Ikon PWA & aset grafis UI
│   ├── images/treatments/      # Foto referensi kategori obat fungisida/bakterisida
│   └── models/                 # Model ONNX MobileNetV3Small (opsional / lokal)
├── ml/                         # Pipeline training PyTorch & export ONNX (Python)
├── supabase/
│   ├── schema.sql              # Skema tabel inti + kebijakan RLS
│   └── migrations/             # Migrasi modul Dinas Pertanian & PPL
├── src/
│   ├── components/
│   │   ├── admin/              # Modul PANENPULSE 2.0 Dinas (Peta 3D, KPI, Kurasi, Alert, Laporan)
│   │   ├── dashboard/          # Kanvas panorama kebun 60fps 7 mode cuaca
│   │   ├── layout/             # Shell navigasi responsif (AppShell, AdminShell, MobileDock)
│   │   ├── three/              # Scene Three.js (Lorong Inspeksi Daun 3D, Rig HP, Edukasi 3D)
│   │   └── ui/                 # Komponen desain modular (Button, Card, WeatherIcon, dll.)
│   ├── context/                # AuthContext & FarmDataContext (Supabase + Demo fallback)
│   ├── data/                   # Katalog 6 penyakit tomat & panduan obat agronomi
│   ├── lib/                    # Klien BMKG, inferensi ONNX, utilitas cuaca & ekspor PDF/CSV
│   ├── pages/                  # Halaman rute aplikasi (Landing, Dashboard, Diagnosis, Admin, dll.)
│   ├── styles/                 # Token desain & stylesheet terstruktur (Tailwind v4)
│   └── types/                  # Definisi tipe TypeScript ketat (domain & Supabase)
├── .env.example                # Templat variabel lingkungan aman
├── package.json                # Skrip dev, test, typecheck, lint, build
└── vite.config.ts              # Konfigurasi Vite + PWA + code-splitting chunk
```

---

## Teknologi Utama

- **Frontend:** React 19, TypeScript 5.8, Vite 7, Tailwind CSS v4, Framer Motion, GSAP
- **Visualisasi 3D & Geospasial:** Three.js (GPU-instanced foliage, volumetric shaders, WebGL FPS governor) & MapLibre GL (Esri Satellite, Topo, 3D Regional Map)
- **Visualisasi Data:** Recharts, SVG Health Gauges
- **Edge AI:** ONNX Runtime Web (`onnxruntime-web`) + MobileNetV3Small
- **Backend & Data Eksternal:** Supabase (PostgreSQL, Auth, RLS) & BMKG Open Data API
- **Pengujian & Kualitas:** Vitest, Testing Library/JSDOM, ESLint 9, TypeScript strict mode, Vite PWA
