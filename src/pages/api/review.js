import { verifyMessage } from 'ethers'
import { randomBytes, createHmac } from 'node:crypto'
import { archive, derive } from '../../server/vault'
import { approved } from '../../server/chain'

const creator = '0xec9009baf888e3920af15e11b2181b2a146b22e0'
export default function review(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  const origin = req.headers.origin
  if (req.method !== 'POST' || !approved(origin)) return res.status(403).end()
  const secret = process.env.POS_WORKS_KEY
  if (!secret) return res.status(503).end()
  const sign = (value) =>
    createHmac('sha256', derive(secret, 'challenge'))
      .update('review:' + value)
      .digest('hex')
  const cookie = (value, age) =>
    res.setHeader(
      'Set-Cookie',
      '__Host-review=' + value + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + age,
    )
  const message = (nonce) =>
    [
      origin,
      'Read the private Proof of Silence catalog.',
      'No transaction or spending permission.',
      nonce,
    ].join('\n')
  if (req.body?.action === 'challenge') {
    const nonce = Date.now() + '.' + randomBytes(24).toString('hex')
    cookie(nonce + '.' + sign(nonce), 300)
    return res.json({ message: message(nonce) })
  }
  try {
    const [time, random, mac] = (req.cookies['__Host-review'] ?? '').split('.')
    const nonce = time + '.' + random
    if (
      mac !== sign(nonce) ||
      Date.now() - Number(time) > 300000 ||
      verifyMessage(message(nonce), req.body.signature).toLowerCase() !== creator
    )
      return res.status(403).end()
    cookie('', 0)
    const works = archive()
    return res.json(
      Array.from({ length: 1000 }, (_, i) => {
        const { ref, title, source, line, k, rank, score, topic, traits, format } = works.get(i + 1)
        return { slot: i + 1, ref, title, source, line, k, rank, score, topic, traits, format }
      }),
    )
  } catch {
    return res.status(403).end()
  }
}
