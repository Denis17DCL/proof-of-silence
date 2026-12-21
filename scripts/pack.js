import { createCipheriv, randomBytes, randomInt } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { sha256, solidityPacked, concat, hexlify } from 'ethers'
import { names } from '../src/lib/catalogue.js'
import { derive } from '../src/server/vault.js'
import { scoreRows, metadataBody } from './scoring.js'

const input = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const rows = input.map(({ ref, cat, line, topic, format, title, source }) => ({
  ref,
  k: names.findIndex((name) => cat === name + ' Silence'),
  line,
  topic,
  format,
  title: title || undefined,
  source: source || undefined,
}))
scoreRows(rows)
const sealed = {}
function store(label, item) {
  const gz = gzipSync(JSON.stringify(item))
  const padded = randomBytes(label === 'release' ? 128 : 2048)
  if (gz.length + 4 > padded.length) throw Error('Increase fixed envelope size')
  padded.writeUInt32BE(gz.length)
  gz.copy(padded, 4)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', derive(process.env.POS_WORKS_KEY, label), iv)
  cipher.setAAD(Buffer.from(label))
  sealed[label] = Buffer.concat([
    iv,
    cipher.update(padded),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString('base64')
}
for (let i = rows.length - 1; i > 0; i--) {
  const j = randomInt(i + 1)
  ;[rows[i], rows[j]] = [rows[j], rows[i]]
}
rows.sort((a, b) => a.k - b.k)
const levels = [
  Array.from({ length: 1024 }, (_, i) => {
    const r = rows[i]
    if (!r) return hexlify(randomBytes(32))
    r.body = metadataBody(r)
    r.salt = hexlify(randomBytes(32))
    return sha256(solidityPacked(['uint16', 'bytes32', 'string'], [i + 1, r.salt, r.body]))
  }),
]
while (levels.at(-1).length > 1) {
  const layer = levels.at(-1)
  levels.push(
    Array.from({ length: layer.length / 2 }, (_, i) =>
      sha256(concat([layer[2 * i], layer[2 * i + 1]])),
    ),
  )
}
rows.forEach((r, i) =>
  store('release/' + (i + 1), {
    ...r,
    proof: levels.slice(0, -1).map((layer, j) => layer[(i >> j) ^ 1]),
  }),
)
store('release', levels.at(-1)[0])
writeFileSync(process.argv[3], JSON.stringify(sealed), { flag: 'wx', mode: 0o600 })
console.log('Prepared 1,000 encrypted works', levels.at(-1)[0])
