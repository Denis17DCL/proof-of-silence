import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listeningKey } from '../src/lib/listening.js'

test('global listening time follows the network and contract across site updates', () => {
  const old = '0x84AC9Db9e1283244791AB0FBB67CC1e97dd53F45'
  const next = '0x' + 'ab'.repeat(20)
  const totals = new Map([['minutes.json', 951911]])
  const read = (chain, address) => totals.get(listeningKey(chain, address)) ?? 0
  assert.equal(read(11155111, old), 951911)
  assert.equal(read(1, old), 0)
  assert.equal(read(11155111, next), 0)
  assert.equal(read(1, next), 0)
  totals.set(listeningKey(1, next), 30000)
  assert.equal(read(1, next.toUpperCase()), 30000)
  assert.equal(read(1, old), 0)
  assert.equal(read(11155111, next), 0)
  assert.equal(read(11155111, old), 951911)
})
