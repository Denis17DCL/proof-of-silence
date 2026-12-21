import { chain } from '../../lib/networks.js'
import { id, toBeHex } from 'ethers'
import { address, awaitingDeployment } from '../../lib/contract'
import { nft, rpc } from '../../server/chain'

async function inscription(token) {
  const topic = id('Inscribed(uint256)')
  const index = toBeHex(token, 32)
  const url = new URL(chain.indexer + '/api')
  url.search = new URLSearchParams({
    module: 'logs',
    action: 'getLogs',
    fromBlock: '0',
    toBlock: 'latest',
    address,
    topic0: topic,
    topic1: index,
    topic0_1_opr: 'and',
  })
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
  const { result } = await response.json()
  const hash = result?.[0]?.transactionHash
  if (!hash) return null
  const receipt = await rpc.getTransactionReceipt(hash)
  return receipt?.logs.some(
    (e) =>
      e.address.toLowerCase() === address.toLowerCase() &&
      e.topics[0] === topic &&
      e.topics[1] === index,
  )
    ? hash
    : null
}
export default async function handler(req, res) {
  if (awaitingDeployment) return res.status(404).end()
  const token = Number(req.query.id)
  if (!Number.isInteger(token) || token < 1 || token > 1000) return res.status(400).end()
  try {
    if (req.query.tx) {
      const hash = await inscription(token)
      if (hash) res.setHeader('Cache-Control', 'public, s-maxage=86400')
      return res.json({ hash })
    }
    const uri = await nft.tokenURI(token)
    const metadata = Buffer.from(uri.split(',')[1], 'base64').toString()
    if (!JSON.parse(metadata).animation_url) return res.status(404).end()
    res.setHeader('Cache-Control', 'public, s-maxage=86400')
    res.setHeader('Content-Type', 'application/json')
    res.send(metadata)
  } catch (e) {
    res.status(e.code === 'CALL_EXCEPTION' ? 404 : 503).end()
  }
}
