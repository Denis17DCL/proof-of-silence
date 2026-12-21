import { counts } from '../src/lib/catalogue.js'
import { scoreRows, metadataBody } from './scoring.js'
import assert from 'node:assert/strict'
import { sha256, solidityPacked, concat } from 'ethers'
import { archive } from '../src/server/vault.js'

export function verifyWorks() {
  const works = archive()
  const inventory = [...counts]
  const rows = []
  for (let slot = 1; slot <= 1000; slot++) {
    const row = works.get(slot)
    const k = inventory.findIndex((n) => n > 0)
    assert.equal(row.k, k)
    inventory[k]--
    assert.ok(row.body.length > 0)
    if (k === 7) assert.equal(row.line, '')
    assert.equal(JSON.parse('{' + row.body + '}').description, row.line)
    assert.equal(row.proof.length, 10)
    rows.push(row)
    let hash = sha256(solidityPacked(['uint16', 'bytes32', 'string'], [slot, row.salt, row.body]))
    for (const [level, sibling] of row.proof.entries()) {
      hash = sha256(concat(((slot - 1) >> level) & 1 ? [sibling, hash] : [hash, sibling]))
    }
    assert.equal(hash, works.root, 'Invalid proof at slot ' + slot)
  }
  assert.equal(new Set(rows.map((row) => row.line)).size, 1000)
  const checked = scoreRows(rows.map((r) => ({ ...r })))
  assert.equal(new Set(rows.map((r) => r.ref)).size, 1000)
  rows.forEach((r, i) => {
    for (const key of ['traits', 'parts', 'score', 'rank'])
      assert.deepEqual(r[key], checked[i][key])
    assert.equal(r.body, metadataBody(checked[i]))
  })
  rows.sort((a, b) => b.score - a.score)
  let rank = 1
  for (const [index, row] of rows.entries()) {
    if (index && rows[index - 1].score !== row.score) rank = index + 1
    assert.equal(row.rank, rank)
  }
  return works.root
}
if (import.meta.main) console.log('Verified 1,000 works', verifyWorks())
