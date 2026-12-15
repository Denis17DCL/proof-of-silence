import fs from 'node:fs'
import solc from 'solc'
import {build} from 'esbuild'
import {keccak256} from 'ethers'
const read=file=>fs.readFileSync(file,'utf8')
const input={language:'Solidity',sources:{'Full.sol':{content:read('Full.sol')}},settings:{viaIR:true,optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.bytecode','evm.deployedBytecode']}}}}
const out=JSON.parse(solc.compile(JSON.stringify(input),{import:path=>({contents:read('node_modules/'+path)})}))
if(out.errors?.some(e=>e.severity==='error'))throw Error(out.errors[0].formattedMessage)
const {abi,evm}=out.contracts['Full.sol'].Full
const artifact={abi,bytecode:'0x'+evm.bytecode.object,hash:keccak256('0x'+evm.deployedBytecode.object)}
fs.writeFileSync('full.json',JSON.stringify(artifact))
fs.writeFileSync("../runtime.json",JSON.stringify({hash:artifact.hash}))
await build({entryPoints:['full.js'],bundle:true,minify:true,outfile:'../public/full.js'})
