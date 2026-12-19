# Desain: KantongDigital lebih mudah dipakai

## Context

Aplikasinya lengkap, tapi pemiliknya sendiri bingung harus mulai dari mana. Kebutuhan intinya:
1. Tahu tabungan sekarang berapa.
2. Mencatat pemasukan bulanan.
3. Membuat budget per kategori, lalu mencatat pengeluaran harian (misalnya makan) dan melihat sisanya.

Penyebab bingung yang ditemukan di kode:
- Beranda menampilkan lima angka yang mirip.
- Ada 5 tab, tombol +, dan 4 tombol cepat yang setara.
- Tabungan yang sudah ada tidak bisa diisi tanpa membuat pemasukan palsu.
- Total budget diisi terpisah dari kategorinya.
- Mengetuk kategori membuka form semua budget.

**Keputusan pemilik:** 3 tab + tombol Catat; budget per bulan dengan jatah harian; satu total tabungan dengan target opsional; metode pembayaran, grafik, notifikasi, dan insight tetap ada.

**Hasil yang dituju:** buka aplikasi, langsung terlihat sisa budget; catat makan cukup nominal, kategori, simpan.

taste-skill dibuat untuk website, jadi skrip, deal, dan gate-nya tidak dipakai. Prinsip yang diterapkan: satu tujuan per layar, kata yang jelas, satu gaya kartu dan tombol, tanpa hiasan.

## Desain

### Menu: Beranda, Riwayat, Tabungan, tombol "Catat"
Tab Budget dan Laporan dihapus. Tombol Catat berlabel, bukan hanya ikon +.

### Beranda
```
<  Desember 2026  >               [gear]
Sisa budget bulan ini        [sembunyikan]
Rp2.370.000
dari Rp4.500.000
Masuk Rp8.000.000    Keluar Rp2.130.000

Budget                            [Atur]
Makan                  sisa Rp1.150.000
[########------------]
Hari ini masih bisa Rp67.000
Tagihan                  sisa Rp150.000
[###############-----]

Tabungan saya            Rp12.500.000  >
```
- **Kartu "Mulai dari sini"** tampil sampai semua langkah selesai atau ditutup: isi tabungan sekarang, catat pemasukan bulan ini, buat budget, catat pengeluaran pertama. Kartu ini menjawab "yang mana dulu", juga untuk pengguna lama.
- Bulan tanpa budget: tombol utama "Pakai budget [bulan terakhir]", tombol kedua "Buat baru".
- Jatah harian hanya untuk kategori harian (bawaan: Makan, Transportasi, Kopi), karena tidak masuk akal untuk Tagihan. Bisa diubah di form kategori. Hanya tampil pada bulan berjalan.
- Dihapus dari Beranda: saldo aktual, insight, tombol cepat, transaksi terakhir, lingkaran persen.
- Sembunyikan saldo menutup **semua** nominal di Beranda.

### Detail kategori (baru, dari ketukan baris budget)
Sisa, terpakai, jatah hari ini, daftar pengeluaran bulan itu. Tombol "Catat pengeluaran" (kategori sudah terpilih) dan "Ubah budget" untuk kategori itu saja.

### Catat
```
[ Keluar | Masuk | Tabungan ]
          Rp50.000
(Makan) (Bensin) (Kopi) (Belanja)
(Tagihan) (Rumah) (Hiburan) (Lainnya)
[Hari ini] [Cash] [+ Catatan]
--------------------------------
 keypad
[ Simpan ]
```
- Keypad dan Simpan menempel di bawah, jadi kategori langsung terlihat.
- Tujuh kategori tersering tampil dulu, sisanya lewat "Lainnya".
- Tanggal, metode pembayaran, dan catatan menjadi chip. Metode terakhir diingat.
- Tombol menyebut yang kurang: "Isi nominal", "Pilih kategori", lalu "Simpan".
- Peringatan melebihi budget tetap ada.

### Atur budget
Pemasukan sebulan dan rencana ditabung (opsional), lalu nominal per kategori. **Total dijumlah otomatis** dan menempel di bawah bersama "Belum dibagi Rp…". Tombol "Bagi otomatis" muncul jika pemasukan terisi dan kategori masih kosong. Ada "Tambah kategori".
Budget lama yang totalnya lebih besar dari jumlah kategori tetap tampil apa adanya sampai disimpan ulang; form memberi tahu perubahan totalnya.

### Riwayat
Pilihan **Daftar | Ringkasan** dengan pemilih bulan yang sama.
- Daftar: pencarian, jenis, filter yang sudah ada.
- Ringkasan: masuk, keluar, ditabung, sisa uang; grafik per kategori, harian, dan antarbulan; rata-rata per hari, kategori terbesar, estimasi akhir bulan.
- Grafik mingguan dan preset periode laporan dihapus karena tumpang tindih.

### Tabungan
Satu angka besar, tombol Setor dan Tarik, tautan "Sesuaikan saldo". Target di bawahnya dan opsional. Riwayat menampilkan 10 terakhir dan "Lihat semua" ke tab Riwayat.
**Sesuaikan saldo:** tulis jumlah tabungan sebenarnya; selisihnya dicatat sebagai penyesuaian yang **tidak mengubah uang atau pemasukan bulan ini**. Total tidak boleh lebih kecil dari isi semua target.

### Onboarding dan Pengaturan
- Onboarding menjadi satu halaman: "Mulai" dan "Lihat dengan data contoh". Panduan dilanjutkan oleh kartu di Beranda.
- Kelola kategori pindah ke Pengaturan.

### Tampilan
Warna hijau, font, dan mode gelap tetap. Gradasi, lingkaran hias, dan emoji dihapus. Istilah seragam di semua layar: Masuk, Keluar, Sisa budget, Tabungan.
