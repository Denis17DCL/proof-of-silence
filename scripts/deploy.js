import { artifacts } from 'hardhat'
import { JsonRpcProvider, Wallet, getAddress, keccak256, formatEther, parseEther } from 'ethers'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { networkFor } from '../src/lib/networks.js'
import { deploymentData, preflight, broadcast, verifyDeployment } from '../src/lib/release.js'
import { verifyWorks } from './verify-works.js'

async function main() {
  const { values: args } = parseArgs({
    options: {
      network: { type: 'string' },
      broadcast: { type: 'boolean' },
      prepare: { type: 'boolean' },
      check: { type: 'string' },
      confirm: { type: 'string' },
    },
  })
  const network = networkFor(args.network)
  if ([args.check, args.broadcast, args.prepare].filter(Boolean).length > 1)
    throw Error('Choose one action.')
  const test = network.id === 11155111
  if (args.prepare && !test) throw Error('Browser deployment is restricted to Sepolia.')
  const prefix = args.network.toUpperCase()
  const env = (key) => process.env[prefix + '_' + key]
  const creator = getAddress(
    env('CREATOR') || (test ? '0xec9009baf888e3920af15e11b2181b2a146b22e0' : ''),
  )
  const treasury = getAddress(
    env('TREASURY') || (test ? '0xF501022BE01Ef2bdF48974d98BaDb1E8C0eF61a5' : ''),
  )
  const root = verifyWorks()
  const artifact = await artifacts.readArtifact('ProofOfSilence')
  const data = await deploymentData(artifact, network, treasury, root)
  const release = { chainId: network.id, creator, treasury, root, data, digest: keccak256(data) }
  const provider = new JsonRpcProvider(env('RPC_URL') || network.rpc, network.id, {
    staticNetwork: true,
    batchMaxCount: 1,
  })
  try {
    const plan = await preflight(provider, network, release)
    console.log({
      network: args.network,
      creator,
      treasury,
      root,
      vrf: network.vrf,
      feed: network.feed,
      digest: release.digest,
      runtime: plan.runtime,
      estimatedGas: String(plan.gas),
      maxETH: formatEther(plan.maximum),
      balanceETH: formatEther(plan.balance),
      vrfAtFeeCapETH: formatEther(plan.vrfFee),
    })
    let address
    if (args.prepare) {
      mkdirSync('releases', { recursive: true })
      writeFileSync('releases/sepolia.json', JSON.stringify({ ...release, runtime: plan.runtime }))
      console.log('Prepared unsigned Sepolia release.')
      return
    }
    if (args.check) {
      address = getAddress(args.check)
      await verifyDeployment(provider, network, release, address, plan.runtime)
    } else if (args.broadcast) {
      if (args.confirm !== args.network + '-' + release.digest)
        throw Error('Confirm the network and digest from the dry run.')
      if (!env('MAX_ETH') || plan.maximum > parseEther(env('MAX_ETH')))
        throw Error('Set an adequate network-specific MAX_ETH budget.')
      if (!env('KEYSTORE') || !env('KEYSTORE_PASSWORD'))
        throw Error('Configure the network-specific encrypted keystore locally.')
      const signer = await Wallet.fromEncryptedJson(
        readFileSync(env('KEYSTORE'), 'utf8'),
        env('KEYSTORE_PASSWORD'),
      )
      address = await broadcast(signer.connect(provider), network, release, plan, (hash) =>
        console.log('Submitted', network.explorer + '/tx/' + hash),
      )
    } else {
      console.log('Dry run only. No transaction sent.')
      return
    }
    console.log(
      'Verified. Sale closed.\nNEXT_PUBLIC_NETWORK=' +
        args.network +
        '\nNEXT_PUBLIC_CONTRACT_ADDRESS=' +
        address,
    )
  } finally {
    provider.destroy()
  }
}
main().catch((error) => {
  console.error(error.shortMessage || error.message.slice(0, 180))
  process.exitCode = 1
})
