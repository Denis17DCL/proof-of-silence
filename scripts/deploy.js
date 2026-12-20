import { artifacts } from 'hardhat'
import { Contract, ContractFactory, JsonRpcProvider, Wallet, getAddress } from 'ethers'
import { readFileSync } from 'node:fs'
import { verifyWorks } from './verify-works.js'

const { SEPOLIA_RPC_URL, DEPLOY_KEYSTORE, KEYSTORE_PASSWORD, TREASURY } = process.env
if (!SEPOLIA_RPC_URL || !DEPLOY_KEYSTORE || !KEYSTORE_PASSWORD || !TREASURY)
  throw Error('Missing Sepolia deployment configuration.')
const provider = new JsonRpcProvider(SEPOLIA_RPC_URL)
if ((await provider.getNetwork()).chainId !== 11155111n) throw Error('Expected Sepolia')
const treasury = getAddress(TREASURY)
const vrf = getAddress('0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1')
const feed = getAddress('0x694AA1769357215DE4FAC081bf1f309aDC325306')
const root = verifyWorks()
const args = [treasury, root, vrf, feed]
const oracle = new Contract(
  vrf,
  ['function estimateRequestPriceNative(uint32,uint32,uint) view returns(uint)'],
  provider,
)
const quote = await oracle.estimateRequestPriceNative(300000, 1, 1000000000n)
if (quote <= 0n) throw Error('Invalid Chainlink quote')
const wallet = await Wallet.fromEncryptedJson(
  readFileSync(DEPLOY_KEYSTORE, 'utf8'),
  KEYSTORE_PASSWORD,
)
if (treasury === wallet.address) throw Error('Choose a separate treasury.')
const artifact = await artifacts.readArtifact('ProofOfSilence')
const factory = new ContractFactory(artifact.abi, artifact.bytecode, wallet.connect(provider))
const gas = await provider.estimateGas({
  ...(await factory.getDeployTransaction(...args)),
  from: wallet.address,
})
console.log({ creator: wallet.address, treasury, root, vrf, feed, gas, quote })
if (process.argv.includes('--broadcast')) {
  const contract = await factory.deploy(...args)
  console.log('Deployment', contract.deploymentTransaction().hash)
  await contract.waitForDeployment()
  console.log('Sale closed. NEXT_PUBLIC_CONTRACT_ADDRESS=' + contract.target)
}
