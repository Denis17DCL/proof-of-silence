import {readFileSync} from 'node:fs'
import {publishNext} from '../relay.js'
import {Wallet,ContractFactory,JsonRpcProvider,keccak256} from 'ethers'
import assert from 'node:assert/strict'
import solc from 'solc'
import {library} from '../library.js'
import a from './release.json' with {type:'json'}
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
const relay=Wallet.createRandom()
const c=await new ContractFactory(a.abi,a.bytecode,users[0]).deploy(relay.address,users[6].address)
await c.waitForDeployment()
console.log(c.target)
assert.equal(await c.root(),lib.root)
assert.equal(keccak256(await p.getCode(c.target)),a.hash)
assert.equal(await c.supportsInterface('0x2a55205a'),true)
assert.deepEqual([...(await c.royaltyInfo(1,10000))],[users[6].address,750n])
assert.equal(await c.sampleAt(1322999),0n)
await assert.rejects(c.sampleAt(1323000))
const g=5000000000n,reserve=g*3200000n
function mint(i,art,r=reserve){return c.connect(users[i]).mint(art,r,{value:art+r+1000n,gasPrice:g,type:0})}
await assert.rejects(mint(1,10n**15n))
await assert.rejects(c.connect(users[1]).setSale(true))
await (await c.setSale(true)).wait()
await assert.rejects(mint(1,1n))
await assert.rejects(mint(1,10n**15n,1n))
assert.equal(await c.publicationGas(),3200000n)
await assert.rejects(mint(1,10n**15n,1600000n*g))
const initial=await p.getBalance(users[6].address)
let total=0n
for(let i=1;i<=4;i++){
 const art=(BigInt([0,1,100,200,500][i])*10n**18n+1499n)/1500n
 await (await mint(i,art)).wait()
 total+=art
 if(i>1)assert.equal(await c.boost(i),2000000n)
}
assert.equal(await p.getBalance(users[6].address),initial+total)
assert.equal(await p.getBalance(relay.address),reserve*4n)
await (await c.setSale(false)).wait()
await assert.rejects(mint(1,10n**15n))

// Mock request IDs start at one for each run.
await p.send('anvil_impersonateAccount',[wrapper])
await p.send('anvil_setBalance',[wrapper,'0x100000000000000000'])
for(const i of [4,2,3,1]){
 const hash=await p.send('eth_sendTransaction',[{from:wrapper,to:c.target,data:c.interface.encodeFunctionData('rawFulfillRandomWords',[i,[i===1?949000000:i*787878]]),gas:'0x13d620'}])
 assert.equal((await p.getTransactionReceipt(hash)).status,1)
 if(i!==1)assert.equal(await c.processed(),0n)
}
assert.equal(await c.processed(),2n)
await assert.rejects(publishNext(c.connect(p),lib,relay,users[1].address))
const slots=new Set()
for(let i=1;i<=4;i++){
 const slot=Number(await c.assigned(i));slots.add(slot)
 const x=lib.get(slot),args=[i,x.body,x.salt,x.proof]
 await assert.rejects(c.connect(users[i]).publish.staticCall(...args))
 const mine=c.connect(relay.connect(p))
 await assert.rejects(mine.publish.staticCall(i,x.body+' ',x.salt,x.proof))

 const result=await publishNext(c.connect(p),lib,relay,users[0].address)
 assert.equal(result.id,i)
 const receipt=await p.getTransactionReceipt(result.hash)
 assert.equal(receipt.status,1)
 assert(receipt.logs.some(l=>c.interface.parseLog(l)?.name==='Refunded'))
 assert.equal(await c.processed(),4n)
 console.log('publish',receipt.gasUsed)
 const m=JSON.parse(Buffer.from((await c.tokenURI(i)).split(',')[1],'base64'))
 assert.equal(m.description,x.line)
 if(i===1){assert.equal(slot,950);assert.equal(m.attributes.length,1)}
 else assert(m.attributes.some(t=>t.trait_type==='Description Form'&&t.value===x.format))
 assert.equal(JSON.parse(Buffer.from(m.animation_url.split(',')[1],'base64').toString().split('m={')[1].split('};let t')[0].replace(/^/,'{')+'}').description,x.line)
 assert(m.animation_url);assert(m.image)
 await assert.rejects(mine.publish.staticCall(...args))
}
assert.equal(slots.size,4)
assert.equal((await publishNext(c.connect(p),lib,relay,users[0].address)).state,'complete')
console.log('PASS')
