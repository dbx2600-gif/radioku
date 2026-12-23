// Pengaturan aplikasi.

// Tampilkan tab "Kelola" (panel admin). Atur VITE_ADMIN_ENABLED=false di
// pengaturan environment penyedia hosting untuk menyembunyikannya di situs publik.
// Catatan: perubahan di panel hanya tersimpan di browser pengunjung tersebut.
export const ADMIN_ENABLED: boolean = import.meta.env.VITE_ADMIN_ENABLED !== 'false'

// Naikkan angka ini setiap kali daftar stasiun bawaan (stations.ts) berubah.
// Pengunjung lama akan menerima daftar bawaan terbaru, sementara saluran
// buatan mereka tetap dipertahankan.
export const CATALOG_VERSION = 1
