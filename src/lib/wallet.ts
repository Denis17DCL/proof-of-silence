import { chain, chainHex } from './networks.js'
import {
  BrowserProvider,
  Contract,
  type Eip1193Provider,
  type ContractTransactionResponse,
} from 'ethers'
import { abi, address } from './contract'
import { requestText } from './message'
import { dynamicQuote } from './fees'
declare global {
  interface Window {
    ethereum?: Eip1193Provider & {
      on?: (event: string, callback: () => void) => void
      removeListener?: (event: string, callback: () => void) => void
    }
  }
}
export async function wallet() {
  const injected = window.ethereum
  if (!injected) throw Error('Open in an Ethereum wallet browser or install a wallet extension.')
  await injected.request({ method: 'eth_requestAccounts' })
  if ((await injected.request({ method: 'eth_chainId' })) !== chainHex)
    await injected.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: chainHex }],
    })
  const provider = new BrowserProvider(injected, chain.id)
  const signer = await provider.getSigner()
  return { provider, signer, contract: new Contract(address, abi, signer) }
}
export type Session = Awaited<ReturnType<typeof wallet>>
export const estimate = (s: Session, usd: number) =>
  dynamicQuote(s.provider, s.contract, usd, s.signer.address)
export async function mint(s: Session, usd: number, notify: (message: string) => void) {
  const { art, opts } = await estimate(s, usd)
  notify('Confirm the mint without increasing the gas price. Chainlink fees depend on it.')
  const tx: ContractTransactionResponse = await s.contract.mint(art, opts)
  notify('Confirming mint on ' + chain.name + '…')
  const receipt = await tx.wait().catch((error) => {
    if (error?.receipt?.status === 0)
      throw Error('Mint reverted. Check the receipt on Etherscan. ' + tx.hash)
    throw Error('Mint status unknown. Check this transaction before retrying. ' + tx.hash)
  })
  for (const event of receipt?.logs ?? []) {
    if (event.address.toLowerCase() !== address.toLowerCase()) continue
    const parsed = s.contract.interface.parseLog(event)
    if (parsed?.name === 'Requested') return Number(parsed.args.id)
  }
  throw Error('Check My Collection for the confirmed edition.')
}
export async function inscribe(
  { signer, contract }: Session,
  id: number,
  notify: (message: string) => void,
) {
  notify('Confirm ownership with a free signature.')
  const time = Date.now()
  const signature = await signer.signMessage(requestText(address, id, time, location.hostname))
  const response = await fetch('/api/editions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-pos-action': 'inscribe' },
    body: JSON.stringify({ id, time, signature }),
  })
  if (!response.ok)
    throw Error(
      response.status === 403
        ? 'Check your account and refresh the collection before signing again.'
        : 'Inscription data unavailable. Try again shortly.',
    )
  const { body, salt, proof } = await response.json()
  const args = [id, body, salt, proof]
  const gas = await contract.inscribe.estimateGas(...args)
  notify('Confirm the inscription gas in your wallet.')
  const tx = await contract.inscribe(...args, { gasLimit: (gas * 13n) / 10n, type: 2 })
  notify('Confirming inscription…')
  await tx.wait()
}
