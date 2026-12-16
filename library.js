import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
const hash=x=>createHash('sha256').update(x).digest()
const hex=b=>'0x'+b.toString('hex')
import {edition} from './edition.js'
export function library(secret,release=false){
 const raw=gunzipSync(Buffer.from(secret,'base64'))
 const data=(release?edition(raw):JSON.parse(raw)).sort((a,b)=>a.k-b.k)
 const names=['Awkward','Funny','Social','Painful','Existential','Super Rare','Sacred','Absolute','Art']
 if(names.map((_,k)=>data.filter(x=>x.k===k).length).join()!= '250,250,200,150,80,10,9,1,50')throw Error('Inventory')
 const seed=hash(release?Buffer.concat([Buffer.from("POS/v3/"),raw]):secret)
 const rows=data.map(({k,line,topic,traits,score,parts,rank,form},i)=>{
 const format=({after:'The silence after…',of:'The silence of…',free:'Free form'})[form]
 const fields={Category:names[k]+' Silence',...k===7?{}:{Theme:topic,...format?{"Description Form":format}:{},Rank:rank,Score:score,...traits}}
 const body=JSON.stringify({description:line,attributes:Object.entries(fields).map(([trait_type,value])=>({trait_type,value}))}).slice(1,-1)
 const salt=hash(Buffer.concat([seed,Buffer.from(String(i))]))
 const index=Buffer.alloc(2);index.writeUInt16BE(i+1)
 return {format,k,line,topic,traits,score,parts,rank,body,salt:hex(salt),leaf:hash(Buffer.concat([index,salt,Buffer.from(body)]))}
 })
 const levels=[rows.map(x=>x.leaf)]
 while(levels[0].length<1024)levels[0].push(Buffer.alloc(32))
 while(levels.at(-1).length>1){
 const l=levels.at(-1)
 levels.push(Array.from({length:l.length/2},(_,i)=>hash(Buffer.concat(l.slice(i*2,i*2+2)))))
 }
 return {root:hex(levels.at(-1)[0]),get(slot){
 const {leaf,...row}=rows[slot-1]
 return {...row,proof:levels.slice(0,-1).map((l,i)=>hex(l[((slot-1)>>i)^1]))}
 }}
}
