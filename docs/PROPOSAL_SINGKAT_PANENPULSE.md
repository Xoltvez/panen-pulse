# PROPOSAL SINGKAT

## PANENPULSE: Platform Kecerdasan Tanaman Tomat Berbasis AI On-Device, Digital Twin Kebun 3D, dan Pemantauan Mikroklimat

**Tagline:** *Grow Smarter. Harvest Better.*  
**Kategori:** Teknologi Pertanian Cerdas (AI Agricultural Technology / Smart Farming)  
**Komoditas Utama:** Tanaman Tomat (*Solanum lycopersicum*)

---

### Identitas Tim / Peserta
> *Silakan lengkapi bagian bertanda kurung siku `[...]` sebelum pengumpulan dokumen resmi.*

| Keterangan | Informasi |
| :--- | :--- |
| **Nama Produk / Aplikasi** | PANENPULSE |
| **Nama Tim** | `[Isi Nama Tim]` |
| **Ketua & Anggota Tim** | `[Isi Nama Ketua Tim — NIM/NIS]`<br>`[Isi Nama Anggota 1 — NIM/NIS]`<br>`[Isi Nama Anggota 2 — NIM/NIS]` |
| **Instansi / Perguruan Tinggi** | `[Isi Nama Instansi / Universitas / Sekolah]` |
| **Repositori Kode Sumber** | https://github.com/Xoltvez/panen-pulse |
| **Tautan Aplikasi (Demo Live)** | `[Isi Tautan Deployment Vercel / Cloudflare Pages]` |
| **Akses Uji Coba Instan** | Fitur **Akun Demo 1-Klik** (`demo@panenpulse.id`) tersedia langsung di halaman `/login` |

---

## 1. Pendahuluan (Latar Belakang dan Identifikasi Masalah)

### 1.1 Latar Belakang
Tomat (*Solanum lycopersicum*) merupakan salah satu komoditas hortikultura bernilai ekonomi tinggi yang dibudidayakan secara luas di Indonesia, baik di lahan terbuka dataran rendah–menengah maupun di kawasan dataran tinggi dan *greenhouse*. Meskipun permintaan pasar terus meningkat, produktivitas budidaya tomat di tingkat petani sangat rentan terhadap serangan patogen daun (jamur, oomycete, dan bakteri) seperti Bercak Kering (*Early Blight* / *Alternaria solani*), Hawar Daun (*Late Blight* / *Phytophthora infestans*), Bercak Bakteri (*Bacterial Spot* / *Xanthomonas* spp.), Jamur Daun (*Leaf Mold* / *Passalora fulva*), dan Bercak Target (*Target Spot* / *Corynespora cassiicola*).

Di iklim tropis Indonesia yang memiliki kelembapan udara tinggi dan perubahan cuaca cepat, gejala awal penyakit daun sering kali baru disadari ketika infeksi sudah menyebar ke sebagian besar bedengan. Keterbatasan akses petani terhadap penyuluh pertanian lapangan (PPL) secara cepat serta minimnya pencatatan digital kondisi lahan menyebabkan penanganan penyakit sering terlambat atau kurang tepat sasaran.

### 1.2 Identifikasi Masalah
Berdasarkan tantangan lapangan pada budidaya tomat, teridentifikasi lima permasalahan utama:

1. **Keterlambatan dan Kesalahan Identifikasi Penyakit Daun:** Banyak penyakit daun tomat memiliki kemiripan gejala visual pada fase awal (misalnya bercak konsentris *Early Blight* vs *Target Spot*, atau bercak basah *Late Blight* vs *Bacterial Spot*). Kesalahan identifikasi memicu penggunaan pestisida yang tidak sesuai sasaran dan meningkatkan risiko resistensi patogen.
2. **Ketergantungan Layanan AI pada Server Mahal dan Koneksi Stabil:** Mayoritas solusi deteksi penyakit berbasis AI mengandalkan inferensi *cloud* berbayar sehingga membebani biaya operasional dan gagal bekerja optimal saat petani berada di area kebun dengan konektivitas internet tidak stabil.
3. **Risiko Halusinasi AI pada Foto Lapangan:** Banyak model klasifikasi sederhana tetap memaksakan label penyakit meskipun pengguna mengunggah foto bukan daun, gambar buram, atau pencahayaan tidak layak, sehingga menurunkan kepercayaan petani.
4. **Minimnya Korelasi antara Kondisi Cuaca, Usia Tanaman, dan Kesehatan Kebun:** Petani umumnya melihat ramalan cuaca, catatan tanam (umur HST), dan hasil inspeksi penyakit secara terpisah tanpa visualisasi spasial petak kebun yang terpadu.
5. **Pengelolaan Riwayat Kebun Masih Manual:** Tidak adanya arsip terstruktur membuat petani sulit mengevaluasi tren kesehatan kebun antar minggu, memproyeksikan jadwal panen, maupun menyiapkan laporan bagi kelompok tani dan penyuluh pertanian.

### 1.3 Spektrum 6 Kondisi Daun Tomat yang Ditangani PANENPULSE
| Kelas Target Model | Patogen / Penyebab | Ciri Gejala Visual Utama | Tingkat Risiko |
| :--- | :--- | :--- | :--- |
| **Healthy** (Daun Sehat) | *Solanum lycopersicum* | Helai daun hijau merata, tanpa bercak nekrotik, klorosis tepi, atau lapisan spora. | Normal |
| **Early Blight** (Bercak Kering) | *Alternaria solani* (Jamur) | Bercak cokelat tua bercincin konsentris dengan lingkaran kuning, dimulai dari daun bawah. | Waspada |
| **Late Blight** (Hawar Daun) | *Phytophthora infestans* | Lesi basah hijau keabu-abuan meluas cepat di cuaca sejuk dan lembap, dapat merusak buah. | Kritis |
| **Bacterial Spot** (Bercak Bakteri) | *Xanthomonas* spp. (Bakteri) | Bercak kecil berair gelap yang menyebar cepat melalui percikan hujan atau alat pangkas. | Waspada |
| **Leaf Mold** (Jamur Daun) | *Passalora fulva* (Jamur) | Bercak kuning pucat di permukaan atas dan lapisan spora beludru di bawah daun saat lembap. | Waspada |
| **Target Spot** (Bercak Target) | *Corynespora cassiicola* | Bercak cokelat bulat dengan cincin konsentris halus pada kanopi tengah hingga bawah. | Waspada |

---

## 2. Solusi dan Nilai Inovasi

### 2.1 Konsep Solusi
**PANENPULSE** hadir sebagai platform web cerdas berbasis *Progressive Web App* (PWA) yang mengintegrasikan **skrining visual penyakit daun tomat berbasis AI langsung di perangkat pengguna (*on-device*)**, **visualisasi Digital Twin Kebun 3D interaktif**, **pemantauan cuaca aktual & indikator risiko penyakit**, serta **manajemen riwayat dan analitik agronomi** dalam satu antarmuka yang ringan, responsif, dan ramah petani.

### 2.2 Nilai Inovasi dan Keunggulan Pembeda
PANENPULSE menawarkan enam nilai inovasi utama yang membedakannya dari aplikasi pemindai daun konvensional:

1. **AI On-Device Tanpa Biaya Server Inferensi (ONNX Runtime Web):** Model *deep learning* `MobileNetV3Small` berukuran ringan (**5,82 MB**) dieksekusi langsung di browser perangkat pengguna menggunakan akselerasi **WebGPU** dengan fallback otomatis **WebAssembly (WASM)** serta dukungan cache PWA. Foto diproses secara cepat tanpa perlu mengirim beban komputasi ke server GPU eksternal.
2. **Arsitektur Anti-Halusinasi AI 4-Lapis (*High-Integrity Screening*):**
   - Validasi tipe/ukuran berkas (JPEG/PNG/WebP ≤ 10 MB) dan dimensi gambar.
   - **Stage-1 Botanical Leaf Gatekeeper:** Menganalisis karakteristik warna vegetasi (*excess green* & klorosis), proporsi area pusat, serta mendeteksi gambar non-daun (grafik digital datar, langit luas, atau objek luar) sebelum menjalankan model klasifikasi.
   - **Uncertainty & Entropy Guard:** Menggunakan ambang keyakinan (`confidence threshold` 60%) dan batas entropi ternormalisasi (`> 0,86`) agar hasil meragukan ditandai jujur sebagai perlu verifikasi ulang.
   - **Transparansi Kegagalan Model:** Verifikasi integritas biner berkas `.onnx` secara ketat; bila model tidak tersedia, sistem menampilkan status jujur **"AI Model Not Available"** tanpa pernah menampilkan prediksi acak atau buatan.
3. **Digital Twin Kebun 3D Interaktif & Proyeksi Fenologi HST Real-Time:** Petani dapat memetakan bedengan (1–6 bedengan × 2–8 baris), memilih 4 varietas tomat Indonesia (**Servo F1**, **Tymoti F1**, **Apel/Gondol**, **Cherry Sweet**), menyesuaikan umur tanaman nyata (*Hari Setelah Tanam* / HST) yang bertambah otomatis seiring pergantian hari, memantau fase pertumbuhan (*Bibit, Vegetatif, Berbunga, Berbuah, Siap Panen*), serta memetakan hasil scan AI langsung ke petak pohon 3D spesifik.
4. **Integrasi Cuaca Aktual (Open-Meteo & BMKG) dengan Skor Risiko Penyakit:** Memisahkan secara tegas antara **Pengamatan Aktual** dan **Prakiraan Per Jam** dengan mekanisme cache 10 menit, sekaligus menerjemahkan parameter suhu, kelembapan relatif, dan curah hujan menjadi peringatan dini tingkat risiko jamur/bakteri.
5. **Panduan Penanganan Berbasis Bukti & Kode Rotasi FRAC:** Setiap hasil skrining disertai gejala visual, langkah pencegahan, penanganan awal, serta opsi bahan aktif fungisida/bakterisida lengkap dengan kode golongan **FRAC** yang mengacu pada literatur kredibel (**Balitsa Kementan RI**, **UC IPM**, **Cornell University Vegetable MD Online**, **University of Minnesota Extension**, dan **UF/IFAS Extension**).
6. **Akses Uji Coba Instan via Akun Demo 1-Klik & Arsitektur Free-Tier:** Menyediakan mode **Akun Demo** (`demo@panenpulse.id`) terisolasi di browser lengkap dengan kebun contoh siap pakai agar juri maupun petani baru dapat langsung mengeksplorasi seluruh alur aplikasi tanpa hambatan registrasi, sambil tetap menjaga keamanan data petani asli di Supabase melalui **Row Level Security (RLS)**.

### 2.3 Perbandingan PANENPULSE terhadap Aplikasi Pemindai Daun Konvensional
| Aspek Evaluasi | Aplikasi Pemindai Daun Konvensional | Keunggulan PANENPULSE |
| :--- | :--- | :--- |
| **Lokasi Eksekusi AI** | Server cloud GPU berbayar; gagal jika koneksi lambat atau kuota API habis. | **100% On-Device (ONNX WebGPU/WASM)** + cache PWA 30 hari tanpa biaya server inferensi. |
| **Penanganan Foto Non-Daun** | Sering memaksakan output label penyakit (halusinasi) pada gambar sembarang. | **4-Lapis Anti-Halusinasi:** Botanical Leaf Gatekeeper + Entropy/Confidence Guard + verifikasi biner. |
| **Pemetaan Lahan & Fenologi** | Hanya menampilkan hasil per foto tanpa konteks lokasi petak atau umur tanaman. | **Digital Twin Kebun 3D** per bedengan/baris + perhitungan HST real-time & estimasi panen `kg`. |
| **Konteks Cuaca & Penanganan** | Saran generik tanpa data cuaca lokasi maupun kode rotasi bahan aktif. | Integrasi **Open-Meteo & BMKG** + bahan aktif fungisida/bakterisida berlabel **FRAC** terverifikasi. |

---

## 3. Target Pengguna dan Fitur Utama

### 3.1 Target Pengguna
| Segmen Pengguna | Kebutuhan Utama | Manfaat Langsung PANENPULSE |
| :--- | :--- | :--- |
| **Petani Tomat Skala Kecil–Menengah** | Identifikasi cepat gejala daun di lahan menggunakan ponsel tanpa aplikasi berat. | Skrining daun instan lewat browser/PWA, panduan bahan aktif tepercaya, dan pantauan cuaca lokal. |
| **Pengelola Greenhouse & Kebun Komersial** | Pencatatan terstruktur per bedengan/petak, pelacakan umur HST, dan proyeksi jadwal panen. | Digital Twin Kebun 3D, halaman Data Tanaman tersinkron, analitik kesehatan kebun, dan ekspor laporan PDF/CSV. |
| **Kelompok Tani & Penyuluh Pertanian (PPL)** | Media edukasi agronomi visual dan rekap data riwayat penyakit untuk pendampingan lapangan. | Ensiklopedia 6 kondisi daun, Laboratorium Edukasi 3D interaktif, dan laporan riwayat diagnosis siap cetak. |

### 3.2 Fitur Utama yang Telah Diimplementasikan
Seluruh fitur berikut telah dibangun dan terintegrasi dalam aplikasi PANENPULSE:

1. **Halaman Beranda & Simulasi Kebun 3D Interaktif (`/`):**
   - Dunia kebun tomat 3D WebGL (Three.js) yang hidup dan interaktif dengan kontrol **WASD / Arrow Keys + Shift**, **Analog Joystick** sentuh untuk perangkat mobile, jalur keliling otomatis (*Auto Tour*), **Radar Kebun (Minimap)**, sinkronisasi kondisi cuaca Open-Meteo ke langit 3D, serta simulasi pemindaian POV kamera ponsel pada 6 tanaman sampel.
2. **AI Diagnosis Daun Tomat (`/diagnosis`):**
   - Memerlukan autentikasi pengguna (atau Akun Demo 1-klik) demi menjaga akuntabilitas riwayat.
   - Mendukung unggah foto galeri maupun tangkap langsung kamera live (`LiveCameraModal`).
   - Menampilkan kelas prediksi (dari 6 kelas target), skor keyakinan, distribusi probabilitas seluruh kelas, waktu inferensi (`ms`), backend aktif (`WebGPU`/`WASM`), pemilih petak 3D (*3D Farm Slot Picker*) untuk menautkan hasil scan ke pohon spesifik, konteks cuaca lokasi kebun, rekomendasi bahan aktif FRAC, serta disclaimer wajib agronomi.
3. **Dashboard Ringkas (`/dashboard`):**
   - Menampilkan ringkasan KPI real-time (total diagnosis, kondisi sehat, dugaan gejala), rasio daun sehat, prakiraan kelembapan & risiko cuaca, daftar aktivitas pemindaian terbaru, tombol cepat mulai scan, dan tur interaktif pengguna baru (*Onboarding Tour*).
4. **Kebun Saya — Digital Twin 3D (`/farms`):**
   - Manajemen CRUD daftar kebun yang tersimpan di Supabase, dipadukan dengan visualisator kebun 3D interaktif (mode *Preview* & *Layar Penuh*).
   - Petani dapat menambah/mengubah tanaman per petak, mengatur umur tanam awal (*preset* / slider HST sesuai kebun nyata), menandai status penyakit secara manual maupun otomatis dari hasil AI Diagnosis, serta melihat proyeksi tanggal berbunga, berbuah, dan panen.
5. **Data Tanaman Terpadu (`/plants`):**
   - Tabel dan kartu manajemen seluruh tanaman tertanam yang tersinkronisasi 2 arah secara instan dengan Kebun 3D. Mendukung penambahan tanaman manual, filter kebun/fase/status, tampilan umur & fase tumbuh yang otomatis diperbarui tiap pergantian hari, serta navigasi cepat ke petak 3D terkait.
6. **Pemantauan Cuaca & Risiko Penyakit (`/weather`):**
   - Mengambil data nyata dari **Open-Meteo** dan **BMKG Open Data** (berdasarkan lokasi/kode wilayah ADM4), memisahkan **Pengamatan Terkini** dan **Prakiraan Per Jam**, dilengkapi grafik tren suhu/kelembapan, indikator risiko jamur/bakteri, serta pencatatan arsip cuaca ke kebun.
7. **Riwayat Diagnosis & Ekspor Laporan (`/history`):**
   - Pencarian dan filter riwayat berdasarkan kelas penyakit atau rentang tanggal, tampilan foto privat via *signed URL* Supabase Storage, perbandingan status historis scan vs kondisi terkini di Kebun 3D, serta fitur **Ekspor Laporan PDF (format A4 siap cetak)** dan **Ekspor CSV**.
8. **Analitik Agronomi (`/insights`):**
   - Mesin analitik (`farmAnalyticsEngine.ts`) yang menghasilkan **Ringkasan Eksekutif AI Agronomi**, KPI persentase kesehatan per kebun, grafik *Pipeline* Fase Tumbuh, distribusi penyakit, proyeksi jendela panen (siap panen, 14 hari, 30 hari), dan estimasi rentang hasil panen (`kg`).
9. **Info Penyakit & Laboratorium Edukasi 3D (`/diseases`, `/education`):**
   - Katalog referensi lengkap 6 kelas daun tomat beserta tabel bahan aktif FRAC dan sumber ilmiahnya.
   - Laboratorium Edukasi 3D interaktif yang memvisualisasikan struktur gejala daun, sudut pengambilan foto ideal, dinamika spora terhadap mikroklimat, serta praktik penyiraman dan pemangkasan.
10. **Pengaturan, Privasi & Tema Gelap (`/settings`):**
    - Pengelolaan profil petani, lokasi default kebun, preferensi cuaca, tema tampilan Terang dan Gelap (**Forest Obsidian**), informasi versi model AI aktif, serta panduan privasi dan kendali akun.

---

## 4. Arsitektur Sistem dan Spesifikasi Teknologi

### 4.1 Arsitektur Sistem
PANENPULSE mengadopsi arsitektur **Client-First Static Web / PWA + Serverless BaaS** sehingga biaya operasional infrastruktur tetap minimum (*free-tier ready*) namun tetap responsif, aman, dan skalabel.

```mermaid
flowchart TB
    User["Pengguna (Petani / Pengelola Kebun / PPL)<br/>Desktop & Mobile Browser / PWA"]

    subgraph Client["Lapisan Klien (React 19 + TypeScript + Vite 7 + PWA Workbox)"]
        UI["Antarmuka Aplikasi & Animasi<br/>Tailwind CSS v4 · GSAP · Framer Motion · Recharts"]
        Engine3D["Digital Twin & Edukasi 3D<br/>Three.js WebGL · Fenologi HST Engine"]
        AIEngine["Client-Side AI Engine<br/>Stage-1 Leaf Gatekeeper · ONNX Runtime Web (WebGPU / WASM)<br/>MobileNetV3Small v1.0.0 (5,82 MB)"]
        Cache["Data Cache (TTL 10 Menit) & Demo Sandbox"]
    end

    subgraph External["API Lingkungan Eksternal"]
        OpenMeteo["Open-Meteo API<br/>(Pengamatan & Prakiraan Per Jam)"]
        BMKG["BMKG Open Data<br/>(Prakiraan Wilayah ADM4 Indonesia)"]
    end

    subgraph Supabase["Backend Cloud (Supabase Free-Tier)"]
        Auth["Supabase Auth<br/>(Email/Password Session)"]
        DB["PostgreSQL + Row Level Security (RLS)<br/>7 Tabel Terproteksi per auth.uid()"]
        Storage["Supabase Storage<br/>Private Bucket: leaf-images (≤10 MB)"]
    end

    User --> UI
    UI --> Engine3D
    UI --> AIEngine
    UI --> Cache
    Cache --> OpenMeteo
    Cache --> BMKG
    UI --> Auth
    UI --> DB
    UI --> Storage
```

### 4.2 Alur Inferensi AI 4-Lapis (*Client-Side Pipeline*)
1. **Validasi Input & Preprocessing:** Foto (JPEG/PNG/WebP, maks. 10 MB) di-crop terpusat menjadi resolusi `224 × 224` piksel.
2. **Stage-1 Botanical Leaf Gatekeeper:** Evaluasi piksel RGBA (`excess green`, rasio klorosis, proporsi vegetasi di area inti, deteksi piksel datar grafik digital dan area langit). Foto non-daun langsung ditolak dengan pesan panduan.
3. **Inferensi ONNX On-Device:** Tensor `float32` berformat `NCHW [1, 3, 224, 224]` dengan normalisasi ImageNet (`mean = [0.485, 0.456, 0.406]`, `std = [0.229, 0.224, 0.225]`) dijalankan pada `panenpulse_mobilenetv3_small.onnx` melalui **WebGPU** (atau fallback **WASM**).
4. **Post-Processing & Guardrail:** Fungsi *Softmax* menghasilkan probabilitas 6 kelas. Sistem mengevaluasi *confidence threshold* (`< 0,60`) dan entropi ternormalisasi (`> 0,86`) sebelum menampilkan diagnosis, rekomendasi FRAC, dan opsi simpan ke Supabase/Kebun 3D.

### 4.3 Spesifikasi Model AI Terverifikasi
Seluruh metrik berikut berasal langsung dari artefak evaluasi aktual pada `public/models/model_metadata.json` dan `supabase/schema.sql`:

| Parameter Model | Spesifikasi Terverifikasi |
| :--- | :--- |
| **Nama & Versi Model** | `PANENPULSE Tomato Leaf Classifier` (`v1.0.0`) |
| **Arsitektur Jaringan** | `MobileNetV3Small` (PyTorch → ekspor ONNX) |
| **Dataset Pelatihan** | `Project-AgML/tomato_leaf_disease` (6 kelas terstratifikasi, 600 citra/kelas = 3.600 citra; rasio 70% latih / 15% validasi / 15% uji) |
| **Data Uji (*Held-Out Test Set*)** | 540 citra uji terpisah |
| **Akurasi Uji (*Test Accuracy*)** | **98,52%** (`0.9852`) |
| **Skor Macro-F1** | **98,51%** (`0.9851`) |
| **Ukuran Berkas ONNX** | **5,82 MB** (`panenpulse_mobilenetv3_small.onnx`) |
| **Kelas Target (6 Kelas)** | `Healthy`, `Early Blight`, `Late Blight`, `Bacterial Spot`, `Leaf Mold`, `Target Spot` |
| **Ambang Keyakinan** | `0.60` (60%) + deteksi entropi *out-of-distribution* |

### 4.4 Spesifikasi Teknologi dan Skema Basis Data
| Lapisan | Teknologi & Versi (Terverifikasi di `package.json`) | Peran Utama |
| :--- | :--- | :--- |
| **Frontend Framework** | React `19.0.0`, TypeScript `~5.8.2`, Vite `7` (`@vitejs/plugin-react`), React Router `7.5.0` | SPA modular dengan *lazy code-splitting* & *error boundary*. |
| **Styling & Animasi** | Tailwind CSS `4.1.3`, GSAP `3.15.1` (*ScrollTrigger*), Framer Motion `14.14.0`, Lucide React `0.487.0` | Desain responsif desktop/mobile, Tema Gelap, transisi mulus. |
| **Visualisasi 3D & Data** | Three.js `0.187.0`, Recharts `2.15.2` | Digital Twin Kebun 3D, Edukasi 3D, grafik analitik & cuaca. |
| **AI Runtime & PWA** | ONNX Runtime Web `1.21.0`, `vite-plugin-pwa` `2.0.0` (Workbox) | Inferensi WebGPU/WASM lokal & cache berkas model 30 hari. |
| **Backend & Keamanan** | Supabase JS `2.49.4` (PostgreSQL, Auth, Storage Private Bucket) | Autentikasi, penyimpanan foto privat, & penegakan RLS per pengguna. |
| **Data Lingkungan** | Open-Meteo API & BMKG Open Data API | Pengamatan cuaca aktual, prakiraan per jam, dan indikator risiko. |
| **Pengujian & Deploy** | Vitest `5.1.2`, JSDOM `31.0.1`, ESLint `9.23`, Vercel / Cloudflare Pages | Pengujian unit otomatis & hosting statis global. |

**Skema Basis Data Supabase (7 Tabel dengan Row Level Security):**
1. `farmer_profiles` — profil pengguna dan lokasi default kebun.
2. `farms` — daftar kebun milik petani (`name`, `location`, `notes`).
3. `model_versions` — registri versi model AI (publik baca-saja) beserta metrik evaluasi terukur.
4. `diagnoses` — riwayat hasil skrining AI (kelas, probabilitas JSONB, durasi inferensi, backend, versi model, tautan kebun).
5. `diagnosis_images` — metadata citra daun yang menunjuk ke objek privat pada bucket `leaf-images` (`<user_id>/...`).
6. `weather_records` — arsip rekaman cuaca aktual dan sumber data per kebun.
7. `recommendations` — referensi agronomi 6 kelas penyakit (publik baca-saja).

---

## 5. Petunjuk Penggunaan dan Hasil Implementasi

### 5.1 Petunjuk Penggunaan Singkat
1. **Akses Platform & Eksplorasi 3D Awal:** Buka aplikasi web PANENPULSE melalui browser desktop atau smartphone. Pada halaman beranda (`/`), pengguna dapat mencoba simulasi kebun tomat 3D menggunakan tombol **WASD** (desktop) atau **Analog Joystick** (mobile), serta menekan **`[E]`** atau mengklik tanaman untuk melihat simulasi pemindaian.
2. **Masuk Akun atau Gunakan Akun Demo 1-Klik:**
   - Klik **Masuk** (`/login`). Untuk pengujian cepat tanpa registrasi, klik tombol **Masuk dengan Akun Demo** (`demo@panenpulse.id`) yang langsung membuka kebun contoh *Greenhouse Tomat Lembang (Demo)*.
   - Untuk penggunaan lapangan permanen lintas perangkat, pilih **Daftar** (`/register`) guna membuat akun Supabase terproteksi RLS.
3. **Kelola Kebun 3D & Data Tanaman:**
   - Buka menu **Kebun Saya** (`/farms`) untuk membuat kebun baru, mengatur jumlah bedengan dan baris pada visualisasi 3D, memilih varietas tomat, serta menyesuaikan umur tanam (HST) sesuai kondisi kebun nyata.
   - Buka menu **Data Tanaman** (`/plants`) untuk melihat daftar seluruh pohon secara tabular, menambah tanaman secara cepat, dan memantau perubahan fase pertumbuhan otomatis.
4. **Lakukan AI Diagnosis Daun:**
   - Buka menu **AI Diagnosis** (`/diagnosis`), unggah foto daun tomat berjarak dekat atau ambil foto langsung dari kamera.
   - Tinjau hasil klasifikasi, skor keyakinan, rekomendasi penanganan & bahan aktif FRAC, lalu pilih kebun dan petak 3D target (opsional) sebelum menekan **Simpan Diagnosis**.
5. **Pantau Cuaca, Analitik & Ekspor Laporan:**
   - Buka **Cuaca** (`/weather`) untuk mengecek suhu, kelembapan, curah hujan, dan tingkat risiko jamur dari Open-Meteo/BMKG.
   - Buka **Analitik** (`/insights`) untuk membaca Ringkasan AI Agronomi & estimasi panen (`kg`), serta buka **Riwayat** (`/history`) untuk mengunduh laporan diagnosis format **PDF A4** atau **CSV**.

### 5.2 Hasil Implementasi dan Verifikasi Teknis
Seluruh modul inti PANENPULSE telah selesai dibangun dan melewati tahap pengujian fungsional maupun teknis:

| Aspek Implementasi | Status & Hasil Verifikasi Nyata |
| :--- | :--- |
| **Cakupan Modul Aplikasi** | **13 rute lengkap** berfungsi: Landing 3D (`/`), Auth (`/login`, `/register`, `/forgot-password`), serta 10 modul dashboard (`/dashboard`, `/diagnosis`, `/farms`, `/plants`, `/weather`, `/history`, `/insights`, `/diseases`, `/education`, `/settings`). |
| **Performa & Integritas Model AI** | Artefak `panenpulse_mobilenetv3_small.onnx` (5,82 MB) terverifikasi berjalan langsung di browser via ONNX Runtime Web (WebGPU/WASM) dengan **Test Accuracy 98,52%**, **Macro-F1 98,51%**, Stage-1 Botanical Gatekeeper, dan validasi biner anti-SPA-HTML. |
| **Pengujian Otomatis (Unit Tests)** | **4 suite / 18 unit test lulus 100%** menggunakan Vitest (`weatherService.test.ts`, `preprocessing.test.ts`, `leafGatekeeper.test.ts`, `onnxService.test.ts`). |
| **Keamanan Data & Multi-Perangkat** | Kebijakan **Row Level Security (RLS)** aktif di 7 tabel PostgreSQL + bucket privat `leaf-images`; konfigurasi PWA Workbox & *static asset headers* (`vercel.json`, `public/_headers`) siap deploy produksi. |
| **Antarmuka & Aksesibilitas** | Responsif penuh desktop & mobile (*overflow-safe*), dilengkapi mode **Tema Gelap (Forest Obsidian)**, animasi GSAP ScrollTrigger, tur panduan pengguna baru, dan Akun Demo 1-klik. |

---

## 6. Potensi Pengembangan

Berdasarkan roadmap teknis yang telah dirancang (`docs/nextplan.md`), PANENPULSE memiliki potensi pengembangan berkelanjutan untuk memperluas dampak ekonomi dan ketahanan pangan:

### 6.1 Pengembangan Jangka Pendek (Penguatan Operasional & Sinkronisasi Cloud)
- **Sinkronisasi Kebun 3D & Data Tanaman ke Supabase (Lintas Perangkat):** Menyimpan tata letak dan kondisi petak 3D pada tabel/kolom JSONB Supabase ber-RLS agar perubahan di ponsel saat di kebun langsung tersinkron di laptop pengelola kebun.
- **Log Perawatan, Jadwal Penyemprotan & Pelacak Rotasi FRAC/IRAC:** Mencatat riwayat aplikasi fungisida/pemupukan per bedengan lengkap dengan pengingat jadwal dan peringatan otomatis bila bahan aktif yang sama digunakan berulang tanpa rotasi golongan FRAC.
- **Catatan Panen Aktual (*Harvest Log*):** Pencatatan berat panen nyata (`kg`) dan *grade* buah untuk dibandingkan langsung terhadap estimasi panen di halaman Analitik.

### 6.2 Pengembangan Jangka Menengah (AI Berkelanjutan & Ketangguhan Lapangan)
- **Siklus *Human-in-the-Loop AI Retraining* (3 Tahap):** Menghadirkan umpan balik petani dengan persetujuan eksplisit (*opt-in*), panel kurasi anonim oleh ahli agronomi/PPL, serta *quality gate* evaluasi sebelum merilis pembaruan model ONNX (misalnya `v1.1.0`) secara otomatis lewat PWA.
- **Mode *Offline-First* dengan Antrean `IndexedDB`:** Memungkinkan petani tetap melakukan pemindaian AI di area tanpa sinyal sama sekali, menyimpan foto dan hasil secara lokal, lalu menyinkronkannya otomatis ke Supabase ketika sinyal kembali tersedia.
- **Peringatan Dini Cuaca & Risiko Wabah (*Early Warning Alert*) serta Ekspor Laporan Bulanan WhatsApp:** Notifikasi proaktif saat prakiraan kelembapan/hujan berpotensi memicu ledakan *Late Blight* beserta ringkasan laporan kebun siap bagikan ke grup kelompok tani.

### 6.3 Pengembangan Jangka Panjang (Inovasi *Smart Precision Agriculture*)
- **Visual Lesion Severity Overlay:** Sorotan area bercak langsung pada foto daun beserta estimasi persentase luas kerusakan (**Ringan `<15%`**, **Sedang `15–40%`**, **Berat `>40%`**) untuk meningkatkan transparansi AI (*explainable AI*).
- **Simulasi Penyebaran Wabah 3D (*Outbreak Time-Lapse* + Estimasi Dampak Ekonomi Rp):** Memproyeksikan simulasi penularan +3/+7/+14 hari pada Digital Twin Kebun 3D berdasarkan jarak bedengan dan cuaca, disertai estimasi potensi kerugian hasil panen vs potensi penyelamatan jika segera ditangani.
- **Smart Spray Window, Kalkulator Tangki & Penjaga Batas Residu Panen (*PHI Guard*):** Mengubah prakiraan angin dan hujan per jam menjadi jadwal jam semprot ideal, menghitung takaran tangki semprot otomatis, dan mengunci peringatan *Pre-Harvest Interval* (PHI) demi keamanan pangan (*food safety*).
- **QR Code "Paspor Panen Sehat" (*Traceability*) & Integrasi Sensor IoT Greenhouse:** Menghasilkan QR riwayat kesehatan kebun dan keamanan residu bagi pembeli/*offtaker*, membuka dukungan multi-bahasa (ID/EN/bahasa daerah), mode suara *hands-free* berbasis Web Speech API, serta integrasi sensor suhu/kelembapan IoT (ESP32) dan perluasan komoditas hortikultura lainnya (cabai, kentang, dan bawang merah).
