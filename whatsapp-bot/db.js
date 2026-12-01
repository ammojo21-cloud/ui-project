import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'

const FILE = './data/db.json'
mkdirSync('./data', { recursive: true })

const db = existsSync(FILE)
  ? JSON.parse(readFileSync(FILE, 'utf8'))
  : { grup: {}, warn: {} }

const simpan = () => writeFileSync(FILE, JSON.stringify(db, null, 2))

export const isAktif = (grup) => db.grup[grup]?.aktif !== false

export function setAktif(grup, aktif) {
  db.grup[grup] = { ...db.grup[grup], aktif }
  simpan()
}

export const getWarn = (grup, user) => db.warn[grup]?.[user] || 0

export function tambahWarn(grup, user) {
  db.warn[grup] ??= {}
  db.warn[grup][user] = getWarn(grup, user) + 1
  simpan()
  return db.warn[grup][user]
}

export function resetWarn(grup, user) {
  if (db.warn[grup]) delete db.warn[grup][user]
  simpan()
}
