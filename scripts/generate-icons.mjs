/**
 * Generates resources/icon.png (512×512) – a tomato-red timer dial – with no
 * image dependencies: pixels are rasterised here and encoded as PNG with zlib.
 *
 *   node scripts/generate-icons.mjs
 *
 * electron-builder derives the Windows .ico / macOS .icns from this PNG.
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const SIZE = 512
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const RED = [229, 72, 77]
const RED_DARK = [196, 48, 54]
const WHITE = [255, 255, 255]
const GREEN = [46, 160, 67]

function shade(x, y) {
  const c = SIZE / 2
  const dx = x - c
  const dy = y - c - 14
  const d = Math.hypot(dx, dy)
  const R = 205
  // Stem / leaves on top
  const leaf = Math.abs(dx) < 70 && y > 40 && y < 86 && Math.abs(dx) * 0.55 + Math.abs(y - 66) < 34
  if (leaf) return [...GREEN, 255]
  if (d > R + 1) return [0, 0, 0, 0]
  const edge = Math.min(1, R + 1 - d) // anti-aliased rim
  // Dial face
  const face = d < 150
  let col = face ? WHITE : y > c + 40 ? RED_DARK : RED
  if (face) {
    // Remaining-time wedge (≈ 2/3 of the dial) in red
    const ang = (Math.atan2(dx, -dy) + 2 * Math.PI) % (2 * Math.PI)
    if (d < 128 && ang < (2 * Math.PI * 2) / 3) col = RED
    if (d < 18) col = RED_DARK
  }
  return [...col, Math.round(255 * edge)]
}

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE)
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0
  for (let x = 0; x < SIZE; x++) {
    const [r, g, b, a] = shade(x + 0.5, y + 0.5)
    const o = y * (SIZE * 4 + 1) + 1 + x * 4
    raw[o] = r
    raw[o + 1] = g
    raw[o + 2] = b
    raw[o + 3] = a
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 6 // RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
])

fs.mkdirSync(path.join(root, 'resources'), { recursive: true })
fs.writeFileSync(path.join(root, 'resources', 'icon.png'), png)
console.log(`wrote resources/icon.png (${png.length} bytes)`)
