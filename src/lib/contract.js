import { listeningKey } from './listening.js'
import { chain } from './networks.js'
import { getAddress, ZeroAddress } from 'ethers'
import mainnet from '../../releases/deployed-mainnet.json' with { type: 'json' }
import deployment from '../../releases/deployed-sepolia.json' with { type: 'json' }
const testAddress = deployment.address
const mainnetAddress = getAddress(mainnet.address)
const configured = getAddress(
  process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || (chain.id === 11155111 ? testAddress : ''),
)
if (configured === ZeroAddress || (chain.id === 1 && configured === testAddress))
  throw Error('Configure the deployed collection for this network.')
export const address = chain.id === 1 ? mainnetAddress : configured
export const awaitingDeployment =
  chain.id === 1
    ? configured !== mainnetAddress
    : chain.id === 11155111 && address === '0x287e84701Cdfd032022d7B630b56B689C5a12e6b'
export const minutesKey = listeningKey(chain.id, address)
export const explorer = chain.explorer
export const errorMessages = {
  SaleClosed: 'The sale is closed.',
  SoldOut: 'All 1,000 editions have been minted.',
  OfferTooLarge: 'Reduce your offer and try again.',
  RefreshQuote: 'The quote changed. Review the price and try again.',
  StalePrice: 'The ETH price feed is unavailable. Please retry later.',
  InvalidRequest: 'Chainlink could not accept this request.',
  NotHolder: 'Connect the wallet that owns this edition.',
  NotAssigned: 'Chainlink has not assigned the work yet.',
  AlreadyInscribed: 'This work is already inscribed. Refresh your collection.',
  EmptyBody: 'Inscription data is missing.',
  InvalidProof: 'The work does not match the collection commitment.',
  NothingToClaim: 'No funds are available to claim.',
  TransferFailed: 'The receiving address could not accept ETH.',
}
export const abi = [
  ...Object.keys(errorMessages).map((name) => 'error ' + name + '()'),
  'function getTransferValidator() view returns(address)',
  'function supply() view returns(uint)',
  'function root() view returns(bytes32)',
  'function creator() view returns(address)',
  'function saleOpen() view returns(bool)',
  'function inventory() view returns(uint16[10])',
  'function page(uint,uint) view returns(uint[])',
  'function tokenURI(uint) view returns(string)',
  'function quote(uint) view returns(uint,uint)',
  'function mint(uint) payable',
  'function inscribe(uint,string,bytes32,bytes32[10])',
  'function setSale(bool)',
  'function owner() view returns(address)',
  'function contractURI() view returns(string)',
  'function refundCredit(address) view returns(uint)',
  'function claimRefund(address)',
  'event Requested(uint indexed id,uint indexed requestId,uint art,uint fee)',
  'event Inscribed(uint indexed id)',
]
