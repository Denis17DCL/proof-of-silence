import {BrowserProvider,ContractFactory,Contract,formatEther,getAddress,keccak256} from 'ethers'
import study from './direct.json'
const $=s=>document.querySelector(s),wallet=window.ethereum,box=$('#collection'),msg=$('output')
const network='0xaa36a7', explorer='https://sepolia.etherscan.io/'
let provider,signer,address,contract,busy=false,timer
function link(parent,path,label){
 const a=document.createElement('a')
 a.href=explorer+path;a.target='_blank';a.rel='noopener';a.textContent=label
 parent.append(a)
}
function button(parent,label,fn){
 const b=document.createElement('button')
 b.textContent=label;b.onclick=()=>run(fn);parent.append(b)
 return b
}
async function run(fn){
 if(busy)return
 busy=true;msg.textContent=''
 try{await fn()}catch(e){
 msg.textContent=e.code==='ACTION_REJECTED'||e.code===4001?'Request cancelled.':e.shortMessage||e.message||'Wallet unavailable.'
 }finally{busy=false}
}
async function guard(){
 if(await wallet.request({method:'eth_chainId'})!==network)throw Error('Switch to Ethereum Sepolia and reconnect.')
}
async function balance(){
 const value=await provider.getBalance(address)
 $('#account').textContent=address+' · '+formatEther(value)+' Sepolia ETH'
 $('#deploy').disabled=value===0n
 if(!value)msg.textContent='Get Sepolia ETH for gas, then refresh your balance.'
}
$('#connect').onclick=()=>run(async()=>{
 if(!wallet)throw Error('Open this page in a wallet browser or install an Ethereum wallet such as MetaMask.')
 await wallet.request({method:'eth_requestAccounts'})
 if(await wallet.request({method:'eth_chainId'})!==network)
  await wallet.request({method:'wallet_switchEthereumChain',params:[{chainId:network}]})
 await guard()
 provider=new BrowserProvider(wallet)
 signer=await provider.getSigner();address=signer.address
 wallet.on?.('accountsChanged',()=>location.reload())
 wallet.on?.('chainChanged',()=>location.reload())
 $('#connect').textContent='Refresh balance'
 $('#panel').hidden=false
 await balance()
 const saved=location.hash.slice(1)||localStorage.getItem('direct:'+address)
 if(saved)await openStudy(saved)
})
async function confirmTx(tx){
 $('#tx').replaceChildren()
 link($('#tx'),'tx/'+tx.hash,'View transaction ↗')
 msg.textContent='Waiting for Sepolia confirmation…'
 await tx.wait()
 msg.textContent='Confirmed'
}
$('#deploy').onclick=()=>run(async()=>{
 await guard()
 if(!confirm('Deploy a personal 100-edition test contract on Sepolia? Your wallet will show the gas fee.'))return
 const c=await new ContractFactory(study.abi,study.bytecode,signer).deploy()
 await confirmTx(c.deploymentTransaction())
 await openStudy(c.target)
})
$('form').onsubmit=e=>{e.preventDefault();run(()=>openStudy($('input').value.trim()))}
async function openStudy(value,autoplay=0){
 await guard()
 const target=getAddress(value)
 if(keccak256(await provider.getCode(target))!==study.hash)throw Error('This address does not match the Sepolia study contract.')
 contract=new Contract(target,study.abi,signer)
 localStorage.setItem('direct:'+address,target)
 history.replaceState(null,'','#'+target)
 $('input').value=target
 clearInterval(timer);box.replaceChildren()
 const n=Number(await contract.supply())
 const header=document.createElement('section');box.append(header)
 link(header,'address/'+target,'Contract ↗ · '+n+' / 100')
 const pending=await contract.pending()
 if(pending){
  const wait=document.createElement('p');box.append(wait)
  wait.textContent='Waiting for Chainlink · Request '+pending
  setTimeout(async()=>{
   if(location.hash!=='#'+target)return
   if(busy)return
   run(async()=>{if(await contract.pending())await openStudy(target);else await openStudy(target,n)})
  },15000)
 }else if(n<100&&await contract.creator()===address){
  const form=document.createElement('div')
  form.innerHTML='<label>Offer in USD · rarity boost capped at $100<input type="number" min="1" step=".01" value="1"></label><p></p>'
  box.append(form)
  const amount=form.querySelector('input'),note=form.querySelector('p')
  let quote
  button(form,'Get quote',async()=>{
   mint.disabled=true
   await guard()
   if(!amount.checkValidity()||!amount.value)throw Error('Choose at least $1.')
   const cents=BigInt(Math.round(amount.valueAsNumber*100))
   const g=BigInt(await provider.send('eth_gasPrice',[]))
   const [rate,fee]=await contract.quote(g)
   const art=(cents*10n**24n+rate-1n)/rate
   const opts={gasPrice:g,type:0,value:art+fee}
   const gas=await contract.mint.estimateGas(art,opts)
   quote={art,opts,at:Date.now()}
   note.style.whiteSpace='pre-line'
   note.textContent=['Sepolia ETH','Offer (refunded)  '+formatEther(art),'Chainlink  '+formatEther(fee),'Network estimate  '+formatEther(gas*g),'Total before refund  '+formatEther(opts.value+gas*g),'Estimated net cost  '+formatEther(fee+gas*g),'Quote valid for 60s. Keep the quoted gas price.'].join('\n')
   mint.disabled=false
  })
  const mint=button(form,'Mint test NFT',async()=>{
   await guard()
   if(Date.now()-quote.at>60000)throw Error('Refresh quote.')
   mint.disabled=true
   await confirmTx(await contract.mint(quote.art,quote.opts))
   await openStudy(target)
  })
  mint.disabled=true
  amount.oninput=()=>{mint.disabled=true;note.textContent=''}
 }
 for(let id=n;id>=1;id--){
  const row=document.createElement('section');box.append(row)
  link(row,'token/'+target+'?a='+id,'#'+String(id).padStart(4,'0'))
  const slot=await contract.assigned(id)
  if(!slot){row.append('Sealed');continue}
  const play=button(row,'Reveal',async()=>{
   const line=await contract.scene(slot)||'Listening to …'
   row.firstChild.textContent='#'+String(id).padStart(4,'0')+' · '+await contract.category(slot)
   play.textContent='Play'
   play.onclick=listen
  function listen(){
   const active=play.dataset.active
   clearInterval(timer)
   box.querySelectorAll('blockquote').forEach(el=>el.remove())
   box.querySelectorAll('[data-active]').forEach(b=>{delete b.dataset.active;b.textContent='Play'})
   if(active)return
   const quote=document.createElement('blockquote');quote.textContent=line;row.append(quote)
   play.dataset.active='yes'
   const start=performance.now()
   function tick(){
    const left=30-Math.floor((performance.now()-start)/1000)
    if(left<=0)return listen()
    play.textContent='Stop · 00:'+String(left).padStart(2,'0')
   }
   tick();timer=setInterval(tick,200)
  }
  })
 }
 await balance()
}
