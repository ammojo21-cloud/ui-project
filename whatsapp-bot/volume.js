import { execFile } from 'node:child_process'
import { writeFile, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

async function cariFfmpeg() {
  try {
    const mod = await import('ffmpeg-static')
    if (mod.default) return mod.default
  } catch {}
  return 'ffmpeg'
}

const ffmpegPath = await cariFfmpeg()

// Mengembalikan { mean, max } dalam dB, atau null kalau file tidak punya suara.
export async function ukurVolume(buffer) {
  const file = join(tmpdir(), `wa-${randomUUID()}`)
  await writeFile(file, buffer)
  try {
    const stderr = await new Promise((resolve, reject) => {
      execFile(
        ffmpegPath,
        ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', 'volumedetect', '-f', 'null', '-'],
        { timeout: 30000, maxBuffer: 10 * 1024 * 1024 },
        (err, _out, errOut) => (errOut ? resolve(errOut) : reject(err)),
      )
    })
    const mean = stderr.match(/mean_volume:\s*(-?[\d.]+|-inf) dB/)
    const max = stderr.match(/max_volume:\s*(-?[\d.]+|-inf) dB/)
    if (!mean || !max) return null
    const angka = (s) => (s === '-inf' ? -Infinity : parseFloat(s))
    return { mean: angka(mean[1]), max: angka(max[1]) }
  } finally {
    unlink(file).catch(() => {})
  }
}
