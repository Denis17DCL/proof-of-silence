import {keccak256,concat} from 'ethers'
export function pack(lib){
 const chunks=[]
 for(let i=1;i<=1000;i+=40){
  const index=Buffer.alloc(83),rows=[]
  let offset=index.length
  for(let j=0;j<40;j++){
   const body=Buffer.from(lib.get(i+j).body)
   if(/<\/script/i.test(body.toString()))throw Error('Unsafe HTML')
   index.writeUInt16BE(offset,1+j*2)
   rows.push(body)
   offset+=body.length
  }
  index.writeUInt16BE(offset,81)
  if(offset>24576)throw Error('Chunk too large')
  chunks.push(Buffer.concat([index,...rows]))
 }
 return {chunks,digest:keccak256(concat(chunks.map(x=>keccak256(x))))}
}
export function initCode(chunk){
 return '0x61'+chunk.length.toString(16).padStart(4,'0')+'80600a3d393df3'+chunk.toString('hex')
}
