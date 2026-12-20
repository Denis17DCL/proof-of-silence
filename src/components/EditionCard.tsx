import Link from 'next/link'
import { useEffect, useState } from 'react'
import { type Edition, number } from '../lib/collection'
import { inscribe } from '../lib/wallet'
import { Player } from './Player'
import { useSession } from './Session'
export function Waiting() {
  const [left, set] = useState(60)
  useEffect(() => {
    const start = Date.now()
    const timer = setInterval(() => set(60 - Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <>
      <h3>Please remain silent…</h3>
      <p>Chainlink is choosing your nothing.</p>
      <strong>{left > 0 ? 'About ' + left + 's left' : 'Still waiting for Chainlink…'}</strong>
      <p>You can come back to My Collection at any time.</p>
    </>
  )
}
export function EditionCard({ item, detail = false }: { item: Edition; detail?: boolean }) {
  const { session, account, busy, run } = useSession()
  const mine = account === item.owner
  return (
    <div className="piece">
      <small>
        {number(item.id)} · {mine ? 'Owned' : item.owner.slice(0, 8)} ·{' '}
        {item.published ? 'Inscribed' : 'Sealed'}
      </small>
      {item.published && item.k != null ? (
        <>
          <Player id={item.id} line={item.line ?? ''} k={item.k} />
          {item.topic && (
            <details>
              <summary>
                {item.topic} · Rank #{item.rank}
              </summary>
              <p>
                {item.score} points · {item.format}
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
            <h3>Ready to inscribe</h3>
            <p>Sign a free ownership check, then confirm the gas to store the work on Sepolia.</p>
            <button
              className="cta"
              disabled={busy}
              onClick={() => run((notify) => inscribe(session, item.id, notify))}
            >
              Inscribe my silence
            </button>
          </>
        ) : (
          <Waiting />
        )
      ) : (
        <>
          <div className="seal">◇</div>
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
