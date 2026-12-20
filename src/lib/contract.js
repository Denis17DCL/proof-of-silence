export const address =
  process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || '0x92dF721D5064C5D951bb424015e6f83851894756'
export const explorer = 'https://sepolia.etherscan.io'
export const abi = [
  'function supply() view returns(uint)',
  'function root() view returns(bytes32)',
  'function creator() view returns(address)',
  'function saleOpen() view returns(bool)',
  'function inventory() view returns(uint16[9])',
  'function page(uint,uint) view returns(uint[])',
  'function tokenURI(uint) view returns(string)',
  'function quote(uint) view returns(uint,uint)',
  'function mint(uint) payable',
  'function inscribe(uint,string,bytes32,bytes32[10])',
  'function setSale(bool)',
  'function settle()',
  'function processed() view returns(uint)',
  'function ready(uint) view returns(bool)',
  'function refundCredit(address) view returns(uint)',
  'function claimRefund(address)',
  'event Requested(uint indexed id,uint indexed requestId,uint art,uint fee)',
  'event Inscribed(uint indexed id)',
]
