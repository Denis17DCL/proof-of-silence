import { artifacts } from 'hardhat'
import { ContractFactory, JsonRpcProvider, Wallet, getAddress } from 'ethers'
import { readFileSync } from 'node:fs'
import { verifyWorks } from './verify-works.js'

const { SEPOLIA_RPC_URL, DEPLOY_KEYSTORE, KEYSTORE_PASSWORD, TREASURY } = process.env
if (!SEPOLIA_RPC_URL || !DEPLOY_KEYSTORE || !KEYSTORE_PASSWORD || !TREASURY)
  throw Error('Missing Sepolia deployment configuration.')
const provider = new JsonRpcProvider(SEPOLIA_RPC_URL)
if ((await provider.getNetwork()).chainId !== 11155111n) throw Error('Expected Sepolia')
const treasury = getAddress(TREASURY)
const root = verifyWorks()
const wallet = await Wallet.fromEncryptedJson(
  readFileSync(DEPLOY_KEYSTORE, 'utf8'),
  KEYSTORE_PASSWORD,
)
const artifact = await artifacts.readArtifact('ProofOfSilence')
const factory = new ContractFactory(artifact.abi, artifact.bytecode, wallet.connect(provider))
const gas = await provider.estimateGas({
  ...(await factory.getDeployTransaction(treasury, root)),
  from: wallet.address,
})
console.log({ creator: wallet.address, treasury, root, gas })
if (process.argv.includes('--broadcast')) {
  const contract = await factory.deploy(treasury, root)
  console.log('Deployment', contract.deploymentTransaction().hash)
  await contract.waitForDeployment()
  console.log('Sale closed. NEXT_PUBLIC_CONTRACT_ADDRESS=' + contract.target)
}
