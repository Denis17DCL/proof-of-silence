import { test } from 'node:test'
import assert from 'node:assert/strict'
import { odds } from '../src/lib/odds.js'
import { dynamicQuote } from '../src/lib/fees.js'
const stock = [233, 234, 200, 150, 80, 10, 9, 1, 50, 33]
test('initial distribution, cap, empty categories and sold out', () => {
  assert.deepEqual(
    odds(stock, 1),
    stock.map((x) => x / 10),
  )
  assert.deepEqual(odds(stock, 100), odds(stock, 500))
  assert.equal(odds(stock, 100)[7] > odds(stock, 1)[7], true)
  assert.equal(odds([1, 0, 0, 0, 0, 0, 0, 0, 0, 0], 100)[0], 100)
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
import { fixture } from './fixture.js'
import { weights, boosted } from '../src/lib/odds.js'
test('offer weights agree with the contract before and after assignment', async (t) => {
  const { c, mint, oracle } = await fixture(t)
  assert.deepEqual(boosted, [3, 4, 5, 6, 7, 8, 9])
  for (const k of boosted) assert.ok(odds(stock, 100)[k] > odds(stock, 1)[k])
  async function check() {
    const left = Array.from(await c.inventory(), Number)
    for (const cents of [100, 150, 500, 2500, 9999, 10000, 20000, 50000]) {
      const [w, sum] = await c.drawWeights(BigInt(cents) * 10n ** 16n)
      const expected = weights(left, cents / 100).map(BigInt)
      assert.deepEqual([...w], expected)
      assert.equal(
        sum,
        expected.reduce((a, b) => a + b),
      )
    }
  }
  await check()
  await (await c.setSale(true)).wait()
  await mint()
  await (await oracle.fulfill(c.target, 1, 1234)).wait()
  await check()
})

test('second $5 mint fits the remaining balance even with a high wallet priority suggestion', async () => {
  let balance = 4821684861848717n
  const provider = {
    send: async (m) => (m === 'eth_getBlockByNumber' ? { baseFeePerGas: 100000000n } : 2000000000n),
    getBalance: async () => balance,
  }
  const c = {
    quote: async (cap) => [150393000000n, cap * 500000n],
    mint: { estimateGas: async () => 280000n },
  }
  const q = await dynamicQuote(provider, c, 5, 'buyer')
  assert.equal(q.opts.maxPriorityFeePerGas, 50000000n)
  assert.equal(q.g, 350000000n)
  const total = q.opts.value + q.gas * q.g
  assert.ok(total < balance)
  await assert.rejects(dynamicQuote(provider, c, 10, 'buyer'), /Insufficient ETH/)
  balance = total - 1n
  await assert.rejects(dynamicQuote(provider, c, 5, 'buyer'), /Insufficient ETH/)
})
