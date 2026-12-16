import {readFileSync} from 'node:fs'
import {publishNext} from '../relay.js'
import {Wallet,ContractFactory,JsonRpcProvider,keccak256} from 'ethers'
import assert from 'node:assert/strict'
import solc from 'solc'
import {library} from '../library.js'
import a from './full.json' with {type:'json'}
const p=new JsonRpcProvider('http://127.0.0.1:'+(process.env.TEST_PORT||18569),11155111,{cacheTimeout:-1})
assert.match(await p.send('web3_clientVersion',[]),/anvil/i)
const lib=library(readFileSync(process.argv[2],'utf8'))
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
const c=await new ContractFactory(a.abi,a.bytecode,users[0]).deploy(relay.address)
await c.waitForDeployment()
console.log(c.target)
assert.equal(await c.root(),lib.root)
assert.equal(keccak256(await p.getCode(c.target)),a.hash)
for(let i=1;i<=4;i++)await (await c.connect(users[i]).mint(10n**15n,10n**16n,{value:10n**15n+10n**16n+1000n})).wait()
// Mock request IDs start at one for each run.
await p.send('anvil_impersonateAccount',[wrapper])
await p.send('anvil_setBalance',[wrapper,'0x100000000000000000'])
for(const i of [4,2,3,1]){
 const hash=await p.send('eth_sendTransaction',[{from:wrapper,to:c.target,data:c.interface.encodeFunctionData('rawFulfillRandomWords',[i,[i*787878]]),gas:'0x13d620'}])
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
 assert.equal(m.description,x.line);assert(m.animation_url);assert(m.image)
 await assert.rejects(mine.publish.staticCall(...args))
}
assert.equal(slots.size,4)
assert.equal((await publishNext(c.connect(p),lib,relay,users[0].address)).state,'complete')
console.log('PASS')
