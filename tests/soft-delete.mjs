import { createApp } from '../server/app.ts'
import {testDatabase} from './database.ts'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
mkdirSync('.cache', {recursive:true})
const dir = mkdtempSync('.cache/delete-')
const db = await testDatabase(dir)
const server = createApp(db,true).listen(0,'127.0.0.1')
await new Promise(resolve => server.once('listening',resolve))
const base = 'http://127.0.0.1:'+server.address().port
const browser = await chromium.launch({channel:'msedge',headless:true})
try {
  const a = await browser.newPage()
  const p = await browser.newPage()
  for (const page of [a,p]) {
    page.setDefaultTimeout(6000)
    await page.route('https://**/*',r=>r.fulfill({contentType:'text/css',body:''}))
  }
  const api = base+'/api/'
  async function post(page,path,data={}) {
    const response = await page.request.post(api+path,{data})
    assert.ok(response.ok(),await response.text())
    return response.json()
  }
  await post(a,'auth/admin',{username:'admin',password:process.env.CLDF_ADMIN_PASSWORD || 'admin'})
  await post(p,'auth/register',{name:'Ana',email:'ana@example.org',password:'senha123'})
  const questions = [{text:'Primeira pergunta?',options:['Sim','Não'],correct:0}]
  const event = await post(a,'quizzes',{title:'Oficina teste',modo:'evento',questions})
  const turma = await post(a,'quizzes/'+event.id+'/turmas',{name:'Escola'})
  const q = await post(a,'quizzes',{title:'Civismo',modo:'jornada',jornadaId:'',questions})
  const make = titulo => post(a,'jornadas',{titulo,quizIds:[q.id]})
  const j = await make('Trilha antiga')
  const other = await make('Trilha atual')
  const unlock = item => post(p,'participante/jornadas/desbloquear',{codigoAcesso:item.codigoAcesso})
  async function answer(attempt,selected) {
    const path = 'participacoes/'+attempt.id
    assert.ok((await p.request.put(api+path+'/respostas/'+attempt.questions[0].id,{data:{selected}})).ok())
    await post(p,path+'/conclusao')
  }
  await answer(await post(p,'acesso/'+turma.code+'/inscricao'),1)
  for (const item of [j,other]) {
    await unlock(item)
    await answer(await post(p,'jornada/'+q.id+'/inscricao',{jornadaId:item.id}),1)
  }
  await answer(await post(p,'jornada/'+q.id+'/inscricao',{jornadaId:j.id}),0)
  await a.goto(base+'/admin/quizzes')
  const quizCard = a.locator('details').filter({hasText:event.title})
  await quizCard.locator('summary').click()
  await quizCard.getByText('Excluir Quiz',{exact:true}).click()
  const modal = a.getByRole('dialog')
  await modal.getByText('Cancelar').click()
  await quizCard.getByText('Excluir Quiz',{exact:true}).click()
  await modal.getByText('Excluir quiz',{exact:true}).click()
  await quizCard.waitFor({state:'detached'})
  await p.goto(base+'/participar/'+turma.code)
  await p.getByText(/Este quiz foi excluído/).waitFor()
  assert.equal((await p.request.get(api+'acesso/'+turma.code)).status(),404)
  await a.goto(base+'/admin/jornadas')
  const card = a.locator('article').filter({hasText:j.titulo})
  await card.getByText('Excluir',{exact:true}).click()
  await modal.getByText('Excluir jornada',{exact:true}).click()
  await card.waitFor({state:'detached'})
  assert.equal((await a.request.delete(api+'admin/jornadas/jornada-padrao')).status(),400)
  assert.equal((await p.request.post(api+'participante/jornadas/desbloquear',{data:{codigoAcesso:j.codigoAcesso}})).status(),400)
  assert.ok(!(await (await p.request.get(api+'participante/jornadas')).json()).some(item=>item.id===j.id))
  const state = (await db.read())
  assert.equal(state.respostas.length,4)
  for(const item of [state.quizzes.find(x=>x.id===event.id),state.jornadas.find(x=>x.id===j.id)]){
    assert.equal(item.excluido,true)
    assert.ok(Date.parse(item.excluidoEm))
  }
  await a.goto(base+'/admin#relatorios')
  const field = name=>a.getByLabel(name,{exact:true})
  const status = field('Situação / Excluídos')
  await a.getByText('3 registros encontrados').waitFor()
  for(const [value,count] of Object.entries({ativos:1,excluidos:2,eventosExcluidos:1,quizzesJornadasExcluidas:1,jornadasExcluidas:1,todos:3})){
    const result = a.waitForResponse(r=>r.url().includes('/api/relatorios?') && new URL(r.url()).searchParams.get('situacao')===value)
    await status.selectOption(value)
    const data = await (await result).json()
    assert.equal(data.stats.participants,count)
    if(value==='ativos') assert.equal(data.rows[0].jornadaId,other.id)
    if(value==='eventosExcluidos') assert.equal(data.rows[0].turmaId,turma.id)
    if(value==='jornadasExcluidas') assert.equal(data.rows[0].jornadaId,j.id)
  }
  for (const isEvent of [true,false]) {
    await status.selectOption(isEvent?'eventosExcluidos':'jornadasExcluidas')
    await field('Modo').selectOption(isEvent?'evento':'jornada')
    await field('Quiz').selectOption(isEvent?event.id:q.id)
    await field(isEvent?'Turma / Sessão':'Jornada').selectOption(isEvent?turma.id:j.id)
    await a.getByText(/Questão 1 — 100%/).waitFor()
    for (const ext of ['PDF','CSV']) {
      const [file] = await Promise.all([a.waitForEvent('download'),a.getByText('Exportar '+ext).click()])
      const path=dir+'/'+(isEvent?'evento':'jornada')+'.'+ext.toLowerCase()
      await file.saveAs(path)
      const contents=readFileSync(path,'utf8')
      if(ext==='PDF') assert.ok(contents.startsWith('%PDF'))
      else {
        assert.ok(contents.includes(isEvent?'Oficina teste (Excluído)':'Trilha antiga (Excluída)'))
        assert.ok(!contents.includes('Trilha atual'))
        assert.ok(contents.includes('Desempenho por Questão'))
      }
    }
  }
  const unused = await post(a,'quizzes',{title:'Sem tentativas',modo:'evento',questions})
  for(const id of [q.id,unused.id]) assert.ok((await a.request.delete(api+'quizzes/'+id)).ok())
  const reloaded = (await db.read())
  assert.equal(reloaded.quizzes.find(item=>item.id===unused.id).excluido,true)
  assert.equal(reloaded.jornadas.find(item=>item.id===j.id).quizIds[0],q.id)
  assert.ok(!reloaded.jornadas.find(item=>item.id===other.id).quizIds.includes(q.id))
  const filtered = await (await a.request.get(api+'relatorios?situacao=quizzesJornadasExcluidas')).json()
  assert.equal(filtered.stats.participants,2)
  assert.ok(filtered.rows.every(row=>row.quiz==='Civismo (Excluído)'))
  assert.equal((await (await p.request.get(api+'me')).json()).xp,16)
  console.log('Exclusões, histórico, seis filtros, primeira tentativa e exportações OK',dir)
} finally {
  await browser.close()
  server.close()
  await db.dispose()
}
