import {
  categoryOrder,
  names,
  counts,
  rarityNotes,
  definitions,
  categoryTraits,
} from '../lib/collection'
export function Rarities({ showReferenceNote = false }: { showReferenceNote?: boolean }) {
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
          {showReferenceNote && names[k] === 'Historical' && (
            <p>We generate all 30 seconds of silence ourselves. No original recordings are used.</p>
          )}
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
