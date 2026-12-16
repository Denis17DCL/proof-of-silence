import {createCipheriv,randomBytes} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {derive,read} from '../vault.js'
import {library} from '../library.js'
import {edition} from '../edition.js'
import manifest from '../release-runtime.json' with {type:'json'}
const secret=readFileSync(process.argv[2],'utf8')
const raw=gunzipSync(Buffer.from(secret,'base64'))
const key=randomBytes(32).toString('hex')
const out={}
function seal(label,value,size){
 const compressed=gzipSync(JSON.stringify(value))
 const buf=Buffer.alloc(size||compressed.length+4)
 assert.ok(compressed.length+4<=buf.length)
 buf.writeUInt32BE(compressed.length)
 compressed.copy(buf,4)
 const iv=randomBytes(12)
 const c=createCipheriv('aes-256-gcm',derive(key,label),iv)
 c.setAAD(Buffer.from(label))
 out[label]=Buffer.concat([iv,c.update(buf),c.final(),c.getAuthTag()]).toString('base64')
 assert.deepEqual(read(label,out[label],key),JSON.parse(JSON.stringify(value)))
}
for(const name of ['legacy','release']){
 const lib=library(secret,name==='release')
 assert.equal(lib.root,name==='release'?manifest.root:'0x22349b8376791b78d7d442c21dd82b157060e982cc31a158c4ea48071baf7092')
 seal(name,lib.root)
 for(let i=1;i<=1000;i++)seal(name+'/'+i,lib.get(i),1280)
}
const demo=JSON.parse(raw)
seal('inventory',demo.map(x=>x.k))
demo.forEach((row,i)=>seal('demo/'+i,row,768))
for(let i=1;i<=3;i++)seal('review/'+i,edition(raw,i))
seal('source',secret)
writeFileSync(process.argv[3],key,{flag:'wx',mode:0o600})
writeFileSync('sealed-works.json',JSON.stringify(out))
