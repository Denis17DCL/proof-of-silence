import ritual from '../ritual-runtime.json' with {type:'json'}
import {holderProof} from '../holder.js'
import {JsonRpcProvider,Contract,keccak256,getAddress} from 'ethers'
import v4 from '../v4-runtime.json' with {type:'json'}
import v31 from '../v31-runtime.json' with {type:'json'}
import rehearsal from '../rehearsal-runtime.json' with {type:'json'}
import release from '../release-runtime.json' with {type:'json'}
import runtime from '../runtime.json' with {type:'json'}
import {archive as load} from '../vault.js'
import live from '../mainnet.json' with {type:'json'}
const sepolia=new JsonRpcProvider('https://ethereum-sepolia-rpc.publicnode.com',11155111,{staticNetwork:true,batchMaxCount:5})
import {signer,publishNext} from '../relay.js'
const ethereum=live.address&&process.env.POS_ETHEREUM_RPC?new JsonRpcProvider(process.env.POS_ETHEREUM_RPC,1,{batchMaxCount:5}):null
export default async function handler(req,res){
 try{
 const main=!!live.address&&req.query.address?.toLowerCase()===live.address.toLowerCase()
 const rpc=main?ethereum:sepolia
 if(!rpc)throw Error('RPC unavailable')
 if(req.query.health==='ritual')return res.json({root:load(true).root,hash:ritual.hash})
 if(req.query.health==='publisher'){
  const v5=req.query.version==="5"
  if(v5&&!main&&!process.env.POS_SEPOLIA_RELAY_V5)return res.status(503).json({error:"V5 signer not configured"})
  res.setHeader('Cache-Control','private, no-store')
  const w=signer(main,v5)
  const archive=load(v5||req.query.version==="3")
  return res.json({publisher:w.address,root:archive.root})
 }
 const addr=getAddress(req.query.address)
 const blockTag=await rpc.getBlockNumber()
 const code=await rpc.getCode(addr,blockTag)
 const manual=!main&&keccak256(code)===ritual.hash
 const v3=manual||keccak256(code)===release.hash||(!main&&[v4.hash,v31.hash,rehearsal.hash].includes(keccak256(code)))
 if(!v3&&(main||keccak256(code)!==runtime.hash))return res.status(403).json({error:'Unknown collection'})
 const c=new Contract(addr,['function treasury() view returns(address)','function publish(uint256,string,bytes32,bytes32[10]) payable','function processed() view returns(uint)','function prepaid(uint) view returns(uint)','function relay() view returns(address)','function creator() view returns(address)','function supply() view returns(uint)','function page(uint,uint) view returns(uint[])','function root() view returns(bytes32)'],rpc)
 const [creator,n,root]=await Promise.all([c.creator({blockTag}),c.supply({blockTag}),c.root({blockTag})])
 if(creator.toLowerCase()!=='0xec9009baf888e3920af15e11b2181b2a146b22e0')return res.status(403).json({error:'Use the original study deployer'})
 if(main&&(await c.treasury({blockTag})!==live.treasury||await c.relay({blockTag})!==live.publisher))throw Error("Wallet mismatch")
 const archive=load(v3)
 if(root!==archive.root)throw Error()
 if(req.method==='POST'){
  if(manual){
   res.setHeader('Cache-Control','private, no-store')
   const origin=req.headers.origin
   if(req.headers['x-pos-action']!=='inscribe'||!['https://proofofsilence.art','https://proof-of-silence.vercel.app'].includes(origin))return res.status(403).json({error:'Unsupported inscription origin or action'})
   const data=await holderProof(c,blockTag,req.body,archive,new URL(origin).hostname)
   return data?res.json(data):res.status(403).json({error:'Holder signature or edition unavailable'})
  }
  if(req.headers['x-pos-action']!=='publish')return res.status(400).end()
  return res.json(await publishNext(c,archive,signer(main,keccak256(code)===release.hash),creator,main))
 }
 const rows=(await Promise.all(Array.from({length:Math.ceil(Number(n)/100)},(_,i)=>c.page(i*100+1,Math.min(i*100+101,Number(n)+1),{blockTag})))).flat()
 const cards=rows.map((v,i)=>{
 const slot=Number(v>>160n&65535n)
 const published=!!(v>>255n)
 const {body,salt,proof,...visible}=slot&&published?archive.get(slot):{}
 return {id:i+1,slot,owner:'0x'+(v&((1n<<160n)-1n)).toString(16).padStart(40,'0'),published:!!(v>>255n),price:Number((v>>176n)&((1n<<79n)-1n))/100,...visible}
 })
 res.setHeader('Cache-Control','private,no-store')
 res.json({cards,blockTag,v3})
 }catch{res.status(503).json({error:'Sepolia sync unavailable. Refresh shortly.'})}
}
