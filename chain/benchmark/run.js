import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import solc from 'solc'
import {Interface,AbiCoder,keccak256,concat,toUtf8Bytes,toBeHex,toQuantity} from 'ethers'
const read=p=>readFileSync(p,'utf8')
const input={language:'Solidity',sources:{'Collection.sol':{content:read('Collection.sol')}},settings:{evmVersion:'prague',optimizer:{enabled:true,runs:200},viaIR:true,outputSelection:{'*':{'*':['abi','evm.bytecode']}}}}
const out=JSON.parse(solc.compile(JSON.stringify(input),{import:p=>({contents:read('../node_modules/'+p)})}))
if(!out.contracts)throw Error(out.errors[0].formattedMessage)
const {Collection,LocalServices}=out.contracts['Collection.sol']
const api=new Interface(Collection.abi),svc=new Interface(LocalServices.abi)
const names=['Awkward','Funny','Social','Painful','Existential','Super Rare','Sacred','Absolute','Art']
const catalog=JSON.parse(gunzipSync(Buffer.from(read(process.argv[2]),'base64'))).sort((a,b)=>a.k-b.k)
assert.deepEqual(names.map((_,k)=>catalog.filter(x=>x.k===k).length),[250,250,200,150,80,10,9,1,50])
const abi=AbiCoder.defaultAbiCoder()
const hash=s=>keccak256(toUtf8Bytes(s))
const rows=catalog.map(({k,line,topic,rank,score,traits},i)=>{
 const fields={Category:names[k]+' Silence',...k===7?{}:{Theme:topic,Rank:rank,Score:score,...traits}}
 const attributes=Object.entries(fields).map(([trait_type,value])=>({trait_type,value}))
 const data=JSON.stringify({description:line,attributes}).slice(1,-1)
 // Reproducible fixture only. Never reuse these salts or seeds for an actual sale.
 const salt=hash('test salt '+i)
 return {data,salt,leaf:keccak256(abi.encode(['uint256','string','bytes32'],[i+1,data,salt]))}
})
const tree=[rows.map(x=>x.leaf)]
while(tree[0].length<1024)tree[0].push(toBeHex(0,32))
while(tree.at(-1).length>1){
 const level=tree.at(-1)
 tree.push(Array.from({length:level.length/2},(_,i)=>keccak256(concat(level.slice(2*i,2*i+2).sort()))))
}
const port=19577
const node=spawn(process.execPath,['../node_modules/@foundry-rs/anvil/bin.mjs','--hardfork','osaka','--port',String(port),'--accounts','1002','--silent'],{detached:true,stdio:['ignore','ignore','inherit']})
let seq=0
async function rpc(method,...params){
 const r=await fetch('http://127.0.0.1:'+port,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({method,params,id:++seq,jsonrpc:'2.0'})})
 const {result,error}=await r.json()
 if(error)throw Error(error.message.slice(0,150))
 return result
}
const tx=async(from,to,data,value='0x0')=>{
 const h=await rpc('eth_sendTransaction',{from,to,data,value,gas:'0xf00000'})
 let r
 while(!(r=await rpc('eth_getTransactionReceipt',h)))await delay(5)
 assert.equal(r.status,'0x1')
 return {gas:Number(r.gasUsed),address:r.contractAddress,logs:r.logs}
}
try{
 for(let i=0;i<100;i++){if(node.exitCode!=null)throw Error('Anvil startup failed');try{await rpc('eth_chainId');break}catch{await delay(100)}}
 assert.equal(await rpc('eth_chainId'),'0x7a69')
 const [admin,operator,...buyers]=await rpc('eth_accounts')
 const mock=await tx(admin,null,'0x'+LocalServices.evm.bytecode.object)
 const dep=await tx(admin,null,concat(['0x'+Collection.evm.bytecode.object,api.encodeDeploy([tree.at(-1)[0],mock.address])]))
 const c=dep.address
 console.log('Deployment',dep.gas,'Mock',mock.gas)
 const enc=(m,...args)=>api.encodeFunctionData(m,args)
 const call=async(m,...args)=>api.decodeFunctionResult(m,await rpc('eth_call',{to:c,data:enc(m,...args)},'latest'))[0]
 const prices=[1,5,25,100,200,500]
 const amount=p=>toQuantity((BigInt(p)*10n**18n+1384n)/1385n)
 const stats=[],seen=new Set()
 const uri=async id=>JSON.parse(Buffer.from((await call('tokenURI',id)).split(',')[1],'base64'))
 const reject=async(from,data,value='0x0')=>assert.rejects(rpc('eth_call',{from,to:c,data,value},'latest'),/revert/i)
 await reject(buyers[0],enc('mint'),amount(0))
 for(let id=1;id<=1000;id++){
  const buyer=buyers[id-1],p=prices[(id-1)%6]
  const mint=await tx(buyer,c,enc('mint'),amount(p))
  if(id===1){
   assert.equal((await uri(id)).description,'Sealed')
   await reject(buyer,enc('assign',1,0))
   await reject(buyer,enc('reveal',1,'x',rows[0].salt,[]))
  }
  const draw=await tx(operator,mock.address,svc.encodeFunctionData('deliver',[c,id,hash('test draw '+id)]))
  const slot=Number(api.parseLog(draw.logs[0]).args.slot)
  assert(!seen.has(slot));seen.add(slot)
  const {data,salt}=rows[slot-1]
  const proof=tree.slice(0,-1).map((layer,i)=>layer[((slot-1)>>i)^1])
  const reveal=enc('reveal',id,data,salt,proof)
  if(id===1){
   await reject(operator,reveal)
   await reject(buyer,enc('reveal',id,data+' ',salt,proof))
  }
  const open=await tx(buyer,c,reveal)
  if(id===1)await reject(buyer,reveal)
  const meta=await uri(id)
  assert.equal(meta.description,catalog[slot-1].line)
  assert.deepEqual(meta.attributes,JSON.parse('{'+data+'}').attributes)
  assert.equal((await call('ownerOf',id)).toLowerCase(),buyer.toLowerCase())
  stats.push([id,p,mint.gas,draw.gas,open.gas,mint.gas+open.gas])
  if(id%200===0)console.log(id)
 }
 await reject(admin,enc('mint'),amount(100))
 assert.equal(await call('supply'),1000n)
 const withdraw=await tx(admin,c,enc('withdraw'))
 assert.equal(await rpc('eth_getBalance',c,'latest'),'0x0')
 const summary={deploy:dep.gas,mock:mock.gas,withdraw:withdraw.gas}
 const header=['token','usd','mint','assignment','reveal','buyer']
 for(let i=2;i<header.length;i++){
  const arr=stats.map(r=>r[i]).sort((a,b)=>a-b)
  summary[header[i]]={min:arr[0],median:(arr[499]+arr[500])/2,p95:arr[949],max:arr[999],sum:arr.reduce((a,b)=>a+b)}
 }
 console.log(summary)
 writeFileSync('gas.csv',[header,...stats].map(row=>row.join(',')).join('\n')+'\n')
 writeFileSync('gas.json',JSON.stringify(summary,null,2)+'\n')
}finally{if(node.exitCode===null)process.kill(-node.pid,'SIGTERM')}
