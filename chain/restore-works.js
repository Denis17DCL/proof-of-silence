import {readFileSync,writeFileSync} from 'node:fs'
import {read} from '../vault.js'
const key=readFileSync(process.argv[2],'utf8').trim()
writeFileSync(process.argv[3],read('source',undefined,key),{flag:'wx',mode:0o600})
