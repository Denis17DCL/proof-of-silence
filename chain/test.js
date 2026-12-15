import {spawn} from 'node:child_process'
import {JsonRpcProvider,ContractFactory,keccak256} from 'ethers'
import assert from 'node:assert/strict'
import artifact from './study.json' with {type:'json'}
const node=spawn(process.execPath,['node_modules/@foundry-rs/anvil/bin.mjs','--chain-id','11155111','--port','18756'],{stdio:'ignore',detached:true})
try{
 await new Promise(r=>setTimeout(r,900))
 const rpc=new JsonRpcProvider('http://127.0.0.1:18756',11155111,{staticNetwork:true})
 const a=await rpc.getSigner(),b=await rpc.getSigner(1)
 const c=await new ContractFactory(artifact.abi,artifact.bytecode,a).deploy()
 await c.waitForDeployment()
 assert.equal(keccak256(await rpc.getCode(c.target)),artifact.hash)
 const metadata=async i=>JSON.parse(Buffer.from((await c.tokenURI(i)).split(',')[1],'base64'))
 assert.equal((await metadata(1)).description,'Sealed')
 await assert.rejects(c.connect(b).mint.staticCall())
 await assert.rejects(c.connect(b).reveal.staticCall(1))
 for(let i=1;i<=3;i++){
  if(i>1)await (await c.mint()).wait()
  await (await c.reveal(i)).wait()
  const m=await metadata(i)
  assert(m.animation_url.startsWith('data:text/html'))
  assert(m.image.startsWith('data:image/svg+xml'))
  assert.equal(m.description,await c.scene(i))
  await assert.rejects(c.reveal.staticCall(i))
 }
 await assert.rejects(c.mint.staticCall())
 await (await c.transferFrom(a.address,b.address,1)).wait()
 assert.equal(await c.ownerOf(1),b.address)
 assert.equal(await c.sample(1322999),0n)
 console.log('PASS: runtime, metadata, authorization, reveal, cap, transfer and silence')
}finally{process.kill(-node.pid,'SIGTERM')}
