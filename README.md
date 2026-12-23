# Radioku

Aplikasi streaming radio online (React + Vite + TypeScript). Hasil build adalah satu file `index.html` statis, sehingga bisa di-host di penyedia gratis mana pun tanpa server.

## Menjalankan di komputer

Membutuhkan Node.js 22 (atau minimal 20.19).

```bash
npm ci
npm run dev        # mode pengembangan
npm run build      # cek tipe + build ke folder dist/
npm run preview    # uji hasil build secara lokal
```

## Deploy gratis

Ada beberapa pilihan. Semuanya gratis untuk situs seperti ini.

**Netlify** (paling mudah). Buat akun di netlify.com, pilih "Add new site" lalu "Import an existing project", dan hubungkan repo GitHub ini. File `netlify.toml` sudah berisi perintah build dan folder output. Alternatif tanpa Git: jalankan `npm run build` di komputer, lalu seret folder `dist` ke halaman Netlify (Deploy manually).

**Cloudflare Pages.** Di dashboard, pilih Workers & Pages lalu Create, Pages, dan hubungkan repo. Isi Build command `npm run build` dan Build output directory `dist`. Node version: set environment variable `NODE_VERSION` = `22`.

**Vercel.** Import repo di vercel.com. Vercel mendeteksi Vite secara otomatis; output directory `dist`.

**GitHub Pages.** Push repo ke GitHub, lalu di Settings, Pages, pilih Source: GitHub Actions. Workflow di `.github/workflows/deploy-pages.yml` akan men-deploy otomatis pada setiap push ke `main`. Karena `base` sudah `./`, situs boleh berada di subfolder (`username.github.io/radioku/`).

## Pengaturan

Salin `.env.example` menjadi `.env` untuk pengembangan lokal. Di penyedia hosting, pengaturan yang sama diisi lewat menu environment variables.

- `VITE_ADMIN_ENABLED` (default `true`). Jika diisi `false`, tab "Kelola" disembunyikan dari situs publik. Ubah setelah deploy berarti build ulang.

## Catatan penting

- **Panel "Kelola" bersifat lokal.** Perubahan daftar stasiun hanya tersimpan di browser pengunjung tersebut. Untuk daftar yang sama bagi semua pengunjung, ubah `src/stations.ts` lalu deploy ulang.
- **Memperbarui daftar bawaan.** Setiap mengubah `src/stations.ts`, naikkan `CATALOG_VERSION` di `src/config.ts`. Pengunjung lama akan menerima daftar terbaru, dan saluran buatan mereka tetap dipertahankan.
- **Stream dan gambar pihak ketiga.** Saluran bawaan berasal dari server luar. Jika ada yang mati, saluran itu akan menampilkan pesan error. Pastikan hak penggunaan stream dan gambar sampul sebelum dipublikasikan, terutama untuk tujuan komersial.
- **Pengecekan tipe.** `npm run build` menjalankan `tsc --noEmit` sebelum build, sehingga error tipe akan terlihat sebelum deploy.
