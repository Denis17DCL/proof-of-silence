import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {read,archive} from '../vault.js'
import sealed from '../sealed-works.json' with {type:'json'}
import {library} from '../library.js'
import review from '../api/review.js'
import editions from '../api/editions.js'
import '../api/proof.js'
process.env.POS_WORKS_KEY=readFileSync(process.argv[2],'utf8').trim()
const secret=read('source')
for(const current of [false,true]){
 const actual=archive(current),expected=library(secret,current)
 assert.equal(actual.root,expected.root)
 for(let i=1;i<=1000;i++)assert.deepEqual(actual.get(i),JSON.parse(JSON.stringify(expected.get(i))))
 assert.throws(()=>actual.get(0))
 assert.throws(()=>actual.get(1001))
}
assert.throws(()=>read('release/1',sealed['release/2']))
assert.throws(()=>read('release/1',sealed['release/1'],'0'.repeat(64)))
const damaged=Buffer.from(sealed['release/1'],'base64')
damaged[33]^=1
assert.throws(()=>read('release/1',damaged.toString('base64')))
for(let i=1;i<=3;i++)assert.equal(read('review/'+i).length,1000)
read('inventory').forEach((k,i)=>assert.equal(k,read('demo/'+i).k))
let status
const res={setHeader(){},status(n){status=n;return this},end(){},json(){}}
review({method:'POST',headers:{origin:'https://proof-of-silence.vercel.app'},body:{action:'proof',slot:1}},res)
assert.equal(status,403)
console.log('Verified both archives, demo, reviews, rejected invalid records and unsigned review')
