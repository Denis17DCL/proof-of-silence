import { verifyMessage } from 'ethers'
import { requestText } from '../lib/message.js'
export async function holderProof(c, blockTag, input, archive, host) {
  const { id, time, signature } = input || {}
  if (
    !Number.isInteger(id) ||
    id < 1 ||
    id > 1000 ||
    !Number.isSafeInteger(time) ||
    Math.abs(Date.now() - time) > 120000
  )
    return
  const [row] = await c.page(id, id + 1, { blockTag })
  const slot = Number((row >> 160n) & 65535n)
  if (!slot || row >> 255n) return
  try {
    const signer = verifyMessage(requestText(c.target, id, time, host), signature)
    if (BigInt(signer) !== (row & ((1n << 160n) - 1n))) return
  } catch {
    return
  }
  const { body, salt, proof } = archive.get(slot)
  return { body, salt, proof }
}
