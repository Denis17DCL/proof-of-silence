import {readFileSync} from 'node:fs'
import {ContractFactory,JsonRpcProvider,keccak256} from 'ethers'
import assert from 'node:assert/strict'
import solc from 'solc'
import {library} from '../library.js'
import a from './v7.json' with {type:'json'}
const p=new JsonRpcProvider('http://127.0.0.1:'+(process.env.TEST_PORT||18569),11155111,{cacheTimeout:-1})
assert.match(await p.send('web3_clientVersion',[]),/anvil/i)
const lib=library(readFileSync(process.argv[2],'utf8'),true)
const content=`pragma solidity 0.8.30;
contract Mock {
 uint n;
 function latestRoundData() external view returns(uint80,int,int,uint,uint80){return(1,1500e8,0,block.timestamp,1);}
 function calculateRequestPriceNative(uint32,uint32) external pure returns(uint){return 1000;}
 function estimateRequestPriceNative(uint32,uint32,uint) external pure returns(uint){return 1000;}
 function requestRandomWordsInNative(uint32,uint16,uint32,bytes calldata) external payable returns(uint){require(msg.value==1000);return ++n;}
}`
const mock=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'m.sol':{content}},settings:{outputSelection:{'*':{'*':['evm.deployedBytecode']}}}}))).contracts['m.sol'].Mock
const wrapper='0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1'
for(const addr of [wrapper,'0x694AA1769357215DE4FAC081bf1f309aDC325306'])await p.send('anvil_setCode',[addr,'0x'+mock.evm.deployedBytecode.object])
await p.send("anvil_setStorageAt",[wrapper,"0x0","0x"+"0".repeat(64)])
const users=await p.listAccounts()
import {pack,initCode} from './pack-v7.js'
const {chunks}=pack(lib),pages=[]
let gas=0n
for(const chunk of chunks){
 const tx=await users[0].sendTransaction({data:initCode(chunk)})
 const r=await tx.wait()
 pages.push(r.contractAddress)
 gas+=r.gasUsed
}
console.log('Catalog gas',gas)
const factory=new ContractFactory(a.abi,a.bytecode,users[0])
await assert.rejects(factory.deploy(users[6].address,[...pages].reverse()))
const c=await factory.deploy(users[6].address,pages)
console.log('NFT contract gas',(await c.deploymentTransaction().wait()).gasUsed)
assert.equal(keccak256(await p.getCode(c.target)),a.hash)
for(let i=1;i<=1000;i+=50){
 await Promise.all(Array.from({length:50},async(_,j)=>assert.ok(await c.work(i+j)===lib.get(i+j).body)))
}
console.log('Verified 1000 records')
const buyer=c.connect(users[1]),holder=c.connect(users[2]),value=10n**15n
await assert.rejects(buyer.mint(value,{value}))
await(await c.setSale(true)).wait()
await assert.rejects(buyer.mint(1,{value:1}))
for(let i=1;i<=3;i++)await(await buyer.mint(value,{value})).wait()
const uri=async id=>JSON.parse(Buffer.from((await c.tokenURI(id)).split(',')[1],'base64'))
assert.equal((await uri(1)).description,'Sealed')
assert.equal(await c.draws(),0n)
await(await buyer.transferFrom(users[1].address,users[2].address,3)).wait()
await assert.rejects(buyer.reveal(3,{value:1000}))
await assert.rejects(holder.reveal(3,{value:999}))
await(await holder.reveal(3,{value:1010})).wait()
assert.equal(await p.getBalance(c.target),0n)
await assert.rejects(holder.reveal(3,{value:1000}))
await(await buyer.reveal(2,{value:1000})).wait()
await p.send('anvil_impersonateAccount',[wrapper])
await p.send('anvil_setBalance',[wrapper,'0x100000000000000000'])
for(const i of [2,1]){
 const hash=await p.send('eth_sendTransaction',[{from:wrapper,to:c.target,data:c.interface.encodeFunctionData('rawFulfillRandomWords',[i,[12345]]),gas:'0x13d620'}])
 assert.equal((await p.getTransactionReceipt(hash)).status,1)
 if(i===2)assert.equal(await c.processed(),0n)
}
assert.equal(await c.processed(),2n)
assert.notEqual(await c.assigned(2),await c.assigned(3))
assert.equal(await c.assigned(1),0n)
const nft=await uri(3)
assert.ok(nft.description===lib.get(Number(await c.assigned(3))).line)
assert.ok(nft.animation_url.startsWith('data:text/html;base64,'))
console.log('PASS transfer, ownership, no re-roll, out-of-order VRF, player and metadata')
