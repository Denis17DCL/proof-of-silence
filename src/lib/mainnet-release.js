import { getAddress, getCreateAddress, keccak256, parseEther, toQuantity } from 'ethers'
import release from '../../releases/mainnet.json' with { type: 'json' }
import { networks } from './networks.js'
import { assertNetwork, verifyDeployment } from './release.js'

export const budget = parseEther('0.003')
export const predicted = getCreateAddress({ from: release.creator, nonce: release.nonce })

export async function checkCreator(provider) {
  await assertNetwork(provider, networks.mainnet)
  const [account] = await provider.send('eth_accounts', [])
  if (!account || getAddress(account) !== release.creator)
    throw Error('Select the creator account in MetaMask.')
}

export async function checkUnused(provider) {
  const [latest, pending, code] = await Promise.all([
    provider.getTransactionCount(release.creator, 'latest'),
    provider.getTransactionCount(release.creator, 'pending'),
    provider.getCode(predicted),
  ])
  if (latest !== release.nonce || pending !== release.nonce || code !== '0x')
    throw Error(
      'Creator nonce differs from the release or is pending. Check Etherscan before continuing.',
    )
}

export function priceDeployment(plan, baseFee) {
  if (baseFee == null || baseFee <= 0n || plan.tx.gasLimit <= 0n)
    throw Error('Invalid Mainnet quote.')
  const tip = plan.tx.maxPriorityFeePerGas
  const priority = tip < 10000000n ? 10000000n : tip > 50000000n ? 50000000n : tip
  const affordable = budget / plan.tx.gasLimit
  const target = 2n * baseFee + priority
  const cap = target < affordable ? target : affordable
  if (cap < baseFee + (baseFee + 7n) / 8n + priority)
    throw Error('Network gas is too high for the 0.003 ETH limit. Check again later.')
  return {
    ...plan,
    maximum: plan.tx.gasLimit * cap,
    estimate: plan.gas * (baseFee + priority),
    tx: { ...plan.tx, maxFeePerGas: cap, maxPriorityFeePerGas: priority },
  }
}

export function creationRequest(plan) {
  const { tx } = plan
  const maximum = tx.gasLimit * tx.maxFeePerGas
  if (
    plan.runtime !== release.runtime ||
    keccak256(tx.data) !== release.digest ||
    tx.chainId !== 1 ||
    tx.from !== release.creator ||
    tx.value !== 0n ||
    tx.to != null
  )
    throw Error('Unexpected deployment data.')
  if (maximum !== plan.maximum || maximum <= 0n || maximum > budget)
    throw Error('Maximum fee exceeds the 0.003 ETH limit. Check again later.')
  if (plan.balance < maximum) throw Error('Insufficient ETH for the maximum fee.')
  return {
    from: release.creator,
    chainId: '0x1',
    type: '0x2',
    nonce: toQuantity(release.nonce),
    value: '0x0',
    data: release.data,
    gas: toQuantity(tx.gasLimit),
    maxFeePerGas: toQuantity(tx.maxFeePerGas),
    maxPriorityFeePerGas: toQuantity(tx.maxPriorityFeePerGas),
  }
}

export async function verifyReceipt(provider, hash) {
  await assertNetwork(provider, networks.mainnet)
  const receipt = await provider.getTransactionReceipt(hash)
  if (!receipt || (await receipt.confirmations()) < 3)
    throw Error('Waiting for three confirmations. Check again shortly.')
  if (
    receipt.status !== 1 ||
    receipt.contractAddress !== predicted ||
    receipt.from !== release.creator
  )
    throw Error('Unexpected deployment receipt. Check Etherscan.')
  const tx = await provider.getTransaction(hash)
  if (
    !tx ||
    tx.chainId !== 1n ||
    tx.to !== null ||
    tx.value !== 0n ||
    keccak256(tx.data) !== release.digest
  )
    throw Error('Transaction differs from this release.')
  await verifyDeployment(provider, networks.mainnet, release, predicted, release.runtime)
}
