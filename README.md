# PANENPULSE

**Tagline:** Grow Smarter. Harvest Better.  
Platform kecerdasan tanaman tomat berbasis web statis yang memadukan skrining visual daun di perangkat (**MobileNetV3Small** via **ONNX Runtime Web**), pemantauan lingkungan nyata (**Open-Meteo** & **BMKG Open Data**), dan manajemen catatan kebun (**Supabase PostgreSQL + RLS**).

---

## Fitur Utama

- **Simulasi 3D Kebun & Pemindaian Smartphone (`/`):** Visualisasi interaktif WebGL berbasis Three.js dengan kontrol bebas **WASD / Arrow Keys**, **Analog Joystick** sentuh untuk mobile, jalur keliling kebun (scroll horizontal / slider), **Radar Kebun (Minimap)**, sinkronisasi **cuaca Open-Meteo** langsung di dunia 3D, serta 6 tanaman tomat yang dapat diklik (`[E]`) untuk memindai dan menampilkan referensi botani nyata di mode **Preview** maupun **Layar Penuh 3D**.
- **AI Diagnosis Client-Side (`/diagnosis`):** Validasi berkas (JPEG/PNG/WebP ≤ 10 MB), pemeriksaan resolusi, preprocessing `224×224` NCHW (normalisasi ImageNet), inferensi **ONNX Runtime Web** (WebGPU dengan fallback WASM), mekanisme deteksi keyakinan rendah (*uncertainty*), serta status jujur **"AI Model Not Available"** apabila artefak `.onnx` belum dipasang.
- **Dashboard & Analitik Kebun (`/dashboard`, `/insights`):** Bento UI responsif untuk desktop dan mobile dengan statistik yang dihitung murni dari catatan pengguna di Supabase.
- **Pemantauan Cuaca (`/weather`):** Data pengamatan terkini dan prakiraan per jam dari **Open-Meteo** dan **BMKG Open Data** beserta indikator risiko penyakit jamur/bakteri berbasis aturan suhu & kelembapan.
- **Manajemen Kebun & Riwayat (`/farms`, `/history`):** CRUD daftar kebun, penyimpanan foto privat di Supabase Storage (`leaf-images`), dan penegakan **Row Level Security (RLS)** per `auth.uid()`.
- **Informasi Penyakit (`/diseases`):** Referensi gejala, faktor risiko, pencegahan, dan penanganan awal untuk 6 kelas daun tomat (`Healthy`, `Early Blight`, `Late Blight`, `Bacterial Spot`, `Leaf Mold`, `Target Spot`).

---

## Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env
npm run dev
```

## Setup Supabase (Backend & Storage)
Ikuti langkah lengkap pada [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md) dan jalankan skema [`supabase/schema.sql`](./supabase/schema.sql) pada SQL Editor Supabase.

## Dokumentasi Proyek (`docs/`)
- [`docs/PRD.md`](./docs/PRD.md): Product Requirements Document PANENPULSE
- [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md): Panduan visual, warna, tipografi, dan komponen UI
- [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md): Rencana implementasi arsitektur proyek
- [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md): Panduan konfigurasi database, Auth, RLS, dan Storage Supabase
- [`docs/nextplan.md`](./docs/nextplan.md): Roadmap pengembangan lanjutan & catatan diskusi tim
- [`docs/PROPOSAL_SINGKAT_PANENPULSE.pdf`](./docs/PROPOSAL_SINGKAT_PANENPULSE.pdf): Dokumen proposal singkat PANENPULSE format PDF siap kumpul (8 halaman A4)
- [`docs/PROPOSAL_SINGKAT_PANENPULSE.md`](./docs/PROPOSAL_SINGKAT_PANENPULSE.md): Naskah sumber proposal singkat format Markdown (mudah disunting)

## Pelatihan & Ekspor Model AI (`ml/`)
```bash
pip install -r ml/requirements.txt
python ml/train_mobilenetv3.py --data-dir path/to/tomato_dataset
python ml/export_onnx.py \
  --checkpoint ml/checkpoints/mobilenetv3_small_best.pt \
  --eval-report ml/checkpoints/evaluation_report.json \
  --model-version v1.0.0
```
Berkas hasil ekspor (`public/models/panenpulse_mobilenetv3_small.onnx` dan `public/models/model_metadata.json`) otomatis dibaca oleh aplikasi web.

## Deployment Gratis di Cloudflare Pages
1. Hubungkan repository GitHub ke **Cloudflare Pages**.
2. **Build command:** `npm run build`
3. **Build output directory:** `dist`
4. Tambahkan Environment Variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, dll.) di pengaturan Cloudflare Pages.
5. Biner WASM `onnxruntime-web` dimuat eksternal via CDN pada runtime agar ukuran direktori `dist/` tetap ringan dan aman di bawah batas 25 MB per berkas pada Cloudflare Pages Free Tier.
