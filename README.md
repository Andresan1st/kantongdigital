# KantongDigital

Pencatat keuangan pribadi dan budget bulanan (React Native + Expo SDK 58). Offline, tanpa akun; semua data ada di SQLite perangkat.

## Menjalankan

```bash
npm install
npx expo start
```

Pindai QR dengan **Expo Go** (versi yang mendukung SDK 58), atau tekan `a` untuk emulator Android / `i` untuk simulator iOS (macOS).

Catatan notifikasi di Expo Go (diuji di emulator Android):
- Izin diminta per proyek. Jika belum muncul, buka Pengaturan (ikon gear) lalu **Izinkan notifikasi**.
- Pembuatan channel Android ditolak Expo Go dan muncul sebagai peringatan `Notification channel not created`. Alert tetap terkirim lewat channel bawaan. Untuk channel sendiri, coba development build: `npx expo run:android`.
- Peringatan soal push notification bisa diabaikan; aplikasi ini hanya memakai notifikasi lokal.
- Tombol gear mengambang milik Expo Go bisa menutupi ikon Pengaturan; geser tombol itu.

```bash
npm test            # unit test + test database (butuh Node 22.13+ untuk node:sqlite)
npm run typecheck
npx expo lint
```

## Struktur folder

```
src/
  app/            layar (Expo Router): (tabs)/ (Beranda, Riwayat, Tabungan), transaction/, budget/, category/, categories, savings/, settings, onboarding
  components/     ui/ (komponen dasar), domain/ (baris transaksi, form, ringkasan bulan), charts/ (SVG)
  domain/         perhitungan murni: budget, insight, alert, laporan, validasi
  db/             migrasi, kategori default, data contoh
  repositories/   query SQLite
  services/       ringkasan bulanan, notifikasi
  store/          Zustand
  hooks/ theme/ utils/
__tests__/
```

## Aturan perhitungan

- Saldo dan pemakaian budget tidak disimpan; selalu dihitung dari transaksi.
- Pengeluaran = transaksi `expense` saja. Setor/tarik tabungan bukan pengeluaran.
- Sisa uang bulan ini = pemasukan − pengeluaran − (setor − tarik). Angka ini berbeda dari sisa budget.
- Total budget = jumlah budget semua kategori.
- Jatah harian kategori = (budget − terpakai sebelum hari ini) ÷ sisa hari, hanya untuk kategori bertanda harian (`is_daily`).
- Target harian total, untuk peringatan = (total budget − pengeluaran sebelum hari ini) ÷ sisa hari (termasuk hari ini).
- Tanggal memakai Asia/Jakarta (UTC+7).
- Budget bulan lalu bisa disalin, tetapi sisanya tidak dibawa.
- Tabungan yang sudah ada diisi lewat **Isi saldo awal** atau **Sesuaikan saldo**. Selisihnya disimpan sebagai setor/tarik bertanda `is_adjustment`: mengubah tabungan, tidak mengubah uang bulanan.

## Mengubah database

Jangan mengedit migrasi yang sudah dirilis. Tambahkan fungsi baru di akhir `MIGRATIONS` pada `src/db/migrations.ts`; versi dilacak dengan `PRAGMA user_version`, sehingga data pengguna tetap ada setelah update.
