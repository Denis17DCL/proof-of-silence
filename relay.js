import {v5Publisher} from './sepolia-v5.js'
import {Wallet,keccak256} from 'ethers'
import v4 from './v4-runtime.json' with {type:'json'}
import v31 from './v31-runtime.json' with {type:'json'}
import rehearsal from './rehearsal-runtime.json' with {type:'json'}
import release from './release-runtime.json' with {type:'json'}
import runtime from './runtime.json' with {type:'json'}
export const publisher='0x4D8C040DeE223e611c7de8Abd75C1A617812e6dc'
import live from './mainnet.json' with {type:'json'}
export function signer(main=false,v5=false){
 if(main){
  const wallet=new Wallet(process.env.POS_ETHEREUM_RELAY)
  if(!live.address||wallet.address===publisher||wallet.address===v5Publisher||wallet.address!==live.publisher||wallet.address===live.treasury)throw Error('Invalid Ethereum publisher')
  return wallet
 }
 const w=new Wallet(v5?process.env.POS_SEPOLIA_RELAY_V5:process.env.POS_SEPOLIA_RELAY)
 if(w.address!==(v5?v5Publisher:publisher))throw Error('Publisher mismatch')
 return w
}
// Only serve verified slots. Bind the nonce to the same snapshot as the publication check.
export async function publishNext(c,archive,w,expectedCreator,main=false){
 const chainId=main?1:11155111
 if(main&&(c.target!==live.address||archive.root!==release.root||w.address!==live.publisher))throw Error("Collection mismatch")
 const rpc=c.runner
 if(BigInt(await rpc.send('eth_chainId',[]))!==BigInt(chainId))throw Error('Wrong network')
 const blockTag=await rpc.getBlockNumber(),at={blockTag}
 const [code,creator,relay,root,nonce,processed]=await Promise.all([
  rpc.getCode(c.target,blockTag),c.creator(at),c.relay(at),c.root(at),
  rpc.getTransactionCount(w.address,blockTag),c.processed(at)])
 const fingerprint=keccak256(code)
 const escrow=fingerprint===release.hash||(!main&&fingerprint===v4.hash)
 const expected=!main&&fingerprint===v4.hash?v4:main||escrow?release:root===release.root?(fingerprint===rehearsal.hash?rehearsal:v31):runtime
 if(keccak256(code)!==expected.hash||creator.toLowerCase()!==expectedCreator.toLowerCase()||relay!==w.address||root!==archive.root)throw Error('Unverified study')
 if(!processed)return {state:'waiting'}
 if(await rpc.getTransactionCount(w.address,'pending')!==nonce)return {state:'pending'}
 const gasPrice=BigInt(await rpc.send('eth_gasPrice',[]))
 if(!gasPrice||gasPrice>10000000000n)return {state:'limit'}
 let waiting
 const funds=await rpc.getBalance(w.address,blockTag)
 for(let start=1;start<=Number(processed);start+=100){
  const page=await c.page(start,Math.min(start+100,Number(processed)+1),at)
  for(const [index,v] of page.entries()){
   if(v>>255n)continue
   const id=start+index,slot=Number(v>>160n&65535n)
   console.info("Publication record requested",chainId,id)
   const {body,salt,proof}=archive.get(slot)
   const budget=await c.prepaid(id,at)
   if(!budget||budget>100000000000000000n)return {state:'limit',id}
   const data=c.interface.encodeFunctionData('publish',[id,body,salt,proof])
   const base={chainId,type:0,to:c.target,nonce,gasPrice,data}
   // Use a zero fee simulation to measure V4 even when its escrow is short.
   const estimate=await rpc.estimateGas({...base,from:w.address,gasPrice:escrow?0n:gasPrice,value:escrow?0n:1n})
   const gasLimit=estimate*110n/100n+(escrow?100000n:12000n)
   if(gasLimit>(escrow?3200000n:12000000n))return {state:'limit',id}
   const cost=gasLimit*gasPrice
   if(cost>budget){
    waiting??={state:'waiting-gas',id,shortfall:String(cost-budget)}
    continue
   }
   const value=escrow?0n:budget-cost
   if(funds<cost+value)return {state:'publisher-funds',id}
   const tx={...base,gasLimit,value}
   await rpc.call({...tx,from:w.address})
   const sent=await rpc.broadcastTransaction(await w.signTransaction(tx))
   return {state:'submitted',id,hash:sent.hash}
  }
 }
 return waiting??{state:'complete'}
}
