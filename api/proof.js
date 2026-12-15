import {get,put,head,list} from '@vercel/blob'
import {randomBytes,randomInt,createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
const catalog=JSON.parse(gunzipSync(Buffer.from(process.env.SILENCE_CATALOG,'base64')).toString())
const uid=()=>randomBytes(24).toString('hex')
const hash=s=>createHash('sha256').update(s).digest('hex')
function details(p){
 const {key,line,...meta}=catalog[p.i]
 return meta
}
const marker=p=>'reveals/'+hash(p.owner+':'+p.key)+'.json'
async function opened(p){
 if(p.open)return true
 const saved=await get(marker(p),{access:'private',useCache:false})
 if(!saved)return false
 return (await new Response(saved.stream).json()).id===p.i+1
}
async function syncReveals(rows){
 if(!rows.some(p=>!p.open))return
 let cursor
 do{
 const page=await list({prefix:'reveals/',limit:1000,cursor})
 const seen=new Set(page.blobs.map(b=>b.pathname))
 for(const p of rows)if(!p.open&&seen.has(marker(p)))p.open=true
 cursor=page.hasMore?page.cursor:undefined
 }while(cursor)
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const op=new URL(req.url,'https://localhost').searchParams.get('op')
 const send=(n,v)=>res.status(n).json(v)
 if(!['state','explore','mint','play','minutes','reveal'].includes(op))return send(404,{})
 if(req.headers['sec-fetch-site']==='cross-site')return send(403,{})
 if(op!=='minutes'&&(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')))return send(400,{})
 const cookie=req.headers.cookie?.match(/(?:^|; *)proof=([a-f0-9]{48})(?:;|$)/)?.[1]
 const session=cookie||uid()
 if(!cookie&&op==='state')res.setHeader('Set-Cookie','proof='+session+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=31536000')
 if(!cookie&&!['state','minutes','explore'].includes(op))return send(403,{})
 const owner=hash(session)
 const file=op==='minutes'?'minutes.json':'editions.json'
 for(let attempt=0;attempt<5;attempt++){
 const old=await get(file,{access:'private',useCache:false})
 const db=old?await new Response(old.stream).json():{rows:[],ms:0}
 const rows=db.rows,mine=rows.filter(r=>r.owner===owner)
 if(op==='reveal'){
  const p=mine.find(p=>p.key===req.body?.key)
  if(!p)return send(403,{})
  if(!p.open){
   // Each edition has its own immutable outcome. Concurrent retries write identical data.
   await put(marker(p),JSON.stringify({id:p.i+1}),{access:'private',addRandomSuffix:false,allowOverwrite:true})
  }
  return send(200,{...details(p),key:p.key})
 }
 if(op==='explore')await syncReveals(rows)
 if(op==='state'||op==='mint')for(const p of mine)if(!p.open)p.open=await opened(p)
 let result
 if(op==='minutes'){
 if(req.method==='GET')return send(200,db.ms)
 const ms=Number(req.body)
 if(req.method!=='POST'||!Number.isInteger(ms)||ms<1||ms>30000)return send(400,{})
 result=db.ms+=ms
 }else if(op==='state'){
 const remaining=[250,250,200,150,80,10,9,1,50]
 rows.forEach(p=>remaining[catalog[p.i].k]--)
 return send(200,{items:mine.reverse().map(p=>({...p.open?details(p):{},key:p.key,price:p.price,plays:p.personalPlays??p.plays??0})),remaining:mine.some(p=>!p.open)?null:remaining})
 }else if(op==='explore'){
 const top=rows.filter(p=>p.plays).sort((a,b)=>b.plays-a.plays)[0]
 return send(200,{cards:rows.map(p=>p.open?{...details(p),mine:p.owner===owner,holder:hash(p.owner).slice(0,8)}:{id:p.i+1}),holders:new Set(rows.map(p=>p.owner)).size,avg:rows.length?rows.reduce((s,p)=>s+p.price,0)/rows.length:null,top:top?[top.i+1,top.plays]:null})
 }else if(op==='mint'){
 const price=Number(req.body?.price)
 if(!Number.isFinite(price)||price<1||price>1e15||Math.abs(price*100-Math.round(price*100))>1e-6)return send(400,{})
 const pending=mine.find(p=>!p.open)
 if(pending)return send(200,{key:pending.key})
 if(rows.length>=1000)return send(409,{})
 const used=new Set(rows.map(p=>p.i)),b=Math.log10(Math.min(100,price))
 const weights=catalog.map((x,i)=>used.has(i)?0:[1,1,1,1,1,1+1.5*b,1+2*b,1+4*b,1][x.k])
 let v=randomInt(2**40)/2**40*weights.reduce((a,b)=>a+b,0)
 const i=weights.findIndex(w=>(v-=w)<0)
 if(i<0)continue
 const key=uid()
 rows.push({i,owner,key,price,open:false,plays:0})
 result={key}
 }else{
 const id=req.body?.id
 const p=Number.isInteger(id)?rows.find(row=>row.i+1===id):mine.find(row=>row.key===req.body?.key)
 if(!p)return send(403,{})
 if(await opened(p)){
  p.open=true
  p.personalPlays=(p.personalPlays??p.plays??0)+Number(p.owner===owner)
  p.plays=(p.plays||0)+1
  result={line:catalog[p.i].line}
 }
 else return send(403,{})
 }
 try{
 let etag=old?.blob.etag
 if(old){
  const meta=await head(file)
  const normalize=v=>v?.replace(/^W\//,'').replace(/^"|"$/g,'')
  if(!etag||!meta.etag||normalize(meta.etag)!==normalize(etag))throw Error('Stale read')
  etag=meta.etag
 }
 await put(file,JSON.stringify(db),{access:'private',addRandomSuffix:false,allowOverwrite:!!old,...(old?{ifMatch:etag}:{})})
 return send(200,result)
 }catch(e){if(op==='play'){console.warn('Playback counter skipped',e.name);return send(200,result)}
 if(attempt===4){console.error('Storage conflict',op,e.name);return send(503,{})}
 await new Promise(r=>setTimeout(r,150*(attempt+1)))}
 }
 return send(409,{})
}
