import {createApp} from '../server/app.ts'
import {testDatabase} from './database.ts'
import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
mkdirSync('.cache',{recursive:true})
const dir=mkdtempSync('.cache/trails-'), db=await testDatabase(dir)
const server=createApp(db,true).listen(0,'127.0.0.1')
await new Promise(r=>server.once('listening',r))
const base='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
const p=await browser.newPage({viewport:{width:360,height:800}})
p.setDefaultTimeout(5000)
await p.route('https://**/*',r=>r.fulfill({contentType:'text/css',body:''}))
const fill=(n,v)=>p.locator('input[name='+n+']').fill(v)
const click=name=>p.getByRole('button',{name,exact:true}).click()
const submit=()=>p.locator('form button').click()
const a=await browser.newPage()
a.setDefaultTimeout(4500)
await a.route('https://**/*',r=>r.fulfill({contentType:'text/css',body:''}))
await a.request.post(base+'/api/auth/admin',{data:{username:'admin',password:process.env.CLDF_ADMIN_PASSWORD || 'admin'}})

const q=(await db.read()).quizzes[0]
await p.request.post(base+'/api/auth/register',{data:{name:'Pessoa Teste',email:'p@example.org',password:'senha123'}})
const sent=[]
p.on('request',r=>{if(r.url().endsWith('/conclusao')) sent.push(r.postDataJSON())})
for(const retry of [false,true]){
 if(!retry) await p.goto(base+'/jornada/'+q.id)
 else {
  // Simulate a stale, unanswered enrollment from another tab.
  await p.request.post(base+'/api/jornada/'+q.id+'/inscricao',{data:{}})
  await db.change('respostas',s=>{
   const unused=s.respostas.at(-1)
   unused.startedAt=unused.enrolledAt=new Date(Date.now()-600*60000).toISOString()
  })
  await click('Tentar 100% novamente')
  await p.getByText('Questão 1 de 5',{exact:true}).waitFor()
  assert.equal(await p.locator('input:checked').count(),0)
  assert.ok(await p.getByRole('button',{name:'Confirmar resposta'}).isDisabled())
  const timer=p.getByRole('timer')
  for(const expected of ['00:00','00:01','00:02']){
   await timer.filter({hasText:expected}).waitFor()
   console.log(expected)
  }
 }
 for(const [i,item] of q.questions.entries()){
  const option=!retry && i===1 ? (item.correct+1)%item.options.length : item.correct
  await p.getByRole('radio').nth(option).check()
  await click('Confirmar resposta')
  await p.getByRole('button',{name:i===q.questions.length-1?/Concluir quiz/:/Próxima questão/}).click()
 }
 await p.getByText('Participação concluída!').waitFor()
}
const attempts=(await db.read()).respostas
assert.deepEqual(attempts.map(r=>r.respostasDetalhadas[1].correta),[false,true])
assert.deepEqual(attempts.map(r=>r.xpEarned),[64,16])
const second=attempts[1]
assert.notEqual(second.id,attempts[0].id)
assert.equal(second.tempoMs,Date.parse(second.completedAt)-Date.parse(second.enrolledAt))
assert.ok(second.tempoMs>=2000 && second.tempoMs<15000)
assert.equal(sent[1].tempoMs,second.tempoMs)
assert.equal(sent[1].tempoSegundos,second.tempoSegundos)
await p.getByText('Tempo: 00m '+String(second.tempoSegundos).padStart(2,'0')+'s',{exact:true}).waitFor()
const ranking=await (await a.request.get(base+'/api/jornada/'+q.id+'/ranking')).json()
assert.equal(ranking[0].tempoMs,second.tempoMs)
console.log('Segunda tentativa (ms)',second.tempoMs)
await a.goto(base+'/admin')
await a.getByText('Relatórios',{exact:true}).click()
await a.getByText(/Selecione um quiz no filtro/).waitFor()
await a.getByLabel('Modo',{exact:true}).selectOption('jornada')
await a.getByLabel('Quiz',{exact:true}).selectOption(q.id)
await a.getByText(/Questão 2 — 100%/).waitFor()
const question=a.locator('#reports-panel article').nth(1)
await question.getByText('Ver alternativas marcadas').click()
assert.match(await question.locator('li.bg-rose-50').innerText(),/1 \(100%\)/)
assert.equal(await question.locator('li.bg-emerald-50').count(),1)
const red=await question.locator('.bg-rose-400').boundingBox()
assert.ok(red.width>0)
assert.equal((await question.locator('.bg-emerald-500').boundingBox()).width,0)
for(const ext of ['PDF','CSV']){
 const [download]=await Promise.all([a.waitForEvent('download'),a.getByText('Exportar '+ext).click()])
 await download.saveAs('.cache/analysis.'+ext.toLowerCase())
}
const csv=readFileSync('.cache/analysis.csv','utf8')
assert.equal(csv.charCodeAt(0),65279)
assert.ok(csv.includes('Desempenho por Questão'))
assert.ok(csv.includes('"2";"'+q.questions[1].text+'";"1";"0";"1";"100%"'))
const report=async query=>(await a.request.get(base+'/api/relatorios?quizId='+q.id+query)).json()
assert.equal((await report('&modo=jornada')).rows[0].correct,5)
const t=await (await a.request.post(base+'/api/quizzes/'+q.id+'/turmas',{data:{name:'Evento'}})).json()
const ep=await (await p.request.post(base+'/api/acesso/'+t.code+'/inscricao',{data:{}})).json()
for(const item of q.questions) await p.request.put(base+'/api/participacoes/'+ep.id+'/respostas/'+item.id,{data:{selected:item.correct}})
await p.request.post(base+'/api/participacoes/'+ep.id+'/conclusao',{data:{}})
assert.equal((await report('&modo=evento&turmaId='+t.id)).analise.questoes[1].totalErros,0)
assert.equal((await report('&modo=todos')).analise.questoes[1].percentualErro,50)
await db.change('respostas',s=>{delete s.respostas[0].respostasDetalhadas})
assert.equal((await report('&modo=jornada')).analise.questoes[1].totalErros,1)
await db.change('respostas',s=>{s.respostas[0].answers=[]})
assert.equal((await report('&modo=jornada')).analise.semDetalhamento,1)
assert.equal((await report('&modo=jornada')).analise.questoes[1].totalRespostas,0)
console.log('OK: primeira tentativa, resultado, filtros, distribuição, exportações e legado')
}finally{await browser.close();server.close();await db.dispose()}
