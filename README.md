# HIMAMIA Portal — Panduan Lengkap Instalasi, Konfigurasi & Deployment

Website resmi dan sistem manajemen internal **Himpunan Mahasiswa Kimia Universitas Muhammadiyah Cirebon (HIMAMIA UMC)**.
Tahap 9 berisi proyek **final lengkap** (menggabungkan Tahap 1 sampai Tahap 9) yang siap di-upload ke GitHub dan di-deploy ke Netlify.

---

## 1. Struktur Proyek Final
```text
tahap-09-pengujian-deployment-dokumentasi/
├── .env.example                 # Template konfigurasi publik
├── .gitignore                   # Melindungi .env & node_modules agar tidak masuk GitHub
├── CHECKLIST-PENGUJIAN.md       # Checklist pengujian 27 skenario + uji negatif
├── README.md                    # Panduan lengkap (dokumen ini)
├── index.html
├── netlify.toml                 # Build Netlify + SPA redirect (cegah 404 saat refresh)
├── package.json
├── vite.config.ts               # Termasuk optimasi manualChunks (exceljs, supabase, dll.)
├── public/
│   ├── _redirects               # Cadangan SPA redirect Netlify
│   └── assets/logos/            # Logo asli HIMAMIA UMC & UMC
├── supabase/
│   ├── bootstrap_first_super_admin.sql
│   ├── functions/admin-reset-password/index.ts
│   └── migrations/
│       ├── 0001_core_auth_roles.sql
│       ├── 0002_periods_departments_events.sql
│       ├── 0003_attendance_leave_audit.sql
│       ├── 0004_finance.sql
│       ├── 0005_documents_comms.sql
│       └── 0006_awards.sql
└── src/                         # Seluruh kode aplikasi React + TypeScript + Tailwind
```

---

## 2. Panduan Instalasi & Menjalankan Secara Lokal

1. Pastikan **Node.js** (v18 atau lebih baru) sudah terpasang.
2. Buka **CMD**, masuk ke folder proyek final:
   ```cmd
   cd /d "C:\Users\Administrator\.gemini\antigravity\scratch\himamia-portal\tahap-09-pengujian-deployment-dokumentasi"
   ```
3. Install dependency (cukup sekali):
   ```cmd
   npm install
   ```
4. Salin `.env.example` menjadi `.env` (jika belum ada) dan isi nilai publik Supabase Anda:
   ```env
   VITE_SUPABASE_URL=https://PROJECT_ID.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_xxx_atau_anon_key
   VITE_APP_TIMEZONE=Asia/Jakarta
   VITE_NIM_AUTH_DOMAIN=nim.himamia-umc.local
   ```
   > **Keamanan:** `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (atau `publishable key`) adalah konfigurasi **publik** dan aman berada di frontend selama RLS aktif. **Jangan pernah** menaruh `SUPABASE_SERVICE_ROLE_KEY` / secret key di `.env` frontend atau GitHub.
5. Jalankan proyek lokal:
   ```cmd
   npm run dev
   ```
   Buka `http://localhost:5173`.

---

## 3. Panduan Konfigurasi Supabase (Urutan Wajib)

1. Buka [Supabase Dashboard](https://supabase.com/dashboard) → pilih proyek Anda.
2. **Matikan Confirm Email** (karena login & daftar hanya memakai **NIM + Password** tanpa email):
   - Buka **Authentication → Providers → Email**
   - Matikan **Confirm email** → klik **Save**.
3. **Jalankan seluruh migrasi SQL berurutan** di **SQL Editor → New Query**:
   1. `supabase/migrations/0001_core_auth_roles.sql`
   2. `supabase/migrations/0002_periods_departments_events.sql`
   3. `supabase/migrations/0003_attendance_leave_audit.sql`
   4. `supabase/migrations/0004_finance.sql`
   5. `supabase/migrations/0005_documents_comms.sql`
   6. `supabase/migrations/0006_awards.sql`
   *(Jika sudah pernah menjalankan sebagian di tahap sebelumnya, cukup jalankan file yang belum dijalankan saja.)*
4. **Buat Super Admin Pertama Secara Aman:**
   - Daftar akun pertama Anda lewat halaman `/daftar` di website.
   - Jalankan `supabase/bootstrap_first_super_admin.sql` di **SQL Editor** setelah mengganti `GANTI_DENGAN_NIM_ANDA`.
5. *(Opsional untuk tombol Reset Password oleh Admin)* Deploy Edge Function:
   ```cmd
   npx supabase login
   npx supabase link --project-ref PROJECT_REF_ANDA
   npx supabase functions deploy admin-reset-password
   ```

---

## 4. Panduan Upload ke GitHub

> Pastikan file `.env` **tidak ikut ter-upload** (`.gitignore` sudah mengabaikannya).

1. Buat repository baru (mis. `himamia-portal`) di [GitHub](https://github.com/new).
2. Di CMD dalam folder `tahap-09-pengujian-deployment-dokumentasi`:
   ```cmd
   git init
   git add .
   git status
   ```
   *(Pastikan `.env` dan `node_modules/` tidak muncul di daftar `git status`.)*
3. Commit dan push ke GitHub:
   ```cmd
   git commit -m "Rilis awal HIMAMIA Portal"
   git branch -M main
   git remote add origin https://github.com/USERNAME_ANDA/himamia-portal.git
   git push -u origin main
   ```

---

## 5. Panduan Deployment ke Netlify

1. Login ke [Netlify](https://app.netlify.com) → klik **Add new site → Import an existing project**.
2. Pilih **GitHub** → pilih repository `himamia-portal`.
3. Pastikan pengaturan build (otomatis terbaca dari `netlify.toml`):
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Klik **Add environment variables** dan isi 4 variabel berikut:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_TIMEZONE` = `Asia/Jakarta`
   - `VITE_NIM_AUTH_DOMAIN` = `nim.himamia-umc.local`
5. Klik **Deploy site**.
6. Setelah selesai, uji buka langsung `https://NAMA-SITUS.netlify.app/dashboard` dan tekan **Refresh (`F5`)** — aturan di `netlify.toml` memastikan tidak muncul error 404.

---

## 6. Panduan Pengujian HP Android & Laptop

1. **Di Laptop:** Buka situs lokal (`http://localhost:5173`) atau link Netlify di Google Chrome, lalu jalankan skenario di [CHECKLIST-PENGUJIAN.md](./CHECKLIST-PENGUJIAN.md).
2. **Di HP Android (Chrome):**
   - Buka link Netlify di Google Chrome Android.
   - Saat menguji **Absensi GPS**, izinkan akses **Lokasi** ketika browser bertanya dan aktifkan GPS akurasi tinggi pada HP.
   - Pastikan tampilan sidebar mobile (tombol menu kiri atas), tabel yang dapat digeser ke samping, dan form mudah digunakan dengan sentuhan.

---

## Status Tahap 9
- [x] Proyek final lengkap (Tahap 1–9) & optimasi `manualChunks` Vite selesai
- [x] Panduan instalasi, Supabase, GitHub, Netlify & checklist pengujian tersedia
- [ ] Uji checklist langsung pada aplikasi & deploy Netlify oleh pemilik proyek
