import fs from 'node:fs'
import {createHash} from 'node:crypto'
const page=new URL('../public/index.html',import.meta.url)
const html=fs.readFileSync(page,'utf8').replace(/src="(full|app)\.js(?:\?v=[\w-]+)?"/g,(_,name)=>{
 const file=new URL(name+'.js',page)
 const version=createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0,12)
 return 'src="'+name+'.js?v='+version+'"'
})
fs.writeFileSync(page,html)
