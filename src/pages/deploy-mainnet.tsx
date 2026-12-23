import Head from 'next/head'
import { useRef, useState, useEffect } from 'react'
import { BrowserProvider, formatEther, isHexString } from 'ethers'
import release from '../../releases/mainnet.json'
import { networks, chain } from '../lib/networks'
import { preflight, verifyDeployment } from '../lib/release'
import {
  budget,
  checkCreator,
  checkUnused,
  creationRequest,
  predicted,
  priceDeployment,
  verifyReceipt,
} from '../lib/mainnet-release'

const network = networks.mainnet
const key = 'proof.deploy.mainnet.' + release.digest
type Plan = ReturnType<typeof priceDeployment>
export default function Mainnet() {
  const [plan, review] = useState<Plan>()
  const [message, status] = useState('')
  const [hash, sent] = useState('')
  const [done, verified] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  useEffect(() => {
    try {
      sent(localStorage.getItem(key) || '')
    } catch {}
    const reset = () => review(undefined)
    const wallet = window.ethereum
    wallet?.on?.('accountsChanged', reset)
    wallet?.on?.('chainChanged', reset)
    return () => {
      wallet?.removeListener?.('accountsChanged', reset)
      wallet?.removeListener?.('chainChanged', reset)
    }
  }, [])
  if (
    chain.id === 1 &&
    process.env.NEXT_PUBLIC_CONTRACT_ADDRESS?.toLowerCase() === predicted.toLowerCase()
  )
    return <main>Deployment is disabled on the live collection.</main>
  async function run() {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    status('')
    try {
      const wallet = window.ethereum
      if (!wallet) throw Error('Open this page in MetaMask or a browser with MetaMask installed.')
      const pending = hash || localStorage.getItem(key)
      if (!plan && !pending) {
        await wallet.request({ method: 'eth_requestAccounts' })
        if ((await wallet.request({ method: 'eth_chainId' })) !== '0x1')
          await wallet.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: '0x1' }],
          })
      }
      const p = new BrowserProvider(wallet, 1, { cacheTimeout: -1 })
      if (pending) {
        sent(pending)
        await verifyReceipt(p, pending)
        verified(true)
        status('Three confirmations received. Contract verified against the release. Sale closed.')
        return
      }
      await checkCreator(p)
      if ((await p.getCode(predicted)) !== '0x') {
        await verifyDeployment(p, network, release, predicted, release.runtime)
        verified(true)
        status('Contract already deployed and checked. Sale closed.')
        return
      }
      await checkUnused(p)
      if (!plan) {
        status('Simulating creation on Ethereum Mainnet…')
        const simulation = await preflight(p, network, release)
        const next = priceDeployment(simulation, (await p.getBlock('latest'))?.baseFeePerGas)
        creationRequest(next)
        await checkCreator(p)
        review(next)
        status('Review the addresses and maximum fee before signing.')
        return
      }
      const baseFee = (await p.getBlock('latest'))?.baseFeePerGas
      if (!baseFee || baseFee + plan.tx.maxPriorityFeePerGas > plan.tx.maxFeePerGas)
        throw Error('Gas changed. Check deployment again for a fresh quote.')
      const request = creationRequest(plan)
      if ((await p.getBalance(release.creator)) < plan.maximum)
        throw Error('Balance changed. Check again.')
      await checkCreator(p)
      await checkUnused(p)
      if (localStorage.getItem(key)) throw Error('Existing transaction found. Reload to verify.')
      status('Check the network, zero transfer and maximum fee in MetaMask.')
      const result = await wallet.request({ method: 'eth_sendTransaction', params: [request] })
      if (typeof result !== 'string' || !isHexString(result, 32))
        throw Error('No transaction hash. Check Etherscan before retrying.')
      sent(result)
      review(undefined)
      localStorage.setItem(key, result)
      status('Submitted. Check again after three confirmations.')
    } catch (error) {
      review(undefined)
      const e = error as { code?: number; shortMessage?: string; message?: string }
      status(
        e.code === 4001
          ? 'Wallet request cancelled.'
          : (e.shortMessage || e.message || 'Check MetaMask and Etherscan.').slice(0, 180),
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <main className="proof" style={{ overflowWrap: 'anywhere' }}>
      <Head>
        <title>Proof of Silence · Mainnet deployment</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <small>ETHEREUM MAINNET · REAL ETH · CREATOR ONLY</small>
      <h1>Deploy Proof of Silence</h1>
      <p>V4 · Original player · Catalogue 05 · 1,000 editions · Sale closed at deployment</p>
      <p>
        Creator
        <br />
        <a href={network.explorer + '/address/' + release.creator}>{release.creator}</a>
      </p>
      <p>
        Treasury and 7.5% royalty receiver
        <br />
        {release.treasury}
      </p>
      <p>
        Enforcement starts off. After verification, set 7.5% for the receiver above and enable
        Enforce earnings in <a href="https://opensea.io/studio">OpenSea Studio</a>. Verify the
        settings before opening sales.
      </p>
      <p>
        Expected contract · nonce {release.nonce}
        <br />
        <a href={network.explorer + '/address/' + predicted}>{predicted}</a>
      </p>
      <details>
        <summary>Release details</summary>
        <p>
          Creation data hash
          <br />
          {release.digest}
        </p>
        <p>
          Catalog root
          <br />
          {release.root}
        </p>
        <p>
          Runtime hash
          <br />
          {release.runtime}
        </p>
        <p>
          Chainlink VRF
          <br />
          {network.vrf}
        </p>
        <p>
          ETH/USD
          <br />
          {network.feed}
        </p>
      </details>
      <p>
        Contract creation · 0 ETH transfer. Gas only. Reject any wallet quote above{' '}
        {formatEther(budget)} ETH. Keep the proposed fees and nonce unchanged.
      </p>
      {plan && !hash && (
        <p>
          Balance · {formatEther(plan.balance)} ETH
          <br />
          Estimated gas · {plan.gas.toLocaleString('en-US')}
          <br />
          Estimated fee · {formatEther(plan.estimate)} ETH
          <br />
          <strong>Maximum requested fee · {formatEther(plan.maximum)} ETH</strong>
        </p>
      )}
      {hash && (
        <a className="link" href={network.explorer + '/tx/' + hash}>
          View transaction on Etherscan ↗
        </a>
      )}
      <p role="status">{message}</p>
      {!done && (
        <button disabled={busy} className="cta" onClick={run}>
          {hash ? 'Verify deployment' : plan ? 'Deploy on Mainnet' : 'Check deployment'}
        </button>
      )}
    </main>
  )
}
