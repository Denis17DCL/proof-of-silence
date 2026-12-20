import { Contract, JsonRpcProvider } from 'ethers'
import { abi, address } from '../lib/contract'
export const rpc = new JsonRpcProvider(
  process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com',
  11155111,
  { staticNetwork: true, batchMaxCount: 5 },
)
export const nft = new Contract(address, abi, rpc)
export function approved(origin) {
  return [
    'https://proofofsilence.art',
    'https://proof-of-silence.vercel.app',
    ...(process.env.NODE_ENV === 'development' ? ['http://localhost:3000'] : []),
  ].includes(origin)
}
