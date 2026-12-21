import { useState } from 'react'
import { formatEther, getAddress } from 'ethers'
import { useSession } from '../components/Session'
import { broadcast, preflight, verifyDeployment } from '../lib/release'
import { chain } from '../lib/networks'
import release from '../../releases/sepolia.json'
import deployed from '../../releases/deployed-sepolia.json'
const key = 'proof.deploy.' + release.digest
type Plan = Awaited<ReturnType<typeof preflight>>
export default function Deploy() {
  const { session, connect, account, run, busy } = useSession()
  const [plan, set] = useState<Plan>()
  const [hash, sent] = useState('')
  const [contract, verified] = useState('')
  if (chain.id !== 11155111) return <main>Browser deployment is disabled on this network.</main>
  if (release.digest === deployed.digest)
    return (
      <main className="proof" style={{ overflowWrap: 'anywhere' }}>
        <small>SEPOLIA TESTNET</small>
        <h1>Already deployed</h1>
        <p>
          <a href={chain.explorer + '/address/' + deployed.address}>{deployed.address}</a>
        </p>
        <p>
          <a href={chain.explorer + '/tx/' + deployed.transaction}>View deployment ↗</a>
        </p>
        <a href="/collection">My Collection</a>
      </main>
    )
  const allowed = account === release.creator.toLowerCase()
  async function check() {
    if (!session || !allowed) return
    await run(async (notify) => {
      const { provider } = session
      const pending = hash || localStorage.getItem(key)
      if (pending) {
        sent(pending)
        const receipt = await provider.getTransactionReceipt(pending)
        if (!receipt) throw Error('Transaction pending. Check the explorer before retrying.')
        if (!receipt.status) {
          localStorage.removeItem(key)
          sent('')
          set(undefined)
          throw Error('Deployment reverted. Review the transaction before trying again.')
        }
        if (!receipt.contractAddress || getAddress(receipt.from) !== release.creator)
          throw Error('Unexpected transaction.')
        await verifyDeployment(provider, chain, release, receipt.contractAddress, release.runtime)
        verified(receipt.contractAddress)
        return
      }
      if (!plan) {
        notify('Checking Sepolia and estimating gas…')
        const next = await preflight(provider, chain, release)
        if (next.runtime !== release.runtime)
          throw Error('The simulated code does not match this release.')
        if (next.balance < next.maximum) throw Error('Insufficient Sepolia ETH.')
        set(next)
        return
      }
      notify('Review the contract deployment in your wallet.')
      const address = await broadcast(session.signer, chain, release, plan, (tx: string) => {
        sent(tx)
        localStorage.setItem(key, tx)
        notify('Submitted. Waiting for confirmation…')
      })
      verified(address)
    })
  }
  return (
    <main className="proof" style={{ overflowWrap: 'anywhere' }}>
      <small>SEPOLIA TESTNET · CATALOGUE 05 · 10 CATEGORIES · CREATOR ONLY</small>
      <h1>Deploy Proof of Silence</h1>
      <p>One contract deployment. No ETH transfer. The sale stays closed.</p>
      <p>
        Owner
        <br />
        <strong>{release.creator}</strong>
      </p>
      <p>
        Treasury and 7.5% royalty receiver
        <br />
        {release.treasury}
      </p>
      <details>
        <summary>Release details</summary>
        <p>
          Deployment hash
          <br />
          {release.digest}
        </p>
        <p>
          Catalog root
          <br />
          {release.root}
        </p>
        <p>
          Chainlink VRF
          <br />
          {chain.vrf}
        </p>
        <p>
          ETH/USD
          <br />
          {chain.feed}
        </p>
      </details>
      {plan && (
        <p>
          Estimated gas · {plan.gas.toLocaleString('en-US')}
          <br />
          Maximum fee · {formatEther(plan.maximum)} Sepolia ETH
        </p>
      )}
      {hash && (
        <p>
          <a href={chain.explorer + '/tx/' + hash}>View deployment ↗</a>
        </p>
      )}
      {contract ? (
        <p>
          ✓ Verified on Sepolia
          <br />
          <a href={chain.explorer + '/address/' + contract}>{contract}</a>
        </p>
      ) : !session ? (
        <button className="cta" disabled={busy} onClick={connect}>
          Connect wallet
        </button>
      ) : !allowed ? (
        <p>Switch to the owner account.</p>
      ) : (
        <button className="cta" disabled={busy} onClick={check}>
          {hash ? 'Check deployment' : plan ? 'Deploy on Sepolia' : 'Check deployment'}
        </button>
      )}
    </main>
  )
}
