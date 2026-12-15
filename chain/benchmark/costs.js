import gas from './gas.json' with {type:'json'}
const eth=Number(process.argv[2]||1385)
const price=[0.15,0.4,1,5,10]
const setup=gas.deploy+gas.withdraw
const project=setup+gas.assignment.sum
const total=project+gas.buyer.sum
console.log('# Gas scenarios for 1,000 editions\n')
console.log('USD at $'+eth+' per ETH. Includes simulated delivery, excludes oracle service charges, mock deployment and audit.\n')
console.log('| Gwei | Deploy | Project incl. deploy, delivery and withdrawal | Average mint + reveal | All buyers | Combined | ETH combined |')
console.log('|---:|---:|---:|---:|---:|---:|---:|')
for(const g of price){
 const usd=u=>(g*u*1e-9*eth).toFixed(2)
 console.log('| '+[g,usd(gas.deploy),usd(project),usd(gas.buyer.sum/1000),usd(gas.buyer.sum),usd(total),(g*total*1e-9).toFixed(6)].join(' | ')+' |')
}
