const $=q=>document.querySelector(q),get=id=>$('#'+id)
const names=['Awkward','Funny','Social','Painful','Existential','Super Rare','Sacred','Absolute','Art']
const labels=['','Оставить','Не смешно','Непонятно','Повтор']
const param=new URLSearchParams(location.search).get('v')
const version=param==='3'?3:param==='2'?2:1
const revision=version>1,third=version===3
if(revision){
 get('versions').innerHTML='Черновик · <a style="color:var(--mint)" href="review.html">Исходная версия</a>'
 $('#gate h1').textContent=$('main h1').textContent=third?'Третья редакция':'Вторая редакция'
 get('filters').insertAdjacentHTML('afterbegin','<select id="changes" aria-label="Изменения"><option value="">Весь каталог</option><option value="flags">Твои 18 замен</option><option value="new">Все изменения</option><option value="same">Без изменений</option></select>')
}
if(revision){
 get('versions').innerHTML+=' · <a style="color:var(--mint)" href="?v='+(third?2:3)+'">'+(third?'Вторая':'Третья')+' редакция</a>'
 if(third){
  get('versions').innerHTML+='<p>Предварительный ранг из 1 000 · Категория до 60 баллов · Тема до 15 · Три числовых трейта до 20 · Форма до 5. У Absolute Silence всегда 100 баллов.</p>'
  get('changes').options[1].text='18 из первого отбора'
  get('filters').insertAdjacentHTML('afterbegin','<select id="form" aria-label="Форма текста"><option value="">Все формы</option><option value="after">The silence after…</option><option value="of">The silence of…</option><option value="free">Свободная форма</option></select>')
 }
}
const key='pos.review.v'+version,fields=[...$('#filters').children],limit=25
let all=[],marks={},page=0,filtered=[]
const post=async body=>{
 const r=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(r.status===503)throw Error('Эта редакция временно недоступна.')
 if(!r.ok)throw Error('Нужна подпись кошелька создателя. Попробуй ещё раз.')
 return r.json()
}
get('login').onclick=async()=>{
 get('login').disabled=true
 try{
 if(!window.ethereum)throw Error('Открой страницу в браузере с MetaMask.')
 const [address]=await ethereum.request({method:'eth_requestAccounts'})
 if(address.toLowerCase()!=='0xec9009baf888e3920af15e11b2181b2a146b22e0')throw Error('Выбери аккаунт 0xeC90…22e0 в кошельке.')
 const {message}=await post({action:'challenge'})
 const hex='0x'+Array.from(new TextEncoder().encode(message),n=>n.toString(16).padStart(2,'0')).join('')
 const signature=await ethereum.request({method:'personal_sign',params:[hex,address]})
 all=await post({signature,version})
 start()
 }catch(e){get('err').textContent=e.code===4001?'Подпись отменена.':e.message}
 finally{get('login').disabled=false}
}
function start(){
 get('gate').hidden=true;$('main').hidden=false
 names.forEach((s,k)=>get('category').add(new Option(s+' Silence · '+all.filter(x=>x.k===k).length,k)))
 for(const [id,values] of [['topic',all.map(x=>x.topic).filter(Boolean)],['trait',all.flatMap(x=>Object.keys(x.traits))]]){
 for(const s of [...new Set(values)].sort())get(id).add(new Option(s,s))
 }
 if(revision){
  get('changes').value=third?'new':'flags'
  for(const id of [...Array.from({length:25},(_,i)=>i+1),49,50,75])marks[id]={v:[1],note:''}
 }
 try{const old=JSON.parse(localStorage.getItem(key)||'null');if(old){marks=old.marks||{};page=old.page||0;fields.forEach(f=>f.value=old[f.id]||'')}}catch{}
 render()
}
const flagged=m=>m?.v.some(v=>v>1)
function save(){
 const entries=Object.values(marks)
 const count=entries.filter(m=>m.v.length).length
 $('progress').value=count
 get('counts').textContent='Оценено '+count+' / 1 000 · На доработку '+entries.filter(flagged).length+' · Осталось '+(1000-count)
 try{localStorage.setItem(key,JSON.stringify({marks,page,...Object.fromEntries(fields.map(f=>[f.id,f.value]))}));get('saved').textContent='Сохранено в браузере'}
 catch{get('saved').textContent='Автосохранение недоступно. Скачай отбор.'}
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function render(){
 const q=get('search').value.trim().toLowerCase().replace(/^#/,'')
 const status=get('state').value,order=get('sort').value
 filtered=all.filter(x=>{
 const m=marks[x.id]
 const changes=get('changes')?.value
 const form=get('form')?.value
 const kind=x.form
 return (!form||form===kind)&&(!changes||(changes==='flags'?x.flagged:changes==='new'?x.original:!x.original))&&
 (!q||x.original?.toLowerCase().includes(q)||x.line.toLowerCase().includes(q)||x.id===Number(q))&&
 (!status||(status==='0'?!m?.v.length:status==='edit'?flagged(m):status==='note'?m?.note?.trim():m?.v.includes(+status)))&&
 (get('category').value===''||x.k===+get('category').value)&&
 (!get('topic').value||x.topic===get('topic').value)&&
 (!get('trait').value||Object.hasOwn(x.traits,get('trait').value))
 }).sort((a,b)=>order==='line'?a.line.localeCompare(b.line):order==='short'?a.line.length-b.line.length:a[order]-b[order]||a.id-b.id)
 page=Math.max(0,Math.min(page,Math.ceil(filtered.length/limit)-1))
 const from=page*limit,rows=filtered.slice(from,from+limit)
 get('range').textContent=rows.length?(from+1)+'–'+(from+rows.length)+' из '+filtered.length:'Нет совпадений'
 get('prev').disabled=get('back').disabled=!page
 get('next').disabled=get('more').disabled=from+limit>=filtered.length
 get('list').innerHTML=rows.map(x=>{
 const m=marks[x.id]||{v:[],note:''}
 return '<article data-id="'+x.id+'"><div class="row"><div><strong>№ '+String(x.id).padStart(4,'0')+'　'+names[x.k]+' Silence</strong>　'+esc(x.topic||'')+'</div><small>Rank #'+x.rank+'　·　'+x.score.toFixed(2)+' pts'+(x.form?' · ранее #'+x.previousRank:'')+'</small></div>'+(x.form?'<small>Form · '+({after:'The silence after…',of:'The silence of…',free:'Free form'})[x.form]+' · '+x.formCount/10+'% · +'+x.formPoints.toFixed(2)+' pts</small>':'')+'<p lang="en">'+esc(x.line||'—')+'</p>'+(x.original?'<details style="margin-bottom:16px"><summary>'+(third?'Во второй редакции':'Было')+(x.flagged?' · из твоего отбора':'')+'</summary><p lang="en">'+esc(x.original)+'</p></details>':'')+'<div class="traits">'+Object.entries(x.traits).map(([k,v])=>'<span>'+esc(k)+' <b>'+v+(k==='Unspoken Words'?'':'%')+'</b></span>').join('')+'</div><div class="actions">'+labels.slice(1).map((l,i)=>'<button data-v="'+(i+1)+'" aria-pressed="'+m.v.includes(i+1)+'">'+l+'</button>').join('')+'</div><details '+(m.note?'open':'')+'><summary>Заметка или новая формулировка</summary><textarea rows="2" aria-label="Заметка №'+x.id+'">'+esc(m.note)+'</textarea></details></article>'
 }).join('')
 save()
}
function entry(id){return marks[id]??={v:[],note:''}}
get('list').onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const a=b.closest('article'),m=entry(a.dataset.id),v=+b.dataset.v
 m.v=m.v.includes(v)?m.v.filter(i=>i!==v):v===1?[1]:[...m.v.filter(i=>i!==1),v]
 for(const btn of a.querySelectorAll('button'))btn.setAttribute('aria-pressed',m.v.includes(+btn.dataset.v))
 save()
}
get('list').oninput=e=>{entry(e.target.closest('article').dataset.id).note=e.target.value;save()}
fields.forEach(f=>f.oninput=()=>{page=0;render()})
function move(n){page+=n;render();$('nav').scrollIntoView()}
get('next').onclick=get('more').onclick=()=>move(1)
get('prev').onclick=get('back').onclick=()=>move(-1)
get('reset').onclick=()=>{fields.forEach(f=>f.value=f.id==='sort'?'id':'');move(-page)}
get('export').onclick=()=>{
 const rows=all.filter(x=>marks[x.id]?.v.length||marks[x.id]?.note).map(x=>({id:x.id,description:x.line,category:names[x.k],...marks[x.id],labels:marks[x.id].v.map(i=>labels[i])}))
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({key,rows},null,2)],{type:'application/json'}));a.download=(revision?'silence-review-v'+version+'-':'silence-review-')+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
get('restore').onclick=()=>get('file').click()
get('file').onchange=async e=>{
 try{
 const data=JSON.parse(await e.target.files[0].text())
 if(data.key!==key||!Array.isArray(data.rows))throw Error()
 const next={}
 for(const x of data.rows){
 if(!all.some(y=>y.id===x.id&&y.line===x.description)||typeof x.note!=='string'||!Array.isArray(x.v)||!x.v.every(v=>[1,2,3,4].includes(v)))throw Error()
 next[x.id]={v:x.v,note:x.note}
 }
 if(confirm('Загрузить '+data.rows.length+' записей? Совпадающие пометки будут заменены.')){Object.assign(marks,next);render()}
 }catch{alert('Выбери JSON-файл отбора из этого каталога.')}finally{e.target.value=''}
}
