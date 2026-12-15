import {JsonRpcProvider,Contract,keccak256,getAddress} from 'ethers'
import runtime from '../runtime.json' with {type:'json'}
import {library} from '../library.js'
const rpc=new JsonRpcProvider('https://ethereum-sepolia-rpc.publicnode.com',11155111,{staticNetwork:true,batchMaxCount:5})
let archive
export default async function handler(req,res){
 try{
 const addr=getAddress(req.query.address)
 const blockTag=await rpc.getBlockNumber()
 const code=await rpc.getCode(addr,blockTag)
 if(keccak256(code)!==runtime.hash)return res.status(403).json({error:'Unknown collection'})
 const c=new Contract(addr,['function creator() view returns(address)','function supply() view returns(uint)','function page(uint,uint) view returns(uint[])','function root() view returns(bytes32)'],rpc)
 const [creator,n,root]=await Promise.all([c.creator({blockTag}),c.supply({blockTag}),c.root({blockTag})])
 if(creator.toLowerCase()!=='0xec9009baf888e3920af15e11b2181b2a146b22e0')return res.status(403).json({error:'Use the original study deployer'})
 archive??=library(process.env.SILENCE_CATALOG)
 if(root!==archive.root)throw Error()
 const rows=(await Promise.all(Array.from({length:Math.ceil(Number(n)/100)},(_,i)=>c.page(i*100+1,Math.min(i*100+101,Number(n)+1),{blockTag})))).flat()
 const cards=rows.map((v,i)=>{
 const slot=Number(v>>160n&65535n)
 return {id:i+1,slot,owner:'0x'+(v&((1n<<160n)-1n)).toString(16).padStart(40,'0'),published:!!(v>>255n),price:Number((v>>176n)&((1n<<79n)-1n))/100,...slot?archive.get(slot):{}}
 })
 res.setHeader('Cache-Control','private,no-store')
 res.json({cards,blockTag})
 }catch{res.status(503).json({error:'Sepolia sync unavailable. Refresh shortly.'})}
}
