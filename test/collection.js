import { test } from 'node:test'
import assert from 'node:assert/strict'
import { network, artifacts } from 'hardhat'
import {
  Wallet,
  BrowserProvider,
  ContractFactory,
  ZeroHash,
  sha256,
  solidityPacked,
  concat,
} from 'ethers'
import { dynamicQuote } from '../src/lib/fees.js'
import { holderProof } from '../src/server/holder.js'
import { requestText } from '../src/lib/message.js'
test('mint, assign, transfer, sign and permanently inscribe a sealed work', async () => {
  const connection = await network.create()
  const p = new BrowserProvider(connection.provider, 11155111, { cacheTimeout: -1 })
  const a = await artifacts.readArtifact('ProofOfSilence')
  const mock = await artifacts.readArtifact('Mock')
  const row = {
    line: 'Test',
    body: '"description":"Test","attributes":[]',
    salt: ZeroHash,
    proof: Array(10).fill(ZeroHash),
  }
  const leaf = sha256(solidityPacked(['uint16', 'bytes32', 'string'], [1, row.salt, row.body]))
  const lib = {
    root: row.proof.reduce((hash, sibling) => sha256(concat([hash, sibling])), leaf),
    get: () => row,
  }
  const wrapper = '0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1'
  for (const addr of [wrapper, '0x694AA1769357215DE4FAC081bf1f309aDC325306'])
    await p.send('hardhat_setCode', [addr, mock.deployedBytecode])
  await p.send('hardhat_setStorageAt', [wrapper, '0x0', '0x' + '0'.repeat(64)])
  const users = await p.listAccounts()
  const holder = Wallet.createRandom()
  const c = await new ContractFactory(a.abi, a.bytecode, users[0]).deploy(
    users[6].address,
    lib.root,
  )
  await c.waitForDeployment()
  assert.equal(await c.root(), lib.root)
  assert.equal(await c.supportsInterface('0x2a55205a'), true)
  assert.deepEqual([...(await c.royaltyInfo(1, 10000))], [users[6].address, 750n])
  assert.equal(await c.sampleAt(1322999), 0n)
  await assert.rejects(c.sampleAt(1323000))
  const buyer = c.connect(users[1])
  await assert.rejects(buyer.mint(10n ** 15n, { value: 10n ** 15n + 1000n }))
  await (await c.setSale(true)).wait()
  await assert.rejects(buyer.mint(1n, { value: 1001n }))
  const q = await dynamicQuote(p, buyer, 5)
  assert.equal(await buyer.bonus(500n * 10n ** 18n), 2000000n)
  await (await buyer.mint(q.art, q.opts)).wait()
  assert.equal(await p.getBalance(c.target), 0n)
  const uri = async () => JSON.parse(Buffer.from((await c.tokenURI(1)).split(',')[1], 'base64'))
  assert.equal((await uri()).description, 'Sealed')
  await p.send('hardhat_impersonateAccount', [wrapper])
  await p.send('hardhat_setBalance', [wrapper, '0x100000000000000000'])
  const hash = await p.send('eth_sendTransaction', [
    {
      from: wrapper,
      to: c.target,
      data: c.interface.encodeFunctionData('rawFulfillRandomWords', [1, [1234]]),
      gas: '0x13d620',
    },
  ])
  assert.equal((await p.getTransactionReceipt(hash)).status, 1)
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
  await assert.rejects(h.inscribe.staticCall(1, body + '!', salt, proof))
  const receipt = await (await h.inscribe(...args)).wait()
  assert.ok(receipt.logs.some((log) => log.fragment?.name === 'Inscribed'))
  assert.equal((await uri()).animation_url.startsWith('data:text/html;base64,'), true)
  const html = Buffer.from((await uri()).animation_url.split(',')[1], 'base64').toString()
  assert.match(html, /sampleRate:44100/)
  assert.doesNotThrow(() => new Function(html.split('<script>')[1].split('</script>')[0]))
  assert.equal(await request(), undefined)
  await assert.rejects(h.inscribe.staticCall(...args))
  assert.equal((await uri()).description, lib.get(Number(await c.assigned(1))).line)
  await assert.rejects(buyer.setSale(false))
  await assert.rejects(buyer.rawFulfillRandomWords(1, [10]))
  assert.equal((await c.inventory())[0], 249n)
  await connection.close()
})
