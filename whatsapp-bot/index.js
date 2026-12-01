import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason,
  downloadMediaMessage,
  normalizeMessageContent,
  jidNormalizedUser,
  Browsers,
} from '@whiskeysockets/baileys'
import pino from 'pino'
import qrcode from 'qrcode-terminal'
import config from './config.js'
import { ukurVolume } from './volume.js'
import * as db from './db.js'

const logger = pino({ level: 'silent' })
const cacheGrup = new Map()

async function infoGrup(sock, jid) {
  const c = cacheGrup.get(jid)
  if (c && Date.now() - c.waktu < 60_000) return c.data
  const data = await sock.groupMetadata(jid)
  cacheGrup.set(jid, { data, waktu: Date.now() })
  return data
}

const norm = (j) => (j ? jidNormalizedUser(j) : null)

function cariPeserta(meta, ids) {
  const target = ids.filter(Boolean).map(norm)
  return meta.participants.find((p) =>
    [p.id, p.lid, p.phoneNumber].filter(Boolean).map(norm).some((x) => target.includes(x)),
  )
}

const isAdmin = (meta, ids) => !!cariPeserta(meta, ids)?.admin

function ambilMediaBersuara(m) {
  if (m.audioMessage) return 'audio'
  if (m.videoMessage) return 'video'
  if (m.ptvMessage) return 'video'
  const mime = m.documentMessage?.mimetype || ''
  if (mime.startsWith('audio/') || mime.startsWith('video/')) return 'dokumen'
  return null
}

function teksPesan(m) {
  return m.conversation || m.extendedTextMessage?.text || ''
}

function targetPerintah(m) {
  const ctx = m.extendedTextMessage?.contextInfo
  return ctx?.mentionedJid?.[0] || ctx?.participant || null
}

async function cekAudio(sock, msg, m, meta) {
  const grup = msg.key.remoteJid
  const pengirim = msg.key.participant
  const idPengirim = [pengirim, msg.key.participantAlt]

  if (config.adminKebal && isAdmin(meta, idPengirim)) return

  const buffer = await downloadMediaMessage(
    { ...msg, message: m },
    'buffer',
    {},
    { logger, reuploadRequest: sock.updateMediaMessage },
  )
  const vol = await ukurVolume(buffer)
  if (!vol) return
  console.log(`[cek] ${pengirim} mean=${vol.mean} dB max=${vol.max} dB`)
  if (vol.mean <= config.batasDb) return

  const botAdmin = isAdmin(meta, [sock.user.id, sock.user.lid])
  if (botAdmin) await sock.sendMessage(grup, { delete: msg.key })

  const warn = db.tambahWarn(grup, pengirim)
  const tag = '@' + pengirim.split('@')[0]
  let teks =
    `[ ‼️ ] NX SYSTEM\n` +
    `${tag}, 🚫Terdeteksi Mengirim Sticker Audio Desah/High Volume\n` +
    `Volume: ${vol.mean.toFixed(1)} dB (batas ${config.batasDb} dB)\n` +
    `Warn: ${warn}/${config.maxWarn}`

  if (warn >= config.maxWarn) {
    if (botAdmin) {
      teks += `\n\nWarn sudah ${config.maxWarn}, ${tag} dikeluarkan dari grup.`
      await sock.sendMessage(grup, { text: teks, mentions: [pengirim] })
      await sock.groupParticipantsUpdate(grup, [pengirim], 'remove')
      db.resetWarn(grup, pengirim)
      return
    }
    teks += `\n\nWarn sudah penuh, tapi bot bukan admin jadi tidak bisa kick.`
  }
  if (!botAdmin) teks += `\n\n⚠️ Jadikan bot admin supaya pesan bisa dihapus.`
  await sock.sendMessage(grup, { text: teks, mentions: [pengirim] })
}

async function perintah(sock, msg, m, meta) {
  const grup = msg.key.remoteJid
  const teks = teksPesan(m).trim()
  if (!teks.startsWith(config.prefix)) return
  const [cmd, arg] = teks.slice(config.prefix.length).toLowerCase().split(/\s+/)
  const balas = (text, mentions = []) => sock.sendMessage(grup, { text, mentions }, { quoted: msg })

  if (cmd === 'menu') {
    return balas(
      `*Anti Sticker Desah*\n` +
        `Status: ${db.isAktif(grup) ? 'AKTIF' : 'MATI'} | Batas: ${config.batasDb} dB\n\n` +
        `${config.prefix}antidesah on/off\n` +
        `${config.prefix}cekwarn @user\n` +
        `${config.prefix}resetwarn @user\n\n` +
        `(perintah hanya untuk admin, bisa juga reply pesan user)`,
    )
  }
  if (!['antidesah', 'cekwarn', 'resetwarn'].includes(cmd)) return
  if (!isAdmin(meta, [msg.key.participant, msg.key.participantAlt])) {
    return balas('Perintah ini khusus admin grup.')
  }

  if (cmd === 'antidesah') {
    if (arg !== 'on' && arg !== 'off') return balas(`Pakai: ${config.prefix}antidesah on / off`)
    db.setAktif(grup, arg === 'on')
    return balas(`Anti sticker desah ${arg === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}`)
  }

  const target = targetPerintah(m)
  if (!target) return balas('Tag atau reply pesan user yang dimaksud.')
  const tag = '@' + target.split('@')[0]
  if (cmd === 'cekwarn') {
    return balas(`${tag} punya warn ${db.getWarn(grup, target)}/${config.maxWarn}`, [target])
  }
  db.resetWarn(grup, target)
  return balas(`Warn ${tag} sudah direset.`, [target])
}

async function mulai() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth')
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    browser: Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false,
  })

  sock.ev.on('creds.update', saveCreds)

  if (config.nomorBot && !sock.authState.creds.registered) {
    setTimeout(async () => {
      const kode = await sock.requestPairingCode(config.nomorBot.replace(/\D/g, ''))
      console.log(`\nKODE PAIRING: ${kode}`)
      console.log('Buka WhatsApp > Perangkat tertaut > Tautkan perangkat > Tautkan dengan nomor telepon\n')
    }, 3000)
  }

  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr && !config.nomorBot) {
      console.log('Scan QR ini dari WhatsApp > Perangkat tertaut:')
      qrcode.generate(qr, { small: true })
    }
    if (connection === 'open') console.log('✅ Bot tersambung sebagai', sock.user.id)
    if (connection === 'close') {
      const kode = lastDisconnect?.error?.output?.statusCode
      if (kode === DisconnectReason.loggedOut) {
        console.log('Bot logout. Hapus folder "auth" lalu jalankan ulang untuk login lagi.')
        return
      }
      console.log('Koneksi terputus, menyambung ulang dalam 5 detik...')
      setTimeout(mulai, 5000)
    }
  })

  sock.ev.on('group-participants.update', ({ id }) => cacheGrup.delete(id))

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const msg of messages) {
      const grup = msg.key.remoteJid
      if (!grup?.endsWith('@g.us') || msg.key.fromMe || !msg.message) continue
      const m = normalizeMessageContent(msg.message)
      if (!m) continue
      try {
        const meta = await infoGrup(sock, grup)
        await perintah(sock, msg, m, meta)
        if (db.isAktif(grup) && ambilMediaBersuara(m)) await cekAudio(sock, msg, m, meta)
      } catch (e) {
        console.error('Error:', e.message)
      }
    }
  })
}

mulai()
