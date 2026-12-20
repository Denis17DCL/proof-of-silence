async function report(){
 const ms=playing?Math.min(30000,Math.floor(performance.now()-start*1000)):0
 const delta=ms-sent
 if(playing)sent=ms
 if(delta>0&&list[index]&&!list[index].sample&&(!list[index].public||list[index].mine)){
 const key='silence.ms.'+(pos.on?pos.target:'')+list[index].id
 try{localStorage.setItem(key,String(Number(localStorage.getItem(key)||0)+delta))}catch{}
 }
 try{
 if(pos.preview)return
 const r=await fetch('/api/proof?op=minutes',delta>0?{method:'POST',body:String(delta),keepalive:true}:{})
 if(r.ok)$('#minutes').textContent=(Number(await r.text())/60000).toFixed(2)
 }catch{}
}
report();setInterval(()=>{if(playing)report()},15000);setInterval(()=>{if(!playing)report()},60000)
onpagehide=()=>{if(playing)load(index)}
const art=URL.createObjectURL(new Blob([Uint8Array.from(atob($('canvas').toDataURL().split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'})), price=$('#price'),buy=$('#buy')
const names=['Awkward','Funny','Social','Painful','Existential','Super Rare','Sacred','Absolute','Art'],counts=[250,250,200,150,80,10,9,1,50]
let remaining=[],request=0
async function api(path,data={}){
 if(pos.on)return pos.api(path,data)
 try{
 const r=await fetch('/api/proof?op='+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw Object.assign(Error(),{status:r.status})
 $('#notice').textContent=''
 return await r.json()
 }catch(e){$('#notice').textContent=e.status===403?'Use the same browser and profile you minted with.':path==='reveal'?'Your edition is saved. Try Reveal again.':path==='mint'?'Mint status unknown. Check My Collection before retrying.':'Connection interrupted. Refresh this page to try again.';;throw e}
}
const number=x=>'#'+String(x.id).padStart(4,'0')
function traits(x){
 if(!x.topic)return ''
 if(pos.v7)return '<small>'+x.topic+' · Rank #'+x.rank+' · '+x.score+' points</small>'+badges(x)
 return '<details class="rank"><summary>'+x.topic+' · Rank #'+x.rank+' / 1,000</summary><p>'+x.score.toFixed(2)+' points<br>Category '+x.parts[0]+' · Theme '+x.parts[1]+' · Traits '+x.parts[2]+(x.format?' · Form '+x.parts[3]:'')+'</p></details>'+badges(x)
}
const rarityNotes=[
'The pause after a mistake, while everyone decides who will acknowledge it first.',
'The instant before somebody breaks. Sometimes the effort to stay quiet is the funniest part.',
'What passes between people when a glance, a gesture or an unanswered message says enough.',
'The words arrive too late. These scenes linger on what someone wishes they had said.',
'A small interruption in ordinary life leaves room for a very large question.',
'Ten impossible sounds. Try to imagine one and notice what your mind puts in its place.',
'Nine moments of stillness. A prayer, a breath, a room where everyone quietly waits together.',
'The only piece without a description, theme or numeric traits. For 30 seconds, the player reads “Listening to …”. It holds rank #1 with 100 points.',
'Fifty encounters with contemporary art, its price tags and the people paid to explain it.'
]
function curatorWords(x){return (300+((x.id*7919)%9701)).toLocaleString('en-US')}
function badges(x){
 return '<div class="traits">'+Object.entries(x.traits).map(([name,value])=>'<span>'+name+' <strong>'+value+(name==='Unspoken Words'?'':'%')+'</strong></span>').join('')+(x.format?'<span>Description Form <strong>'+x.format+'</strong></span>':'')+'<span>Imaginary museum label · <strong>'+curatorWords(x)+' words</strong> · unscored</span></div>'
}
const order=$('#myOrder')
const money=n=>n==null?'—':'$'+n.toLocaleString('en-US',{maximumFractionDigits:2})
const facts=x=>(pos.on&&pos.legacyMode?'Sepolia':money(x.price))+' · '+x.plays+(x.plays===1?' play':' plays')
try{order.value=localStorage.getItem('proof.order')||'recent'}catch{}
if(!order.value)order.value='recent'
function minutesOwned(){
 let ms=0
 try{for(const x of list)ms+=Number(localStorage.getItem('silence.ms.'+(pos.on?pos.target:'')+x.id)||0)}catch{}
 if(playing&&!list[index]?.sample)ms+=Math.max(0,Math.min(30000,performance.now()-start*1000)-sent)
 return (ms/60000).toFixed(2)+' min'
}
setInterval(()=>{if(!$('#collection').hidden&&$('#myTime'))$('#myTime').textContent=minutesOwned()},1000)
function renderCollection(){
 const cost=items.reduce((n,x)=>n+Math.round(100*(x.price||0)),0)/100
 const best=list.some(x=>x.rank)?'#'+String(Math.min(...list.map(x=>x.rank))).padStart(3,'0'):'—'
 $('#personal').innerHTML=`<div><strong>${items.length}</strong><span>Collected</span></div><div><strong>${best}</strong><span>Best Rank</span></div><div><strong id="myTime">${minutesOwned()}</strong><span>Silence Enjoyed</span></div><div><strong>${money(cost)}</strong><span>Spent on Nothing</span></div>`
 $('#sorting').hidden=!items.length
 const key=order.value
 const sorted=items.slice().sort((a,b)=>{
 if(!a.id||!b.id)return Number(!!a.id)-Number(!!b.id)
 if(key==='recent')return 0
 return (key==='plays'||key==='price')?b[key]-a[key]:a[key]-b[key]
 })
 $('#items').innerHTML=items.length?sorted.map(card).join(''):'<div><img width="180" alt="" src="'+art+'"><p>Mint a piece to begin your collection.</p></div>'
}
order.onchange=()=>{
 try{localStorage.setItem('proof.order',order.value)}catch{}
 if(inlineCard)load(index)
 renderCollection()
}
function proofLink(x){
 return pos.on&&pos.target?.toLowerCase()==='0x92df721d5064c5d951bb424015e6f83851894756'&&x.published?
  `<a class="proofLink" href="/proof.html?id=${Number(x.id)}">View proof ↗</a>`:''
}
function card(x){
 if(!x.id&&pos.v7)return '<div class="piece"><a href="#sealed/'+x.key+'"><small>SEALED · #'+Number(x.key)+'</small><img alt="" src="'+art+'">'+(x.pending?'Please remain silent…':'Reveal my silence →')+'</a></div>'
 if(!x.id&&pos.manual)return '<div class="piece"><a href="#sealed/'+x.key+'"><small>SEALED · #'+Number(x.key)+'</small><img alt="" src="'+art+'">Proof of Silence<small>'+(x.slot?'INSCRIBE →':'PLEASE REMAIN SILENT…')+'</small></a></div>'
 if(!x.id)return '<div class="piece"><a href="#sealed/'+x.key+'"><small>SEALED</small><img alt="" src="'+art+'">Unrevealed silence<small>REVEAL →</small></a></div>'
 return `<div class="piece"><div><small>PROOF OF SILENCE ${number(x)}</small><div class="artwork">${x.k===7?'':'<img alt="" src="'+art+'" style="filter:hue-rotate('+hue[x.k]+'deg)">'}</div>${names[x.k]} Silence</div><button class="quick" data-id="${x.id}" data-number="${number(x)}" aria-label="Play ${number(x)}">▶</button><div class="clock">00:00 / 00:30</div><div class="scene" aria-live="polite"></div><div class="facts">${facts(x)}</div>${traits(x)}${proofLink(x)}</div>`
}
$('#result').onclick=$('#grid').onclick=$('#items').onclick=e=>{
 const btn=e.target.closest('.quick')
 if(!btn)return
 const card=btn.closest('.piece,.tile')
 if(inlineCard===card)return load(index)
 if(card.matches('.tile')){
  load(0)
  list=[{...editions[Number(btn.dataset.id)-1],public:true}]
  menu.replaceChildren(new Option(number(list[0])))
 }
 const n=list.findIndex(x=>x.id===Number(btn.dataset.id))
 if(n<0)return
 load(n);inlineCard=card;btn.disabled=true;toggle()
}
let demoRate=1500
$('#rate').textContent=demoRate.toLocaleString('en-US')
function odds(){
 if(pos.on)demoRate=pos.rate
 let usd=price.valueAsNumber,valid=price.checkValidity()&&usd>=1
 pos.previewCost?.(valid?usd:0)
 const pool=remaining.reduce((a,b)=>a+b,0)
 const boost=valid?Math.log10(Math.min(100,usd)):0
 const weights=[1,1,1,1,1,1+1.5*boost,1+2*boost,1+4*boost,1]
 const sums=names.map(()=>0)
 remaining.forEach((n,k)=>sums[k]=n*weights[k])
 const sum=sums.reduce((a,b)=>a+b,0)
 $('#remaining').textContent='MINT ODDS　 /　 '+pool+' LEFT'
 const rare=a=>a[5]+a[6]+a[7]
 $('#base').textContent=pool?'$1 · '+(100*rare(remaining)/pool).toFixed(2)+'%':'Sold out'
 $('#combined').textContent=!sum?'':!valid?'Enter $1 or more':(100*rare(sums)/sum).toFixed(2)+'% at $'+usd.toLocaleString('en-US',{maximumFractionDigits:2})
 for(const btn of document.querySelectorAll('#presets button'))btn.setAttribute('aria-pressed',String(valid&&Number(btn.textContent.slice(1))===usd))
 $('#bars').innerHTML=counts.map((_,k)=>k).sort((a,b)=>counts[b]-counts[a]).map(k=>{
 const name=names[k]
 const pct=sum?sums[k]/sum*100:0
 return '<div class="row">'+name+' Silence<strong>'+pct.toFixed(2)+'%</strong></div><div class="bar"><div style="width:'+pct+'%"></div></div>'
 }).join('')
 $('#eth').textContent=valid&&pos.on&&!demoRate?'Connect wallet':valid?(usd/demoRate).toFixed(6)+' ETH':'Minimum $1.00'
 buy.disabled=pos.queued||!valid||!sum||!!window.minting
 buy.textContent=pos.queued?"Transaction pending":pos.on&&!pos.connected?'Connect wallet':sum?'Mint your moment of silence':'Sold out'
 return {pool,weights,sum}
}
price.oninput=odds
for(let n of [1,5,25,100,200,500]){
 let btn=document.createElement('button');btn.textContent='$'+n
 btn.onclick=()=>{price.value=n;odds()};$('#presets').append(btn)
}
buy.onclick=async()=>{
 if(window.minting)return
 if(buy.disabled)return
 buy.disabled=true
 window.minting=true;buy.textContent='Minting…'
 try{
 const minted=await api('mint',{price:price.value})
 if(pos.on&&!pos.v7)waitStart(minted.key,true)
 location.hash='sealed/'+minted.key
 }catch(e){if(pos.on){$('#mintStatus').hidden=false;$('#mintStatus').textContent=e.message}}finally{window.minting=false;odds()}
}
const waitStarts=new Map()
function waitStart(id,fresh=false){
 const key='pos.wait.'+pos.target.toLowerCase()+'.'+id
 let start=waitStarts.get(key)
 if(!fresh&&!start)try{start=Number(localStorage.getItem(key))}catch{}
 if(fresh||!start||start>Date.now()){
  start=Date.now()
  try{localStorage.setItem(key,String(start))}catch{}
 }
 waitStarts.set(key,start)
 return start
}
function tickWait(){
 const clock=$('#waitClock')
 if(!clock||$('#mint').hidden)return
 const left=(pos.preview?5:60)-Math.floor((Date.now()-Number(clock.dataset.start))/1000)
 const seconds=Math.abs(left)
 const pad=n=>String(n).padStart(2,'0')
 clock.textContent=(left<0?'+':'')+pad(Math.floor(seconds/60))+':'+pad(seconds%60)
 $('#waitLabel').textContent=left>=0?'Estimated time remaining':'Beyond the estimate · still waiting'
}
setInterval(tickWait,1000)
function showResult(x){
 if(pos.on){
 const panel=$('#result')
 panel.innerHTML='<small>'+(pos.preview?'V7 PREVIEW':pos.main?'ETHEREUM':'SEPOLIA')+' · #'+Number(x.key)+'</small><h1>Please remain silent…</h1><p>Keep this page open or return to My Collection.</p><a href="#collection">My Collection</a>'
 if(!x.slot&&(!pos.v7||x.pending)){
  panel.querySelector('h1').insertAdjacentHTML('afterend','<time id="waitClock" role="timer"></time><small id="waitLabel"></small>')
  if(!pos.preview)panel.querySelector('p').textContent='Chainlink is choosing your nothing…'
  $('#waitClock').dataset.start=waitStart(x.key)
  tickWait()
 }
 if(x.slot&&!pos.manual){
 panel.querySelector('h1').textContent=pos.main?'Publishing on Ethereum':'Publishing on Sepolia'
 panel.querySelector('p').textContent='Automatic publication · Keep this page open or return later. No further signature needed.'
 }
 pos.controls(panel,x)
 return
 }
 const el=$('#result')
 el.innerHTML='<small>DEMO MINT COMPLETE</small><img alt="" src="'+art+'"><h1>Your silence is sealed.</h1><p>Reveal to make this edition playable by everyone in Explore.</p><button class="cta" id="reveal">Reveal silence</button><a href="#collection">My Collection</a>'
 $('#reveal').onclick=async e=>{
 const button=e.currentTarget, seq=request
 button.disabled=true
 try{
 const result=await api('reveal',{key:x.key})
 if(request===seq)await route()
 }catch{button.textContent='Retry reveal'}finally{button.disabled=false}
 }
}
async function route(){
 const seq=++request
 load(0)
 let [page,id]=(location.hash.slice(1)||'about').split('/')
 let state
 try{state=await api('state')}catch(e){
  if(!pos.on||page!=='mint')throw e
  $('#mint').hidden=false
  $('#mintStatus').hidden=false
  $('#mintStatus').textContent='Could not load mint data. Refresh your wallet connection. '+$('#chainStatus').textContent
  return
 }
 if(pos.on&&!pos.connected&&!['about','explore'].includes(page))$('#chainStatus').textContent||=pos.main?'Connect your wallet to load Ethereum.':'Connect your wallet to load Sepolia.'
 if(seq!==request)return
 items=state.items;remaining=state.remaining
 list=items.filter(x=>x.id)
 menu.replaceChildren(...list.map(x=>new Option(number(x))))
 const sealed=page==='sealed'?items.find(x=>x.key===id):page==='mint'&&!pos.on?items.find(x=>!x.id):null

 if(sealed)page='mint'
 else if(page!=='explore'&&page!=='about'&&page!=='collection'&&page!=='mint'){
 page=items.length?'collection':'explore'
 if(id&&!list.some(x=>x.id===Number(id)))page=items.length?'collection':'mint'
 }
 const sample=page==='about'
 $('#listen').classList.toggle('sample',sample)
 $('article').hidden=!sample
 for(const m of document.querySelectorAll('main'))m.hidden=m.id!==(sample?'listen':page)
 for(const a of document.querySelectorAll('.links a'))a.classList.toggle('active',a.hash==='#'+page)

 if(sample){
 list=[
  [8,'The sound of one hand clapping.'],
  [6,'God’s silence after yet another prayer.'],
  [2,'The silence in a crypto project’s group chat after the token drops 99%.']
 ].map(([k,line],i)=>({sample:true,id:0,k,line,traits:{}}))
 menu.replaceChildren(...list.map((_,i)=>new Option('Preview '+(i+1))))
 }
 load(Math.max(0,list.findIndex(x=>x.id===Number(id))))
 $('#items').innerHTML=''
 if(page==='mint'){
 $('#form').hidden=!!sealed;$('#odds').hidden=!!sealed||!!pos.preview;$('#result').hidden=!sealed
 if(sealed?.id){
  const result=$('#result')
  result.innerHTML='<div style="max-width:460px;margin:auto">'+card(sealed)+'</div><a href="#mint">Mint again</a><a href="#collection">My Collection</a>'
  if(pos.on&&!pos.manual&&!pos.v7){
 pos.controls(result,sealed)
 const reveal=document.createElement('button')
 reveal.className='cta'; reveal.textContent='Reveal silence'
 const card=result.firstChild;card.hidden=true
 reveal.onclick=()=>{card.hidden=false;reveal.remove();card.querySelector('.quick').focus({preventScroll:true})}
 result.prepend(reveal)
 
 }else result.querySelector('.quick').focus({preventScroll:true})
 }else if(sealed)showResult(sealed);else odds()
 }
 if(page==='explore')explore(id)
 if(page==='collection')renderCollection()
 scrollTo(0,0)
 if(page==='collection'&&Number(id)){
  const target=$('#items button[data-id="'+Number(id)+'"]')
  if(target){target.focus({preventScroll:true});target.closest('.piece').scrollIntoView({block:'center'})}
 }
}
const hue=[-40,235,0,160,90,245,265,0,212]
const definitions=[
['Awkwardness','How desperately you want someone to say something.'],
['Emptiness','The measurable amount of nothing.'],
['Loneliness','How alone you feel in a room full of people.'],
['Inner Peace','The freedom to leave yourself unexplained.'],
['Emotional Damage','How long the moment stays with you. Therapy costs extra.'],
['Spiritual Depth','How close this silence brings you to enlightenment.'],
['Unspoken Words','Everything you meant to say, counted word by word.'],
['Artistic Pretentiousness','How long you can stare at a wall socket before the guard tells you it’s a wall socket.']]
const sets=[[0,6,4],[0,7,3],[6,2,0],[4,2,1],[1,5,7],[5,1,7],[3,5,6],[],[7,0,1]]
const categoryOrder=[7,6,5,8,4,3,2,0,1]
const homeV6=pos.on&&!pos.v7&&!pos.main&&!pos.legacyMode&&pos.target.toLowerCase()==='0x92df721d5064c5d951bb424015e6f83851894756'
$('#homeMore').hidden=!homeV6
if(!homeV6&&$('#chainMark'))$('#chainMark').textContent='ABOUT THE PROJECT'
if(pos.v7)$('article p:nth-of-type(3)').textContent='Mint a sealed NFT. Choose when to reveal it and discover your piece.'
if(homeV6)$('#homeRarities').innerHTML=categoryOrder.map(k=>{
 const traits=sets[k].map(i=>definitions[i][0]).join(' · ')
 return `<details><summary><span>${names[k]} Silence</span><span aria-label="${counts[k]} editions">${counts[k]}</span><span>${counts[k]/10}%</span></summary><p>${rarityNotes[k]}</p>${traits?'<small>'+traits+'</small>':''}</details>`
}).join('')
const themeGuide={"Contemporary Art": [23, "The pause between “I could do that” and “Then why didn’t you?”"], "Art Market": [13, "The seconds between the last bid and the fall of the hammer."], "Performance": [14, "A whole room holding its breath, unsure whether applause would ruin the piece."], "Countries": [16, "The moment a familiar gesture means something entirely different across a border."], "Science": [18, "The lab goes quiet. Someone runs the experiment again."], "Literature": [17, "You close the book and sit with someone who never existed."], "Philosophy": [98, "A perfectly ordinary question keeps you awake until sunrise."], "Music": [17, "The conductor’s hands are still up. The last note is gone."], "Cinema": [18, "The credits roll. The people you came with are waiting for you to stand up."], "Technology": [19, "A blinking cursor where a reply ought to be."], "History": [17, "The room just before someone signs a document that will redraw a map."], "Sport": [16, "The ball is in the air. Fifty thousand people forget to breathe."], "Everyday Life": [713, "A fork stops halfway to someone’s mouth. You replay what you just said."]}
const topics=['Contemporary Art','Art Market','Performance','Countries','Science','Literature','Philosophy','Music','Cinema','Technology','History','Sport','Everyday Life']
const theme=$('#theme'),sortRank=$('#sortRank')
topics.forEach(t=>theme.add(new Option(t)))
const rarity=$('#rarity'),statusFilter=$('#status'),lookup=$('#lookup')
names.forEach(n=>rarity.add(new Option(n+' Silence')))
let editions=[],offset=0,tab=''
function controls(x){
 return `<button class="quick" data-id="${x.id}" data-number="${number(x)}" aria-label="Play ${number(x)}">▶</button><div class="clock">00:00 / 00:30</div><div class="scene" aria-live="polite"></div>`
}
function tile(x){
 const status=x.mine?'Owned':x.status
 const cap='<div class="cap">'+number(x)+'<strong>'+status+'</strong></div>'
 if(x.k===7)return '<div class="tile black">'+cap+(x.k==null?'':controls(x)+proofLink(x))+'</div>'
 if(x.k==null)return '<div class="tile">'+cap+'<div class="ring '+(x.status==='Minted'?'sealed':'')+'"><svg width="18" height="21" viewBox="0 0 18 21" fill="none" stroke="currentColor"><rect x="2" y="9" width="14" height="10" rx="2"/><path d="M5 9V6a4 4 0 0 1 8 0v3M9 13v3"/></svg></div><small>'+(x.status==='Minted'?'SEALED':'LOCKED')+'</small></div>'
 return '<div class="tile">'+cap+'<img alt="" src="'+art+'" style="filter:hue-rotate('+hue[x.k]+'deg);transform:rotate('+x.id*31+'deg)"><h3>'+names[x.k]+' Silence</h3><small>HOLDER '+x.holder+'</small>'+traits(x)+controls(x)+proofLink(x)+'</div>'
}
function renderGrid(){
 if(inlineCard?.matches(".tile"))load(0)
 const q=lookup.value.trim().replace(/^#/,'')
 const results=editions.filter(x=>(!theme.value||x.topic===theme.value)&&(!q||x.id===Number(q))&&(!statusFilter.selectedIndex||x.status===statusFilter.value||statusFilter.value==='Owned'&&x.mine)&&(!rarity.selectedIndex||x.k===rarity.selectedIndex-1))
 if(!sortRank.selectedIndex)results.sort((a,b)=>Number(b.k!=null)-Number(a.k!=null))
 if(sortRank.selectedIndex===2)results.sort((a,b)=>(a.rank||1001)-(b.rank||1001))
 const pages=Math.ceil(results.length/24)
 offset=Math.max(0,Math.min(offset,pages-1))
 $('#matches').textContent=results.length.toLocaleString('en-US')+' / 1,000'
 $('#grid').innerHTML=results.slice(offset*24,offset*24+24).map(tile).join('')||'<p>No matching editions.</p>'
 $('#pages').hidden=pages<2
 $('#pages span').textContent=(offset+1)+' / '+pages
 $('#pages button').disabled=!offset
 $('#pages button:last-child').disabled=offset+1>=pages
}
for(const el of [lookup,rarity,statusFilter,theme,sortRank])el.oninput=()=>{offset=0;renderGrid()}
$('#pages').onclick=e=>{if(e.target.tagName==='BUTTON'){offset+=e.target=== $('#pages button')?-1:1;renderGrid();$('#filters').scrollIntoView()}}
async function explore(section){
 const seq=request
 tab=['themes','traits','rarities','stats'].includes(section)?section:''
 $('#collectionIntro').hidden=pos.legacyMode
 $('#gallery').hidden=!!tab;$('#guide').hidden=!tab
 for(const a of document.querySelectorAll('#tabs a'))a.classList.toggle('active',a.hash==='#explore'+(tab?'/'+tab:''))
 const guide=$('#guide')
 if(tab==='themes'){
 guide.innerHTML='<p>A theme sets the scene. The rarer it is within its category, the more it adds to the score, up to 15 points. Counts below cover all 999 themed editions. Absolute Silence has no theme.</p>'+topics.map(t=>{
 const [count,description]=themeGuide[t]
 return '<div class="entry"><div><h3>'+t+'</h3><small>'+count+' EDITIONS</small></div><p>'+description+'</p></div>'
 }).join('')
 return}
 if(tab==='traits'){
 guide.innerHTML='<div class="entry"><h3>Imaginary museum label</h3><div><p class="museum">The artist said nothing. The curator was paid by the word.</p><p>This number imagines how many words a curator would need to explain 30 seconds of silence. It earns no rarity points. The curator has appealed.</p></div></div><p>Each edition has a theme and three numeric traits, except Absolute Silence. <a href="#explore/themes" style="color:var(--mint)">Explore all 13 themes →</a> Scores are percentages. Unspoken Words is a count.</p>'+definitions.map(([label,desc])=>'<div class="entry"><h3>'+label+'</h3><p>'+desc+'</p></div>').join('')
 return}
 if(tab==='rarities'){
 const v3=pos.current||(!pos.connected&&pos.on&&!pos.legacyMode)
 const rows=categoryOrder.map(k=>{
  const traits=sets[k].map(i=>definitions[i][0]).join(' · ')
  return `<div class="entry"><div><h3>${names[k]} Silence</h3><div class="supply">${counts[k]} / 1,000 · ${counts[k]/10}%</div></div><div><p>${rarityNotes[k]}</p>${traits?'<p class="traitList">'+traits+'</p>':''}</div></div>`
 }).join('')
 guide.innerHTML='<small>1,000 NFTS　 /　 9 CATEGORIES</small><p class="rarityIntro">Of the 1,000 silences, 999 begin with words. One gives you no scene to imagine. That single edition is Absolute Silence.</p><p>The three rarest categories account for 20 works, or 2% of the collection. The percentages below show the full edition sizes. Your <a style="color:var(--mint)" href="#mint">mint odds</a> depend on your offer and the works still available.</p>'+rows+'<h3>How rank works</h3><p>A smaller category gives a piece more starting points. Sacred Silence starts at 40.92 points and Super Rare Silence at 40. A Super Rare piece can still outrank a Sacred one through its theme, traits and wording.</p><p>Each score is fixed across all 1,000 works, including sealed pieces. Equal scores share a rank. Paying more can change your odds of drawing a category. It never adds points to the NFT.</p><details class="math"><summary>Score breakdown · 60 + 15 + '+(v3?'20 + 5':'25')+'</summary><p>Category · up to 60 points. A category with 100 editions earns 20 points, with 10 editions 40. The formula is 20 × log₁₀(1,000 / supply).</p><p>Theme · up to 15 points. We measure the share of editions in the same category with this theme.</p><p>Traits · up to '+(v3?20:25)+' points. For each trait we measure the share in the same category with an equal or higher value. We average the three bonuses.</p><p>For each share p, the bonus fraction is min(1, −log₁₀(p) / 2). A 10% share earns half the available points, 1% or less earns all. Each component is rounded to two decimals before ranking.</p></details><h3>Description form</h3><p>The wording of a piece contributes up to 5 points. Less common forms earn more. Form does not affect mint odds.</p>'+[
 ['The silence after…','500 · 50% · 0.75 pts','The moment just after something happens.'],
 ['The silence of…','299 · 29.9% · 1.31 pts','A person, place or thing whose silence you imagine.'],
 ['Free form','200 · 20% · 1.75 pts','The scene leaves you to find the silence.']
 ].map(([name,stats,text])=>'<div class="entry"><div><h3>'+name+'</h3><small>'+stats+'</small></div><p>'+text+'</p></div>').join('')+'<p>Absolute Silence has no description or form. It keeps rank #1.</p>'
 return}
 const data=await api('explore')
 if(seq!==request||inlineCard)return
 if(tab==='stats'){
 const metrics=[['Minted',data.cards.length+' / '+(pos.on?pos.size:1000)],[pos.manual?'Inscribed':'Revealed',data.cards.filter(x=>x.k!=null).length],['Unique holders',data.holders],['Total silence',$('#minutes').textContent+' min'],['Most listened silence',data.top?number({id:data.top[0]})+' · '+data.top[1]+' plays':'—'],['Average price of nothing',data.avg==null?'—':'$'+data.avg.toFixed(2)]]
 if(pos.manual||pos.v7)metrics.splice(2,0,['Still sealed',data.cards.filter(x=>x.k==null).length])
 guide.innerHTML='<div id="metrics">'+metrics.map(([name,v])=>'<div><small>'+name.toUpperCase()+'</small><strong>'+v+'</strong></div>').join('')+'</div><p>'+(pos.on?'Wallet holders · Plays on this device · Global minutes include previews.':'Demo activity · Holders are browser profiles.')+'</p>'
 return}
 const map=new Map(data.cards.map(x=>[x.id,x]))
 editions=Array.from({length:pos.on?pos.size:1000},(_,i)=>{const x=map.get(i+1);return {id:i+1,...x,status:!x?'Unminted':x.k==null?'Minted':pos.manual?'Inscribed':'Revealed'}})
 renderGrid()
}
setInterval(()=>{if(!inlineCard&&!document.hidden&&!$('#explore').hidden&&(!tab||tab==='stats'))explore(tab)},60000)
window.refreshChain=route
onhashchange=route
pos.ready.then(route)
setInterval(async()=>{
 if(pos.inscribing||!pos.on||!pos.connected||playing||window.minting||document.hidden)return
 if(location.hash.startsWith('#sealed/')&&$('#waitClock')){
  const seq=request,id=location.hash.split('/')[1]
  const state=await api('state')
  const x=state.items.find(item=>item.key===id)
  if(seq===request&&(!x||x.id||x.slot||(pos.v7&&!x.pending)))await route()
 }else if(location.hash.startsWith('#sealed/')&&!pos.v7&&$('#result h1'))await route()
 else if(location.hash==='#collection'){
 const seq=request,state=await api('state')
 if(seq===request&&!playing&&JSON.stringify(state.items)!==JSON.stringify(items))await route()
 }
},pos.preview?500:12000)

