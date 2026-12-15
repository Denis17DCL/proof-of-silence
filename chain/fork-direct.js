import {ContractFactory,JsonRpcProvider,keccak256} from 'ethers'
import assert from 'node:assert/strict'
import a from './direct.json' with {type:'json'}
const p=new JsonRpcProvider('http://127.0.0.1:18559')
assert.equal(await p.send('web3_clientVersion',[]).then(x=>x.toLowerCase().includes('anvil')),true)
const user=await p.getSigner(7)
await p.send("anvil_setCode",[user.address,"0x"])
const c=await new ContractFactory(a.abi,a.bytecode,user).deploy({gasLimit:16000000})
await c.waitForDeployment()
assert.equal(keccak256(await p.getCode(c.target)),a.hash)
const [price,fee]=await c.quote(2000000000n)
console.log(price,fee)
const art=10n**26n/price+1n
const sent=await c.mint(art,{gasLimit:3000000,value:art+fee,gasPrice:2000000000n})
const r=await sent.wait(1,60000)
assert.equal(r.status,1)
console.log(r.gasUsed)
const request=await c.pending()
assert(request>0n)
assert.equal(await p.getBalance(c.target),0n)
const w='0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1'
await p.send('anvil_impersonateAccount',[w])
await p.send('anvil_setBalance',[w,'0x100000000000000000'])
const callback=await p.send('eth_sendTransaction',[{from:w,to:c.target,data:c.interface.encodeFunctionData('rawFulfillRandomWords',[request,[1337]]),gas:'0x927c0'}])
let receipt
for(let n=0;n<120;n++){
 receipt=await p.getTransactionReceipt(callback)
 if(receipt)break
 await new Promise(r=>setTimeout(r,500))
}
assert.equal(receipt.status,1)
console.log('simulated callback',receipt.gasUsed,await c.assigned(1))
