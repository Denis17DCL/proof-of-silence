import {BrowserProvider,Contract,keccak256,getAddress} from 'ethers'
import artifact from './v7.json'
const $=s=>document.querySelector(s)
const samples=[
 [8,'The sound of one hand clapping.'],
 [6,'God’s silence after yet another prayer.'],
 [2,'The silence in a crypto project’s group chat after the token drops 99%.']
]
export function startV7(params,creator){
 const demo=!params.get('contract'),target=demo?'preview7':getAddress(params.get('contract'))
 const wallet=$('#wallet'),storage='pos.preview7',status=$('#chainStatus')
 let c,account,provider,rate=1500,busy=false,cards=[]
 const cache=new Map()
 const read=()=>JSON.parse(localStorage.getItem(storage)||'[]')
 const write=data=>localStorage.setItem(storage,JSON.stringify(data))
 const error=e=>e.shortMessage||e.message
 wallet.hidden=demo
 $('#mode').textContent=demo?'V7 · Preview':'V7 · Sepolia'
 $('#mode').href=demo?'?v7#mint':'https://sepolia.etherscan.io/address/'+target
 $('#form small').textContent=demo?'V7 PREVIEW · NO ETH OR WALLET':'V7 · SEPOLIA TEST ETH'
 $('#collection small').textContent=demo?'PREVIEW · THIS DEVICE':'SEPOLIA · WALLET'
 $('#rate').parentNode.innerHTML=(demo?'Simulated mint with three public samples. The draw takes five seconds.':'Pay the offer and gas now. Reveal later for the Chainlink fee and gas.')+' <span id="rate" hidden></span>'
 $('#odds p').textContent='Illustrative odds if revealed now. The pool can change before you reveal.'
 $('article p:last-child').textContent='The catalog is public. Your silence is selected only when you request a reveal.'
 if(demo){
  $('.total').hidden=true
  $('#eth').hidden=true
  const reset=document.createElement('button')
  reset.textContent='Reset preview'
  reset.onclick=()=>{
   if(!confirm('Clear the three preview slots on this device?'))return
   localStorage.removeItem(storage)
   location.hash='mint'
   location.reload()
  }
  $('#operator').append(reset)
  $('#odds').hidden=true
  $('#chance').hidden=true
  $('#form p').textContent='Try a simulated offer. No payment is taken.'
  $('footer').lastChild.textContent='V7 PREVIEW'
 }
 async function connect(){
  const w=window.ethereum
  if(!w)throw Error('Open in an Ethereum wallet browser.')
  await w.request({method:'eth_requestAccounts'})
  if(await w.request({method:'eth_chainId'})!=='0xaa36a7')await w.request({method:'wallet_switchEthereumChain',params:[{chainId:'0xaa36a7'}]})
  provider=new BrowserProvider(w)
  const signer=await provider.getSigner()
  const contract=new Contract(target,artifact.abi,signer)
  if(keccak256(await provider.getCode(target))!==artifact.hash||(await contract.creator()).toLowerCase()!==creator)throw Error('Unverified V7 contract')
  rate=Number(await contract.price())/1e8
  w.on?.('chainChanged',()=>location.reload())
  w.on?.('accountsChanged',()=>location.reload())
  c=contract
  account=signer.address.toLowerCase()
  status.textContent=''
  wallet.textContent=account.slice(0,6)+'…'+account.slice(-4)

  await window.refreshChain()
 }
 wallet.onclick=()=>connect().catch(e=>status.textContent=error(e))
 async function metadata(slot){
  if(cache.has(slot))return cache.get(slot)
  const data=JSON.parse('{'+await c.work(slot)+'}')
  const attrs=Object.fromEntries(data.attributes.map(a=>[a.trait_type,a.value]))
  const {Category,Theme,Rank,Score,'Description Form':format,...traits}=attrs
  const row={line:data.description,topic:Theme,rank:Rank,score:Score,format,traits,k:[250,500,700,850,930,940,949,950,1000].findIndex(end=>slot<=end)}
  cache.set(slot,row)
  return row
 }
 async function sync(){
  let remaining=[250,250,200,150,80,10,9,1,50]
  if(demo){
   const rows=read()
   const unused=samples.map((_,i)=>i).filter(i=>!rows.some(x=>x.sample===i))
   let changed=false
   cards=rows.map((r,i)=>{
    if(r.until&&Date.now()>=r.until){
     r.sample=unused.splice(Math.floor(Math.random()*unused.length),1)[0]
     delete r.until
     changed=true
    }
    const sample=samples[r.sample]
    return {id:i+1,price:r.price,mine:true,holder:'Preview',pending:!!r.until,...sample?{k:sample[0],line:sample[1],traits:{}}:{}}
   })
   if(changed)write(rows)
   if(rows.length>=samples.length)remaining.fill(0)
  }else if(c){
   const blockTag=await provider.getBlockNumber()
   const n=Number(await c.supply({blockTag}))
   remaining=Array.from(await c.inventory({blockTag}),Number)
   const rows=[]
   for(let i=1;i<=n;i+=100)rows.push(...await c.page(i,Math.min(i+100,n+1),{blockTag}))
   cards=rows.map((v,i)=>{
    const holder='0x'+(v&((1n<<160n)-1n)).toString(16).padStart(40,'0')
    return {id:i+1,holder,mine:holder===account,slot:Number(v>>160n&65535n),pending:!!(v>>254n&1n)&&!(v>>255n),price:Number(v>>176n&((1n<<78n)-1n))/100}
   })
   for(let j=0;j<n;j+=8)await Promise.all(cards.slice(j,j+8).map(async x=>{if(x.slot)Object.assign(x,await metadata(x.slot))}))
  }
  for(const x of cards){x.key=String(x.id);x.plays=Number(localStorage.getItem('v7plays:'+target+':'+x.id)||0)}
  return {remaining,items:cards.filter(x=>x.mine).reverse().map(x=>x.k==null?{...x,id:null}:x)}
 }
 async function api(op,arg={}){
  if(op==='state')return sync()
  if(op==='explore'){await sync();return {cards,holders:new Set(cards.map(x=>x.holder)).size}}
  if(op==='play'){
   const x=cards.find(x=>x.id===Number(arg.id||arg.key))
   if(x?.k==null)throw Error('Sealed')
   localStorage.setItem('v7plays:'+target+':'+x.id,String(x.plays+1))
   return {line:x.line||'Listening to …'}
  }
  if(op==='mint'){
   if(demo){
    const rows=read()
    if(rows.length>=3)throw Error('All three samples are minted.')
    rows.push({price:Number(arg.price)})
    write(rows)
    return {key:String(rows.length)}
   }
   if(!c){await connect();throw Error('Wallet connected. Review the offer before minting.')}
   $('#mintStatus').hidden=true
   const p=await c.price()
   const value=(BigInt(Math.round(Number(arg.price)*100))*10n**24n+p-1n)/p
   const receipt=await(await c.mint(value,{value})).wait()
   const log=receipt.logs.find(l=>l.address.toLowerCase()===target.toLowerCase()&&l.fragment?.name==='Transfer')
   return {key:String(log.args.tokenId)}
  }
 }
 function controls(panel,x){
  if(x.pending)return
  const button=document.createElement('button')
  button.className='cta'
  button.textContent='Reveal my silence'
  panel.querySelector('h1').textContent='Your silence is sealed.'
  panel.querySelector('p').textContent=demo?'Reveal one of three sample works, or come back later.':'Keep it sealed or transfer it. Reveal requests a random work from the public catalog. Your original offer sets the weight. You pay Chainlink and gas.'
  panel.querySelector('a').before(button)
  button.onclick=async()=>{
   if(busy)return
   busy=button.disabled=true
   try{
    if(demo){
     const rows=read(),row=rows[Number(x.key)-1]
     if(row.sample==null&&!row.until){row.until=Date.now()+5000;write(rows)}
    }else{
     const {maxFeePerGas,maxPriorityFeePerGas}=await provider.getFeeData()
     const value=await c.revealFee(maxFeePerGas)
     await(await c.reveal(x.key,{value,maxFeePerGas,maxPriorityFeePerGas})).wait()
    }
    localStorage.setItem('pos.wait.'+target.toLowerCase()+'.'+x.key,String(Date.now()))
    await window.refreshChain()
   }catch(e){panel.querySelector('p').textContent=error(e)}
   finally{busy=button.disabled=false}
  }
 }
 return {v7:true,preview:demo,on:true,current:true,size:1000,target,api,controls,ready:Promise.resolve(),get connected(){return demo||!!c},get rate(){return rate},get inscribing(){return busy}}
}
