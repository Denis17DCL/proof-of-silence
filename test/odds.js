import { test } from 'node:test'
import assert from 'node:assert/strict'
import { odds } from '../src/lib/odds.js'
import { dynamicQuote } from '../src/lib/fees.js'
const stock = [250, 250, 200, 150, 80, 10, 9, 1, 50]
test('initial distribution, cap, empty categories and sold out', () => {
  assert.deepEqual(
    odds(stock, 1),
    stock.map((x) => x / 10),
  )
  assert.deepEqual(odds(stock, 100), odds(stock, 500))
  assert.equal(odds(stock, 100)[7] > odds(stock, 1)[7], true)
  assert.equal(odds([1, 0, 0, 0, 0, 0, 0, 0, 0], 100)[0], 100)
  assert.deepEqual(
    odds(
      stock.map(() => 0),
      10,
    ),
    stock.map(() => 0),
  )
})
test('fee estimate rejects gas over the configured cap', async () => {
  const provider = {
    send: async (method) =>
      method === 'eth_getBlockByNumber' ? { baseFeePerGas: '10000000000' } : 1n,
  }
  await assert.rejects(dynamicQuote(provider, {}, 1), /Gas above/)
})
