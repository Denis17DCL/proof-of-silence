import { useState } from 'react'
import { useSession } from '../components/Session'
import { names, type Edition } from '../lib/collection'
type Work = Pick<
  Edition,
  'rank' | 'score' | 'topic' | 'format' | 'traits' | 'title' | 'source' | 'line'
> & { ref: string; slot: number; k: number }
async function post(payload: object) {
  const r = await fetch('/api/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!r.ok) throw Error('Private catalog. Sign with the creator wallet.')
  return r.json()
}
export default function Review() {
  const { account } = useSession()
  return <Catalog key={account} />
}
function Catalog() {
  const { session, connect, run, busy } = useSession()
  const [rows, set] = useState<Work[]>([])
  const [notes, save] = useState<Record<number, string>>({})
  const [term, search] = useState('')
  const [page, move] = useState(0)
  const key = 'proof.review.catalogue05'
  const visible = rows.filter((x) =>
    [
      x.ref,
      x.title,
      x.source,
      ...Object.keys(x.traits ?? {}),
      x.line,
      x.topic,
      names[x.k],
      x.format,
      notes[x.slot],
    ]
      .join(' ')
      .toLowerCase()
      .includes(term.toLowerCase()),
  )
  return (
    <main>
      <h1>Private catalog</h1>
      {!rows.length ? (
        <button
          className="cta"
          disabled={busy}
          onClick={() =>
            session
              ? run(async () => {
                  const { message } = await post({ action: 'challenge' })
                  const signature = await session.signer.signMessage(message)
                  set(await post({ signature }))
                  save(JSON.parse(localStorage.getItem(key) ?? '{}'))
                })
              : connect()
          }
        >
          {session ? 'Sign to review' : 'Connect wallet'}
        </button>
      ) : (
        <>
          <div className="filters">
            <input
              type="search"
              placeholder="Search works or notes"
              onChange={(e) => {
                search(e.target.value)
                move(0)
              }}
            />
            <a
              className="link"
              download="silence-review.json"
              href={
                'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(notes))
              }
            >
              Export notes
            </a>
            <button disabled={!page} onClick={() => move(page - 1)}>
              ←
            </button>
            {page + 1} / {Math.max(1, Math.ceil(visible.length / 25))}
            <button disabled={(page + 1) * 25 >= visible.length} onClick={() => move(page + 1)}>
              →
            </button>
          </div>
          {visible.slice(page * 25, page * 25 + 25).map((x) => (
            <div className="entry" key={x.slot}>
              <small>
                {x.ref} · {x.format} · {names[x.k]} · {x.topic} · Rank #{x.rank} · {x.score} points
              </small>
              {x.title && <h3>{x.title}</h3>}
              {x.source && <small>Reference · {x.source}</small>}
              <h3>{x.line || '…'}</h3>
              <p>
                {Object.entries(x.traits ?? {})
                  .map(([label, n]) => label + ' ' + n)
                  .join(' · ')}
              </p>
              <input
                aria-label={'Notes for ' + x.slot}
                placeholder="Notes on this device"
                value={notes[x.slot] ?? ''}
                onChange={(e) => {
                  const next = { ...notes, [x.slot]: e.target.value }
                  save(next)
                  localStorage.setItem(key, JSON.stringify(next))
                }}
              />
            </div>
          ))}
        </>
      )}
    </main>
  )
}
