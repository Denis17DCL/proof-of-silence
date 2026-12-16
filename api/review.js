import {verifyMessage} from 'ethers'
import {randomBytes,createHmac,createHash,createDecipheriv} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import sealed from '../revision.js'
import third from '../revision3.js'
function readRevision(catalog,sealed,version){
 const data=Buffer.from(sealed,'base64')
 const key=createHash('sha256').update('private-editorial-v'+version).update(catalog).digest()
 const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12))
 cipher.setAuthTag(data.subarray(-16))
 return JSON.parse(gunzipSync(Buffer.concat([cipher.update(data.subarray(12,-16)),cipher.final()])))
}
const owner='0xec9009baf888e3920af15e11b2181b2a146b22e0'
const origin='https://proof-of-silence.vercel.app'
function rankDraft(rows, catalog){
 const parts=new Map(catalog.map(x=>[x.id,x.parts]))
 const counts=new Map()
 for(const row of rows){
  if(row.k===7)continue
  row.form=row.line.startsWith('The silence after ')?'after':row.line.startsWith('The silence of ')?'of':'free'
  counts.set(row.form,(counts.get(row.form)||0)+1)
 }
 for(const row of rows){
  if(!row.form)continue
  const [category,theme,traits]=parts.get(row.id)
  row.formCount=counts.get(row.form)
  const cents=Math.round(500*Math.min(1,Math.log10(rows.length/row.formCount)/2))
  row.formPoints=cents/100
  row.previousRank=row.rank
  row.score=(Math.round(category*100)+Math.round(theme*100)+Math.round(traits*80)+cents)/100
 }
 const ranks=new Map()
 rows.map(x=>x.score).sort((a,b)=>b-a).forEach((score,i)=>{
  if(!ranks.has(score))ranks.set(score,i+1)
 })
 for(const row of rows)row.rank=ranks.get(row.score)
}
export default function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 if(req.method!=='POST'||req.headers.origin!==origin)return res.status(403).end()
 const secret=process.env.SILENCE_CATALOG
 if(!secret)return res.status(503).end()
 const sign=s=>createHmac('sha256',secret).update('review:'+s).digest('hex')
 const cookie=(v,age)=>res.setHeader('Set-Cookie','__Host-review='+v+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age)
 const msg=nonce=>origin+'\nRead the private Proof of Silence catalog.\nNo transaction or spending permission.\nChallenge: '+nonce
 if(req.body?.action==='challenge'){
 const id=Date.now()+'.'+randomBytes(24).toString('hex')
 cookie(id+'.'+sign(id),300)
 return res.json({message:msg(id)})
 }
 try{
 const [time,random,mac]=(req.headers.cookie?.match(/(?:^|; *)__Host-review=([^;]+)/)?.[1]||'').split('.')
 const id=time+'.'+random
 if(mac!==sign(id)||Date.now()-Number(time)>300000||verifyMessage(msg(id),req.body.signature).toLowerCase()!==owner)throw Error()
 cookie('',0)
 const catalog=gunzipSync(Buffer.from(secret,'base64'))
 const source=JSON.parse(catalog)
 const rows=source.map(({id,k,line,topic,traits,rank,score})=>({id,k,line,topic,traits,rank,score}))
 if([2,3].includes(req.body.version)){
  let draft,latest
  try{
   draft=readRevision(catalog,sealed,2)
   if(req.body.version===3)latest=readRevision(catalog,third,3)
  }catch{return res.status(503).end()}
  for(const row of rows){
   if(latest){
    const previous=draft.edits[row.id]??row.line
    row.line=latest.edits[row.id]??previous
    if(row.line!==previous)row.original=previous
    row.flagged=draft.flags.includes(row.id)
    continue
   }
   if(!draft.edits[row.id])continue
   row.original=row.line
   row.line=draft.edits[row.id]
   row.flagged=draft.flags.includes(row.id)
  }
  if(latest)rankDraft(rows,source)
 }
 return res.json(rows)
 }catch{return res.status(403).end()}
}
