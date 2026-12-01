export default {
  // Nomor WA bot (format 62xxx, tanpa + dan spasi). Kosongkan untuk login pakai QR.
  nomorBot: process.env.NOMOR_BOT || '',

  // Audio dengan rata-rata volume di atas batas ini dianggap desah/high volume.
  // Suara bicara normal biasanya sekitar -30 sampai -20 dB.
  batasDb: Number(process.env.BATAS_DB || -16),

  maxWarn: 3,
  prefix: '!',

  // true = admin grup tidak kena deteksi
  adminKebal: true,
}
