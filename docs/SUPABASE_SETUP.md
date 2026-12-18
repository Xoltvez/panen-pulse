# Panduan Setup Supabase — PANENPULSE

Panduan ini menjelaskan cara menyiapkan backend **Supabase Free Tier** untuk autentikasi pengguna, database PostgreSQL dengan Row Level Security (RLS), dan penyimpanan foto daun tomat privat.

## 1. Buat Proyek Supabase Baru
1. Masuk ke [supabase.com](https://supabase.com) dan buat proyek baru (wilayah terdekat: Singapore `ap-southeast-1`).
2. Buka **Project Settings → API** dan salin:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public key** → `VITE_SUPABASE_ANON_KEY`

> **Penting:** Jangan pernah menyalin atau memasukkan `service_role` key ke file `.env` frontend atau repository GitHub.

## 2. Jalankan Skema SQL & RLS
1. Di dashboard Supabase, buka menu **SQL Editor → New Query**.
2. Salin seluruh isi berkas [`supabase/schema.sql`](../supabase/schema.sql) dan klik **Run**.
3. Pastikan ketujuh tabel berikut terbuat beserta kebijakan RLS aktif:
   - `profiles`
   - `farms`
   - `model_versions`
   - `diagnoses`
   - `diagnosis_images`
   - `weather_records`
   - `recommendations`
4. Pastikan bucket penyimpanan privat `leaf-images` (maks 10 MB, JPEG/PNG/WebP) muncul di menu **Storage**.

## 3. Konfigurasi Authentication
1. Buka **Authentication → URL Configuration**.
2. Atur **Site URL** ke URL lokal (`http://localhost:5173`) saat pengembangan, dan tambahkan URL produksi Cloudflare Pages (`https://panenpulse.pages.dev` atau domain Anda) ke **Redirect URLs**.

## 4. Konfigurasi Environment Lokal & Cloudflare Pages
Buat file `.env` di root proyek (di-ignore oleh Git):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
VITE_DEFAULT_LAT=-6.8117
VITE_DEFAULT_LON=107.6175
VITE_DEFAULT_LOCATION_NAME=Lembang, Jawa Barat
```

Untuk deployment **Cloudflare Pages**, masukkan variabel yang sama di **Settings → Environment variables**.
