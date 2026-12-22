import { minutesKey } from '../../lib/contract'
import { get, put } from '@vercel/blob'
import { approved } from '../../server/chain'
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private,no-store')
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).end()
  const clientKey = req.headers['x-pos-collection'] ?? 'minutes.json'
  if ((req.method === 'POST' || req.headers['x-pos-collection']) && clientKey !== minutesKey)
    return res.status(409).end()
  const delta = Number(req.body)
  if (
    req.method === 'POST' &&
    (!approved(req.headers.origin) || !Number.isInteger(delta) || delta < 1 || delta > 30000)
  )
    return res.status(400).end()
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(503).end()
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const old = await get(minutesKey, { access: 'private', useCache: false })
      const ms = old ? (await new Response(old.stream).json()).ms : 0
      if (req.method === 'GET') return res.json(ms)
      await put(minutesKey, JSON.stringify({ ms: ms + delta }), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: !!old,
        ...(old ? { ifMatch: old.blob.etag } : {}),
      })
      return res.json(ms + delta)
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
  res.status(503).end()
}
