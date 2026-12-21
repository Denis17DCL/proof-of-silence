import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  counts,
  names,
  definitions,
  traitIndices,
  themeGuide,
  themeCategories,
} from '../src/lib/catalogue.js'

export function traitsFor({ line, k, topic }) {
  return Object.fromEntries(
    traitIndices(k, topic).map((i, index) => {
      const name = definitions[i][0]
      const seed = createHash('sha256')
        .update(JSON.stringify(['pos-05', line, name]))
        .digest()
        .readUInt32BE()
      const min = i === 6 ? 1 : index === 0 ? 75 : i >= 8 ? 45 : 5
      const max = i === 6 ? 9999 : 100
      return [name, min + (seed % (max - min + 1))]
    }),
  )
}

const rarity = (count, pool) => Math.min(1, Math.log10(pool / count) / 2)
const round = (x) => Math.round(x * 100) / 100
export function scoreRows(rows) {
  assert.equal(rows.length, 1000)
  assert.equal(new Set(rows.map((r) => r.line.trim().toLowerCase())).size, 1000)
  for (const [theme, [count]] of Object.entries(themeGuide)) {
    const works = rows.filter((r) => r.topic === theme)
    assert.equal(works.length, count, theme)
    assert.deepEqual([...new Set(works.map((r) => r.k))].sort(), themeCategories[theme])
  }
  for (const [k, count] of counts.entries()) {
    const group = rows.filter((r) => r.k === k)
    assert.equal(group.length, count)
    for (const r of group) r.traits = traitsFor(r)
    for (const r of group) {
      if (k === 7) {
        assert.ok(r.line === '' && !r.topic && !r.format && !r.title && !r.source)
        r.parts = [100, 0, 0, 0]
      } else {
        assert.ok(
          r.line.trim() &&
            themeGuide[r.topic] &&
            ['The silence after…', 'The silence of…', 'Free form'].includes(r.format),
        )
        const tail = Object.entries(r.traits).map(([name, value]) =>
          rarity(group.filter((x) => x.traits[name] >= value).length, count),
        )
        r.parts = [
          20 * Math.log10(1000 / count),
          15 * rarity(group.filter((x) => x.topic === r.topic).length, count),
          (20 * tail.reduce((sum, x) => sum + x, 0)) / tail.length,
          5 * rarity(group.filter((x) => x.format === r.format).length, count),
        ].map(round)
      }
      r.score = round(r.parts.reduce((sum, x) => sum + x, 0))
    }
  }
  for (const r of rows) r.rank = 1 + rows.filter((x) => x.score > r.score).length
  return rows
}
export function metadataBody(r) {
  const values = { Category: names[r.k] + ' Silence' }
  if (r.k !== 7)
    Object.assign(
      values,
      { Theme: r.topic, 'Description Form': r.format, Rank: r.rank, Score: r.score },
      r.traits,
    )
  const attributes = Object.entries(values).map(([trait_type, value]) => ({ trait_type, value }))
  return JSON.stringify({
    description: r.line,
    ...(r.title ? { work_title: r.title } : {}),
    ...(r.source ? { reference: r.source } : {}),
    attributes,
  }).slice(1, -1)
}
