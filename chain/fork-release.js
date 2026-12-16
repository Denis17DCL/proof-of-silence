import {ContractFactory,JsonRpcProvider,keccak256,Wallet} from 'ethers'
import assert from 'node:assert/strict'
import a from './release.json' with {type:'json'}
const p=new JsonRpcProvider('http://127.0.0.1:'+(process.env.FORK_PORT||18632),undefined,{cacheTimeout:-1})
assert.match(await p.send('web3_clientVersion',[]),/anvil/i)
const user=await p.getSigner(7)
await p.send('anvil_setCode',[user.address,'0x'])
const c=await new ContractFactory(a.abi,a.bytecode,user).deploy(Wallet.createRandom().address,Wallet.createRandom().address,{gasLimit:10000000})
await c.waitForDeployment()
assert.equal(keccak256(await p.getCode(c.target)),a.hash)
await (await c.setSale(true,{gasLimit:100000})).wait()
const {dynamicQuote}=await import('./fees.js')
const {art,reserve,opts}=await dynamicQuote(p,c,100,3200000n)
const r=await (await c.mint(art,reserve,opts)).wait()
assert.equal(r.type,2)
assert.equal(await c.prepaid(1),3200000n*r.gasPrice)
assert(r.gasPrice<=opts.maxFeePerGas)
console.log('type 2, cap, effective',opts.maxFeePerGas,r.gasPrice)
assert.equal(r.status,1)
const request=r.logs.filter(l=>l.address===c.target).map(l=>c.interface.parseLog(l)).find(e=>e?.name==='Requested').args.requestId
assert(request>0n)
const w=await c.wrapper()
await p.send('anvil_impersonateAccount',[w])
await p.send('anvil_setBalance',[w,'0x100000000000000000'])
const h=await p.send('eth_sendTransaction',[{from:w,to:c.target,data:c.interface.encodeFunctionData('rawFulfillRandomWords',[request,[1337]]),gas:'0x13d620'}])
let receipt
for(let i=0;i<120&&!receipt;i++){receipt=await p.getTransactionReceipt(h);if(!receipt)await new Promise(r=>setTimeout(r,500))}
assert.equal(receipt.status,1)
assert(await c.assigned(1)>0n)
console.log('Fork PASS',await p.send('eth_chainId',[]),r.gasUsed)
if(process.env.TEST_ARCHIVE){
 const {library}=await import('../library.js')
 const {readFileSync}=await import('node:fs')
 const x=library(readFileSync(process.env.TEST_ARCHIVE,'utf8'),true).get(Number(await c.assigned(1)))
 const publisher=await c.relay()
 await p.send('anvil_impersonateAccount',[publisher])
 await p.send('anvil_setBalance',[publisher,'0x100000000000000000'])
 const data=c.interface.encodeFunctionData('publish',[1,x.body,x.salt,x.proof])
 const estimate=await p.estimateGas({from:publisher,to:c.target,data,gasPrice:0n})
 const hash=await p.send('eth_sendTransaction',[{from:publisher,to:c.target,data,gas:'0x30d400',gasPrice:'0x'+BigInt(await p.send('eth_gasPrice',[])).toString(16)}])
 let published
 for(let i=0;i<120&&!published;i++){published=await p.getTransactionReceipt(hash);if(!published)await new Promise(r=>setTimeout(r,500))}
 assert.equal(published.status,1)
 const paid=published.logs.map(l=>c.interface.parseLog(l)).find(e=>e.name==='PublicationPaid').args.amount
 console.log('publish estimate, used, reimbursed units',estimate,published.gasUsed,paid/published.gasPrice)
 assert.equal(await c.prepaid(1),0n)
}
