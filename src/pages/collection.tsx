import { ZeroAddress } from 'ethers'
import { chain } from '../lib/networks.js'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { address } from '../lib/contract'
import { useSession } from '../components/Session'
import { EditionCard } from '../components/EditionCard'
import { TraitFilter } from '../components/TraitFilter'
export default function Collection() {
  const [trait, pick] = useState('')
  const { data, account, session, busy, connect, run } = useSession()
  const [order, set] = useState('Newest')
  const [, update] = useState(0)
  const [validator, setValidator] = useState('')
  useEffect(() => {
    if (!session || !account || account !== data?.creator) return
    const contract = session.contract
    let active = true
    async function check() {
      try {
        const value = await contract.getTransferValidator()
        if (active) setValidator(value)
      } catch {
        if (active) setValidator('')
      }
    }
    check()
    window.addEventListener('focus', check)
    return () => {
      active = false
      window.removeEventListener('focus', check)
    }
  }, [session, account, data?.creator])
  const [credit, refund] = useState(false)
  useEffect(() => {
    const read = () => update(Date.now())
    set(localStorage.getItem('proof.sort') ?? 'Newest')
    window.addEventListener('listened', read)
    return () => window.removeEventListener('listened', read)
  }, [])
  useEffect(() => {
    if (session)
      session.contract
        .refundCredit(account)
        .then((v) => refund(v > 0n))
        .catch(() => refund(false))
  }, [session, account, data])
  const items = data?.cards.filter((x) => x.owner === account) ?? []
  const value = (id: number, key = 'plays:' + address + ':') =>
    typeof window === 'undefined' ? 0 : Number(localStorage.getItem(key + id))
  items.sort(
    (a, b) =>
      ({
        Newest: b.id - a.id,
        Number: a.id - b.id,
        Rarity: (a.rank ?? 1001) - (b.rank ?? 1001),
        Offer: b.price - a.price,
        Plays: value(b.id) - value(a.id),
      })[order] ?? 0,
  )
  return (
    <main>
      <small>{chain.name.toUpperCase()}</small>
      <h1>My Collection</h1>
      {!session ? (
        <button className="cta" onClick={connect} disabled={busy}>
          Connect wallet
        </button>
      ) : (
        <>
          {credit && (
            <button
              className="link"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await (await session.contract.claimRefund(account)).wait()
                })
              }
            >
              Claim refund
            </button>
          )}
          {account === data?.creator && (
            <details>
              <summary>Creator controls</summary>
              <p style={{ overflowWrap: 'anywhere' }}>
                {!validator
                  ? 'Validator status unavailable.'
                  : validator === ZeroAddress
                    ? 'Royalty enforcement is off.'
                    : 'Transfer validator · ' + validator}{' '}
                Check the 7.5% recipient and Enforce earnings in{' '}
                <a href="https://opensea.io/studio">OpenSea Studio</a> before opening sales.
              </p>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await (await session.contract.setSale(!data?.sale)).wait()
                  })
                }
              >
                {data?.sale ? 'Close' : 'Open'} sale
              </button>
            </details>
          )}
          <p>
            {items.length} collected · ${items.reduce((sum, x) => sum + x.price, 0).toFixed(2)} in
            offers ·{' '}
            {(items.reduce((s, x) => s + value(x.id, 'silence.ms.' + address), 0) / 60000).toFixed(
              2,
            )}{' '}
            min on this device
          </p>
          <select
            aria-label="Sort collection"
            value={order}
            onChange={(e) => {
              set(e.target.value)
              localStorage.setItem('proof.sort', e.target.value)
            }}
          >
            {['Newest', 'Number', 'Rarity', 'Offer', 'Plays'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <TraitFilter value={trait} choose={pick} />
          <div className="grid">
            {items
              .filter((item) => !trait || item.traits?.[trait] != null)
              .map((item) => (
                <EditionCard key={item.id} item={item} />
              ))}
          </div>
        </>
      )}
      <Link className="cta" href="/mint">
        Mint your moment of silence
      </Link>
    </main>
  )
}
