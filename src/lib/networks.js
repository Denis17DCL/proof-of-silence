export const networks = {
  sepolia: {
    id: 11155111,
    name: 'Ethereum Sepolia',
    native: 'test ETH',
    explorer: 'https://sepolia.etherscan.io',
    indexer: 'https://eth-sepolia.blockscout.com',
    rpc: 'https://ethereum-sepolia-rpc.publicnode.com',
    vrf: '0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1',
    feed: '0x694AA1769357215DE4FAC081bf1f309aDC325306',
    maxAge: 26 * 3600,
  },
  mainnet: {
    id: 1,
    name: 'Ethereum Mainnet',
    native: 'ETH',
    explorer: 'https://etherscan.io',
    indexer: 'https://eth.blockscout.com',
    rpc: 'https://ethereum-rpc.publicnode.com',
    vrf: '0x02aae1A04f9828517b3007f83f6181900CaD910c',
    feed: '0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419',
    maxAge: 2 * 3600,
  },
}
export function networkFor(name) {
  if (name !== 'sepolia' && name !== 'mainnet') throw Error('Choose sepolia or mainnet explicitly.')
  return networks[name]
}
export const chain = networkFor(process.env.NEXT_PUBLIC_NETWORK || 'sepolia')
export const chainHex = '0x' + chain.id.toString(16)
