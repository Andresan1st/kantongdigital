# Redesign UI/UX KantongDigital

## Intent
Tampilan saat ini fungsional tapi terasa polos dan ramai. Tujuan: terasa seperti aplikasi fintech/bank premium. Fitur, perhitungan, dan database tidak berubah.

## Goals
- Hierarki visual jelas: angka penting menonjol, sisanya tenang.
- Home ringkas: hero saldo (gradasi hijau, sembunyikan saldo), 3 aksi cepat, cincin budget + target harian, kartu kategori horizontal (top 6 + "Lihat semua"), insight 2x2, transaksi terakhir.
- Tab bar berlabel Indonesia dengan tombol + di tengah (tidak menutupi konten).
- Transaksi: search + tombol Filter yang membuka bottom sheet; filter aktif sebagai chip; daftar langsung terlihat.
- Form transaksi: nominal besar di atas + keypad angka custom; kategori grid ikon berwarna.
- Font Plus Jakarta Sans, angka tabular; kartu dengan bayangan lembut; spacing konsisten.
- Micro-interaction: haptic saat simpan/pilih, animasi tekan, daftar masuk bertahap.
- Grafik: batang membulat, highlight terpilih, bulan kosong di awal disembunyikan.
- Mode gelap tetap.

## Non-goals
Mengubah logika keuangan, skema DB, atau menambah fitur baru.

## Anti-goals
Lebih ramai dari sebelumnya; perlu development build (semua dependensi harus jalan di Expo Go).

## Approaches
1. **Restyle di atas komponen yang ada + komponen baru (dipilih).** Ganti theme/primitives, susun ulang layar. Dependensi kecil yang ada di Expo Go: expo-font + @expo-google-fonts/plus-jakarta-sans, expo-linear-gradient, expo-haptics.
2. UI kit pihak ketiga (Tamagui/gluestack): konsisten tapi berat, setup lama, dan mengubah semua kode layar.
3. Hanya ganti warna/font: cepat tapi tidak menyelesaikan masalah tata letak.

## Builder's calls
Bottom sheet memakai Modal RN + Reanimated (tanpa library baru). Keypad hanya di form transaksi; form lain tetap TextInput.
