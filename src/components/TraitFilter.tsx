import { definitions } from '../lib/collection'
export function TraitFilter({ value, choose }: { value: string; choose: (v: string) => void }) {
  return (
    <select aria-label="Trait" value={value} onChange={(e) => choose(e.target.value)}>
      <option value="">All traits</option>
      {definitions.map(([name]) => (
        <option key={name}>{name}</option>
      ))}
    </select>
  )
}
