import { awaitingDeployment } from '../../lib/contract'
import { counts } from '../../lib/collection'
import { archive } from '../../server/vault'
import { nft, rpc, approved } from '../../server/chain'
import { holderProof } from '../../server/holder'
function category(slot) {
  if (!slot) return undefined
  for (const [index, size] of counts.entries()) {
    if (slot <= size) return index
    slot -= size
  }
  throw Error('Invalid slot')
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).end()
  if (awaitingDeployment)
    return req.method === 'GET'
      ? res.json({ cards: [], remaining: counts, creator: null, sale: false })
      : res.status(409).end()
  const origin = req.headers.origin
  if (req.method === 'POST' && (!approved(origin) || req.headers['x-pos-action'] !== 'inscribe'))
    return res.status(403).end()
  try {
    const blockTag = await rpc.getBlockNumber()
    const at = { blockTag }
    const works = archive()
    if ((await nft.root(at)) !== works.root) throw Error('Catalog mismatch')
    if (req.method === 'POST') {
      const data = await holderProof(nft, blockTag, req.body, works, new URL(origin).hostname)
      return data ? res.json(data) : res.status(403).end()
    }
    const [n, inventory, sale, creator] = await Promise.all([
      nft.supply(at),
      nft.inventory(at),
      nft.saleOpen(at),
      nft.creator(at),
    ])
    const rows = (
      await Promise.all(
        Array.from({ length: Math.ceil(Number(n) / 100) }, (_, i) =>
          nft.page(i * 100 + 1, Math.min(i * 100 + 101, Number(n) + 1), at),
        ),
      )
    ).flat()
    const cards = rows.map((v, i) => {
      const slot = Number((v >> 160n) & 65535n)
      const published = !!(v >> 255n)
      const { k, line, title, source, format, topic, score, traits, parts, rank } = published
        ? works.get(slot)
        : { k: category(slot) }
      return {
        id: i + 1,
        assigned: !!slot,
        owner: '0x' + (v & ((1n << 160n) - 1n)).toString(16).padStart(40, '0'),
        published,
        price: Number((v >> 176n) & ((1n << 79n) - 1n)) / 100,
        k,
        line,
        title,
        source,
        format,
        topic,
        score,
        traits,
        parts,
        rank,
      }
    })
    res.json({
      block: blockTag,
      cards,
      remaining: Array.from(inventory, Number),
      sale,
      creator: creator.toLowerCase(),
    })
  } catch {
    res.status(503).json({ error: 'Collection data unavailable. Please retry.' })
  }
}
