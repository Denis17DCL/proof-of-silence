import assert from 'node:assert/strict'
import { test } from 'node:test'
import { artifacts } from 'hardhat'
import { keccak256 } from 'ethers'
import { fixture } from './fixture.js'
import { networks, networkFor } from '../src/lib/networks.js'
import {
  assertNetwork,
  broadcast,
  deploymentData,
  preflight,
  verifyDeployment,
} from '../src/lib/release.js'
import release from '../releases/sepolia.json' with { type: 'json' }

test('unsigned Sepolia release matches freshly compiled constructor, network and digest', async () => {
  const artifact = await artifacts.readArtifact('ProofOfSilence')
  const data = await deploymentData(artifact, networks.sepolia, release.treasury, release.root)
  assert.equal(keccak256(data), release.digest)
  assert.equal(keccak256(release.data), release.digest)
  assert.equal(release.chainId, networks.sepolia.id)
  assert.throws(() => networkFor('unknown'))
  assert.throws(() => networkFor(undefined))
})
test('same release pipeline estimates, deploys and verifies on an isolated network', async (t) => {
  const { p, users, oracle, lib } = await fixture(t)
  const local = { ...networks.sepolia, id: 31337, vrf: oracle.target, feed: oracle.target }
  const artifact = await artifacts.readArtifact('ProofOfSilence')
  const treasury = users[6].address
  const data = await deploymentData(artifact, local, treasury, lib.root)
  const params = {
    creator: users[0].address,
    chainId: local.id,
    data,
    root: lib.root,
    treasury,
    digest: keccak256(data),
  }
  await assert.rejects(assertNetwork(p, networks.mainnet), /mismatch/)
  await assert.rejects(preflight(p, local, { ...params, data: '0x00' }), /mismatch/)
  const plan = await preflight(p, local, params)
  await assert.rejects(
    broadcast(users[1], local, params, plan, () => {}),
    /signer/,
  )
  let tx
  const address = await broadcast(users[0], local, params, plan, (hash) => {
    tx = hash
  })
  assert.equal((await p.getTransactionReceipt(tx)).contractAddress, address)
  await assert.rejects(verifyDeployment(p, local, params, address, '0x00'), /bytecode/)
})

test(
  'exact Sepolia creation data through inscription with the private catalog',
  {
    skip: !process.env.POS_WORKS_KEY,
  },
  async (t) => {
    const { archive } = await import('../src/server/vault.js')
    const { dynamicQuote } = await import('../src/lib/fees.js')
    const { holderProof } = await import('../src/server/holder.js')
    const { requestText } = await import('../src/lib/message.js')
    const { metadata } = await import('./fixture.js')
    const lib = archive()
    assert.equal(lib.root, release.root)
    const { p, users, oracle, c } = await fixture(t, lib)
    const local = { ...networks.sepolia, id: 31337 }
    const mock = await p.getCode(oracle.target)
    for (const address of [local.feed, local.vrf]) {
      await p.send('hardhat_setCode', [address, mock])
      await (await oracle.attach(address).setDecimals(8)).wait()
    }
    const params = { ...release, creator: users[0].address, chainId: local.id }
    const plan = await preflight(p, local, params)
    assert.equal(plan.runtime, release.runtime)
    const address = await broadcast(users[0], local, params, plan, () => {})
    const nft = c.attach(address)
    await (await nft.setSale(true)).wait()
    const buyer = nft.connect(users[1])
    const q = await dynamicQuote(p, buyer, 100)
    await (await buyer.mint(q.art, q.opts)).wait()
    assert.equal(metadata(await nft.tokenURI(1)).description, 'Sealed')
    await (await oracle.attach(local.vrf).fulfill(address, 1, 1234)).wait()
    const time = Date.now()
    const signature = await users[1].signMessage(requestText(address, 1, time))
    const { body, salt, proof } = await holderProof(nft, 'latest', { id: 1, time, signature }, lib)
    await (await buyer.inscribe(1, body, salt, proof)).wait()
    const data = metadata(await nft.tokenURI(1))
    assert.ok(data.description === JSON.parse('{' + body + '}').description)
    assert.ok(data.animation_url.startsWith('data:text/html;base64,'))
  },
)
test(
  'historical inscription retains the title, reference, score and every numeric trait',
  { skip: !process.env.POS_WORKS_KEY },
  async (t) => {
    const { archive } = await import('../src/server/vault.js')
    const { metadata } = await import('./fixture.js')
    const lib = archive()
    const { buyer, c, oracle, mint } = await fixture(t, lib)
    const slot = Array.from({ length: 33 }, (_, i) => 968 + i).sort(
      (a, b) => lib.get(b).body.length - lib.get(a).body.length,
    )[0]
    const row = lib.get(slot)
    assert.ok(row.title && row.source)
    await (await c.setSale(true)).wait()
    await mint((10n ** 18n + 1499n) / 1500n)
    await (await oracle.fulfill(c.target, 1, (slot - 1) * 1000000)).wait()
    const read = async () => metadata(await c.tokenURI(1))
    assert.equal((await read()).description, 'Sealed')
    await (await buyer.inscribe(1, row.body, row.salt, row.proof)).wait()
    const meta = await read()
    assert.equal(meta.work_title, row.title)
    assert.equal(meta.reference, row.source)
    assert.equal(meta.description, row.line)
    assert.deepEqual(Object.fromEntries(meta.attributes.map((x) => [x.trait_type, x.value])), {
      Category: 'Historical Silence',
      Theme: row.topic,
      'Description Form': row.format,
      Rank: row.rank,
      Score: row.score,
      ...row.traits,
    })
  },
)
