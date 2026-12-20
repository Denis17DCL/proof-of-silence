import {readFileSync} from 'node:fs'
import {Wallet,ContractFactory,JsonRpcProvider,keccak256} from 'ethers'
import assert from 'node:assert/strict'
import solc from 'solc'
import {library} from '../library.js'
import a from './ritual.json' with {type:'json'}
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
const holder=Wallet.createRandom()
const c=await new ContractFactory(a.abi,a.bytecode,users[0]).deploy(users[6].address)
await c.waitForDeployment()
console.log(c.target)
assert.equal(await c.root(),lib.root)
assert.equal(keccak256(await p.getCode(c.target)),a.hash)
assert.equal(await c.supportsInterface('0x2a55205a'),true)
assert.deepEqual([...(await c.royaltyInfo(1,10000))],[users[6].address,750n])
assert.equal(await c.sampleAt(1322999),0n)
await assert.rejects(c.sampleAt(1323000))
import {dynamicQuote} from './fees.js'
import {holderProof} from '../holder.js'
import {requestText} from '../ritual-message.js'
const buyer=c.connect(users[1])
await assert.rejects(buyer.mint(10n**15n,{value:10n**15n+1000n}))
await (await c.setSale(true)).wait()
await assert.rejects(buyer.mint(1n,{value:1001n}))
const q=await dynamicQuote(p,buyer,5,0n)
assert.equal(q.reserve,0n)
await (await buyer.mint(q.art,q.opts)).wait()
assert.equal(await p.getBalance(c.target),0n)
const uri=async()=>JSON.parse(Buffer.from((await c.tokenURI(1)).split(',')[1],'base64'))
assert.equal((await uri()).description,'Sealed')
await p.send('anvil_impersonateAccount',[wrapper])
await p.send('anvil_setBalance',[wrapper,'0x100000000000000000'])
const hash=await p.send('eth_sendTransaction',[{from:wrapper,to:c.target,data:c.interface.encodeFunctionData('rawFulfillRandomWords',[1,[1234]]),gas:'0x13d620'}])
assert.equal((await p.getTransactionReceipt(hash)).status,1)
const time=Date.now(),signature=await holder.signMessage(requestText(c.target,1,time))
const request=(t=time)=>holderProof(c,'latest',{id:1,time:t,signature},lib)
assert.equal(await request(),undefined)
await(await buyer.transferFrom(users[1].address,holder.address,1)).wait()
assert.equal(await request(time-300000),undefined)
const legacyHost='proof-of-silence.vercel.app'
assert.equal(await holderProof(c,'latest',{id:1,time,signature},lib,legacyHost),undefined)
const oldSignature=await holder.signMessage(requestText(c.target,1,time,legacyHost))
assert.ok(await holderProof(c,'latest',{id:1,time,signature:oldSignature},lib,legacyHost))
const {body,salt,proof}=await request()
const args=[1,body,salt,proof]
await assert.rejects(buyer.inscribe.staticCall(...args))
await assert.rejects(c.inscribe.staticCall(...args))
await p.send('anvil_setBalance',[holder.address,'0x100000000000000000'])
const h=c.connect(holder.connect(p))
await assert.rejects(h.inscribe.staticCall(1,body+'!',salt,proof))
await(await h.inscribe(...args)).wait()
assert.equal(await request(),undefined)
await assert.rejects(h.inscribe.staticCall(...args))
assert.equal((await uri()).description,lib.get(Number(await c.assigned(1))).line)
console.log('PASS mint, VRF, holder signature, transfer, inscription, immutable metadata')
