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
assert.equal(await p.getBalance(relay.address),0n)
assert.equal(await p.getBalance(c.target),reserve*4n)
await assert.rejects(c.connect(users[2]).topUp(1,{value:1n}))
await (await c.connect(users[1]).topUp(1,{value:123n})).wait()
assert.equal(await c.prepaid(1),reserve+123n)
await (await c.connect(users[1]).transferFrom(users[1].address,users[7].address,1)).wait()
await p.send('anvil_setBalance',[relay.address,'0x100000000000000000'])
// Local fixture with a wallet which rejects native transfers.
await p.send('anvil_setCode',[users[3].address,'0x60006000fd'])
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
 const events=receipt.logs.map(l=>c.interface.parseLog(l))
 const fee=events.find(x=>x.name==='PublicationPaid').args.amount
 const refund=events.find(x=>x.name===(i===3?'RefundDeferred':'Refunded')).args.amount
 assert.equal(fee+refund,reserve+(i===1?123n:0n))
 assert.equal(await c.prepaid(i),0n)
 await assert.rejects(c.connect(users[i]).topUp(i,{value:1n}))
 if(i===1)await (await c.settle()).wait()
 if(i===3){
  assert.equal(await c.refundCredit(users[i].address),refund)
  await assert.rejects(c.connect(users[4]).claimRefund(users[4].address))
  await p.send('anvil_setCode',[users[i].address,'0x'])
  const before=await p.getBalance(users[8].address)
  await(await c.connect(users[i]).claimRefund(users[8].address)).wait()
  assert.equal(await p.getBalance(users[8].address),before+refund)
  await assert.rejects(c.connect(users[i]).claimRefund(users[8].address))
 }
 assert.equal(await p.getBalance(c.target),reserve*BigInt(4-i))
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
// Only the first advance is short. A later edition must still be publishable.
await (await c.setSale(true)).wait()
await p.send('anvil_setNextBlockBaseFeePerGas',['0x0'])
const small=3200000n
await (await c.connect(users[1]).mint(10n**15n,small,{gasPrice:1n,gasLimit:1000000n,type:0,value:10n**15n+small+1000n})).wait()
await (await mint(2,10n**15n)).wait()
for(const i of [5,6]){
 await p.send('eth_sendTransaction',[{from:wrapper,to:c.target,data:c.interface.encodeFunctionData('rawFulfillRandomWords',[i,[i]]),gas:'0x13d620'}])
}
const x=lib.get(Number(await c.assigned(5)))
const raw=c.interface.encodeFunctionData('publish',[5,x.body,x.salt,x.proof])
await assert.rejects(p.call({from:relay.address,to:c.target,data:raw,gasPrice:1000000000n}))
const next=await publishNext(c.connect(p),lib,relay,users[0].address)
assert.equal(next.id,6)
assert.equal((await p.getTransactionReceipt(next.hash)).status,1)
assert.equal(await p.getBalance(c.target),small)
assert.equal((await publishNext(c.connect(p),lib,relay,users[0].address)).state,'waiting-gas')
await (await c.connect(users[1]).topUp(5,{value:reserve})).wait()
const last=await publishNext(c.connect(p),lib,relay,users[0].address)
assert.equal(last.id,5)
assert.equal((await p.getTransactionReceipt(last.hash)).status,1)
assert.equal(await p.getBalance(c.target),0n)
console.log('Escrow isolation PASS')
for(const base of [1n,4n,2n]){
 const price=base*1000000000n
 await p.send('anvil_setNextBlockBaseFeePerGas',['0x'+price.toString(16)])
 const cap=5000000000n,tip=200000000n,maximum=cap*3200000n
 const tx=await c.connect(users[2]).mint(10n**15n,maximum,{type:2,maxFeePerGas:cap,maxPriorityFeePerGas:tip,gasLimit:1800000n,value:10n**15n+maximum+1000n})
 const r=await tx.wait()
 assert.equal(r.type,2)
 assert.equal(r.gasPrice,price+tip)
 const locked=await c.prepaid(await c.supply())
 assert.equal(locked,3200000n*r.gasPrice)
 assert.equal(r.logs.map(x=>c.interface.parseLog(x)).find(x=>x.name==='Refunded').args.amount,maximum-locked)
 console.log('EIP-1559 PASS',price,r.gasPrice)
}
