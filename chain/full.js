import {BrowserProvider,Contract,ContractFactory,formatEther,keccak256,getAddress} from 'ethers'
import full from './full.json'
import legacy from './direct.json'
const old='0x5f53f2b1d5E9EE830D71e92364eaCcfE97140869'
const owner='0xec9009baf888e3920af15e11b2181b2a146b22e0'
const publisher=owner
const params=new URLSearchParams(location.search)
const selected=params.get('contract')||localStorage.getItem('pos.full')||old
const legacyMode=selected.toLowerCase()===old.toLowerCase()
const target=legacyMode?old:selected
const on=params.has('contract')||params.has('sepolia')||(!params.has('demo')&&!!localStorage.getItem('pos.full'))
const el=s=>document.querySelector(s),w=window.ethereum
const status=el('#chainStatus'),wallet=el('#wallet')
let provider,signer,address,c,cards=[],rate=0,lock=false
const error=e=>e.code===4001||e.code==='ACTION_REJECTED'?'Request cancelled.':e.shortMessage||e.message||'Refresh and retry.'
async function action(fn){
 if(lock)return
 lock=true
 try{status.textContent='';await fn()}catch(e){status.textContent=error(e)}finally{lock=false}
}
async function check(){
 if(await w.request({method:'eth_chainId'})!=='0xaa36a7')throw Error('Choose Ethereum Sepolia.')
}
async function connect(prompt){
 if(!w)throw Error('Open in MetaMask or another Ethereum wallet browser.')
 if(prompt){
 await w.request({method:'eth_requestAccounts'})
 if(await w.request({method:'eth_chainId'})!=='0xaa36a7')await w.request({method:'wallet_switchEthereumChain',params:[{chainId:'0xaa36a7'}]})
 }
 await check()
 provider=new BrowserProvider(w)
 signer=await provider.getSigner()
 address=signer.address.toLowerCase()
 const artifact=legacyMode?legacy:full
 if(keccak256(await provider.getCode(getAddress(target)))!==artifact.hash)throw Error('Unknown contract. Check the Sepolia address.')
 c=new Contract(target,artifact.abi,signer)
 rate=Number(await c.price())/1e8
 wallet.textContent=address.slice(0,6)+'…'+address.slice(-4)+' · Refresh'
 el('#deployFull').hidden=address!==owner||!legacyMode
 if(!legacyMode&&((await c.creator()).toLowerCase()!==owner||(await c.relay()).toLowerCase()!==publisher.toLowerCase())){c=null;throw Error('Unknown creator or publisher.')}
 if(!legacyMode)localStorage.setItem('pos.full',target)
 w.on?.('accountsChanged',()=>location.reload())
 w.on?.('chainChanged',()=>location.reload())
}
function url(value){return '/?contract='+encodeURIComponent(value)+'#mint'}
wallet.onclick=()=>action(async()=>{
 if(!on){
 if(w){await w.request({method:'eth_requestAccounts'});if(await w.request({method:'eth_chainId'})!=='0xaa36a7')await w.request({method:'wallet_switchEthereumChain',params:[{chainId:'0xaa36a7'}]})}
 location.href='/?sepolia'+(location.hash||'#mint');return}
 await connect(true);await window.refreshChain()
})
el('#deployFull').onclick=()=>action(async()=>{
 await check()
 if(!confirm('Deploy a new 1,000-piece Sepolia test collection? Creator publishes each work manually in this version. This costs test gas.'))return
 const instance=await new ContractFactory(full.abi,full.bytecode,signer).deploy(publisher)
 status.textContent='Deploying '+instance.target
 await instance.waitForDeployment()
 location.href=url(instance.target)
})
const standard=[250,250,200,150,80,10,9,1,50],small=[24,24,20,15,8,2,1,1,5]
async function sync(){
 const remaining=[...legacyMode?small:standard]
 if(!c)return {items:[],remaining}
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
 if(address===owner){
 const next=cards.find(x=>x.slot&&!x.published)
 if(next){
 const b=document.createElement('button')
 b.textContent='Creator · Publish #'+next.id
 tools.append(b)
 b.onclick=()=>action(async()=>{
 await check()
 const args=[next.id,next.body,next.salt,next.proof]
 const g=BigInt(await provider.send('eth_gasPrice',[]))
 const budget=await c.prepaid(next.id)
 const estimate=await c.publish.estimateGas(...args,{value:1n})
 const cost=estimate*g
 const refund=budget>cost?budget-cost:0n
 if(!confirm('Creator publication · Estimated gas '+formatEther(cost)+' test ETH. Return '+formatEther(refund)+' test ETH to original minter?'))return
 await(await c.publish(...args,{value:refund,gasPrice:g,type:0})).wait()
 await window.refreshChain()
 })
 }
 }
 }
 for(const x of cards){
 x.key=String(x.id);x.mine=x.owner===address;x.holder=x.owner.slice(0,8)
 x.plays=Number(localStorage.getItem('plays:'+target+':'+x.id)||0)
 if(x.slot)remaining[x.k]--
 }
 const items=cards.filter(x=>x.mine).reverse().map(x=>x.slot&&(legacyMode||x.published)?x:{...x,id:null})
 return {items,remaining}
}
async function mint(usd){
 if(!c){await connect(true);await window.refreshChain();throw Error('Wallet connected. Review the offer and mint again.')}
 await check()
 if(legacyMode&&address!==owner)throw Error('This earlier study is creator-only. Open the shared collection link.')
 const g=BigInt(await provider.send('eth_gasPrice',[]))
 const [p,fee]=await c.quote(g)
 const art=(BigInt(Math.round(usd*100))*10n**24n+p-1n)/p
 const reserve=legacyMode?0n:g*6000000n
 const args=legacyMode?[art]:[art,reserve]
 const opts={value:art+fee+reserve,gasPrice:g,type:0}
 const gas=await c.mint.estimateGas(...args,opts)
 const show=v=>formatEther(v)+' Sepolia ETH'
 if(!confirm('Test mint · Ethereum Sepolia\nOffer (returned): '+show(art)+'\nChainlink: '+show(fee)+'\nPublication advance: '+show(reserve)+'\nEstimated gas: '+show(gas*g)+'\nEstimated cost before unused advance refund: '+show(reserve+fee+gas*g)+'\nKeep the quoted gas price.'+(legacyMode?'':' Reveal needs no further signature.')+''))throw Error('Cancelled')
 const tx=await c.mint(...args,opts)
 status.textContent='Confirming mint…'
 const r=await tx.wait()
 const id=r.logs.filter(l=>l.address.toLowerCase()===target.toLowerCase()).map(l=>c.interface.parseLog(l)).find(e=>e?.name==='Requested').args.id
 status.textContent='Minted #'+id
 return {key:String(id)}
}
async function api(path,data){
 try{
 if(path==='state')return await sync()
 if(path==='mint')return await mint(Number(data.price))
 if(path==='explore'){await sync();return {cards:cards.map(x=>legacyMode||x.published?x:{id:x.id,mine:x.mine}),holders:new Set(cards.map(x=>x.owner)).size}}
 if(path==='play'){
 const x=cards.find(x=>x.id===Number(data.id||data.key))
 if(!x?.slot||!legacyMode&&!x.published)throw Error('Waiting for Chainlink')
 localStorage.setItem('plays:'+target+':'+x.id,String(x.plays+1))
 return {line:x.line||'Listening to …'}
 }
 }catch(e){status.textContent=error(e);throw e}
}
function controls(container,x){
 if(!c||legacyMode||x.published||x.slot||address!==owner)return
 const b=document.createElement('button')
 b.className='cta';container.append(b)
 if(!x.slot){
 b.textContent='Settle ready queue'
 b.onclick=()=>action(async()=>{
 const next=await c.processed()+1n
 if(!await c.ready(next))throw Error('Waiting for Chainlink. No transaction needed.')
 await check();await(await c.settle()).wait();await window.refreshChain()
 })
 }
}
const ready=(async()=>{
 if(!on)return
 el('#mode').textContent=legacyMode?'Sepolia · 100 study':'Sepolia · 1,000'
 el('#mode').href='https://sepolia.etherscan.io/address/'+encodeURIComponent(target)
 el('#mode').target='_blank'
 wallet.textContent='Connect wallet'
 el('#demoLink').hidden=false
 el('#form small').textContent='SEPOLIA · TEST ETH ONLY'
 el('#collection small').textContent='SEPOLIA · WALLET'
 el('#personal').nextElementSibling.querySelector('[value="rank"]').disabled=legacyMode
 el('#rate').parentNode.innerHTML='Offer refunded · Pay Chainlink and gas in test ETH. '+(legacyMode?'Creator-only study.':'Includes a publication advance. Reveal needs no signature. The creator publishes metadata.')+' Odds are estimates until pending requests settle. <span id="rate"></span>'
 el('footer').lastChild.textContent='SEPOLIA'
 if(w&&(await w.request({method:'eth_accounts'})).length&&await w.request({method:'eth_chainId'})==='0xaa36a7')await connect(false)
})().catch(e=>status.textContent=error(e))
window.pos={on,legacyMode,api,ready,controls,target,get rate(){return rate},get connected(){return !!c},get size(){return legacyMode?100:1000}}
