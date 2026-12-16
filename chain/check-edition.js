import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {library} from '../library.js'
import manifest from '../release-runtime.json' with {type:'json'}
const secret=readFileSync(process.argv[2],'utf8')
const lib=library(secret,true)
assert.equal(lib.root,manifest.root)
assert.equal(library(secret).root,'0x22349b8376791b78d7d442c21dd82b157060e982cc31a158c4ea48071baf7092')
const counts={},seen=new Set(),rows=[]
const bytes=s=>Buffer.from(s.slice(2),'hex')
const hash=(...args)=>createHash('sha256').update(Buffer.concat(args)).digest()
let max=0
for(let slot=1;slot<=1000;slot++){
 const x=lib.get(slot)
 const index=Buffer.alloc(2)
 index.writeUInt16BE(slot)
 let h=hash(index,bytes(x.salt),Buffer.from(x.body)),i=slot-1
 for(const sibling of x.proof){
  h=i&1?hash(bytes(sibling),h):hash(h,bytes(sibling))
  i>>=1
 }
 assert(h.equals(bytes(manifest.root)))
 const m=JSON.parse('{'+x.body+'}')
 const attrs=Object.fromEntries(m.attributes.map(t=>[t.trait_type,t.value]))
 assert(!seen.has(m.description))
 seen.add(m.description)
 assert(!/[<>]/.test(m.description))
 if(slot===950){
  assert.deepEqual(attrs,{Category:'Absolute Silence'})
  assert.equal(m.description,'')
  assert.equal(x.rank,1)
 }else{
  assert.equal(Object.keys(x.traits).length,3)
  assert(x.line.trim())
  assert.equal(attrs['Description Form'],x.format)
  assert.equal(Math.round(x.parts.reduce((a,b)=>a+b)*100),Math.round(x.score*100))
  counts[x.format]=(counts[x.format]||0)+1
 }
 max=Math.max(max,Buffer.byteLength(x.body))
 rows.push(x)
}
for(const x of rows)assert.equal(x.rank,1+rows.filter(y=>y.score>x.score).length)
assert.deepEqual(counts,{'The silence after…':500,'The silence of…':299,'Free form':200})
console.log('Verified 1000 proofs, metadata, unique texts, ranks and inventory. Largest body (bytes)',max)
