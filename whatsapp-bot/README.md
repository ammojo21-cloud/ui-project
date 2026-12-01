# Bot WhatsApp Anti Sticker Audio Desah

Bot ini mengukur seberapa keras suara setiap audio, voice note, video, atau sticker audio yang dikirim ke grup.
Kalau rata-rata volumenya di atas batas (default **-16 dB**):

1. Pesan dihapus (bot harus jadi admin grup)
2. Pengirim dapat warn `1/3`, `2/3`, ...
3. Di warn ke-3, pengirim di-kick dari grup

## Yang dibutuhkan

- **Nomor WhatsApp cadangan** untuk bot (jangan nomor utama, karena bot ini tidak resmi dan nomornya bisa diblokir)
- **Node.js versi 20 atau lebih baru**
- **ffmpeg** (di PC/VPS biasanya sudah ikut otomatis lewat `npm install`)

## Cara menjalankan

### Di HP Android (Termux)

```bash
pkg update && pkg install nodejs git ffmpeg -y
git clone <link-repo-ini>
cd ui-project/whatsapp-bot
npm install
NOMOR_BOT=628xxxxxxxxxx npm start
```

### Di PC / VPS

```bash
cd whatsapp-bot
npm install
NOMOR_BOT=628xxxxxxxxxx npm start
```

Setelah itu muncul **KODE PAIRING** (8 huruf). Di HP yang memakai nomor bot, buka
**WhatsApp > Perangkat tertaut > Tautkan perangkat > Tautkan dengan nomor telepon**, lalu masukkan kode tersebut.

Kalau mau login lewat QR, jalankan `npm start` tanpa `NOMOR_BOT=`, lalu scan QR yang muncul.

Login cukup sekali. Sesi tersimpan di folder `auth/`.

Terakhir, **masukkan nomor bot ke grup dan jadikan admin**.

## Perintah di grup (khusus admin)

| Perintah | Fungsi |
|---|---|
| `!menu` | Lihat status dan daftar perintah |
| `!antidesah on` / `off` | Hidupkan atau matikan deteksi di grup ini |
| `!cekwarn @user` | Cek jumlah warn user |
| `!resetwarn @user` | Hapus warn user |

Bisa juga dengan reply pesan user, tanpa tag.

## Pengaturan

Edit `config.js`:

- `batasDb`: batas volume. Makin kecil angkanya (misal `-20`), makin ketat. Suara bicara normal sekitar -30 sampai -20 dB.
- `maxWarn`: jumlah warn sebelum di-kick
- `adminKebal`: `true` artinya admin grup tidak kena deteksi
