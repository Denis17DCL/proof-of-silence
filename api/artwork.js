import {Contract,JsonRpcProvider,id, toBeHex} from 'ethers'

const address='0x92dF721D5064C5D951bb424015e6f83851894756'
const rpc=new JsonRpcProvider('https://ethereum-sepolia-rpc.publicnode.com',11155111,{staticNetwork:true})
const nft=new Contract(address,['function tokenURI(uint) view returns(string)'],rpc)
const topic=id('MetadataUpdate(uint256)')
const assigned=id('Assigned(uint256,uint256)')

// Confirmed V6 inscriptions predating the public viewer. Some RPC nodes
// no longer return these historical receipts.
const confirmed={
 1:'0x930dc6b943994afefa51e14bd3b5b1560bfaa643e2930ca43eebf2b3eb7e2277',
 2:'0xf89fef41c8c8fa65f7d439f725a3d135f3e69c20bf902fbc503934495014ab78'
}
async function inscription(token){
 if(confirmed[token])return confirmed[token]
 // Both assignment and inscription emit MetadataUpdate. Check the receipt
 // before linking to a transaction discovered through the public index.
 const data=toBeHex(token,32)
 let cursor={}
 for(let page=0;page<5;page++){
  const query=new URLSearchParams({...cursor,topic})
  const response=await fetch('https://eth-sepolia.blockscout.com/api/v2/addresses/'+address+'/logs?'+query,{signal:AbortSignal.timeout(3000)})
  const result=await response.json()
  for(const log of result.items){
   if(log.data!==data||log.topics[0]!==topic)continue
   const receipt=await rpc.getTransactionReceipt(log.transaction_hash)
   const events=receipt?.logs.filter(e=>e.address.toLowerCase()===address.toLowerCase())||[]
   if(events.some(e=>e.topics[0]===topic&&e.data===data)&&!events.some(e=>e.topics[0]===assigned&&e.topics[1]===data))return receipt.hash
  }
  if(!result.next_page_params)break
  cursor=result.next_page_params
 }
 return null
}

export default async function handler(req,res){
 const token=Number(req.query.id)
 if(!Number.isInteger(token)||token<1||token>1000)return res.status(400).end()
 try{
  if(req.query.tx){
   const hash=await inscription(token)
   if(hash)res.setHeader('Cache-Control','public, s-maxage=86400')
   return res.json({hash})
  }
  const uri=await nft.tokenURI(token)
  const metadata=Buffer.from(uri.split(',')[1],'base64').toString()
  if(!JSON.parse(metadata).animation_url)return res.status(404).end()
  res.setHeader('Cache-Control','public, s-maxage=86400')
  res.setHeader('Content-Type','application/json')
  res.send(metadata)
 }catch(e){res.status(e.code==='CALL_EXCEPTION'?404:503).end()}
}
