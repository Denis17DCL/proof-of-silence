import fs from 'node:fs'
import solc from 'solc'
import {build} from 'esbuild'
import {keccak256} from 'ethers'
const read=file=>fs.readFileSync(file,'utf8')
const input={language:'Solidity',sources:{'Silence.sol':{content:read('Silence.sol')}},settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.bytecode','evm.deployedBytecode']}}}}
const out=JSON.parse(solc.compile(JSON.stringify(input),{import:path=>({contents:read('node_modules/'+path)})}))
if(out.errors?.some(e=>e.severity==='error'))throw Error(out.errors[0].formattedMessage)
const {abi,evm}=out.contracts['Silence.sol'].Silence
const artifact={abi,bytecode:'0x'+evm.bytecode.object,hash:keccak256('0x'+evm.deployedBytecode.object)}
fs.writeFileSync('study.json',JSON.stringify(artifact))
await build({entryPoints:['wallet.js'],bundle:true,minify:true,outfile:'../public/study.js'})
