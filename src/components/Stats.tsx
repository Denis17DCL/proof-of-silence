import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from './Session'
import { address } from '../lib/contract'
import { number, definitions } from '../lib/collection'

export function Stats() {
  const { data, minutes, failure } = useSession()
  const cards = data?.cards
  const [top, setTop] = useState<{ id: number; plays: number }>()
  useEffect(() => {
    function read() {
      let best
      for (const card of cards ?? []) {
        if (!card.published) continue
        const plays = Number(localStorage.getItem('plays:' + address + ':' + card.id))
        if (plays > (best?.plays ?? 0)) best = { id: card.id, plays }
      }
      setTop(best)
    }
    read()
    window.addEventListener('storage', read)
    return () => window.removeEventListener('storage', read)
  }, [cards])
  if (!cards) return failure ? null : <p>Loading collection stats…</p>
  const inscribed = cards.filter((c) => c.published).length
  const metrics = [
    ['Minted', cards.length.toLocaleString('en-US') + ' / 1,000'],
    ['Inscribed', inscribed],
    ['Still sealed', cards.length - inscribed],
    ['Unique holders', new Set(cards.map((c) => c.owner)).size],
    ['Total silence', minutes === '—' ? minutes : minutes + ' min'],
    [
      'Average price of nothing',
      cards.length
        ? '$' + (cards.reduce((sum, c) => sum + c.price, 0) / cards.length).toFixed(2)
        : '—',
    ],
  ] as const
  return (
    <section aria-label="Collection stats">
      <dl className="metrics">
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        <div>
          <dt>Most listened silence on this device</dt>
          <dd>
            {top ? (
              <Link href={'/proof/' + top.id}>
                {number(top.id)} · {top.plays} {top.plays === 1 ? 'play' : 'plays'} ↗
              </Link>
            ) : (
              '—'
            )}
          </dd>
        </div>
      </dl>
      <p>
        Holders are unique wallets. Total silence includes previews across the site. Average mint
        price excludes fees.
      </p>
      <details>
        <summary>Traits in inscribed works</summary>
        {definitions.map(([name]) => (
          <div className="row" key={name}>
            {name}
            <strong>
              {cards.filter((card) => card.published && card.traits?.[name] != null).length}
            </strong>
          </div>
        ))}
      </details>
    </section>
  )
}
