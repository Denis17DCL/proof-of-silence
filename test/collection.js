import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Wallet, sha256 } from 'ethers'
import { fixture, metadata, work } from './fixture.js'
import { dynamicQuote } from '../src/lib/fees.js'
import { holderProof } from '../src/server/holder.js'
import { requestText } from '../src/lib/message.js'
test('mint, assign, transfer, sign and permanently inscribe a sealed work', async (t) => {
  const { p, c, users, buyer, oracle, lib } = await fixture(t)
  const holder = Wallet.createRandom()
  assert.equal(await c.root(), lib.root)
  assert.equal(await c.supportsInterface('0x2a55205a'), true)
  assert.deepEqual([...(await c.royaltyInfo(1, 10000))], [users[6].address, 750n])
  assert.equal(await c.sampleAt(1322999), 0n)
  await assert.rejects(c.sampleAt(1323000))

  await assert.rejects(buyer.mint(10n ** 15n, { value: 10n ** 15n + 1000n }))
  await (await c.setSale(true)).wait()
  await assert.rejects(buyer.mint(1n, { value: 1001n }))
  const q = await dynamicQuote(p, buyer, 5)
  assert.equal(await buyer.bonus(500n * 10n ** 18n), 2000000n)
  await (await buyer.mint(q.art, { ...q.opts, value: q.opts.value + 99n })).wait()
  assert.equal(await p.getBalance(c.target), 99n)
  const uri = async () => JSON.parse(Buffer.from((await c.tokenURI(1)).split(',')[1], 'base64'))
  assert.equal((await uri()).description, 'Sealed')
  await (await oracle.fulfill(c.target, 1, 1234)).wait()
  assert.deepEqual((await uri()).attributes, [{ trait_type: 'Category', value: 'Awkward Silence' }])
  const time = Date.now(),
    signature = await holder.signMessage(requestText(c.target, 1, time))
  const request = (t = time) => holderProof(c, 'latest', { id: 1, time: t, signature }, lib)
  assert.equal(await request(), undefined)
  await (await buyer.transferFrom(users[1].address, holder.address, 1)).wait()
  assert.equal(await request(time - 300000), undefined)
  const legacyHost = 'proof-of-silence.vercel.app'
  assert.equal(
    await holderProof(c, 'latest', { id: 1, time, signature }, lib, legacyHost),
    undefined,
  )
  const oldSignature = await holder.signMessage(requestText(c.target, 1, time, legacyHost))
  assert.ok(
    await holderProof(c, 'latest', { id: 1, time, signature: oldSignature }, lib, legacyHost),
  )
  const { body, salt, proof } = await request()
  const args = [1, body, salt, proof]
  await assert.rejects(buyer.inscribe.staticCall(...args))
  await assert.rejects(c.inscribe.staticCall(...args))
  await p.send('hardhat_setBalance', [holder.address, '0x100000000000000000'])
  const h = c.connect(holder.connect(p))
  await (await h.approve(users[1].address, 1)).wait()
  await assert.rejects(buyer.inscribe.staticCall(...args), /NotHolder/)
  await assert.rejects(h.inscribe.staticCall(1, body + '!', salt, proof))
  const receipt = await (await h.inscribe(...args)).wait()
  assert.equal(await c.refundCredit(users[1].address), 99n)
  await (await buyer.claimRefund(users[1].address)).wait()
  assert.equal(await c.refundCredit(users[1].address), 0n)
  assert.ok(receipt.logs.some((log) => log.fragment?.name === 'Inscribed'))
  assert.equal((await uri()).animation_url.startsWith('data:text/html;base64,'), true)
  const html = Buffer.from((await uri()).animation_url.split(',')[1], 'base64').toString()
  assert.match(html, /sampleRate:44100/)
  assert.doesNotThrow(() => new Function(html.split('<script>')[1].split('</script>')[0]))
  assert.equal(await request(), undefined)
  await assert.rejects(h.inscribe.staticCall(...args))
  assert.equal((await uri()).description, 'Test')
  await assert.rejects(buyer.setSale(false))
  await assert.rejects(buyer.rawFulfillRandomWords(1, [10]))
  assert.equal((await c.inventory())[0], 232n)
})

test('mint keeps a fixed debit, inscription returns the payer credit and displays the catalogue rank', async (t) => {
  const lib = work(1, '"description":"Test","attributes":[{"trait_type":"Rank","value":918}]')
  const { p, c, buyer, users, oracle } = await fixture(t, lib)
  await (await c.setSale(true)).wait()
  const art = 10n ** 15n
  const payer = users[1].address
  const before = await p.getBalance(payer)
  const mint = await (await buyer.mint(art, { value: art + 1555n })).wait()
  assert.equal(before - (await p.getBalance(payer)), art + 1555n + mint.fee)
  assert.equal(await c.refundCredit(payer), 555n)
  await (await oracle.fulfill(c.target, 1, 1234)).wait()
  const uri = async () => metadata(await c.tokenURI(1))
  const unpack = (x) => Buffer.from(x.split(',')[1], 'base64').toString()
  const sealed = unpack((await uri()).image)
  assert.match(sealed, /SEALED/)
  assert.doesNotMatch(sealed, /RANK/)
  const { body, salt, proof } = lib.get()
  const balance = await p.getBalance(payer)
  const tx = await (await buyer.inscribe(1, body, salt, proof)).wait()
  assert.equal(await p.getBalance(payer), balance + 555n - tx.fee)
  assert.equal(await c.refundCredit(payer), 0n)
  const item = await uri()
  assert.equal(item.name, 'Proof of Silence #1 · Rank #918')
  assert.match(unpack(item.image), /Rank #918/)
  assert.match(unpack(item.image), /Awkward Silence/)
  assert.match(unpack(item.animation_url), /Proof of Silence #1<\/p><button>Play/)
  await assert.rejects(buyer.claimRefund.staticCall(payer), /NothingToClaim/)
})

test('original OpenSea player matches the first release byte for byte with the ranked cover', async (t) => {
  const body =
    '"description":"The silence after you ask the locksmith if he can keep a secret.","attributes":[{"trait_type":"Category","value":"Awkward Silence"},{"trait_type":"Theme","value":"Everyday Life"},{"trait_type":"Description Form","value":"The silence after…"},{"trait_type":"Rank","value":918},{"trait_type":"Score","value":16.84},{"trait_type":"Awkwardness","value":83},{"trait_type":"Unspoken Words","value":1197},{"trait_type":"Emotional Damage","value":75}]'
  const { c, buyer, oracle, lib, mint } = await fixture(t, work(1, body))
  await (await c.setSale(true)).wait()
  await mint()
  await mint()
  await (await oracle.fulfill(c.target, 2, 1234)).wait()
  const { salt, proof } = lib.get()
  await (await buyer.inscribe(2, body, salt, proof)).wait()
  const meta = metadata(await c.tokenURI(2))
  assert.equal(meta.name, 'Proof of Silence #2 · Rank #918')
  assert.match(Buffer.from(meta.image.split(',')[1], 'base64').toString(), /Rank #918/)
  const html = Buffer.from(meta.animation_url.split(',')[1], 'base64')
  // OpenSea's cached HTML for Ethereum 0x33Feb831C8907d8ED5483637b7d68CCE4DFc1be1, token 2.
  assert.equal(sha256(html), '0x174e18e12b3e1927a53c602bda35dcdf8e023d840aec7976ba66cfbd1603fe35')
})
