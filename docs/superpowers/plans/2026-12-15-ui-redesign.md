# UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Tampilan fintech premium tanpa mengubah logika/DB.
**Architecture:** Ganti design tokens + primitives di `src/theme` dan `src/components/ui`, tambah komponen (Ring, Sheet, Keypad, TabBar, Gradient hero), lalu susun ulang tiap layar.
**Tech Stack:** Expo SDK 58, expo-font + @expo-google-fonts/plus-jakarta-sans, expo-linear-gradient, expo-haptics, Reanimated, react-native-svg.
**Spec:** docs/superpowers/specs/2026-12-15-ui-redesign-design.md

## Global Constraints
- Semua dependensi harus jalan di Expo Go SDK 58 (`npx expo install`).
- Tidak mengubah `src/domain`, `src/db`, `src/repositories` kecuali menambah setting `hideAmounts`.
- Label UI berbahasa Indonesia; tab: Beranda, Transaksi, Budget, Tabungan, Laporan.

## Review Focus
- Layar kecil (360dp) — hero dan kartu tidak terpotong; nominal panjang mengecil.
- Mode gelap — semua komponen baru membaca token tema.
- Keypad: nominal maksimum aman (≤ 13 digit), backspace di 0.
- Filter sheet: filter aktif terlihat dan bisa dihapus tanpa membuka sheet.
- Font belum termuat — splash ditahan sampai font siap.

### Task 1: Tokens, font, primitives
- [ ] Install deps; load fonts in `src/app/_layout.tsx` (splash held).
- [ ] `src/theme/index.ts`: palette baru, `fonts`, `shadow`.
- [ ] `src/components/ui/index.tsx`: AppText memetakan weight→fontFamily; Card bayangan; PressableScale + haptics; Ring; Sheet; Keypad.
- [ ] Unit test `__tests__/keypad.test.ts` untuk `applyKey(amount, key)`.

### Task 2: Navigasi + Beranda
- [ ] Custom tab bar dengan tombol + di tengah (`src/components/ui/TabBar.tsx`).
- [ ] Home: hero gradasi + sembunyikan saldo + aksi cepat, ring budget, kartu kategori horizontal, insight 2x2, transaksi terakhir.

### Task 3: Transaksi + Form
- [ ] History: search + tombol Filter (Sheet), tab jenis, chip filter aktif, ringkasan.
- [ ] Form: display nominal besar + Keypad, grid kategori, footer Simpan menempel.

### Task 4: Budget, Tabungan, Laporan, Pengaturan, Onboarding
- [ ] Restyle tiap layar dengan primitives baru; grafik batang membulat + highlight; bulan kosong awal dipangkas.

### Task 5: Verifikasi
- [ ] `npx tsc --noEmit`, `npx expo lint`, `npx jest`, `npx expo export`.
- [ ] Emulator: screenshot tiap layar, light & dark.
