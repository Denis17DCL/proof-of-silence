import { chain } from '../lib/networks.js'
import { Contract, JsonRpcProvider } from 'ethers'
import { abi, address } from '../lib/contract'
export const rpc = new JsonRpcProvider(
  (chain.id === 1 ? process.env.MAINNET_RPC_URL : process.env.SEPOLIA_RPC_URL) || chain.rpc,
  chain.id,
  { batchMaxCount: 5 },
)
export const nft = new Contract(address, abi, rpc)
export function approved(origin) {
  return [
    'https://proofofsilence.art',
    'https://proof-of-silence.vercel.app',
    ...(process.env.NODE_ENV === 'development' ? ['http://localhost:3000'] : []),
  ].includes(origin)
}
