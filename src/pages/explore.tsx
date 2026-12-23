import { Supply } from '../components/Supply'
import { Stats } from '../components/Stats'
import { chain } from '../lib/networks.js'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useState } from 'react'
import { useSession } from '../components/Session'
import { EditionCard, Seal } from '../components/EditionCard'
import { Rarities } from '../components/Rarities'
import {
  totalEditions,
  categoryOrder,
  definitions,
  names,
  themeGuide,
  number,
} from '../lib/collection'
const tabs = ['Collection', 'Rarities', 'Themes', 'Traits', 'Stats']
import { TraitFilter } from '../components/TraitFilter'
export default function Explore() {
  const [trait, pick] = useState('')
  const { data, account } = useSession()
  const { query } = useRouter()
  const [page, setPage] = useState(0)
  const [search, find] = useState('')
  const [category, select] = useState('')
  const [theme, choose] = useState('')
  const [status, filter] = useState('')
  const [sort, order] = useState('Inscribed first')
  const tab = tabs.find((t) => t.toLowerCase() === query.tab) ?? tabs[0]
  const cards = data?.cards ?? []
  const ids = Array.from({ length: totalEditions }, (_, i) => i + 1).filter((id) => {
    const item = cards[id - 1]
    return (
      (!search ||
        (/^#?\d+$/.test(search.trim())
          ? Number(search.replace('#', '')) === id
          : item?.published &&
            [item.line, item.title, item.source]
              .join(' ')
              .toLowerCase()
              .includes(search.trim().toLowerCase()))) &&
      (!trait || item?.traits?.[trait] != null) &&
      (!category || item?.k === Number(category)) &&
      (!theme || item?.topic === theme) &&
      (!status ||
        (status === 'Owned'
          ? item && item.owner === account
          : status === (item ? (item.published ? 'Inscribed' : 'Sealed') : 'Unminted')))
    )
  })
  if (sort === 'Inscribed first')
    ids.sort((a, b) => Number(!!cards[b - 1]?.published) - Number(!!cards[a - 1]?.published))
  if (sort === 'Rank')
    ids.sort((a, b) => (cards[a - 1]?.rank ?? 1001) - (cards[b - 1]?.rank ?? 1001))
  const current = Math.max(0, Math.min(page, Math.ceil(ids.length / 24) - 1))
  return (
    <main>
      <small>PROOF OF SILENCE / 1,000 EDITIONS</small>
      <h1>Explore</h1>
      <div className="tabs">
        {tabs.map((t) => (
          <Link
            key={t}
            className={tab === t ? 'active' : ''}
            href={t === tabs[0] ? '/explore' : '/explore?tab=' + t.toLowerCase()}
          >
            {t}
          </Link>
        ))}
      </div>
      {tab === 'Rarities' ? (
        <Rarities showReferenceNote />
      ) : tab === 'Themes' ? (
        Object.entries(themeGuide).map(([name, [count, note]]) => (
          <div className="entry" key={name}>
            <h3>
              {name} · {count}
            </h3>
            <p>{note}</p>
          </div>
        ))
      ) : tab === 'Traits' ? (
        <>
          <p>
            Category contributes up to 60 points, theme 15, numeric traits 20 and description form
            5. Each category has a core set of traits. The theme can add another. Ratings are
            generated from the text. Uncommon themes, forms and high trait values earn more points
            within a category. Equal scores share a rank. Absolute Silence stands alone at rank #1.
          </p>
          {definitions.map(([name, note]) => (
            <div className="entry" key={name}>
              <h3>{name}</h3>
              <p>{note}</p>
            </div>
          ))}
        </>
      ) : tab === 'Stats' ? (
        <Stats />
      ) : (
        <>
          <Link href="/explore?tab=rarities" className="intro">
            1,000 NFTs across {names.length} categories. Every track lasts 30 seconds.
            <strong>33 Historical · 10 Super Rare · 9 Sacred · 1 Absolute →</strong>
          </Link>
          <div className="filters" onChange={() => setPage(0)}>
            <input
              type="search"
              placeholder="Edition # or text"
              aria-label="Edition"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            <select aria-label="Status" value={status} onChange={(e) => filter(e.target.value)}>
              <option value="">All statuses</option>
              {['Unminted', 'Sealed', 'Inscribed', 'Owned'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select aria-label="Rarity" value={category} onChange={(e) => select(e.target.value)}>
              <option value="">All rarities</option>
              {categoryOrder.map((k) => (
                <option key={k} value={k}>
                  {names[k]}
                </option>
              ))}
            </select>
            <select aria-label="Theme" value={theme} onChange={(e) => choose(e.target.value)}>
              <option value="">All themes</option>
              {Object.keys(themeGuide).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <TraitFilter value={trait} choose={pick} />
            <select aria-label="Sort" value={sort} onChange={(e) => order(e.target.value)}>
              <option>Inscribed first</option>
              <option>Number</option>
              <option>Rank</option>
            </select>
          </div>
          {data ? (
            <>
              <Supply minted={cards.length} />
              {ids.length !== totalEditions && (
                <small>
                  {ids.length} {ids.length === 1 ? 'result' : 'results'}
                </small>
              )}
              <div className="grid">
                {ids.slice(current * 24, current * 24 + 24).map((id) =>
                  cards[id - 1] ? (
                    <EditionCard key={id} item={cards[id - 1]} />
                  ) : (
                    <div key={id} className="piece">
                      <small>{number(id)}</small>
                      <Seal />
                      <small>Unminted</small>
                    </div>
                  ),
                )}
              </div>
              {ids.length > 24 && (
                <div>
                  <button disabled={!current} onClick={() => setPage(current - 1)}>
                    ←
                  </button>{' '}
                  {current + 1} / {Math.ceil(ids.length / 24)}{' '}
                  <button
                    disabled={(current + 1) * 24 >= ids.length}
                    onClick={() => setPage(current + 1)}
                  >
                    →
                  </button>
                </div>
              )}
            </>
          ) : (
            <p>Reading {chain.name}…</p>
          )}
        </>
      )}
    </main>
  )
}
