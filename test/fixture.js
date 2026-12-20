import { network, artifacts } from 'hardhat'
import { BrowserProvider, ContractFactory, ZeroHash, sha256, solidityPacked, concat } from 'ethers'

export function work(slot = 1, body = '"description":"Test","attributes":[]') {
  const row = { body, salt: ZeroHash, proof: Array(10).fill(ZeroHash) }
  const leaf = sha256(solidityPacked(['uint16', 'bytes32', 'string'], [slot, row.salt, row.body]))
  const root = row.proof.reduce(
    (hash, sibling, level) =>
      sha256(concat(((slot - 1) >> level) & 1 ? [sibling, hash] : [hash, sibling])),
    leaf,
  )
  return { root, get: () => row }
}
export const metadata = (uri) => JSON.parse(Buffer.from(uri.split(',')[1], 'base64'))
export async function fixture(t, lib = work()) {
  const connection = await network.create()
  t.after(() => connection.close())
  const p = new BrowserProvider(connection.provider, 31337, { cacheTimeout: -1 })
  const users = await p.listAccounts()
  async function deploy(name, ...args) {
    const artifact = await artifacts.readArtifact(name)
    const instance = await new ContractFactory(artifact.abi, artifact.bytecode, users[0]).deploy(
      ...args,
    )
    await instance.waitForDeployment()
    return instance
  }
  const oracle = await deploy('Mock')
  const c = await deploy('ProofOfSilence', users[6].address, lib.root, oracle.target, oracle.target)
  const buyer = c.connect(users[1])
  const mint = async (art = 10n ** 15n) => (await buyer.mint(art, { value: art + 1000n })).wait()
  return { p, c, users, buyer, oracle, lib, mint, deploy }
}
