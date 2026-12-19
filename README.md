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
  app/            layar (Expo Router): (tabs)/, transaction/, budget/, category/, savings/, settings, onboarding
  components/     ui/ (komponen dasar), domain/ (baris transaksi, form), charts/ (SVG)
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
- Sisa uang bulan ini = pemasukan − pengeluaran − (setor − tarik). Saldo aktual memakai rumus yang sama untuk semua periode, dan berbeda dari sisa budget.
- Target harian = (total budget − pengeluaran sebelum hari ini) ÷ sisa hari (termasuk hari ini).
- Tanggal memakai Asia/Jakarta (UTC+7).
- Budget bulan lalu bisa disalin, tetapi sisanya tidak dibawa.
- Jika sudah punya uang sebelum memakai aplikasi, catat sebagai pemasukan "Pemasukan Lain" (misalnya "Saldo awal").

## Mengubah database

Jangan mengedit migrasi yang sudah dirilis. Tambahkan fungsi baru di akhir `MIGRATIONS` pada `src/db/migrations.ts`; versi dilacak dengan `PRAGMA user_version`, sehingga data pengguna tetap ada setelah update.
