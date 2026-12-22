import { chain } from '../lib/networks.js'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { address } from '../lib/contract'
import { type Edition, names, number } from '../lib/collection'
import { inscribe } from '../lib/wallet'
import { Player } from './Player'
import { useSession } from './Session'
export function Seal({ minted = false }: { minted?: boolean }) {
  return (
    <div className={minted ? 'seal sealed' : 'seal'} aria-hidden="true">
      <svg
        width="20"
        height="24"
        viewBox="0 0 20 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      >
        <rect x="2" y="10" width="16" height="12" rx="2.5" />
        <path d="M5 10V7a5 5 0 0 1 10 0v3M10 15v3" />
      </svg>
    </div>
  )
}
const chainlinkEstimateSeconds = 120

function Waiting({ id }: { id: number }) {
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    const key = 'pos.wait.' + address.toLowerCase() + '.' + id
    const now = Date.now()
    let start = now
    try {
      const saved = Number(localStorage.getItem(key))
      if (saved > 0 && saved <= now) start = saved
      else localStorage.setItem(key, String(now))
    } catch {}
    const tick = () => setLeft(chainlinkEstimateSeconds - Math.floor((Date.now() - start) / 1000))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [id])
  const seconds = Math.abs(left ?? chainlinkEstimateSeconds)
  const pad = (n: number) => String(n).padStart(2, '0')
  const overtime = left !== null && left < 0
  return (
    <div className="wait">
      <h1>Please remain silent…</h1>
      <time role="timer" aria-describedby="wait-label">
        {overtime ? '+' : ''}
        {pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}
      </time>
      <small id="wait-label">
        {overtime ? 'Beyond the estimate · still waiting' : 'Estimated time remaining'}
      </small>
      <p>Chainlink is choosing your nothing…</p>
    </div>
  )
}
export function EditionCard({ item, detail = false }: { item: Edition; detail?: boolean }) {
  const { session, account, busy, run } = useSession()
  const mine = account === item.owner
  const category = item.k == null ? null : <p>{names[item.k]} Silence</p>
  return (
    <div className="piece">
      <small>
        {number(item.id)} · {mine ? 'Owned' : item.owner.slice(0, 8)}
        {item.published ? ' · Inscribed' : detail && mine ? ' · Sealed' : null}
      </small>
      {item.published && item.k != null ? (
        <>
          {item.title && category}
          <Player title={item.title} id={item.id} line={item.line ?? ''} k={item.k} />
          {item.source && <p>Reference · {item.source}</p>}
          {item.rank && (
            <details>
              <summary>
                {item.topic || 'Absolute Silence'} · Rank #{item.rank}
              </summary>
              <p>
                {item.score} points {item.format && ' · ' + item.format}
              </p>
              {item.parts?.map((value, i) => (
                <div className="row" key={i}>
                  {['Category', 'Theme', 'Traits', 'Form'][i]}
                  <strong>{value}</strong>
                </div>
              ))}
            </details>
          )}
          <div className="traits">
            {Object.entries(item.traits ?? {}).map(([name, value]) => (
              <span key={name}>
                {name}{' '}
                <strong>
                  {value}
                  {name === 'Unspoken Words' ? '' : '%'}
                </strong>
              </span>
            ))}
          </div>
          <Link className="link" href={'/proof/' + item.id}>
            View proof ↗
          </Link>
        </>
      ) : detail && mine && session ? (
        item.assigned ? (
          <>
            <Seal minted />
            {category}
            <h3>Ready to inscribe</h3>
            <p>
              Sign a free ownership check, then confirm the gas to store the work on {chain.name}.
            </p>
            <button
              className="cta"
              disabled={busy}
              onClick={() => run((notify) => inscribe(session, item.id, notify))}
            >
              Inscribe my silence
            </button>
          </>
        ) : (
          <Waiting key={item.id} id={item.id} />
        )
      ) : (
        <>
          <Seal minted />
          <small className="sealed-label">Sealed</small>
          {category}
          {mine && (
            <Link className="link" href={'/mint?id=' + item.id}>
              {item.assigned ? 'Inscribe →' : 'Waiting for Chainlink →'}
            </Link>
          )}
        </>
      )}
    </div>
  )
}
