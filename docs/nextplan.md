# Rencana Pengembangan Selanjutnya (Next Plan) | PANENPULSE

Dokumen ini merangkum rencana pengembangan lanjutan PANENPULSE untuk menghadirkan siklus pembelajaran berkelanjutan (*Human-in-the-Loop / Active Learning*) secara aman, akurat, dan menjaga privasi data petani.

---

## Tujuan Utama

Meningkatkan akurasi model AI pemindai penyakit daun tomat (`MobileNetV3Small` ONNX) dari waktu ke waktu berdasarkan kondisi nyata di lahan petani Indonesia, tanpa risiko salah label (*data poisoning / model drift*) dan tetap mematuhi prinsip privasi data per pengguna.

## Arsitektur Alur Pembelajaran Berkelanjutan

```mermaid
flowchart LR
    A["Petani Scan Daun<br/>(DiagnosisPage.tsx)"] --> B["Umpan Balik & Opt-in<br/>(Benar / Koreksi + Izin Data)"]
    B --> C["Antrean Validasi<br/>(Supabase: diagnosis_feedback)"]
    C --> D["Kurasi Admin / Ahli Agronomi<br/>(Setujui / Koreksi / Tolak)"]
    D --> E["Dataset Terverifikasi<br/>(ml/prepare_dataset.py)"]
    E --> F["Training Ulang PyTorch<br/>(ml/train_mobilenetv3.py)"]
    F --> G["Evaluasi & Ekspor ONNX<br/>(ml/export_onnx.py -> v1.1.0)"]
    G --> H["Rilis Model Baru & PWA Cache<br/>(Otomatis ke Semua Petani)"]
```

---

## Tahap 1: Umpan Balik Petani + Izin Data (*Opt-in*)

**Target berkas:**
- `src/pages/DiagnosisPage.tsx`
- `src/services/diagnosisService.ts`
- `supabase/schema.sql`

**Ruang lingkup fitur:**
1. **Panel Umpan Balik di Hasil AI Diagnosis:**
   - Menampilkan pertanyaan ringkas *"Apakah hasil skrining ini sesuai?"* dengan 2 aksi cepat:
     - **Tepat / Sesuai**: mengonfirmasi prediksi AI.
     - **Kurang Tepat / Koreksi**: membuka pilihan 6 kondisi daun tomat (`Healthy`, `Early Blight`, `Late Blight`, `Bacterial Spot`, `Leaf Mold`, `Target Spot`) atau catatan gejala tambahan.
2. **Persetujuan Berbagi Data (*Explicit Opt-in*):**
   - Menambahkan kotak centang (tidak tercentang otomatis secara default): *"Izinkan foto daun ini (tanpa identitas pribadi) digunakan untuk melatih dan meningkatkan akurasi AI PANENPULSE."*
   - Foto hanya masuk ke antrean pelatihan jika petani menyetujui secara sadar (*opt-in*).
3. **Skema Tabel Antrean Supabase (`diagnosis_feedback`):**
   - Kolom utama:
     - `id` (UUID, primary key)
     - `diagnosis_id` (referensi ke `diagnoses.id`)
     - `user_id` (referensi ke `auth.users.id`)
     - `predicted_class` (kelas awal dari AI)
     - `user_is_correct` (boolean)
     - `user_suggested_class` (kelas koreksi petani, opsional)
     - `consent_for_training` (boolean, default `false`)
     - `review_status` (`'pending' | 'approved' | 'rejected'`)
     - `verified_class` (kelas final hasil verifikasi ahli agronomi)
     - `reviewer_notes` (catatan ahli)
     - `created_at`, `reviewed_at`
   - Kebijakan **Row Level Security (RLS)**:
     - Petani hanya dapat membuat (`INSERT`) dan melihat (`SELECT`) umpan balik miliknya sendiri.
     - Hanya peran kurator/admin terotorisasi yang dapat membaca dan memperbarui status validasi antrean.

---

## Tahap 2: Validasi Admin / Ahli Agronomi

**Target berkas:**
- Halaman kurasi khusus (mis. `src/pages/AdminReviewPage.tsx` dengan proteksi peran kurator)
- `src/services/feedbackReviewService.ts`

**Ruang lingkup fitur:**
1. **Antrean Kurasi Foto Terisolasi:**
   - Menampilkan daftar sampel dengan `consent_for_training = true` dan `review_status = 'pending'`, diprioritaskan dari kasus keyakinan rendah (*low confidence*) atau yang dikoreksi petani.
   - Identitas pribadi petani dan koordinat kebun disamarkan (*anonymized*) di tampilan kurasi.
2. **Keputusan Verifikasi:**
   - **Setujui Label**: menetapkan `verified_class` dan menandai `review_status = 'approved'`.
   - **Koreksi & Setujui**: ahli memilih label penyakit yang tepat sebelum menyetujui.
   - **Tolak Sampel**: untuk foto buram, pencahayaan terlalu gelap, bukan daun tomat, atau gejala terlalu ambigu (`review_status = 'rejected'`).
3. **Audit Kualitas Dataset:**
   - Menampilkan distribusi jumlah sampel terverifikasi per kelas agar dataset tetap seimbang (*class balance*) sebelum pelatihan ulang dijalankan.

---

## Tahap 3: Pelatihan Ulang Terjadwal (*Retraining Pipeline*)

**Target berkas:**
- `ml/prepare_dataset.py`
- `ml/train_mobilenetv3.py`
- `ml/export_onnx.py`
- `public/models/panenpulse_mobilenetv3_small.onnx`
- `public/models/model_metadata.json`
- `vite.config.ts`

**Alur pelatihan & rilis:**
1. **Ekspor Sampel Terverifikasi:**
   - Mengunduh foto dengan status `review_status = 'approved'` dan `consent_for_training = true` ke folder dataset tambahan (terpisah dari *held-out test set* agar evaluasi tetap objektif).
2. **Pelatihan Ulang PyTorch:**
   - Menggabungkan dataset dasar dengan sampel terverifikasi lapangan (menggunakan *fine-tuning* dengan *learning rate* rendah agar tidak mengalami *catastrophic forgetting*).
   - Melakukan validasi ulang metrik per kelas (*Accuracy*, *Macro-F1*, *Confusion Matrix*).
3. **Gerbang Kualitas (*Quality Gate*) Sebelum Rilis:**
   - Model versi baru (mis. `v1.1.0`) **hanya dirilis** jika skor Macro-F1 pada *held-out test set* minimal sama atau lebih tinggi dari versi sebelumnya (`v1.0.0`) dan tidak mengalami penurunan signifikan pada kelas kritis seperti *Late Blight*.
4. **Ekspor ONNX & Pembaruan Otomatis ke Petani:**
   - Mengekspor model ke `panenpulse_mobilenetv3_small.onnx` dan menaikkan `modelVersion` di `public/models/model_metadata.json` (mis. `v1.1.0`).
   - Memastikan strategi cache PWA di `vite.config.ts` memuat versi model terbaru (misalnya menambahkan parameter versi/hash pada URL model agar browser petani otomatis memperbarui berkas `.onnx` saat versi baru tersedia).

---

## Kriteria Keberhasilan & Perlindungan

- **Keamanan & Privasi:** Tidak ada foto petani yang masuk ke dataset tanpa persetujuan eksplisit (*opt-in*), dan semua data pribadi dilepas sebelum proses pelatihan.
- **Anti *Model Drift*:** Tidak ada pelatihan otomatis tanpa verifikasi manusia (*Human-in-the-Loop*), sehingga foto buram atau kesalahan klik tidak pernah merusak akurasi model.
- **Transparansi Versi:** Setiap hasil riwayat diagnosis tetap mencatat `model_version` (mis. `v1.0.0`, `v1.1.0`) sehingga perkembangan performa AI mudah dilacak.

---

## Rencana 2: Sinkronisasi Penandaan Penyakit Manual Kebun 3D ke Dashboard & Analitik (Bahan Diskusi Tim)

### Latar Belakang & Kondisi Saat Ini

Saat petani menandai atau mengubah kondisi penyakit tanaman **secara manual** pada denah **Kebun 3D** (`src/components/three/FarmPlot3DVisualizer.tsx`, tersimpan di `src/services/farmPlotStorage.ts`):

1. **Menu Analitik (`src/pages/InsightsPage.tsx`):**
   - **Sudah tersambung otomatis** ke kondisi live Kebun 3D: Ringkasan & Analisis AI Agronomi, KPI Kesehatan Tanaman (`%`), Proyeksi Jumlah Panen, Estimasi Hasil (`kg`), Kartu Kesehatan per Kebun, dan Grafik Pipeline Fase Tumbuh.
   - **Belum tersambung:** Grafik **Distribusi Kelas Hasil Pemindaian** dan **Tren Pemindaian Harian** masih hanya membaca tabel `diagnoses` di Supabase (khusus riwayat Scan AI).
2. **Menu Dashboard (`src/pages/DashboardPage.tsx`):**
   - **Belum tersambung ke Kebun 3D:** Kartu **Kondisi Sehat (`%`)**, **Dugaan Gejala**, dan gauge **Rasio Daun Sehat** masih 100% dihitung dari riwayat Scan AI (`diagnoses`), sehingga jika petani mengubah penyakit manual di Kebun 3D, angka di Dashboard dan Analitik bisa berbeda.
3. **Penyimpanan Lintas Perangkat (`localStorage` vs Supabase):**
   - Saat ini tata letak & status tanaman 3D disimpan di `localStorage` perangkat lokal, sedangkan `farms` dan `diagnoses` tersimpan di Supabase.

### Usulan Alur Sinkronisasi untuk Didiskusikan Tim

1. **Sinkronisasi Kartu Kesehatan Dashboard dengan Kebun 3D:**
   - **Target berkas:** `src/pages/DashboardPage.tsx`, `src/components/dashboard/HealthyRatioCard.tsx`, `src/lib/farmAnalyticsEngine.ts`
   - Kartu **Kondisi Sehat (`%`)**, **Dugaan Gejala**, dan gauge **Rasio Daun Sehat** membaca kondisi *live* Kebun 3D (apabila sudah ada pohon tertanam di 3D) dengan keterangan jelas (mis. *"5 dari 8 pohon sehat di Kebun 3D"*).
   - Kartu **Total Diagnosis** tetap khusus menampilkan jumlah riwayat Scan AI tersimpan di Supabase.
   - Jika belum ada pohon tertanam di Kebun 3D, Dashboard otomatis fallback ke hitungan riwayat Scan AI.
   - **Hasil:** Angka kesehatan pada Dashboard dan Analitik selalu 100% konsisten saat petani mengubah status manual atau menandai tanaman sembuh di Kebun 3D.

2. **Sakelar Sumber Data pada Grafik Distribusi Penyakit di Analitik:**
   - **Target berkas:** `src/pages/InsightsPage.tsx`
   - Menambahkan toggle ringkas pada grafik distribusi kelas: **`Kondisi Live Kebun 3D`** (default, ikut perubahan manual + AI di 3D) vs **`Riwayat Scan AI`** (arsip historis dari Supabase).
   - Menjaga agar data historis Scan AI tetap murni untuk audit/laporan, sementara distribusi penyakit terkini di kebun tetap akurat mengikuti penandaan 3D.

3. **Sinkronisasi Denah Kebun 3D ke Supabase (Lintas Perangkat):**
   - **Target berkas:** `supabase/schema.sql`, `src/services/farmService.ts`, `src/services/farmPlotStorage.ts`
   - Menambahkan kolom `plot_layout_json` (JSONB) pada tabel `farms` (atau tabel terpisah `farm_plot_layouts` dengan RLS per `user_id`) agar perubahan manual & denah 3D di HP langsung terbaca saat login di laptop/perangkat lain.

### Pertanyaan Keputusan untuk Tim

- [ ] Apakah angka **Kondisi Sehat & Dugaan Gejala** di Dashboard disepakati mengikuti **Kondisi Live Kebun 3D** (dan fallback ke Scan AI jika lahan 3D kosong)?
- [ ] Apakah penandaan penyakit **manual** di Kebun 3D cukup tampil di grafik **Kondisi Live Kebun 3D**, atau juga perlu dicatat ke log riwayat tersendiri (terpisah dari riwayat Scan AI)?
- [ ] Apakah penyimpanan denah Kebun 3D ke **Supabase (sinkron antar perangkat)** masuk ke sprint berikutnya?

---

## Rencana 3: Backlog Fitur Pengembangan Lanjutan (Prioritas Produk)

Berikut daftar rekomendasi fitur lanjutan yang disusun berdasarkan dampak langsung ke petani dan kekuatan produk PANENPULSE untuk sprint berikutnya:

### Prioritas 1: Fondasi Data & Operasional Utama
1. **Sinkronisasi Kebun 3D & Data Tanaman ke Supabase (Lintas Perangkat)**
   - Memindahkan penyimpanan denah & status tanaman 3D dari `localStorage` lokal ke tabel Supabase (dengan RLS per `user_id`) agar data konsisten saat diakses dari HP di lahan maupun laptop.
2. **Jadwal Perawatan, Log Penyemprotan & Pelacak Rotasi Obat (FRAC/IRAC)**
   - Petani dapat mencatat aksi penyemprotan/pemupukan per petak/bedengan (produk, bahan aktif, dosis, tanggal) beserta pengingat jadwal perawatan ulang sesuai fase HST.
   - Memberikan peringatan otomatis bila bahan aktif yang sama digunakan berulang tanpa rotasi golongan FRAC/IRAC untuk mencegah resistensi patogen.
3. **Catatan Panen Aktual vs Estimasi Panen (*Harvest Log*)**
   - Menambahkan aksi **Catat Panen** pada tanaman fase `Siap Panen` (berat aktual `kg`, grade buah, catatan/harga opsional) dan membandingkannya dengan proyeksi estimasi panen di halaman **Analitik**.

### Prioritas 2: Pengalaman Harian Petani di Lapangan
4. **Peringatan Dini Cuaca & Risiko Wabah (*Early Warning Alert*)**
   - Menggabungkan prakiraan cuaca kebun (kelembapan tinggi, suhu sejuk, hujan berturut-turut) menjadi banner/peringatan proaktif untuk risiko penyakit kritis seperti *Late Blight* atau *Bacterial Spot*.
5. **Mode Offline-First / Antrean Scan AI Tanpa Sinyal**
   - Memanfaatkan model ONNX yang sudah berjalan 100% lokal di perangkat agar petani tetap bisa memindai daun saat sinyal lemah; hasil & foto disimpan di antrean `IndexedDB` lalu tersinkron otomatis ke Supabase ketika kembali online.
6. **Ekspor Laporan Kebun Bulanan (PDF / CSV) & Bagikan ke WhatsApp**
   - Menambahkan rekap laporan bulanan per kebun untuk kebutuhan kelompok tani atau penyuluh pertanian (PPL), plus tombol berbagi ringkasan diagnosis/kebun ke WhatsApp.

### Prioritas 3: Penguatan AI & Skala Lanjut
7. **Perbandingan Perkembangan Daun (*Before vs After Treatment*)**
   - Memungkinkan pemindaian ulang pada petak yang sama 5–7 hari setelah perawatan dan menampilkan timeline foto sebelum vs sesudah penanganan.
8. **Dukungan Multi-Bahasa (ID / EN / Bahasa Daerah)**
   - Mengaktifkan arsitektur multi-bahasa sesuai `docs/PRD.md` untuk memperluas jangkauan pengguna dan kesiapan kompetisi internasional.
9. **Integrasi Sensor IoT Greenhouse (Opsional / Jangka Panjang)**
   - Menyediakan endpoint webhook sederhana agar sensor suhu/kelembapan tanah atau greenhouse (mis. ESP32) dapat mengirim pembacaan langsung ke kartu Kebun.

### Usulan Urutan Eksekusi Terdekat
- [ ] **Sprint A:** Sinkronisasi Kebun 3D + Data Tanaman ke Supabase (lintas perangkat) & penyelarasan Dashboard/Analitik.
- [ ] **Sprint B:** Log Perawatan, Jadwal Penyemprotan & Pelacak Rotasi Bahan Aktif + Catatan Panen Aktual (*Harvest Log*).
- [ ] **Sprint C:** Mode Antrean Offline Scan AI, Early Warning Cuaca, dan Umpan Balik Petani (*Human-in-the-Loop* Tahap 1).

---

## Rencana 4: Ide Fitur Unggulan Lomba / *Wow-Factor* (Differentiator untuk Juri & Audiens)

Bagian ini dipisahkan khusus untuk fitur-fitur pembeda (*plot twist*) yang menaikkan posisi PANENPULSE di panggung lomba dari sekadar aplikasi *"scan daun tomat"* menjadi **Platform Digital Twin & Pengambil Keputusan Agronomi Cerdas**, tanpa mengorbankan kejujuran data ataupun biaya infrastruktur.

### Daftar Ide Fitur *Judge-Stopper*
1. **Simulasi Penyebaran Wabah 3D (*Outbreak Time-Lapse* + Estimasi Kerugian Rp)**
   - Menambahkan kontrol simulasi **"+3 / +7 / +14 Hari Jika Tidak Ditangani"** di **Kebun 3D** untuk memvisualisasikan potensi penularan penyakit (seperti *Late Blight*) ke petak tetangga berdasarkan jarak bedengan dan kondisi cuaca (kelembapan/suhu).
   - Menampilkan estimasi dampak ekonomi transparan: potensi kerugian panen (`kg` & `Rp`) jika dibiarkan vs potensi hasil yang diselamatkan jika ditangani hari ini.
2. **Jendela Semprot Pintar (*Smart Spray Window*) Berbasis Cuaca Per Jam**
   - Mengolah prakiraan cuaca per jam Open-Meteo (kecepatan angin, peluang hujan 4 jam ke depan, suhu) menjadi timeline kelayakan penyemprotan (**Hijau: Ideal**, **Kuning: Waspada**, **Merah: Jangan Semprot / Rawan Tercuci Hujan**).
   - Menerjemahkan data cuaca pasif menjadi keputusan aksi langsung bagi petani di lapangan.
3. **Analisis Luas Bercak & Keparahan Daun (*Visual Lesion Overlay*)**
   - Menampilkan overlay sorotan visual area bercak/kerusakan langsung pada foto daun saat hasil **AI Diagnosis** muncul, lengkap dengan estimasi persentase luas daun terdampak (**Ringan `<15%`**, **Sedang `15–40%`**, **Berat `>40%`**) untuk menentukan urgensi penanganan.
   - Menghilangkan kesan AI *"black box"* saat demo di depan juri teknis maupun agronomi.
4. **Kalkulator Tangki Semprot & Penjaga Batas Aman Residu Panen (*PHI Guard*)**
   - Menghitung otomatis kebutuhan liter larutan, jumlah isi tangki punggung (mis. 14 L / 16 L), serta takaran praktis bahan aktif per tangki sesuai jumlah tanaman terdampak.
   - **PHI Guard (*Pre-Harvest Interval*):** Terhubung dengan umur tanaman (HST) & estimasi panen untuk memperingatkan petani agar menunda panen jika jeda aman residu pestisida belum terpenuhi (*food safety*).
5. **Mode Suara Hands-Free "Tanya Panen" (*Voice Assistant* Bahasa Indonesia)**
   - Memanfaatkan **Web Speech API** gratis bawaan browser agar petani yang tangannya kotor di kebun dapat bertanya lewat suara (kondisi kebun, jadwal semprot aman, langkah penanganan) dan mendengar jawaban suara Bahasa Indonesia secara langsung.
6. **QR Code "Paspor Panen Sehat" (*Traceability Passport* Interaktif untuk Juri)**
   - Setiap kebun dapat menghasilkan QR Code paspor kesehatan tanaman yang bisa langsung di-scan oleh juri dari layar presentasi, menampilkan ringkasan riwayat kesehatan kebun, varietas, usia HST, status aman residu, dan estimasi panen untuk mendukung transparansi ke pembeli/*offtaker*.

### Rekomendasi "Kombo Juara" untuk Demo Panggung (5–7 Menit)
- [ ] **Kombo 1 (Upgrade AI):** *Visual Lesion Overlay* + estimasi `%` keparahan daun pada halaman AI Diagnosis.
- [ ] **Kombo 2 (Bintang Panggung 3D):** Simulasi Penyebaran Wabah 3D (+3/+7/+14 hari) + perbandingan estimasi kerugian vs penyelamatan (`kg` & `Rp`).
- [ ] **Kombo 3 (Nilai Bisnis & Food Safety):** *Smart Spray Window* berbasis cuaca per jam + Kalkulator Tangki Semprot & *PHI Guard*.
