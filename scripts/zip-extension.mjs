/**
 * Packs dist-extension/ into focusforge-extension.zip (for sharing, or for the
 * Chrome Web Store). Dependency-free: a minimal ZIP writer using zlib.
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = path.join(root, 'dist-extension')
const out = path.join(root, 'focusforge-extension.zip')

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

const files = []
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else files.push(full)
  }
}
if (!fs.existsSync(src)) throw new Error('Run "npm run build:extension" first.')
walk(src)

const chunks = []
const central = []
let offset = 0
for (const file of files) {
  const name = Buffer.from(path.relative(src, file).split(path.sep).join('/'))
  const data = fs.readFileSync(file)
  const deflated = zlib.deflateRawSync(data, { level: 9 })
  const crc = crc32(data)
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(0, 6)
  local.writeUInt16LE(8, 8) // deflate
  local.writeUInt32LE(0, 10) // time/date
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(deflated.length, 18)
  local.writeUInt32LE(data.length, 22)
  local.writeUInt16LE(name.length, 26)
  local.writeUInt16LE(0, 28)
  chunks.push(local, name, deflated)

  const cd = Buffer.alloc(46)
  cd.writeUInt32LE(0x02014b50, 0)
  cd.writeUInt16LE(20, 4)
  cd.writeUInt16LE(20, 6)
  cd.writeUInt16LE(0, 8)
  cd.writeUInt16LE(8, 10)
  cd.writeUInt32LE(0, 12)
  cd.writeUInt32LE(crc, 16)
  cd.writeUInt32LE(deflated.length, 20)
  cd.writeUInt32LE(data.length, 24)
  cd.writeUInt16LE(name.length, 28)
  cd.writeUInt32LE(offset, 42)
  central.push(cd, name)
  offset += local.length + name.length + deflated.length
}
const cdBuf = Buffer.concat(central)
const end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50, 0)
end.writeUInt16LE(files.length, 8)
end.writeUInt16LE(files.length, 10)
end.writeUInt32LE(cdBuf.length, 12)
end.writeUInt32LE(offset, 16)
fs.writeFileSync(out, Buffer.concat([...chunks, cdBuf, end]))
console.log(`wrote ${path.relative(root, out)} (${files.length} files)`)
