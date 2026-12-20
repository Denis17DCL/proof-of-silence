import { createDecipheriv, createHmac } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import sealed from './sealed-works.json' with { type: 'json' }
export function derive(master, label) {
  if (!/^[a-f0-9]{64}$/.test(master)) throw Error('Missing vault key')
  return createHmac('sha256', Buffer.from(master, 'hex'))
    .update('Proof of Silence/v1/' + label)
    .digest()
}
export function read(label, encoded = sealed[label], master = process.env.POS_WORKS_KEY) {
  const b = Buffer.from(encoded, 'base64')
  const d = createDecipheriv('aes-256-gcm', derive(master, label), b.subarray(0, 12))
  d.setAAD(Buffer.from(label))
  d.setAuthTag(b.subarray(-16))
  const data = Buffer.concat([d.update(b.subarray(12, -16)), d.final()])
  return JSON.parse(gunzipSync(data.subarray(4, 4 + data.readUInt32BE())))
}
export function archive() {
  const prefix = 'release'
  const root = read(prefix)
  return {
    root,
    get(slot) {
      if (!Number.isInteger(slot) || slot < 1 || slot > 1000) throw Error('Invalid slot')
      return read(prefix + '/' + slot)
    },
  }
}
