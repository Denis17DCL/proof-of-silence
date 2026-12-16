import {gunzipSync} from 'node:zlib'
import {createHash,createDecipheriv} from 'node:crypto'
import sealed from './revision.js'
import third from './revision3.js'
function readRevision(catalog,sealed,version){
 const data=Buffer.from(sealed,'base64')
 const key=createHash('sha256').update('private-editorial-v'+version).update(catalog).digest()
 const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12))
 cipher.setAuthTag(data.subarray(-16))
 return JSON.parse(gunzipSync(Buffer.concat([cipher.update(data.subarray(12,-16)),cipher.final()])))
}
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
  row.parts=[category,theme,Math.round(traits*80)/100,row.formPoints]
  row.score=(Math.round(category*100)+Math.round(theme*100)+Math.round(traits*80)+cents)/100
 }
 const ranks=new Map()
 rows.map(x=>x.score).sort((a,b)=>b-a).forEach((score,i)=>{
  if(!ranks.has(score))ranks.set(score,i+1)
 })
 for(const row of rows)row.rank=ranks.get(row.score)
}
export function edition(catalog,version=3){
 const source=JSON.parse(catalog)
 const rows=source.map(({id,k,line,topic,traits,rank,score})=>({id,k,line,topic,traits,rank,score}))
 if([2,3].includes(version)){
  let draft,latest
  try{
   draft=readRevision(catalog,sealed,2)
   if(version===3)latest=readRevision(catalog,third,3)
  }catch{throw Error("Cannot open edition")}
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
 return rows
}
