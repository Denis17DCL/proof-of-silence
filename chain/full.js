import {startV7} from './client-v7.js'
import {v5Publisher} from '../sepolia-v5.js'
import {BrowserProvider,Contract,ContractFactory,formatEther,keccak256,getAddress} from 'ethers'
import ritual from './ritual.json'
import {requestText} from '../ritual-message.js'
import full from './full.json'
import release from './release.json'
import {dynamicQuote} from './fees.js'
import v4 from '../v4-runtime.json'
import v31 from '../v31-runtime.json'
import previous from '../rehearsal-runtime.json'
import manifest from '../release-runtime.json'
import legacy from './direct.json'
import live from '../mainnet.json'
const old='0x5f53f2b1d5E9EE830D71e92364eaCcfE97140869'
const owner='0xec9009baf888e3920af15e11b2181b2a146b22e0'
const testPublisher='0x4D8C040DeE223e611c7de8Abd75C1A617812e6dc'
const params=new URLSearchParams(location.search)
const setup=params.has('release')
const main=!!live.address&&!setup&&!params.has('demo')&&!params.has('sepolia')&&(!params.has('contract')||params.get('contract').toLowerCase()===live.address.toLowerCase())
const network=main?'0x1':'0xaa36a7'
const publisher=main?live.publisher:v5Publisher
const sepoliaV6='0x92dF721D5064C5D951bb424015e6f83851894756'
const selected=main?live.address:setup?old:params.get('contract')||sepoliaV6
const legacyMode=selected.toLowerCase()===old.toLowerCase()
const target=legacyMode?old:selected
const on=!params.has('v7')&&(main||params.has('release')||params.has('contract')||params.has('sepolia')||!params.has('demo'))
const el=s=>document.querySelector(s),w=window.ethereum
const status=el('#chainStatus'),wallet=el('#wallet')
let manual=on&&target.toLowerCase()===sepoliaV6.toLowerCase(),inscribing=false,dynamic=false,escrow=false,publicationGas=3200000n,current=false,quoteTimer,quoteVersion=0
let provider,signer,address,c,cards=[],rate=0,lock=false
const error=e=>e.code===4001||e.code==='ACTION_REJECTED'?'Request cancelled.':e.shortMessage||e.message||'Refresh and retry.'
async function action(fn){
 if(lock)return
 lock=true
 try{status.textContent='';await fn()}catch(e){status.textContent=error(e)}finally{lock=false}
}
async function check(){
 if(await w.request({method:'eth_chainId'})!==network)throw Error(main?'Choose Ethereum Mainnet.':'Choose Ethereum Sepolia.')
}
async function connect(prompt){
 try{await initialize(prompt)}catch(e){c=null;throw e}
}
async function initialize(prompt){
 if(!w)throw Error('Open in MetaMask or another Ethereum wallet browser.')
 if(prompt){
 await w.request({method:'eth_requestAccounts'})
 if(await w.request({method:'eth_chainId'})!==network)await w.request({method:'wallet_switchEthereumChain',params:[{chainId:network}]})
 }
 await check()
 provider=new BrowserProvider(w)
 signer=await provider.getSigner()
 address=signer.address.toLowerCase()
 if(setup){
  wallet.textContent=address.slice(0,6)+'…'+address.slice(-4)
  el('#deployFull').hidden=address!==owner
  status.textContent=address===owner?'Connected · Ready to deploy on Sepolia.':'Choose the creator account 0xeC90…22e0.'
  return
 }
 const fingerprint=keccak256(await provider.getCode(getAddress(target)))
 manual=!main&&fingerprint===ritual.hash
 dynamic=manual||fingerprint===release.hash
 const activePublisher=main||dynamic?publisher:testPublisher
 escrow=dynamic||(!main&&fingerprint===v4.hash)
 current=escrow||(!main&&[previous.hash,v31.hash].includes(fingerprint))
 publicationGas=manual?0n:fingerprint===previous.hash?1600000n:3200000n
 const artifact=manual?ritual:legacyMode?legacy:current?release:full
 if((main&&!escrow)||(!current&&fingerprint!==artifact.hash))throw Error('Unknown contract. Check the network and address.')
 c=new Contract(target,artifact.abi,signer)
 rate=Number(await c.price())/1e8
 wallet.textContent=address.slice(0,6)+'…'+address.slice(-4)+' · Refresh'
 el('#deployFull').hidden=true
 if(!legacyMode&&((await c.creator()).toLowerCase()!==owner||!manual&&(await c.relay()).toLowerCase()!==activePublisher.toLowerCase())){c=null;throw Error('Unknown creator or publisher.')}
 if(current){
  if(fingerprint===release.hash&&await c.publicationGas()!==publicationGas){c=null;throw Error('Publication reserve mismatch')}
  const treasury=await c.treasury()
  if((main?treasury!==live.treasury:!escrow&&treasury.toLowerCase()!==owner)||await c.root()!==manifest.root){c=null;throw Error('Release mismatch')}
  el('#mode').textContent=(main?'Ethereum':'Sepolia')+(manual?' · V6':dynamic?' · V5':escrow?' · V4':' · V3')
  el('article p:last-child').innerHTML='<a style="color:var(--mint)" target="_blank" rel="noopener" href="'+el('#mode').href+'">Contract ↗</a>'
  el('#rate').parentNode.innerHTML=(main?'Real ETH. ':'Test ETH only. ')+'Your offer goes to the treasury. Chainlink, publication and gas are extra. Reveal needs no signature. Return to My Collection to resume publication. <span id="rate"></span>'
  if(manual){
   el('#mintGuide').hidden=false
   el('#status').options[3].textContent='Inscribed'
   el('#sortRank').options[0].textContent='Inscribed first'
   el('#gallery p').textContent='Sealed works can be transferred. Anyone can listen after inscription.'
   el('#odds p').textContent='Odds reflect remaining supply. Inscription is optional and paid separately.'
   el('#rate').parentNode.innerHTML='Mint fees include Chainlink and network gas. Inscription requires a separate gas payment. <span id="rate"></span>'
   el('article p:nth-of-type(3)').textContent='Keep it sealed, transfer it, or inscribe its words and traits on Ethereum. Once inscribed, anyone can listen.'
  }else if(escrow){
   const note=document.createElement('p')
   note.style.overflowWrap='anywhere'
   note.textContent='Treasury · '+treasury+' · 7.5% royalty. Each NFT holds its own publication advance. Unused funds return to the original payer.'
   el('#rate').parentNode.append(note)
   const balance=await provider.getBalance(activePublisher)
   if(address===owner)el('#chainStatus').textContent='Publisher balance · '+formatEther(balance)+' ETH'
  }
  el('#saleControl')?.remove()
  await checkQueue().catch(()=>{})
  const active=await c.saleOpen()
  if(!active)status.textContent+=' Sale closed.'
  if(address===owner&&!main){
   const b=document.createElement('button')
   b.id='saleControl'
   b.textContent=active?'Pause test sale':'Open test sale'
   b.onclick=()=>action(async()=>{await check();await(await c.setSale(!active)).wait();location.reload()})
   el('#deployFull').after(b)
  }
 }
 if(!legacyMode&&!main)try{localStorage.setItem('pos.full',target)}catch{}
 w.on?.('accountsChanged',()=>location.reload())
 w.on?.('chainChanged',()=>location.reload())
}
function url(value){return '/?contract='+encodeURIComponent(value)+'#mint'}
wallet.onclick=()=>action(async()=>{
 if(!on){
 if(w){await w.request({method:'eth_requestAccounts'});if(await w.request({method:'eth_chainId'})!==network)await w.request({method:'wallet_switchEthereumChain',params:[{chainId:network}]})}
 location.href='/?sepolia'+(location.hash||'#mint');return}
 await connect(true);if(!setup)await window.refreshChain()
})
el('#deployFull').onclick=()=>action(async()=>{
 await check()
 if(!signer||signer.address.toLowerCase()!==owner)throw Error('Choose the creator account.')
 const health=await (await fetch('/api/editions?health=ritual')).json()
 if(health.hash!==ritual.hash||health.root!==manifest.root)throw Error('Check the V6 contract and catalog before deploying.')
 const recipient=getAddress(el('#treasury').value.trim())
 if([publisher.toLowerCase(),owner,'0x'+'0'.repeat(40)].includes(recipient.toLowerCase()))throw Error('Choose a separate treasury wallet.')
 if(!confirm('Deploy V6 with sales closed, 7.5% royalties and mint proceeds to '+recipient+'? Deploy a new 1,000-piece Sepolia test collection? Only the current holder can inscribe the work. This costs test gas.'))return
 const instance=await new ContractFactory(ritual.abi,ritual.bytecode,signer).deploy(recipient)
 status.textContent='Deploying '+instance.target
 await instance.waitForDeployment()
 location.href=url(instance.target)
})
const standard=[250,250,200,150,80,10,9,1,50],small=[24,24,20,15,8,2,1,1,5]
async function publishAsCreator(id){
 await check()
 if(main||!escrow||signer.address.toLowerCase()!==owner||await c.published(id))throw Error('Check creator and edition.')
 const slot=Number(await c.assigned(id))
 if(!slot)throw Error('Waiting for Chainlink.')
 const post=async body=>{
  const r=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!r.ok)throw Error('Creator signature required.')
  return r.json()
 }
 const {message}=await post({action:'challenge'})
 const signature=await signer.signMessage(message)
 const {body,salt,proof}=await post({action:'proof',slot,signature})
 const args=[id,body,salt,proof]
 const block=await provider.send('eth_getBlockByNumber',['latest',false])
 const priority=100000n
 const cap=BigInt(block.baseFeePerGas)*2n+priority
 if(cap>10000000000n)throw Error('Fees too high. Wait and retry.')
 const overrides={type:2,maxFeePerGas:cap,maxPriorityFeePerGas:priority,gasLimit:3200000n}
 const budget=await c.prepaid(id)
 const extra=3200000n*cap-budget
 if(extra>0n){
  if((await c.buyer(id)).toLowerCase()!==owner)throw Error('Only the original payer can increase the advance.')
  if(!confirm('Add '+formatEther(extra)+' test ETH to the escrow of #'+id+'? A separate publication transaction follows. Unused escrow returns to your wallet.'))return
  await(await c.topUp(id,{value:extra})).wait()
 }
 if(await c.published(id))return window.refreshChain()
 await c.publish.staticCall(...args,overrides)
 if(!confirm('Publish #'+id+' on Sepolia from your creator wallet? No ETH is sent with this transaction. You pay gas and receive reimbursement from this NFT’s escrow.'))return
 await(await c.publish(...args,overrides)).wait()
 await window.refreshChain()
}
async function sync(publicExplore=false){
 const remaining=[...legacyMode?small:standard]
 if(!c&&!(manual&&publicExplore))return {items:[],remaining}
 if(legacyMode){
 const n=Number(await c.supply())
 cards=[]
 for(let id=1;id<=n;id++){
 const [who,s]=await Promise.all([c.ownerOf(id),c.assigned(id)])
 const slot=Number(s)
 let sum=0
 const k=slot?small.findIndex(v=>(sum+=v)>=slot):undefined
 cards.push({id,slot,k,owner:who.toLowerCase(),line:slot?await c.scene(s):''})
 }
 }else{
 const res=await fetch('/api/editions?address='+encodeURIComponent(target))
 const data=await res.json()
 if(!res.ok)throw Error(data.error)
 cards=data.cards
 const tools=el('#operator')
 tools.replaceChildren()
 if(address===owner&&cards.some(x=>!x.slot)){
  const next=await c.processed()+1n
  if(await c.ready(next)){
   const b=document.createElement('button')
   b.textContent='Owner · Process ready assignments (gas required)'
   b.onclick=()=>action(async()=>{
    await check()
    if(!await c.ready(next))return window.refreshChain()
    await(await c.settle()).wait()
    await window.refreshChain()
   })
   tools.append(b)
  }
 }
 if(escrow){
  const credit=await c.refundCredit(address)
  if(credit>0n){
   const b=document.createElement('button')
   b.textContent='Claim refund · '+formatEther(credit)+' ETH'
   b.onclick=()=>action(async()=>{
    const dest=prompt('Refund destination',address)
    if(!dest)return
    await check()
    await(await c.claimRefund(getAddress(dest.trim()))).wait()
    await window.refreshChain()
   })
   tools.append(b)
  }
 }
 if(!manual&&cards.some(x=>x.slot&&!x.published)){
  const r=await fetch('/api/editions?address='+encodeURIComponent(target),{method:'POST',headers:{'x-pos-action':'publish'}})
  const result=await r.json()
  const info=document.createElement('span');tools.append(info)
  info.textContent=({'publisher-funds':'Publisher needs gas funds. No buyer payment required.',submitted:'Publication submitted',pending:'Confirming publication…','waiting-gas':'Publication pending · retrying as gas prices change. No need to mint again.',limit:'Publisher safety limit reached',complete:'Publication confirmed'})[result.state]||'Retrying publication…'
  if(!main&&escrow&&address===owner&&['waiting-gas','publisher-funds'].includes(result.state)){
   const b=document.createElement('button')
   b.textContent='Publish #'+result.id+' as creator'
   b.onclick=()=>action(()=>publishAsCreator(result.id))
   tools.append(b)
  }
  if(escrow&&address!==owner&&result.state==='waiting-gas'&&result.shortfall&&address===(await c.buyer(result.id)).toLowerCase()){
   const extra=BigInt(result.shortfall)
   const b=document.createElement('button')
   b.textContent='Optional top-up #'+result.id+' · '+formatEther(extra)+' ETH'
   b.onclick=()=>action(async()=>{
    if(!confirm('You can wait for lower fees instead. Add '+formatEther(extra)+' ETH to this NFT only? This transaction costs gas.'))return
    await check()
    await(await c.topUp(result.id,{value:extra})).wait()
    await window.refreshChain()
   })
   tools.append(b)
  }
 }

 }
 for(const x of cards){
 x.key=String(x.id);x.mine=x.owner===address;x.holder=x.owner.slice(0,8)
 x.plays=Number(localStorage.getItem('plays:'+target+':'+x.id)||0)
 if(x.slot)remaining[x.k??[250,500,700,850,930,940,949,950,1000].findIndex(end=>x.slot<=end)]--
 }
 const items=cards.filter(x=>x.mine).reverse().map(x=>x.slot&&(legacyMode||x.published)?x:{...x,id:null})
 return {items,remaining}
}
// The deployed rehearsal fixes prepayment at 1.6M times the mint gas price.
// Sepolia storage now needs more gas. Quote the same buffered price for all fees.
const rehearsal=!main&&target.toLowerCase()==='0xeb9be2d6e9c3ad625a86784fbf3cbf0505cfdc6a'
async function mintGasPrice(){
 const price=BigInt(await provider.send('eth_gasPrice',[]))
 if(escrow&&!main){
  // V4 binds the advance to a fixed gas price, so a wallet speed-up
  // cannot reprice an existing mint. Buffer Sepolia quotes before signing.
  const block=await provider.send('eth_getBlockByNumber',['latest',false])
  const base=BigInt(block.baseFeePerGas)
  const buffered=base*2n+100000n
  return buffered>price?buffered:price
 }
 if(!rehearsal)return price
 if(price>5000000000n)throw Error('Sepolia gas too high for publication. Retry later.')
 return price*2n
}
function showQuote(p,art,fee,reserve,gas){
 const out=el('#fees')
 out.hidden=false
 const dollars=n=>{
  const d=Number(formatEther(n))*Number(p)/1e8
  return d>0&&d<0.01?'<$0.01':'$'+d.toFixed(2)
 }
 const eth=n=>Number(formatEther(n)).toLocaleString('en-US',{maximumSignificantDigits:6})+' ETH'
 const total=(current?art:0n)+fee+reserve+(gas??0n)
 if(!out.querySelector('details'))out.innerHTML='<details><summary><span></span><strong></strong><small></small></summary><div class="feeLines"></div><div class="feeNote"></div></details>'
 const summary=out.querySelector('summary')
 summary.children[0].textContent=dynamic?'Max. total':gas==null?'Before gas':'Est. total'
 summary.children[1].textContent='≈ '+dollars(total)
 summary.children[2].textContent=eth(total)
 const lines=out.querySelector('.feeLines')
 lines.replaceChildren()
 for(const [name,value] of [[current?'Mint offer':'Offer (returned)',art],['Chainlink',fee],['Publication advance',reserve],['Network gas',gas]]){
  if(manual&&name==='Publication advance')continue
  const row=document.createElement('div')
  for(const text of [name,value==null?'At checkout':eth(value),value==null?'—':dollars(value)]){
   const cell=document.createElement('span')
   cell.textContent=text
   row.append(cell)
  }
  lines.append(row)
 }
 out.querySelector('.feeNote').textContent=(main?'Ethereum':'Sepolia test ETH')+' · '+(reserve?'Before any advance refund. ':'')+(manual?'Optional inscription gas is separate. ':escrow?'Unused funds return to the payer after publication. The charge includes 70,000 gas units for overhead. ':reserve?'The publisher returns any advance above the buffered gas estimate if your wallet accepts it. ':'')+(dynamic?'EIP-1559 ceiling. Unused mint funding returns at inclusion. ':escrow&&!main?'Sepolia quote includes a base fee buffer. Do not use wallet Speed Up. ':'')+(rehearsal?'This test uses 2× the suggested gas price for publication. ':'')+(dynamic?'Keep the wallet fee cap within the quote.':'Keep the quoted gas price in your wallet.')
}
function previewCost(usd){
 if(!current||!c||window.minting)return
 const version=++quoteVersion
 clearTimeout(quoteTimer)
 const out=el('#fees')
 out.hidden=!usd
 if(!usd)return
 if(out.dataset.amount!==String(usd)){
  out.dataset.amount=String(usd)
  if(out.querySelector('details')){
   out.querySelector('summary span').textContent='Updating…'
   for(const e of out.querySelectorAll('summary strong,summary small,.feeLines,.feeNote'))e.textContent=''
  }else out.textContent='Checking current fees…'
 }
 quoteTimer=setTimeout(async()=>{
  try{
   if(dynamic){
    const q=await dynamicQuote(provider,c,usd,publicationGas)
    if(version===quoteVersion)showQuote(q.p,q.art,q.fee,q.reserve,q.gas*q.g)
    return
   }
   const g=await mintGasPrice()
   const [p,fee]=await c.quote(g)
   const reserve=g*publicationGas,art=offer(usd,p)
   let gas
   try{gas=g*await c.mint.estimateGas(art,reserve,{value:art+fee+reserve,gasPrice:g,type:0})}catch{}
   if(version===quoteVersion)showQuote(p,art,fee,reserve,gas)
  }catch{if(version===quoteVersion)out.textContent='Fee quote unavailable. Retry before minting.'}
 },350)
}
function offer(usd,p){return (BigInt(Math.round(usd*100))*10n**24n+p-1n)/p}
let queued=false
async function checkQueue(){
 if(!escrow||main||!address)return
 const [latest,pending]=await Promise.all(['latest','pending'].map(tag=>provider.send('eth_getTransactionCount',[address,tag])))
 queued=BigInt(pending)>BigInt(latest)
 let notice=el('#queueNotice')
 if(!notice){
  notice=document.createElement('p')
  notice.id='queueNotice'
  notice.setAttribute('role','status')
  el('#buy').before(notice)
 }
 notice.hidden=!queued
 notice.textContent=queued?'Your wallet has a pending Sepolia transaction. Check Activity before minting again. Keep the original fee settings.':''
}
setInterval(async()=>{
 if(!queued||document.hidden||window.minting)return
 try{await checkQueue();if(!queued)await window.refreshChain()}catch{}
},15000)
function mintMessage(message){
 const note=el('#mintStatus')
 note.hidden=!message
 note.textContent=message
}
async function mint(usd){
 mintMessage(c?'Checking wallet and mint fees…':'Open your wallet to connect to Sepolia.')
 ++quoteVersion
 clearTimeout(quoteTimer)
 if(setup)throw Error("Setup only")
 if(!c){await connect(true);await window.refreshChain();throw Error('Wallet connected. Review the offer and mint again.')}
 await check()
 await checkQueue()
 if(queued)throw Error('Waiting for your previous Sepolia transaction.')
 mintMessage('Estimating mint gas on Sepolia…')
 if(legacyMode&&address!==owner)throw Error('This earlier study is creator-only. Open the shared collection link.')
 if(current&&!await c.saleOpen())throw Error("Sale closed.")
 let g,p,fee,art,reserve,gas,args,opts
 if(dynamic){
  const q=await dynamicQuote(provider,c,usd,publicationGas)
  ;({g,p,fee,art,reserve,gas,opts}=q)
  args=manual?[art]:[art,reserve]
 }else{
  g=await mintGasPrice()
  ;[p,fee]=await c.quote(g)
  art=offer(usd,p)
  reserve=legacyMode?0n:g*(current?publicationGas:6000000n)
  if(!legacyMode&&(g>10000000000n||!g))throw Error('Gas outside publisher limits. Retry later.')
  args=legacyMode?[art]:[art,reserve]
  opts={value:art+fee+reserve,gasPrice:g,type:0}
  gas=await c.mint.estimateGas(...args,opts)
 }
 const show=v=>formatEther(v)+(main?' ETH':' Sepolia ETH')+' (≈ $'+(Number(formatEther(v))*Number(p)/1e8).toFixed(2)+')'
 const breakdown=[
  (current?'Offer to treasury: ':'Offer (returned): ')+show(art),
  'Chainlink: '+show(fee),
  'Publication advance: '+show(reserve),
  'Estimated gas: '+show(gas*g),
  (dynamic?'Maximum before refunds: ':'Estimated cost before partial advance refund: ')+show((current?art:0n)+reserve+fee+gas*g),
  ...(rehearsal?['Sepolia gas price: 2× suggested to cover publication.']:[]),
  dynamic?'EIP-1559 · Keep the quoted fee cap.':'Keep the quoted gas price.'
 ].join('\n')
 if(main){
  if(!confirm('Real purchase · Ethereum Mainnet\n'+breakdown))throw Error('Cancelled')
 }else{
  ++quoteVersion
  clearTimeout(quoteTimer)
  showQuote(p,art,fee,reserve,gas*g)
 }
 if(!dynamic&&escrow&&!main)opts.gasLimit=(gas*120n+99n)/100n
 mintMessage('Confirm the mint in your wallet. If no window opens, check the wallet extension for a pending request.')
 const tx=await c.mint(...args,opts)
 mintMessage('Mint submitted. Waiting for confirmation…')
 status.textContent='Confirming mint… '
 const link=document.createElement('a')
 link.href=(main?'https://etherscan.io/tx/':'https://sepolia.etherscan.io/tx/')+tx.hash
 link.target='_blank'
 link.rel='noopener'
 link.textContent='Track transaction ↗'
 status.append(link)
 el('#mintStatus').append(' ',link.cloneNode(true))
 const r=await tx.wait()
 const id=r.logs.filter(l=>l.address.toLowerCase()===target.toLowerCase()).map(l=>c.interface.parseLog(l)).find(e=>e?.name==='Requested').args.id
 mintMessage('')
 status.textContent='Minted #'+id
 return {key:String(id)}
}
async function api(path,data){
 try{
 if(path==='state'){
  if(manual&&c&&location.hash==='#mint')return {items:[],remaining:Array.from(await c.inventory(),Number)}
  return await sync()
 }
 if(path==='mint')return await mint(Number(data.price))
 if(path==='explore'){await sync(true);return {cards:cards.map(x=>legacyMode||x.published?x:{id:x.id,mine:x.mine}),holders:new Set(cards.map(x=>x.owner)).size}}
 if(path==='play'){
 const x=cards.find(x=>x.id===Number(data.id||data.key))
 if(!x?.slot||!legacyMode&&!x.published)throw Error('Waiting for Chainlink')
 localStorage.setItem('plays:'+target+':'+x.id,String(x.plays+1))
 return {line:x.line||'Listening to …'}
 }
 }catch(e){
  status.textContent=error(e)
  if(path==='mint')mintMessage(e.code===-32002||e.info?.error?.code===-32002?'Open your wallet extension and finish the pending request.':error(e))
  throw e
 }
}
async function inscribe(id,button){
 if(inscribing)return
 inscribing=true
 button.disabled=true
 try{
  await check()
  const time=Date.now()
  button.textContent='Confirm ownership in your wallet…'
  const signature=await signer.signMessage(requestText(target,id,time,location.hostname))
  const res=await fetch('/api/editions?address='+encodeURIComponent(target),{
   method:'POST',headers:{'Content-Type':'application/json','x-pos-action':'inscribe'},
   body:JSON.stringify({id,time,signature})
  })
  if(!res.ok)throw Error('Could not verify ownership. Refresh My Collection and check your wallet.')
  const {body,salt,proof}=await res.json()
  const args=[id,body,salt,proof]
  await check()
  await c.inscribe.staticCall(...args)
  const gas=await c.inscribe.estimateGas(...args)
  button.textContent='Review network gas in your wallet…'
  const tx=await c.inscribe(...args,{gasLimit:gas*13n/10n,type:2})
  button.textContent='Confirming inscription…'
  status.textContent='Inscribing #'+id+' on Sepolia…'
  await tx.wait()
  status.textContent='Inscribed · #'+id
  await window.refreshChain()
 }finally{
  inscribing=false
  button.disabled=false
  button.textContent='Inscribe my silence'
 }
}
function controls(container,x){
 if(manual&&x.slot&&!x.published){
  container.querySelector('small').textContent+=' · SEALED'
  container.querySelector('h1').remove()
  container.querySelector('p').textContent='Keep it sealed or transfer it. Only the current holder can permanently write the description and traits to Ethereum. Absolute Silence has no words.'
  const b=document.createElement('button'),note=document.createElement('p')
  b.className='cta'
  b.textContent='Inscribe my silence'
  note.textContent='Confirm ownership with a free signature, then inscribe your silence on Ethereum. You only pay network gas.'
  b.onclick=()=>action(()=>inscribe(Number(x.key),b))
  container.querySelector('a').before(b,note)
  return
 }

}
const ready=(async()=>{
 if(!on)return
 if(setup){
  el('#mode').textContent='V6 · Sepolia setup'
  el('article').innerHTML='<small>CREATOR · SEPOLIA TESTNET</small><h2>Proof of Silence V6</h2><p>1,000 editions · ERC-721 · 7.5% ERC-2981 royalty</p><p>Connect the creator wallet. Deploy V6 using test ETH, then open the test sale on the new contract page.</p><label>Separate treasury for mint proceeds and royalties<input style="width:100%;box-sizing:border-box" id="treasury" value="0xF501022BE01Ef2bdF48974d98BaDb1E8C0eF61a5" placeholder="0x…" autocomplete="off"></label><p style="overflow-wrap:anywhere">Only the current holder can inscribe a work. They pay gas at inscription. No publisher or publication advance is required.</p><p>Catalog commitment</p><p style="overflow-wrap:anywhere">'+manifest.root+'</p>'
  el('#deployFull').textContent='Deploy V6 · Sepolia'
  el('#operator').textContent='Creator only · Test ETH · Sales start closed. Connect your wallet to deploy.'
  el('#demoLink').hidden=false
  el('#form small').textContent='SETUP ONLY · NO MINTING'
  el('#form').querySelectorAll('input,button').forEach(b=>b.hidden=true)
  return
 }
 el('#mode').textContent=main?'Ethereum · V5':legacyMode?'Sepolia · 100 study':'Sepolia · 1,000'
 el('#mode').href=(main?'https://etherscan.io/address/':'https://sepolia.etherscan.io/address/')+encodeURIComponent(target)
 el('#mode').target='_blank'
 wallet.textContent='Connect wallet'
 el('#demoLink').hidden=false
 el('#form small').textContent='SEPOLIA · TEST ETH ONLY'
 el('#collection small').textContent='SEPOLIA · WALLET'
 el('#personal').nextElementSibling.querySelector('[value="rank"]').disabled=legacyMode
 el('#rate').parentNode.innerHTML='Test ETH only. '+(legacyMode?'Creator-only study.':'Connect to see the fees and inscription terms for this contract.')+' Odds are estimates until pending requests settle. <span id="rate"></span>'
 if(!main&&target.toLowerCase()===sepoliaV6.toLowerCase()){
  el('#mintGuide').hidden=false
  el('#odds p').textContent='Odds reflect remaining supply. Inscription is optional and paid separately.'
  el('#rate').parentNode.innerHTML='Mint fees include Chainlink and network gas. Inscription requires a separate gas payment. <span id="rate"></span>'
 }
 el('footer').lastChild.textContent='SEPOLIA'
 if(main){
  el('#form small').textContent='ETHEREUM MAINNET · REAL ETH'
  el('#collection small').textContent='ETHEREUM · WALLET'
  el('#rate').parentNode.innerHTML='Offer plus VRF, publication and transaction fees. <span id="rate"></span>'
  el('footer').lastChild.textContent='ETHEREUM'
  el('article p:nth-of-type(3)').textContent='Each published work stores its description and silent player on Ethereum.'
  el('article p:last-child').innerHTML='<a href="https://etherscan.io/address/'+live.address+'">Ethereum contract ↗</a>'
 }
 if(w&&(await w.request({method:'eth_accounts'})).length&&await w.request({method:'eth_chainId'})===network)await connect(false)
})().catch(e=>status.textContent=error(e))
window.pos=params.has('v7')?startV7(params,owner):{get manual(){return manual},get inscribing(){return inscribing},get queued(){return queued},previewCost,main,get current(){return main||current},on,legacyMode,api,ready,controls,target,get rate(){return rate},get connected(){return !!c},get size(){return legacyMode?100:1000}}
