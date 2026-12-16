import {verifyMessage} from 'ethers'
import {randomBytes,createHmac} from 'node:crypto'
import {read,archive,derive} from '../vault.js'
const owner='0xec9009baf888e3920af15e11b2181b2a146b22e0'
const origin='https://proof-of-silence.vercel.app'
export default function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 if(req.method!=='POST'||req.headers.origin!==origin)return res.status(403).end()
 const secret=process.env.POS_WORKS_KEY
 if(!secret)return res.status(503).end()
 const sign=s=>createHmac('sha256',derive(secret,'challenge')).update('review:'+s).digest('hex')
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
 if(req.body.action==='proof'){
  const slot=req.body.slot
  if(!Number.isInteger(slot)||slot<1||slot>1000)return res.status(400).end()
  console.info("Owner publication proof",slot)
  const {body,salt,proof}=archive(true).get(slot)
  return res.json({body,salt,proof})
 }
 const version=req.body.version??1
 if(![1,2,3].includes(version))return res.status(400).end()
 console.info('Owner catalog review',version)
 const rows=read('review/'+version)
 return res.json(rows)
 }catch{return res.status(403).end()}
}
