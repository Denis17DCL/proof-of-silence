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
