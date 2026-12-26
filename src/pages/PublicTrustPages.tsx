import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Building2,
  Camera,
  CheckCircle2,
  CloudSun,
  Cpu,
  Database,
  FileText,
  Globe2,
  HelpCircle,
  LifeBuoy,
  Lock,
  Mail,
  MapPin,
  ScanLine,
  ShieldCheck,
  Sprout,
  Users,
} from 'lucide-react';
import { PublicPageLayout } from '@/components/public/PublicPageLayout';
import { Button } from '@/components/ui/Button';

function useDocumentTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · PANENPULSE`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}

const LAST_UPDATED = '26 Desember 2026';

/* ============================================================================
 * 1. /tentang — Tentang PANENPULSE, Ekosistem 3 Portal & Transparansi Sistem
 * ========================================================================== */
export function TentangPage() {
  useDocumentTitle('Tentang PANENPULSE');

  return (
    <PublicPageLayout>
      <section className="relative py-10 sm:py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Editorial Hero Card */}
          <div className="relative overflow-hidden rounded-[30px] border border-white/80 bg-[#0E2318] text-white shadow-[0_26px_64px_-22px_rgba(14,34,24,0.42)]">
            <img
              src="/images/admin-hero-crops.jpg"
              alt="Lahan tanaman tomat dataran tinggi PANENPULSE"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#091810]/92 via-[#0D2318]/75 to-[#091810]/45" />
            <div className="relative z-10 max-w-3xl p-7 sm:p-11 lg:p-14">
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[46px] lg:leading-[1.08] font-semibold tracking-tight">
                Membantu Petani Tomat Mengenali Gejala Lebih Awal, dengan Data yang Jujur.
              </h1>
              <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-white/85">
                PANENPULSE adalah platform kecerdasan pertanian tomat Indonesia yang
                memadukan skrining visual daun langsung di perangkat (Edge AI ONNX),
                pemantauan mikroklimat BMKG, dan koordinasi wilayah bersama Dinas
                Pertanian serta Penyuluh Pertanian Lapangan (PPL).
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/diagnosis">
                  <Button
                    size="md"
                    className="rounded-full bg-[#B8E986] px-6 font-semibold text-[#0C1C14] hover:bg-[#c8f29d]"
                    rightIcon={<ArrowUpRight className="h-4 w-4" />}
                  >
                    Coba AI Diagnosis
                  </Button>
                </Link>
                <Link to="/bantuan">
                  <Button
                    variant="outline"
                    size="md"
                    className="rounded-full border-white/35 bg-white/10 px-6 text-white backdrop-blur-sm hover:bg-white/20"
                  >
                    Hubungi Tim Pengembang
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          {/* 3-Portal Architecture Overview */}
          <div>
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#18231D]">
                Ekosistem Tiga Portal Terpadu
              </h2>
              <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
                Satu pemeriksaan daun di tingkat petani langsung terhubung menjadi
                wawasan risiko bagi petugas wilayah, tanpa alur pelaporan manual yang rumit.
              </p>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {[
                {
                  icon: Sprout,
                  iconBg: 'bg-[#E9F8EE] text-[#177A49]',
                  title: 'Portal Petani',
                  body: 'Skrining 6 kondisi daun tomat langsung dari kamera ponsel, pemetaan blok kebun 3D, pantauan cuaca BMKG, serta riwayat perawatan pribadi.',
                },
                {
                  icon: Building2,
                  iconBg: 'bg-[#E7F4FA] text-[#0369A1]',
                  title: 'Portal Dinas Pertanian & PPL',
                  body: 'Peta Satelit 3D wilayah, ruang kurasi hasil scan AI, analitik CCTV Satgas AI, pengiriman peringatan dini, dan ekspor laporan PDF A4.',
                },
                {
                  icon: ShieldCheck,
                  iconBg: 'bg-[#F4F0FA] text-[#6D28D9]',
                  title: 'Portal Super Admin',
                  body: 'Tata kelola peran pengguna lintas instansi, penetapan wilayah kerja PPL, serta pengawasan keamanan akses berbasis isolasi data.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-[26px] border border-[#DCE4D9] bg-white p-6 shadow-[0_16px_38px_-20px_rgba(16,44,32,0.14)]"
                  >
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${item.iconBg}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 font-display text-lg font-semibold text-[#18231D]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5E6D64]">
                      {item.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Technical Transparency & Data Sources */}
          <div className="rounded-[28px] border border-[#DCE4D9] bg-white p-6 sm:p-8 shadow-[0_18px_46px_-22px_rgba(16,44,32,0.14)]">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-[#18231D]">
                Transparansi Teknologi &amp; Sumber Data
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5E6D64]">
                PANENPULSE dibangun dengan prinsip integritas data: tidak pernah
                mengarang hasil prediksi, angka akurasi, maupun pembacaan cuaca palsu.
              </p>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Cpu,
                  title: 'Edge AI ONNX',
                  detail:
                    'Inferensi MobileNetV3-Small (224x224, 6 kelas daun tomat) langsung di browser lewat WebGPU/WASM. Jika model tidak tersedia, sistem menampilkan status "AI Model Not Available".',
                },
                {
                  icon: CloudSun,
                  title: 'BMKG Open Data',
                  detail:
                    'Suhu udara, kelembapan relatif (RH), angin, dan prakiraan jam-jaman bersumber dari BMKG Open Data sesuai kode wilayah administrasi Indonesia.',
                },
                {
                  icon: Globe2,
                  title: 'Peta Satelit 3D',
                  detail:
                    'Visualisasi geospasial wilayah menggunakan MapLibre GL dengan citra Esri World Imagery dan elevasi topografi AWS Terrarium DEM.',
                },
                {
                  icon: Lock,
                  title: 'Keamanan RLS',
                  detail:
                    'Penyimpanan akun, kebun, dan riwayat dilindungi Row-Level Security (RLS) di PostgreSQL Supabase agar setiap data pribadi tetap terisolasi.',
                },
              ].map((spec) => {
                const Icon = spec.icon;
                return (
                  <div
                    key={spec.title}
                    className="rounded-2xl border border-[#E6ECE4] bg-[#F8FAF7] p-4"
                  >
                    <Icon className="h-5 w-5 text-[#174C38]" />
                    <h3 className="mt-3 font-display text-sm font-semibold text-[#18231D]">
                      {spec.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5E6D64]">
                      {spec.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Team & Trust Navigation Footer Strip */}
          <div className="flex flex-col gap-5 rounded-[26px] border border-[#CFE0CC] bg-gradient-to-br from-[#F3F9F1] to-[#E6F2E4] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="max-w-xl">
              <h2 className="font-display text-xl font-semibold text-[#102C20]">
                Dikembangkan oleh Tim IJIN KOMPE
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#465A4F]">
                Dirancang sebagai kontribusi nyata teknologi pertanian presisi yang
                ringan, transparan, dan mudah digunakan oleh petani maupun petugas
                penyuluh di seluruh Indonesia.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link to="/kebijakan-privasi">
                <Button variant="outline" size="sm" className="rounded-full bg-white px-4">
                  Kebijakan Privasi
                </Button>
              </Link>
              <Link to="/syarat-ketentuan">
                <Button variant="outline" size="sm" className="rounded-full bg-white px-4">
                  Syarat &amp; Ketentuan
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}

/* ============================================================================
 * 2. /kebijakan-privasi — Kebijakan Privasi (UU PDP No. 27/2022 & Google OAuth)
 * ========================================================================== */
const PRIVACY_SECTIONS = [
  { id: 'ringkasan', title: '1. Ringkasan Privasi' },
  { id: 'data-dikumpulkan', title: '2. Data yang Kami Kumpulkan' },
  { id: 'edge-ai', title: '3. Pemrosesan AI Lokal vs Cloud' },
  { id: 'berbagi-dinas', title: '4. Akses Dinas Pertanian & PPL' },
  { id: 'izin-perangkat', title: '5. Izin Kamera & Lokasi' },
  { id: 'hak-pengguna', title: '6. Keamanan & Hak Pengguna' },
  { id: 'kontak-privasi', title: '7. Kontak & Perubahan' },
] as const;

export function KebijakanPrivasiPage() {
  useDocumentTitle('Kebijakan Privasi');

  return (
    <PublicPageLayout>
      <section className="relative py-10 sm:py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D]">
              Kebijakan Privasi PANENPULSE
            </h1>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
              Pembaruan terakhir: {LAST_UPDATED}. Dokumen ini menjelaskan secara
              terbuka bagaimana PANENPULSE mengumpulkan, memproses, melindungi, dan
              menghapus data pribadi Anda selaras dengan prinsip UU Pelindungan Data
              Pribadi (UU No. 27 Tahun 2022) dan standar autentikasi Google OAuth.
            </p>
          </div>

          {/* 3-Card Plain-Language Summary */}
          <div className="mt-7 grid gap-3.5 sm:grid-cols-3">
            {[
              {
                icon: Camera,
                title: 'Scan Daun Berjalan di Perangkat',
                desc: 'Foto daun diperiksa langsung di browser HP/laptop Anda. Foto tidak dikirim ke server kecuali Anda memilih menyimpannya ke riwayat.',
              },
              {
                icon: Database,
                title: 'Tanpa Penjualan Data Pribadi',
                desc: 'Data akun, lokasi kebun, dan riwayat skrining tidak pernah dijual atau dibagikan ke pihak iklan mana pun.',
              },
              {
                icon: Lock,
                title: 'Kendali Penuh di Tangan Anda',
                desc: 'Anda dapat melihat, memperbarui, maupun menghapus catatan kebun dan riwayat pemindaian kapan saja melalui menu Pengaturan.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#DCE5D8] bg-white p-4.5 shadow-xs"
                >
                  <Icon className="h-5 w-5 text-[#174C38]" />
                  <h2 className="mt-2.5 font-display text-sm font-semibold text-[#18231D]">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#5E6D64]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-9 grid gap-8 lg:grid-cols-12">
            {/* Sticky Table of Contents */}
            <aside className="lg:col-span-4">
              <div className="rounded-[24px] border border-[#DCE4D9] bg-white p-5 lg:sticky lg:top-24">
                <p className="font-display text-sm font-semibold text-[#18231D]">
                  Daftar Isi
                </p>
                <nav aria-label="Daftar isi kebijakan privasi" className="mt-3 space-y-1.5">
                  {PRIVACY_SECTIONS.map((s) => (
                    <a
                      key={s.id}
                      href={`#${s.id}`}
                      className="block rounded-xl px-3 py-2 text-xs font-medium text-[#4D5E55] transition-colors hover:bg-[#F1F6EF] hover:text-[#174C38]"
                    >
                      {s.title}
                    </a>
                  ))}
                </nav>
              </div>
            </aside>

            {/* Legal Clauses */}
            <article className="space-y-6 rounded-[28px] border border-[#DCE4D9] bg-white p-6 sm:p-9 text-sm leading-relaxed text-[#3B4B42] shadow-[0_18px_46px_-24px_rgba(16,44,32,0.14)] lg:col-span-8">
              <section id="ringkasan" className="scroll-mt-24 space-y-2">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  1. Ringkasan Privasi
                </h2>
                <p>
                  PANENPULSE menghargai privasi setiap petani, petugas Penyuluh
                  Pertanian Lapangan (PPL), dan administrator Dinas Pertanian. Kami
                  hanya memproses data yang benar-benar diperlukan untuk menjalankan
                  layanan skrining daun tomat, pemetaan kebun, pemantauan cuaca
                  BMKG, serta sistem peringatan dini wilayah.
                </p>
              </section>

              <section id="data-dikumpulkan" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  2. Data yang Kami Kumpulkan
                </h2>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Informasi Akun &amp; Login Google:</strong> nama lengkap,
                    alamat email, foto profil (jika masuk dengan Google OAuth), serta
                    wilayah kabupaten/provinsi kebun yang Anda pilih.
                  </li>
                  <li>
                    <strong>Data Kebun &amp; Tanaman:</strong> nama kebun, lokasi
                    wilayah, koordinat titik kebun (opsional), dan tata letak petak
                    tanaman 3D yang Anda buat.
                  </li>
                  <li>
                    <strong>Riwayat Skrining Daun:</strong> foto daun, kelas dugaan
                    AI, tingkat keyakinan, catatan lapangan, dan waktu pemindaian
                    (hanya disimpan jika Anda menekan tombol simpan).
                  </li>
                  <li>
                    <strong>Preferensi Aplikasi:</strong> pilihan tema tampilan dan
                    pengaturan pengurangan animasi yang disimpan secara lokal di
                    browser perangkat Anda.
                  </li>
                </ul>
              </section>

              <section id="edge-ai" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  3. Pemrosesan AI Lokal (Edge AI) vs Penyimpanan Cloud
                </h2>
                <p>
                  Saat Anda memotret atau mengunggah daun di halaman AI Diagnosis,
                  analisis gambar dilakukan langsung di perangkat Anda menggunakan
                  ONNX Runtime Web. Selama Anda belum menyimpan hasilnya, gambar
                  tidak diunggah ke server eksternal. Apabila Anda memilih menyimpan
                  hasil ke riwayat kebun, data dan gambar terkait akan disimpan secara
                  aman pada layanan cloud Supabase milik proyek PANENPULSE.
                </p>
              </section>

              <section id="berbagi-dinas" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  4. Akses Data oleh Petugas Dinas Pertanian &amp; PPL
                </h2>
                <p>
                  Untuk mendukung pemantauan kesehatan tanaman dan peringatan dini
                  wabah di tingkat daerah, data kebun serta riwayat skrining yang
                  Anda simpan dapat dilihat dan dikurasi oleh akun petugas Dinas
                  Pertanian / PPL yang berwenang di wilayah kerja yang sesuai. Kata
                  sandi dan kredensial pribadi akun Anda tidak pernah dapat dilihat
                  oleh siapa pun.
                </p>
              </section>

              <section id="izin-perangkat" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  5. Izin Kamera &amp; Lokasi Perangkat
                </h2>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Kamera:</strong> hanya diakses saat Anda secara aktif
                    membuka fitur kamera pemindaian daun atau mode webcam CCTV.
                  </li>
                  <li>
                    <strong>Lokasi GPS:</strong> bersifat opsional, hanya digunakan
                    saat Anda memilih deteksi lokasi otomatis untuk mencocokkan data
                    cuaca BMKG setempat. PANENPULSE tidak melacak lokasi di latar
                    belakang.
                  </li>
                </ul>
              </section>

              <section id="hak-pengguna" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  6. Keamanan &amp; Hak Pengguna (UU PDP)
                </h2>
                <p>
                  Seluruh komunikasi data dienkripsi melalui HTTPS/TLS dan dilindungi
                  kebijakan Row-Level Security (RLS) pada basis data. Sesuai UU No.
                  27 Tahun 2022 tentang Pelindungan Data Pribadi, Anda berhak untuk:
                </p>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>Mengakses dan mengunduh ringkasan riwayat skrining Anda.</li>
                  <li>Memperbaiki data profil, nama kebun, atau wilayah Anda.</li>
                  <li>Menghapus catatan riwayat skrining atau mengajukan penghapusan akun.</li>
                  <li>Mencabut akses Login Google kapan saja melalui pengaturan Akun Google Anda.</li>
                </ul>
              </section>

              <section id="kontak-privasi" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  7. Kontak Privasi &amp; Pembaruan Kebijakan
                </h2>
                <p>
                  Jika Anda memiliki pertanyaan terkait data pribadi atau permintaan
                  penghapusan akun, silakan hubungi tim pengelola melalui halaman{' '}
                  <Link
                    to="/bantuan"
                    className="font-semibold text-[#174C38] underline underline-offset-2"
                  >
                    Pusat Bantuan &amp; Kontak
                  </Link>
                  . Kami akan memperbarui tanggal revisi di bagian atas halaman ini
                  apabila terdapat perubahan penting pada kebijakan privasi.
                </p>
              </section>
            </article>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}

/* ============================================================================
 * 3. /syarat-ketentuan — Syarat & Ketentuan + Disclaimer Agronomi / AI
 * ========================================================================== */
const TERMS_SECTIONS = [
  { id: 'penerimaan', title: '1. Penerimaan Ketentuan' },
  { id: 'disclaimer-ai', title: '2. Disclaimer AI & Agronomi' },
  { id: 'akun-peran', title: '3. Akun & 3 Portal Peran' },
  { id: 'penggunaan-wajar', title: '4. Penggunaan Wajar' },
  { id: 'sumber-pihak-ketiga', title: '5. Data BMKG & Peta' },
  { id: 'hak-cipta', title: '6. Hak Kekayaan Intelektual' },
  { id: 'batasan-tanggung-jawab', title: '7. Batasan Tanggung Jawab' },
] as const;

export function SyaratKetentuanPage() {
  useDocumentTitle('Syarat & Ketentuan');

  return (
    <PublicPageLayout>
      <section className="relative py-10 sm:py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D]">
              Syarat &amp; Ketentuan Penggunaan
            </h1>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
              Pembaruan terakhir: {LAST_UPDATED}. Mohon baca syarat penggunaan berikut
              sebelum memakai layanan skrining daun, pemantauan cuaca, dan portal
              monitoring PANENPULSE.
            </p>
          </div>

          {/* High-Visibility Agronomy & AI Disclaimer Callout */}
          <div className="mt-7 flex items-start gap-3.5 rounded-[24px] border border-[#E9CF9B] bg-[#FDF8EC] p-5 text-[#664611]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#C97B18]" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#54370B]">
                Pernyataan Penting: Alat Bantu Skrining Awal, Bukan Diagnosis Final
              </h2>
              <p className="mt-1 text-xs sm:text-sm leading-relaxed text-[#6E4D16]">
                Hasil klasifikasi AI pada PANENPULSE merupakan skrining visual awal
                dan dapat dipengaruhi pencahayaan, sudut kamera, maupun kemiripan
                gejala antar penyakit. Selalu konfirmasikan temuan kepada Penyuluh
                Pertanian Lapangan (PPL) atau ahli agronomi sebelum mengaplikasikan
                pestisida kimia maupun mencabut tanaman dalam jumlah besar.
              </p>
            </div>
          </div>

          <div className="mt-9 grid gap-8 lg:grid-cols-12">
            <aside className="lg:col-span-4">
              <div className="rounded-[24px] border border-[#DCE4D9] bg-white p-5 lg:sticky lg:top-24">
                <p className="font-display text-sm font-semibold text-[#18231D]">
                  Daftar Pasal
                </p>
                <nav aria-label="Daftar pasal syarat dan ketentuan" className="mt-3 space-y-1.5">
                  {TERMS_SECTIONS.map((s) => (
                    <a
                      key={s.id}
                      href={`#${s.id}`}
                      className="block rounded-xl px-3 py-2 text-xs font-medium text-[#4D5E55] transition-colors hover:bg-[#F1F6EF] hover:text-[#174C38]"
                    >
                      {s.title}
                    </a>
                  ))}
                </nav>
              </div>
            </aside>

            <article className="space-y-6 rounded-[28px] border border-[#DCE4D9] bg-white p-6 sm:p-9 text-sm leading-relaxed text-[#3B4B42] shadow-[0_18px_46px_-24px_rgba(16,44,32,0.14)] lg:col-span-8">
              <section id="penerimaan" className="scroll-mt-24 space-y-2">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  1. Penerimaan Ketentuan
                </h2>
                <p>
                  Dengan mengakses situs web, mencoba mode demo, atau mendaftarkan
                  akun di PANENPULSE, Anda menyatakan telah membaca dan menyetujui
                  Syarat &amp; Ketentuan ini beserta{' '}
                  <Link
                    to="/kebijakan-privasi"
                    className="font-semibold text-[#174C38] underline underline-offset-2"
                  >
                    Kebijakan Privasi
                  </Link>{' '}
                  kami.
                </p>
              </section>

              <section id="disclaimer-ai" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  2. Batasan &amp; Disclaimer Skrining AI dan Agronomi
                </h2>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    Model AI PANENPULSE dirancang khusus untuk 6 kondisi daun tanaman
                    tomat (Sehat, Bercak Kering, Hawar Daun, Bercak Bakteri, Jamur
                    Daun, dan Bercak Target) dan tidak berlaku untuk komoditas lain.
                  </li>
                  <li>
                    Rekomendasi penanganan di Katalog Penyakit bersifat panduan
                    edukasi umum. Dosis, bahan aktif, dan waktu aplikasi di lapangan
                    wajib mengikuti label resmi produk serta arahan petugas penyuluh.
                  </li>
                  <li>
                    Apabila berkas model AI belum tersedia di perangkat, sistem
                    secara tegas menampilkan status tidak tersedia dan tidak akan
                    memberikan tebakan palsu.
                  </li>
                </ul>
              </section>

              <section id="akun-peran" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  3. Akun Pengguna &amp; Isolasi 3 Portal
                </h2>
                <p>
                  Anda bertanggung jawab menjaga kerahasiaan kata sandi dan keamanan
                  akun Anda. Akses Portal Dinas Pertanian / PPL serta Portal Super
                  Admin hanya diperuntukkan bagi petugas berwenang yang terdaftar
                  resmi atau untuk keperluan demonstrasi di mode sandbox demo.
                </p>
              </section>

              <section id="penggunaan-wajar" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  4. Penggunaan Wajar &amp; Larangan
                </h2>
                <p>Pengguna dilarang untuk:</p>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>Mengunggah konten melanggar hukum, berbahaya, atau tidak terkait pertanian.</li>
                  <li>Mengirimkan peringatan dini palsu yang dapat menimbulkan kepanikan petani.</li>
                  <li>Mencoba menerobos pembatasan akses, keamanan basis data, atau antarmuka API.</li>
                </ul>
              </section>

              <section id="sumber-pihak-ketiga" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  5. Sumber Data Pihak Ketiga (BMKG &amp; Peta Satelit)
                </h2>
                <p>
                  Data prakiraan dan observasi cuaca bersumber dari BMKG Open Data,
                  sedangkan citra satelit dan kontur elevasi 3D berasal dari layanan
                  peta Esri World Imagery dan AWS Terrarium DEM. Ketersediaan dan
                  akurasi layanan pihak ketiga tersebut mengikuti ketentuan penyedia
                  masing-masing.
                </p>
              </section>

              <section id="hak-cipta" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  6. Hak Kekayaan Intelektual
                </h2>
                <p>
                  Antarmuka, aset visual 3D, kode sumber aplikasi, dan identitas merek
                  PANENPULSE merupakan karya Tim IJIN KOMPE. Foto daun dan catatan
                  kebun yang Anda unggah tetap menjadi milik Anda, dengan izin terbatas
                  kepada sistem untuk menampilkan dan mengkurasinya di dalam platform.
                </p>
              </section>

              <section id="batasan-tanggung-jawab" className="scroll-mt-24 space-y-2 border-t border-[#EBF0E8] pt-6">
                <h2 className="font-display text-lg font-semibold text-[#18231D]">
                  7. Batasan Tanggung Jawab &amp; Perubahan Layanan
                </h2>
                <p>
                  PANENPULSE disediakan sebagaimana adanya untuk membantu pengambilan
                  keputusan di kebun. Kami tidak bertanggung jawab atas kerugian panen
                  atau biaya operasional akibat tindakan budidaya yang diambil tanpa
                  verifikasi lapangan yang memadai. Ketentuan ini dapat diperbarui
                  sewaktu-waktu mengikuti perkembangan fitur platform.
                </p>
              </section>
            </article>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}

/* ============================================================================
 * 4. /bantuan — Pusat Bantuan, Onboarding & Kontak Resmi
 * ========================================================================== */
export function BantuanPage() {
  useDocumentTitle('Pusat Bantuan & Kontak');

  return (
    <PublicPageLayout>
      <section className="relative py-10 sm:py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D]">
              Pusat Bantuan &amp; Kontak PANENPULSE
            </h1>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
              Panduan cepat memulai untuk petani, petugas Dinas Pertanian/PPL, serta
              jalur komunikasi resmi dengan tim pengembang.
            </p>
          </div>

          {/* 3 Quick-Start Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                icon: ScanLine,
                title: 'Panduan Petani',
                points: [
                  'Masuk atau klik Akses Cepat Demo Petani di halaman Login.',
                  'Foto 1 helai daun tomat berjarak 15-25 cm dengan cahaya merata.',
                  'Simpan hasil ke petak kebun 3D dan cek risiko kelembapan BMKG.',
                ],
                ctaLabel: 'Buka Edukasi Visual',
                ctaTo: '/edukasi',
              },
              {
                icon: Users,
                title: 'Panduan Dinas Pertanian & PPL',
                points: [
                  'Masuk melalui Portal Dinas / PPL atau tombol Demo Dinas.',
                  'Pantau sebaran kebun di Peta Satelit 3D & CCTV Satgas AI.',
                  'Kurasi hasil scan petani, kirim peringatan dini, dan ekspor PDF A4.',
                ],
                ctaLabel: 'Masuk Portal Dinas',
                ctaTo: '/admin/login',
              },
              {
                icon: BookOpen,
                title: 'Referensi & Dokumentasi',
                points: [
                  'Pelajari ciri 6 kelas penyakit daun tomat lengkap dengan pencegahannya.',
                  'Tinjau transparansi arsitektur AI ONNX dan sumber data cuaca BMKG.',
                  'Baca Kebijakan Privasi serta Syarat & Ketentuan penggunaan layanan.',
                ],
                ctaLabel: 'Tentang PANENPULSE',
                ctaTo: '/tentang',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="flex flex-col justify-between rounded-[26px] border border-[#DCE4D9] bg-white p-6 shadow-[0_16px_38px_-20px_rgba(16,44,32,0.14)]"
                >
                  <div>
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ECF8F0] text-[#174C38]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h2 className="mt-4 font-display text-lg font-semibold text-[#18231D]">
                      {card.title}
                    </h2>
                    <ul className="mt-3 space-y-2 text-xs sm:text-[13px] leading-relaxed text-[#55665D]">
                      {card.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D9A5C]" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-5 border-t border-[#EDF1EB] pt-4">
                    <Link
                      to={card.ctaTo}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C38] hover:underline"
                    >
                      <span>{card.ctaLabel}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Contact & Institutional Registration Card */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-[28px] border border-[#2C6C4F]/45 bg-gradient-to-br from-[#143323] to-[#0B1C13] p-7 text-white lg:col-span-7">
              <div className="flex items-center gap-2.5 text-[#B8E986]">
                <LifeBuoy className="h-5 w-5" />
                <span className="text-sm font-semibold">Dukungan &amp; Kemitraan Instansi</span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-semibold">
                Ingin Mendaftarkan Wilayah Dinas Pertanian atau Melaporkan Kendala?
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-white/80">
                Hubungi tim pengembang PANENPULSE (Tim IJIN KOMPE) untuk aktivasi akun
                Dinas Pertanian / PPL resmi, integrasi wilayah BMKG baru, permintaan
                penghapusan data pribadi, maupun masukan pengembangan.
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <a
                  href="mailto:panenpulse.team@gmail.com?subject=Dukungan%20PANENPULSE"
                  className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-sm transition-colors hover:bg-white/14"
                >
                  <Mail className="h-4.5 w-4.5 shrink-0 text-[#B8E986]" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-white/65">Email Dukungan</p>
                    <p className="text-xs font-semibold text-white break-all">
                      panenpulse.team@gmail.com
                    </p>
                  </div>
                </a>
                <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-sm">
                  <MapPin className="h-4.5 w-4.5 shrink-0 text-[#B8E986]" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-white/65">Fokus Wilayah Uji</p>
                    <p className="truncate font-semibold text-white">
                      Lembang &amp; Sentra Tomat RI
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-[28px] border border-[#DCE4D9] bg-white p-7 lg:col-span-5">
              <div>
                <div className="flex items-center gap-2 text-[#174C38]">
                  <FileText className="h-5 w-5" />
                  <span className="text-sm font-semibold">Dokumen Resmi</span>
                </div>
                <h3 className="mt-3 font-display text-lg font-semibold text-[#18231D]">
                  Kebijakan &amp; Tata Kelola Platform
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#5E6D64]">
                  Seluruh aturan privasi data, izin perangkat, dan batasan agronomi AI
                  dapat dibaca secara terbuka tanpa perlu login.
                </p>
              </div>
              <div className="mt-6 space-y-2">
                <Link
                  to="/kebijakan-privasi"
                  className="flex items-center justify-between rounded-2xl border border-[#E4EBE1] bg-[#F8FAF7] px-4 py-3 text-sm font-semibold text-[#18231D] transition-colors hover:border-[#174C38]/35 hover:bg-white"
                >
                  <span>Kebijakan Privasi</span>
                  <ArrowUpRight className="h-4 w-4 text-[#174C38]" />
                </Link>
                <Link
                  to="/syarat-ketentuan"
                  className="flex items-center justify-between rounded-2xl border border-[#E4EBE1] bg-[#F8FAF7] px-4 py-3 text-sm font-semibold text-[#18231D] transition-colors hover:border-[#174C38]/35 hover:bg-white"
                >
                  <span>Syarat &amp; Ketentuan</span>
                  <ArrowUpRight className="h-4 w-4 text-[#174C38]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}

/* ============================================================================
 * 5. * — Halaman 404 Profesional
 * ========================================================================== */
export function NotFoundPage() {
  useDocumentTitle('Halaman Tidak Ditemukan');

  return (
    <PublicPageLayout>
      <section className="relative flex min-h-[calc(100dvh-220px)] items-center justify-center py-14">
        <div className="mx-auto max-w-xl px-4 text-center sm:px-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border border-[#D4E2D0] bg-white text-[#174C38] shadow-[0_14px_34px_-14px_rgba(23,76,56,0.22)]">
            <HelpCircle className="h-7 w-7 text-[#1D9A5C]" />
          </div>
          <p className="mt-5 font-display text-6xl font-bold tracking-tight text-[#174C38] sm:text-7xl">
            404
          </p>
          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#18231D]">
            Halaman kebun tidak ditemukan
          </h1>
          <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
            Tautan yang Anda buka mungkin sudah dipindahkan atau salah ketik. Silakan
            kembali ke beranda atau lanjutkan skrining daun tomat Anda.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/">
              <Button
                size="md"
                className="rounded-full bg-[#174C38] px-6 text-white hover:bg-[#123D2D]"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                Kembali ke Beranda
              </Button>
            </Link>
            <Link to="/diagnosis">
              <Button
                variant="outline"
                size="md"
                className="rounded-full bg-white px-6"
                rightIcon={<ArrowUpRight className="h-4 w-4" />}
              >
                Mulai Diagnosis
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
