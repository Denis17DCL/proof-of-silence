import { Supply } from '../components/Supply'
import { MintQuoteError } from '../lib/fees'
import { awaitingDeployment } from '../lib/contract'
import { chain } from '../lib/networks.js'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import { formatEther } from 'ethers'
import { useSession } from '../components/Session'
import { EditionCard } from '../components/EditionCard'
import {
  totalEditions,
  definitions,
  categoryTraits,
  names,
  counts,
  categoryOrder,
} from '../lib/collection'
import { boosted, odds } from '../lib/odds'
import { mint, estimate } from '../lib/wallet'
const combined = (p: number[]) => boosted.reduce((n, k) => n + p[k], 0).toFixed(2)
const rare = (p: number[]) => p[5] + p[6] + p[7]
const eth = (v: bigint) => Number(formatEther(v)).toFixed(8) + ' ETH'
export default function Mint() {
  const router = useRouter()
  const { data, busy, connect, session, run, failure } = useSession()
  const [amount, set] = useState('5')
  const usd = Number(amount)
  const valid =
    usd >= 1 && Number.isSafeInteger(Math.round(usd * 100)) && /^\d+(\.\d{1,2})?$/.test(amount)
  const [quote, show] = useState<Awaited<ReturnType<typeof estimate>>>()
  const [error, warn] = useState('')
  const remaining = data?.remaining ?? counts
  const chances = odds(remaining, usd)
  const soldOut = data && data.cards.length >= totalEditions
  const id = Number(router.query.id)
  useEffect(() => {
    show(undefined)
    warn('')
    if (!session || !valid || !data?.sale || id || busy) return
    let active = true
    const timer = setTimeout(
      () =>
        estimate(session, usd)
          .then((q) => {
            if (active) show(q)
          })
          .catch((e) => {
            if (active)
              warn(
                e instanceof MintQuoteError
                  ? e.message
                  : e?.code === 'INSUFFICIENT_FUNDS'
                    ? 'Insufficient ETH for this offer and network fees.'
                    : 'Quote unavailable. Check your wallet balance and try again.',
              )
          }),
      500,
    )
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [usd, valid, session, id, data?.sale, busy])
  if (id) {
    const item = data?.cards.find((x) => x.id === id)
    return (
      <main className="result">
        {item ? <EditionCard item={item} detail /> : <p>Loading edition…</p>}
        {!session && (
          <button className="link" disabled={busy} onClick={connect}>
            Connect wallet
          </button>
        )}
        <p>
          <Link href="/mint">Mint again</Link> · <Link href="/collection">My Collection</Link>
        </p>
      </main>
    )
  }
  return (
    <main id="mint">
      <div>
        <small>
          {chain.id === 1 ? 'ETHEREUM MAINNET · REAL ETH' : 'ETHEREUM · SEPOLIA TESTNET'}
        </small>
        <h1>How much is your silence worth?</h1>
        {data && <Supply minted={data.cards.length} />}
        <p>Pay what you want in {chain.native}. Minimum $1.</p>
        <details id="mintGuide">
          <summary>How it works · Mint → Inscribe → Play</summary>
          <ol>
            <li>
              <strong>Mint a sealed NFT.</strong> Connect your wallet to {chain.name}. Confirm your
              offer plus the Chainlink fee and network gas in {chain.native}.
            </li>
            <li>
              <strong>Wait for your silence.</strong> Chainlink supplies a random number that
              determines your piece. You can close this page and return to My Collection.
            </li>
            <li>
              <strong>Inscribe when you’re ready.</strong> Keep your NFT sealed, transfer it, or
              choose “Inscribe my silence” to unlock playback. Sign a free message to prove
              ownership, then confirm a second transaction. You pay only gas to record the work
              permanently on {chain.name}.
            </li>
            <li>
              <strong>Press Play.</strong> The player shows the words as your 30 seconds begin.
              Anyone can now listen in Explore.
            </li>
          </ol>
        </details>
        <label>
          ${' '}
          <input
            type="number"
            min="1"
            step=".01"
            aria-label="Amount in USD"
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <div id="presets">
          {[1, 5, 10, 25, 50, 100, 200, 500].map((v) => (
            <button key={v} aria-pressed={usd === v} onClick={() => set(String(v))}>
              ${v}
            </button>
          ))}
        </div>
        {awaitingDeployment && data && !data.sale && (
          <p>Catalogue 05 · Preview only. Minting opens after deployment.</p>
        )}
        <div className="chance">
          <strong>Your offer changes the odds in seven categories</strong>
          <p>Painful, Existential, Art, Historical and the three rarest combined</p>
          <h3>
            {combined(odds(remaining, 1))}% at $1 → {combined(chances)}% at ${usd}
          </h3>
          <p>Chance of Super Rare, Sacred or Absolute Silence</p>
          <h3>
            {rare(odds(remaining, 1)).toFixed(2)}% at $1 → {rare(chances).toFixed(2)}% at ${usd}
          </h3>
          Weights stop changing at $100. No rarity is guaranteed.
        </div>
        {quote && (
          <details>
            <summary>{eth(quote.opts.value + quote.gas * quote.g)} max · Cost breakdown</summary>
            <p>
              Offer · {eth(quote.art)}
              <br />
              Chainlink cap · {eth(quote.fee)}
              <br />
              Gas cap · {eth(quote.gas * quote.g)}
              <br />
              Maximum · {eth(quote.opts.value + quote.gas * quote.g)}
            </p>
            <p>
              Keep the quoted gas price. Increasing it can cause the mint to revert. Unused
              Chainlink fees stay credited to the payer. Your next inscription returns your
              available credit automatically. You can also claim it in My Collection.
              <br />
              Chainlink ETH/USD · ${(Number(quote.p) / 1e8).toFixed(2)}. Inscription gas is paid
              separately.
            </p>
          </details>
        )}
        {error && <p>{error}</p>}
        <button
          className="cta"
          disabled={busy || !valid || !data?.sale || soldOut || failure}
          onClick={() =>
            session
              ? run(async (notify) => {
                  notify('Refreshing quote…')
                  const id = await mint(session, usd, notify)
                  await router.push('/mint?id=' + id)
                })
              : connect()
          }
        >
          {soldOut
            ? 'Sold out'
            : !valid
              ? 'Enter at least $1'
              : data && !data.sale
                ? 'Sale closed'
                : !session
                  ? 'Connect wallet'
                  : 'Mint your moment of silence'}
        </button>
        <details>
          <summary>Having trouble with MetaMask?</summary>
          <p>
            MetaMask’s optional Added protection may reject transactions with variable Chainlink
            fees. Check your transaction status before retrying.
          </p>
        </details>
      </div>
      <div>
        <small>MINT ODDS{!data && ' · INITIAL SUPPLY'}</small>
        {categoryOrder
          .slice()
          .reverse()
          .map((k) => (
            <div key={k}>
              <div className="row">
                {names[k]} Silence<strong>{chances[k].toFixed(2)}%</strong>
              </div>
              <div className="bar">
                <div style={{ width: chances[k] + '%' }} />
              </div>
            </div>
          ))}
        <details>
          <summary>Possible traits by category</summary>
          {categoryOrder.map((k) => (
            <p key={k}>
              <strong>{names[k]}</strong> ·{' '}
              {categoryTraits(k)
                .map((i) => definitions[i][0])
                .join(' · ') || 'No numeric traits'}
            </p>
          ))}
          <Link href="/explore?tab=traits">How ranks work →</Link>
        </details>
        <p>Odds reflect the remaining supply. Pending assignments may change them.</p>
      </div>
    </main>
  )
}
