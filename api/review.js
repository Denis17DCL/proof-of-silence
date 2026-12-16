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
 const rows=JSON.parse(catalog).map(({id,k,line,topic,traits,rank,score})=>({id,k,line,topic,traits,rank,score}))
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
 }
 return res.json(rows)
 }catch{return res.status(403).end()}
}
