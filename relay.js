import {Wallet,keccak256} from 'ethers'
import release from './release-runtime.json' with {type:'json'}
import runtime from './runtime.json' with {type:'json'}
export const publisher='0x4D8C040DeE223e611c7de8Abd75C1A617812e6dc'
import live from './mainnet.json' with {type:'json'}
export function signer(main=false){
 if(main){
  const wallet=new Wallet(process.env.POS_ETHEREUM_RELAY)
  if(!live.address||wallet.address===publisher||wallet.address!==live.publisher||wallet.address===live.treasury)throw Error('Invalid Ethereum publisher')
  return wallet
 }
 const w=new Wallet(process.env.POS_SEPOLIA_RELAY)
 if(w.address!==publisher)throw Error('Publisher mismatch')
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
 const expected=root===release.root?release:runtime
 if(keccak256(code)!==expected.hash||creator.toLowerCase()!==expectedCreator.toLowerCase()||relay!==w.address||root!==archive.root)throw Error('Unverified study')
 if(!processed)return {state:'waiting'}
 if(await rpc.getTransactionCount(w.address,'pending')!==nonce)return {state:'pending'}
 let id,slot
 for(let start=1;start<=Number(processed);start+=100){
  const page=await c.page(start,Math.min(start+100,Number(processed)+1),at)
  const index=page.findIndex(v=>!(v>>255n))
  if(index>=0){id=start+index;slot=Number(page[index]>>160n&65535n);break}
 }
 if(!id)return {state:'complete'}
 const {body,salt,proof}=archive.get(slot)
 const budget=await c.prepaid(id,at)
 const gasPrice=BigInt(await rpc.send('eth_gasPrice',[]))
 if(!gasPrice||gasPrice>10000000000n||budget>100000000000000000n)return {state:'limit',id}
 const data=c.interface.encodeFunctionData('publish',[id,body,salt,proof])
 const base={chainId,type:0,to:c.target,nonce,gasPrice,data}
 const estimate=await rpc.estimateGas({...base,from:w.address,value:1n})
 const gasLimit=estimate*110n/100n+12000n
 const cost=gasLimit*gasPrice
 if(cost>budget||gasLimit>12000000n)return {state:'waiting-gas',id}
 const value=budget-cost
 const tx={...base,gasLimit,value}
 await rpc.call({...tx,from:w.address})
 const sent=await rpc.broadcastTransaction(await w.signTransaction(tx))
 return {state:'submitted',id,hash:sent.hash}
}
