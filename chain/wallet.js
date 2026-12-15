import {BrowserProvider,ContractFactory,Contract,formatEther,getAddress,keccak256} from 'ethers'
import study from './study.json'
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
 const saved=location.hash.slice(1)||localStorage.getItem('study:'+address)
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
 if(!confirm('Deploy a new three-piece study and mint #0001 on Sepolia? Your wallet will show the gas fee.'))return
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
 localStorage.setItem('study:'+address,target)
 history.replaceState(null,'','#'+target)
 $('input').value=target
 clearInterval(timer);box.replaceChildren()
 const n=Number(await contract.supply())
 const header=document.createElement('section');box.append(header)
 link(header,'address/'+target,'Contract ↗ · '+n+' / 3')
 if(n<3&&await contract.creator()===address)button(header,'Mint #000'+(n+1),async()=>{
  await guard();await confirmTx(await contract.mint());await openStudy(target)
 })
 for(let id=1;id<=n;id++){
  const row=document.createElement('section');box.append(row)
  const mine=await contract.ownerOf(id)===address
  link(row,'token/'+target+'?a='+id,'#000'+id+(mine?' · Yours':''))
  if(!await contract.revealed(id)){
   if(mine)button(row,'Reveal silence',async()=>{
    await guard();await confirmTx(await contract.reveal(id));await openStudy(target,id)
   })
   else row.append('Sealed')
   continue
  }
  const line=await contract.scene(id)
  const play=button(row,'Play',()=>listen())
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
  if(autoplay===id)listen()
 }
 await balance()
}
