import { Contract, ContractFactory, ZeroAddress, getAddress, keccak256, formatEther } from 'ethers'

export function deploymentData(artifact, network, treasury, root) {
  const factory = new ContractFactory(artifact.abi, artifact.bytecode)
  return factory
    .getDeployTransaction(
      getAddress(treasury),
      root,
      getAddress(network.vrf),
      getAddress(network.feed),
    )
    .then((tx) => tx.data)
}
export async function assertNetwork(provider, network) {
  if (BigInt(await provider.send('eth_chainId', [])) !== BigInt(network.id))
    throw Error('RPC chain ID mismatch.')
}
export async function preflight(provider, network, release) {
  await assertNetwork(provider, network)
  const { creator, treasury, data } = release
  if (
    getAddress(creator) === ZeroAddress ||
    getAddress(creator) === getAddress(treasury) ||
    getAddress(treasury) === ZeroAddress
  )
    throw Error('Check creator and treasury addresses.')
  if (keccak256(data) !== release.digest || network.id !== release.chainId)
    throw Error('Release mismatch.')
  const feed = new Contract(
    network.feed,
    [
      'function decimals() view returns(uint8)',
      'function latestRoundData() view returns(uint80,int256,uint256,uint256,uint80)',
    ],
    provider,
  )
  const wrapper = new Contract(
    network.vrf,
    ['function estimateRequestPriceNative(uint32,uint32,uint256) view returns(uint256)'],
    provider,
  )
  const [block, fees, balance, decimals, round] = await Promise.all([
    provider.getBlock('latest'),
    provider.getFeeData(),
    provider.getBalance(creator),
    feed.decimals(),
    feed.latestRoundData(),
  ])
  const age = BigInt(block.timestamp) - round[3]
  if (decimals !== 8n || round[1] <= 0n || age < 0n || age >= BigInt(network.maxAge))
    throw Error('Invalid or stale ETH/USD feed.')
  const cap = fees.maxFeePerGas
  if (!cap || fees.maxPriorityFeePerGas == null || fees.maxPriorityFeePerGas > cap)
    throw Error('Invalid gas quote.')
  const tx = { from: creator, data, chainId: network.id, value: 0n }
  const [gas, code, vrfFee] = await Promise.all([
    provider.estimateGas(tx),
    provider.call(tx),
    wrapper.estimateRequestPriceNative(300000, 1, cap),
  ])
  if (code === '0x' || vrfFee <= 0n) throw Error('Deployment simulation failed.')
  const gasLimit = (gas * 115n + 99n) / 100n
  if (gasLimit > block.gasLimit) throw Error('Deployment exceeds block gas limit.')
  return {
    gas,
    balance,
    vrfFee,
    runtime: keccak256(code),
    maximum: gasLimit * cap,
    tx: {
      ...tx,
      gasLimit,
      type: 2,
      maxFeePerGas: cap,
      maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
    },
  }
}
export async function verifyDeployment(provider, network, release, address, runtime) {
  await assertNetwork(provider, network)
  if (keccak256(await provider.getCode(address)) !== runtime)
    throw Error('Runtime bytecode mismatch.')
  const contract = new Contract(
    address,
    [
      'function owner() view returns(address)',
      'function treasury() view returns(address)',
      'function root() view returns(bytes32)',
      'function wrapper() view returns(address)',
      'function feed() view returns(address)',
      'function saleOpen() view returns(bool)',
      'function supply() view returns(uint)',
      'function supportsInterface(bytes4) view returns(bool)',
      'function getTransferValidator() view returns(address)',
      'function getTransferValidationFunction() view returns(bytes4,bool)',
      'function royaltyInfo(uint,uint) view returns(address,uint)',
      'function CALLBACK_GAS_LIMIT() view returns(uint32)',
      'function contractURI() view returns(string)',
      'function inventory() view returns(uint16[10])',
      'function quote(uint) view returns(uint,uint)',
    ],
    provider,
  )
  const expected = {
    owner: release.creator,
    treasury: release.treasury,
    root: release.root,
    wrapper: network.vrf,
    feed: network.feed,
    getTransferValidator: ZeroAddress,
    saleOpen: false,
    supply: 0n,
    CALLBACK_GAS_LIMIT: 300000n,
  }
  await Promise.all(
    Object.entries(expected).map(async ([key, value]) => {
      if (String(await contract[key]()).toLowerCase() !== String(value).toLowerCase())
        throw Error('Unexpected ' + key)
    }),
  )
  const [selector, isView] = await contract.getTransferValidationFunction()
  if (!(await contract.supportsInterface('0xad0d7f6c')) || selector !== '0xcaee23ea' || !isView)
    throw Error('Unexpected creator token interface.')
  const [receiver, royalty] = await contract.royaltyInfo(1, 10000)
  if (getAddress(receiver) !== getAddress(release.treasury) || royalty !== 750n)
    throw Error('Unexpected royalty.')
  if ((await contract.inventory()).join() !== '233,234,200,150,80,10,9,1,50,33')
    throw Error('Inventory mismatch.')
  if (!(await contract.contractURI()).startsWith('data:application/json;base64,'))
    throw Error('Missing metadata.')
  const [price, fee] = await contract.quote(1000000000n)
  if (!price || !fee) throw Error('Invalid live quote.')
}
export async function broadcast(signer, network, release, plan, onSent) {
  if (getAddress(await signer.getAddress()) !== getAddress(release.creator))
    throw Error('Wrong signer.')
  await assertNetwork(signer.provider, network)
  if (plan.balance < plan.maximum)
    throw Error('Insufficient funds. Maximum fee ' + formatEther(plan.maximum) + ' ETH.')
  const tx = await signer.sendTransaction(plan.tx)
  onSent(tx.hash)
  const receipt = await tx.wait(network.id === 1 ? 3 : 1)
  if (!receipt?.contractAddress || receipt.status !== 1) throw Error('No contract receipt.')
  await verifyDeployment(signer.provider, network, release, receipt.contractAddress, plan.runtime)
  return receipt.contractAddress
}
