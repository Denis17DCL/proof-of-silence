import { test } from 'node:test'
import assert from 'node:assert/strict'
import { artifacts } from 'hardhat'
import { keccak256 } from 'ethers'
import {
  priceDeployment,
  budget,
  creationRequest,
  checkUnused,
  checkCreator,
  predicted,
} from '../src/lib/mainnet-release.js'
import release from '../releases/mainnet.json' with { type: 'json' }
import tested from '../releases/sepolia.json' with { type: 'json' }
import { networks } from '../src/lib/networks.js'
import { deploymentData } from '../src/lib/release.js'

test('mainnet data matches compiler, candidate release, creator and treasury', async () => {
  const artifact = await artifacts.readArtifact('ProofOfSilence')
  const data = await deploymentData(artifact, networks.mainnet, tested.treasury, tested.root)
  assert.equal(keccak256(data), release.digest)
  assert.equal(keccak256(release.data), release.digest)
  assert.equal(release.digest, '0x08b54739336b0413130c26fd2904edba520640a2fb91cabc24a625716f762242')
  assert.equal(release.creator, tested.creator)
  assert.equal(release.runtime, tested.runtime)
  assert.equal(release.treasury, tested.treasury)
  assert.equal(release.root, tested.root)
  assert.equal(predicted, '0x1d318971e68ecB83AC08836808a57D11D87b7141')
})
test('wallet request can only create at nonce sixteen within budget', () => {
  const tx = {
    chainId: 1,
    from: release.creator,
    data: release.data,
    value: 0n,
    gasLimit: 5000000n,
    maxFeePerGas: 600000000n,
    maxPriorityFeePerGas: 10n,
  }
  const plan = { tx, balance: budget, maximum: budget, runtime: release.runtime }
  const request = creationRequest(plan)
  assert.equal(request.nonce, '0x10')
  assert.equal(request.value, '0x0')
  assert.equal(request.to, undefined)
  assert.equal(BigInt(request.gas) * BigInt(request.maxFeePerGas), 3000000000000000n)
  assert.throws(
    () =>
      creationRequest({
        ...plan,
        maximum: budget + tx.gasLimit,
        tx: { ...tx, maxFeePerGas: tx.maxFeePerGas + 1n },
      }),
    /limit/,
  )
  for (const override of [
    { value: 1n },
    { chainId: 11155111 },
    { to: release.treasury },
    { data: '0x' },
  ])
    assert.throws(() => creationRequest({ ...plan, tx: { ...tx, ...override } }))
  assert.throws(() => creationRequest({ ...plan, balance: 0n }))
})
test('wrong account, network and used or pending nonce block wallet requests', async () => {
  await assert.rejects(checkCreator({ send: async () => '0xaa36a7' }), /chain ID/)
  await assert.rejects(
    checkCreator({ send: async (m) => (m === 'eth_accounts' ? [release.treasury] : '0x1') }),
    /creator/,
  )
  for (const flag of ['pending', 'latest', 'code'])
    await assert.rejects(
      checkUnused({
        getCode: async () => (flag === 'code' ? '0xff' : '0x'),
        getTransactionCount: async (_, tag) => release.nonce + Number(tag === flag),
      }),
      /nonce/,
    )
})

test('Mainnet browser quote bounds high wallet tips and rejects unaffordable base fees', () => {
  const plan = { gas: 3996358n, tx: { gasLimit: 4595812n, maxPriorityFeePerGas: 1000000000n } }
  const priced = priceDeployment(plan, 88811960n)
  assert.equal(priced.tx.maxFeePerGas, 227623920n)
  assert.equal(priced.tx.maxPriorityFeePerGas, 50000000n)
  assert.ok(priced.estimate < priced.maximum && priced.maximum < budget)
  const clipped = priceDeployment(plan, 400000000n)
  assert.ok(clipped.maximum <= budget && clipped.tx.maxFeePerGas >= 500000000n)
  assert.throws(() => priceDeployment(plan, 650000000n), /0.003 ETH/)
  assert.throws(() => priceDeployment(plan, null), /Invalid/)
})
