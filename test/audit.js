import test from 'node:test'
import assert from 'node:assert/strict'
import { ZeroAddress, parseEther } from 'ethers'
import { fixture, work, metadata } from './fixture.js'

test('VRF resolves independently, once per request, within its callback budget', async (t) => {
  const { c, oracle, mint } = await fixture(t)
  await (await c.setSale(true)).wait()
  for (let i = 0; i < 4; i++) await mint()
  assert.equal(await oracle.limit(), 300000n)
  let max = 0n
  for (const [id, word] of [
    [4, 990000000],
    [2, 0],
    [3, 0],
  ]) {
    const receipt = await (await oracle.fulfill(c.target, id, word)).wait()
    const gas = receipt.logs.find((log) => log.fragment?.name === 'GasUsed').args.gasUsed
    max = gas > max ? gas : max
    assert.notEqual(await c.assigned(id), 0n)
    assert.equal(await c.assigned(1), 0n)
  }
  assert.ok((await c.assigned(4)) > 917n)
  const [row] = await c.page(4, 5)
  assert.equal(row >> 176n, 150n)
  assert.equal((row >> 160n) & 65535n, await c.assigned(4))
  assert.equal(await c.boost(4), await c.bonus(parseEther('1.5')))
  assert.notEqual(await c.assigned(2), await c.assigned(3))
  assert.ok(max < 200000n)
  console.log('Peak isolated callback with cold slots, including call overhead: ' + max)
  await assert.rejects(oracle.fulfill(c.target, 2, 99))
  await (await oracle.fulfill(c.target, 1, 99)).wait()
  assert.notEqual(await c.assigned(1), 0n)
})

test('owner handover and marketplace royalty metadata follow separate receivers', async (t) => {
  const { c, buyer, users } = await fixture(t)
  const read = async () => metadata(await c.contractURI())
  const initial = await read()
  assert.equal(initial.name, 'Proof of Silence')
  assert.equal(initial.rarity.trait_count, 'exclude')
  const modes = Object.fromEntries(
    initial.rarity.traits.map(({ trait_type, mode }) => [trait_type, mode]),
  )
  assert.equal(modes.Score, 'higher_is_rarer')
  assert.equal(modes.Rank, 'exclude')
  assert.equal(modes.Category, undefined)
  assert.equal(initial.seller_fee_basis_points, 750)
  assert.equal(initial.fee_recipient, users[6].address.toLowerCase())
  assert.match(initial.image, /^data:image\/svg\+xml;base64,/)
  await assert.rejects(buyer.setTreasury(users[1].address))
  await assert.rejects(c.setRoyaltyReceiver(ZeroAddress))
  await assert.rejects(c.renounceOwnership())
  await (await c.transferOwnership(users[1].address)).wait()
  assert.equal(await c.owner(), users[0].address)
  await (await buyer.acceptOwnership()).wait()
  assert.equal(await c.creator(), users[1].address)
  await assert.rejects(c.setSale(true))
  await (await buyer.setRoyaltyReceiver(users[4].address)).wait()
  assert.deepEqual([...(await c.royaltyInfo(1, 10000))], [users[4].address, 750n])
  assert.equal((await read()).fee_recipient, users[4].address.toLowerCase())
  assert.equal(await c.treasury(), users[6].address)
})

test('failed treasury payment and holder refund remain separately recoverable', async (t) => {
  const { c, p, users, buyer, deploy } = await fixture(t)
  const reject = await deploy('RejectingReceiver')
  const amount = 10n ** 15n
  await (await c.setTreasury(reject.target)).wait()
  await (await c.setSale(true)).wait()
  await (await reject.buy(c.target, amount, { value: amount + 1234n })).wait()
  assert.equal(await c.unpaidTreasury(), amount)
  assert.equal(await c.refundCredit(reject.target), 234n)
  await assert.rejects(c.withdrawTreasury())
  await (await c.setTreasury(users[5].address)).wait()
  const before = await p.getBalance(users[5].address)
  await (await buyer.withdrawTreasury()).wait()
  assert.equal(await p.getBalance(users[5].address), before + amount)
  assert.equal(await p.getBalance(c.target), 234n)
  await (await reject.claim(c.target, users[5].address)).wait()
  assert.equal(await p.getBalance(users[5].address), before + amount + 234n)
  assert.equal(await p.getBalance(c.target), 0n)
  await assert.rejects(reject.claim(c.target, users[5].address))
  await assert.rejects(c.withdrawTreasury())
})

test('stale price blocks mint, wrapper rotation preserves in-flight callbacks', async (t) => {
  const { c, oracle, buyer, mint, deploy } = await fixture(t)
  const replacement = await deploy('Mock')
  await (await oracle.setAge(27 * 3600)).wait()
  await (await c.setSale(true)).wait()
  await assert.rejects(c.quote(1), /StalePrice/)
  await assert.rejects(mint())
  await (await oracle.setAge(0)).wait()
  await mint()
  await assert.rejects(c.setOracles(replacement.target, replacement.target))
  await (await c.setSale(false)).wait()
  await assert.rejects(buyer.setOracles(replacement.target, replacement.target))
  await (await replacement.setDecimals(18)).wait()
  await assert.rejects(c.setOracles(replacement.target, replacement.target))
  await (await replacement.setDecimals(8)).wait()
  await (await c.setOracles(replacement.target, replacement.target)).wait()
  await (await c.setSale(true)).wait()
  await mint()
  await (await replacement.fulfill(c.target, 1, 0)).wait()
  assert.equal(await c.assigned(1), 0n)
  assert.equal(await c.assigned(2), 1n)
  await (await oracle.fulfill(c.target, 1, 0)).wait()
  assert.equal(await c.assigned(1), 233n)
})

test('empty body rejected, Absolute Silence can be inscribed with an empty description', async (t) => {
  const lib = work(
    917,
    '"description":"","attributes":[{"trait_type":"Category","value":"Absolute Silence"}]',
  )
  const { c, buyer, oracle, mint } = await fixture(t, lib)
  await (await c.setSale(true)).wait()
  const art = (10n ** 18n + 1499n) / 1500n
  await mint(art)
  await (await oracle.fulfill(c.target, 1, 916000000)).wait()
  assert.equal(await c.assigned(1), 917n)
  const sealed = metadata(await c.tokenURI(1))
  assert.equal(sealed.attributes[0].value, 'Absolute Silence')
  assert.equal(sealed.animation_url, undefined)
  const { body, salt, proof } = lib.get()
  await assert.rejects(buyer.inscribe.staticCall(1, '', salt, proof), /EmptyBody/)
  await (await buyer.inscribe(1, body, salt, proof)).wait()
  assert.equal(await c.published(1), true)
  assert.equal(metadata(await c.tokenURI(1)).description, '')
  assert.doesNotMatch(
    Buffer.from(metadata(await c.tokenURI(1)).image.split(',')[1], 'base64').toString(),
    /ellipse|text/,
  )
  await assert.rejects(buyer.inscribe.staticCall(1, body, salt, proof), /AlreadyInscribed/)
  await assert.rejects(c.page(2, 1), /InvalidPage/)
  assert.equal(await c.bonus(parseEther('100')), 2000000n)
  assert.ok((await c.bonus(parseEther('99'))) < 2000000n)
  await assert.rejects(buyer.mint.staticCall(1n << 160n), /OfferTooLarge/)
})

test('all 1,000 slots are unique and the next mint is rejected', { timeout: 120000 }, async (t) => {
  const { c, oracle, deploy, buyer, p } = await fixture(t)
  const batch = await deploy('RejectingReceiver')
  await (await c.setSale(true)).wait()
  const slots = new Set()
  const gasLimit = (await p.getBlock('latest')).gasLimit > 100000000n ? 60000000 : 12000000
  for (let i = 0; i < 40; i++) {
    const receipt = await (
      await batch.batch(c.target, oracle.target, 25, {
        gasLimit,
        value: 25n * (10n ** 18n + 1000n),
      })
    ).wait()
    for (const log of receipt.logs) {
      if (log.address !== c.target) continue
      const event = c.interface.parseLog(log)
      if (event?.name === 'Assigned') slots.add(Number(event.args.slot))
    }
  }
  assert.equal(slots.size, 1000)
  assert.equal(Math.min(...slots), 1)
  assert.equal(Math.max(...slots), 1000)
  assert.deepEqual([...(await c.inventory())], Array(10).fill(0n))
  await assert.rejects(buyer.mint.staticCall(1), /SoldOut/)
})
