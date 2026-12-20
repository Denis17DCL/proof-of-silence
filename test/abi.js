import test from 'node:test'
import assert from 'node:assert/strict'
import { Interface } from 'ethers'
import { artifacts } from 'hardhat'
import { abi } from '../src/lib/contract.js'

test('web ABI matches the Hardhat artifact', async () => {
  const compiled = new Interface((await artifacts.readArtifact('ProofOfSilence')).abi)
  for (const fragment of new Interface(abi).fragments) {
    const match =
      fragment.type === 'error'
        ? compiled.getError(fragment.format())
        : fragment.type === 'function'
          ? compiled.getFunction(fragment.format())
          : compiled.getEvent(fragment.format())
    assert.equal(match?.format('minimal'), fragment.format('minimal'))
  }
})
