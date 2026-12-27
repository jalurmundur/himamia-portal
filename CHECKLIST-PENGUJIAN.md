# Checklist Pengujian HIMAMIA Portal

Gunakan checklist ini untuk menguji seluruh fitur fungsional, keamanan hak akses (RLS), tampilan mobile, dan deployment Netlify secara langsung.

> **Catatan:** Status di bawah belum dicentang sebelum Anda benar-benar menjalankannya di aplikasi yang terhubung ke Supabase & Netlify.

---

## A. Akun, Autentikasi (NIM & Password) & Hak Akses
- [ ] **Registrasi akun baru (`/daftar`):** Isi Nama Lengkap, NIM, Password, Konfirmasi, Bidang, Jabatan, Periode → pastikan tidak ada kolom email dan status awal otomatis **Menunggu Persetujuan Admin**.
- [ ] **Pembatasan akun belum disetujui:** Dengan akun berstatus `pending`, coba ketik langsung URL `/dashboard` atau `/keuangan` → harus diarahkan ke `/menunggu-verifikasi` dan tidak menampilkan data internal.
- [ ] **Persetujuan & penolakan Admin:** Login sebagai Super Admin → `/admin/verifikasi-akun` → setujui satu akun, tolak satu akun (wajib alasan).
- [ ] **Login, logout & ganti password:** Login NIM + password akun yang disetujui → buka `/profil` → ganti password → logout → login ulang dengan password baru.
- [ ] **Reset password oleh Admin:** (Jika Edge Function `admin-reset-password` sudah di-deploy) reset password pengurus dari `/admin/pengguna` → login dengan password sementara baru.
- [ ] **Uji negatif keamanan:** Login sebagai pengurus biasa (tanpa role Admin) → buka `/admin/verifikasi-akun` atau `/admin/pengguna` → tampil **Akses Ditolak**. Pastikan tidak bisa mengubah role atau mengaktifkan akun sendiri.

## B. Pemisahan Area Publik vs Internal
- [ ] **Website publik tanpa login:** Buka `/`, `/tentang`, `/bidang`, `/program-kerja`, `/prestasi`, `/dokumentasi`, `/pengumuman` tanpa login → pastikan **tidak ada** menu keuangan, absensi, administrasi, audit log, NIM, atau data internal.
- [ ] **Pengunjung tanpa akun tidak bisa membaca keuangan/internal:** Buka langsung URL `/keuangan` atau `/absensi` dalam mode Incognito → harus diarahkan ke `/login`.

## C. Periode, Bidang, Kepanitiaan & Program Kerja
- [ ] **Pergantian periode:** Di `/admin/periode`, buat periode baru (mis. `2027/2028`), aktifkan, lalu arsipkan periode uji tanpa menghapus data periode sebelumnya.
- [ ] **Pengelolaan bidang & ruang internal:** Login sebagai anggota Bidang PDD → buka `/bidang-internal/publikasi-dekorasi-dokumentasi` → tambah & edit catatan internal (nomor revisi naik). Login sebagai anggota bidang lain → pastikan ruang internal PDD **terkunci**.
- [ ] **Kepanitiaan terpisah dari bidang tetap:** Pada `/kegiatan/:id`, buat divisi panitia (mis. Konsumsi, Acara) dan tempatkan pengurus dari bidang berbeda.
- [ ] **Peserta wajib tanpa duplikasi:** Tambahkan peserta wajib dari beberapa kelompok sekaligus → pastikan tidak ada nama ganda.

## D. Absensi GPS, Staf, Izin/Sakit & Audit Log
- [ ] **Absensi di dalam radius:** Buka `/absensi/kegiatan/:id` saat jadwal buka dan berada dalam radius → klik **Periksa Lokasi Saya** → **Absen Hadir** → berhasil tercatat dengan waktu server WIB.
- [ ] **Absensi di luar radius & luar waktu:** Uji saat jarak > radius atau setelah jam tutup → tombol nonaktif dan backend menolak.
- [ ] **Pencegahan absensi ganda:** Coba absen kedua kali pada kegiatan yang sama → ditolak.
- [ ] **Absensi manual oleh staf:** Login sebagai staf yang ditunjuk → verifikasi lokasi staf → catat hadir peserta → metode tercatat `Dicatat Staf Absensi`. Pastikan staf kegiatan A tidak bisa mencatat kegiatan B.
- [ ] **Izin & sakit privat:** Pengurus ajukan izin + lampiran → Koordinator Bidang terkait atau Admin menyetujui → status absensi menjadi `Izin`/`Sakit`. Pastikan bukti lampiran tidak bisa dibuka oleh pengurus bidang lain.
- [ ] **Audit log:** Buka `/admin/audit-log` → cek koreksi absensi, perubahan role, dan transaksi tercatat otomatis dengan `before_data` & `after_data`.

## E. Keuangan & Ekspor Excel
- [ ] **Pemisahan Kas Utama & Kas Kegiatan + Transfer:** Buat Kas Kegiatan → lakukan Transfer Antarkas dari Kas Utama → pastikan total pemasukan organisasi di `/keuangan` tidak terhitung ganda.
- [ ] **Nominal tagihan berbeda & pembayaran sebagian:** Buat tagihan dengan nominal berbeda untuk 2 pengurus → bayar sebagian (`Sebagian`) → lunasi (`Lunas`) → cek saldo otomatis bertambah tanpa hitung ganda.
- [ ] **Transparansi internal & privasi tagihan:** Login sebagai pengurus biasa → bisa lihat ringkasan kas `/keuangan`, tetapi di `/keuangan/tagihan` hanya melihat tagihannya sendiri.
- [ ] **Ekspor Excel:** Login sebagai Bendahara/Admin → `/keuangan/laporan` → unduh `.xlsx` → cek 6 sheet (`Ringkasan`, `Tagihan`, `Pembayaran`, `Pemasukan`, `Pengeluaran`, `Rekap Kegiatan`) dengan format Rupiah dan total `SUM`. Pastikan pengurus biasa ditolak mengakses `/keuangan/laporan`.

## F. Administrasi, Pengumuman, Notifikasi & HIMAMIA Awards
- [ ] **Akses dokumen sekretaris:** Unggah surat/notulensi di `/administrasi` → pengurus biasa ditolak masuk `/administrasi`.
- [ ] **Pengumuman & notifikasi:** Terbitkan pengumuman internal & publik → cek notifikasi lonceng dan halaman `/pengumuman` publik.
- [ ] **Voting & HIMAMIA Awards:** Buka voting → pilih 1 kandidat → coba pilih lagi (harus dicegah 1 suara per kategori) → Pengurus Inti isi nilai → Admin hitung skor 50:50 & publikasikan → cek `/prestasi` publik (tanpa membocorkan pilihan suara individu).

## G. Tampilan Mobile & Deployment Netlify
- [ ] **Tampilan HP Android (Chrome):** Uji semua menu, drawer sidebar, tabel scroll horizontal, dan tombol GPS pada layar 360px–412px.
- [ ] **Deployment Netlify (SPA Refresh):** Buka langsung atau tekan `F5` pada `/dashboard`, `/absensi`, dan `/keuangan` di domain Netlify → pastikan **tidak muncul 404**.
