// Write only sanitized pass names to shared results. Diagnostic streams stay in ignored logs.
import {spawnSync} from 'node:child_process'
import {mkdirSync,writeFileSync,appendFileSync,readdirSync,existsSync} from 'node:fs'
for(const dir of ['logs','results','scratch']) mkdirSync(dir,{recursive:true})
const run=(bin,args)=>{
 const log='logs/verification.log'
 appendFileSync(log,new Date().toISOString()+' '+bin+' '+args.join(' ')+'\n')
 const p=spawnSync(bin,args,{encoding:'utf8',windowsHide:true})
 appendFileSync(log,(p.stdout||'')+(p.stderr||''))
 if(p.status!==0) throw Error('Check failed. See '+log)
 return p.stdout
}
const files=readdirSync('tests').filter(x=>x.endsWith('.test.ts')).map(x=>'tests/'+x)
const tap=run('node',['--test','--test-reporter=tap',...files])
const checks=tap.split(/\r?\n/).filter(l=>/^ok \d+ /.test(l)).map(l=>l.replace(/^ok \d+ - /,''))
if(!checks.length)throw Error('Missing test output')
const result=(key,data)=>writeFileSync('results/'+key+'.json',JSON.stringify(data,null,2))
result('unit',{when:new Date().toISOString(),node:process.version,checks})
run('uv',['run','python','tests/fidelity.py'])
if(existsSync('songs')&&readdirSync('songs').some(n=>/\.midi?$/i.test(n))){
 const local=run('node',['tests/local.cjs'])
 if(!local.includes('Independent reader matched'))throw Error('Local check incomplete')
 result('local',{when:new Date().toISOString(),checks:['Independent local MIDI comparison','Source integrity']})
}
console.log('Unit, file and timing checks passed')
