import {
  categoryOrder,
  names,
  counts,
  rarityNotes,
  definitions,
  categoryTraits,
} from '../lib/collection'
export function Rarities() {
  return (
    <div id="homeRarities">
      {categoryOrder.map((k) => (
        <details key={k}>
          <summary>
            <span>{names[k]} Silence</span>
            <span>{counts[k]}</span>
            <span>{counts[k] / 10}%</span>
          </summary>
          <p>{rarityNotes[k]}</p>
          <small>
            {categoryTraits(k).length > 0 && 'Possible traits · '}
            {categoryTraits(k)
              .map((i) => definitions[i][0])
              .join(' · ')}
          </small>
        </details>
      ))}
    </div>
  )
}
