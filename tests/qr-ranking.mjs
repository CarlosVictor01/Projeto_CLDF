import {createApp} from '../server/app.ts'
import {testDatabase} from './database.ts'
import {mkdirSync,mkdtempSync} from 'node:fs'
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
const a=await browser.newPage()
a.setDefaultTimeout(4500)
await a.route('https://**/*',r=>r.fulfill({contentType:'text/css',body:''}))
await a.request.post(base+'/api/auth/admin',{data:{username:'admin',password:process.env.CLDF_ADMIN_PASSWORD || 'admin'}})
const [first,second]=(await db.read()).quizzes
await a.goto(base+'/admin')
for (const title of ['Criar novo quiz','Quizzes publicados','Criar nova jornada','Jornadas Cadastradas','Relatórios']) {
  await a.getByText(title,{exact:true}).click()
  const back=a.getByRole('link',{name:'← Voltar',exact:true})
  await back.waitFor()
  assert.equal(await a.getByText('Central',{exact:true}).count(),0)
  assert.equal(await back.getAttribute('href'),'/admin')
  await back.click()
  await a.waitForURL(base+'/admin')
  await a.getByText('Central do administrador',{exact:true}).waitFor()
}
console.log('Retorno dos cinco cards OK')
await a.getByText('Jornadas Cadastradas',{exact:true}).click()
await a.waitForURL(base+'/admin/jornadas')
await a.goto(base+'/admin')
await a.getByText('Criar nova jornada',{exact:true}).click()
await a.locator('fieldset input').first().waitFor()
assert.equal(await a.locator('main article').count(),0)
assert.equal(await a.title(),'Jornada Cidadã')
const icon=await a.locator('link[rel=icon]').evaluate(el=>el.href)
assert.ok(await a.evaluate(async src => {
  const img = new Image()
  img.src = src
  await img.decode()
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.drawImage(img,0,0)
  return img.width === 64 && ctx.getImageData(0,0,1,1).data[3] === 0 &&
    ctx.getImageData(31,18,1,1).data[3] > 200
}, icon))
await a.getByLabel('Título da jornada').fill('Visita CLDF')
await a.getByLabel(/Público-alvo/).fill('Ensino médio')
await a.locator('fieldset input').nth(0).check()
await a.locator('fieldset input').nth(1).check()
await a.getByLabel('Subir etapa 2').click()
await a.getByText('Salvar jornada').click()
await a.locator('dialog[open] svg').waitFor()
const j=(await db.read()).jornadas[1]
assert.deepEqual(j.quizIds,[second.id,first.id])
assert.ok((await a.locator('dialog').innerText()).includes(j.codigoAcesso))

async function pdf(kind, code){
 assert.equal(await a.getByText(/Copiar link|Baixar QR Code/).count(),0)
 const action=a.getByText('Salvar PDF',{exact:true})
 const copy=a.getByText('Copiar código',{exact:true})
 assert.equal((await action.boundingBox()).y,(await copy.boundingBox()).y)
 const [download]=await Promise.all([a.waitForEvent('download'),action.click()])
 assert.equal(download.suggestedFilename(),'qrcode-'+kind+'-'+code+'.pdf')
 await download.saveAs('.cache/'+kind+'.pdf')
 console.log(kind,code)
}
await pdf('jornada',j.codigoAcesso)
await a.getByText('Fechar',{exact:true}).click()
await a.getByText('Exibir QR Code').click()
assert.deepEqual(await a.locator('dialog button,dialog a').allTextContents(),['Copiar código','Salvar PDF','Fechar'])
await a.locator('dialog[open] svg').waitFor()
await a.getByText('Fechar',{exact:true}).click()
const t=await (await a.request.post(base+'/api/quizzes/'+first.id+'/turmas',{data:{name:'Ensino Médio B'}})).json()
await a.goto(base+'/admin/quizzes')
const open=()=>a.locator('summary').filter({hasText:first.title}).first().click()
await open()
await a.getByRole('link',{name:'QR Code',exact:true}).click()
await a.waitForURL(base+'/admin/quizzes/turma/'+t.id+'/qr')
await a.locator('main svg').waitFor()
await pdf('turma',t.code)
await a.getByText(/Voltar para Quizzes/).click()
await open()
await a.getByText('Ranking da turma',{exact:true}).click()
await a.waitForURL(base+'/admin/quizzes/turma/'+t.id+'/ranking')
await a.getByText(/Ninguém concluiu/).waitFor()
for(const n of [2,4,3]){
 const user=await browser.newContext()
 await user.request.post(base+'/api/auth/register',{data:{name:'Pessoa '+n,email:'rank'+n+'@example.org',password:'senha123'}})
 const attempt=await (await user.request.post(base+'/api/acesso/'+t.code+'/inscricao',{data:{}})).json()
 const answers=[]
 for(const q of first.questions.slice(0,n)){
   answers.push({questionId:q.id,selected:q.correct})
   await user.request.put(base+'/api/participacoes/'+attempt.id+'/respostas/'+q.id,{data:{selected:q.correct}})
 }
 await user.request.post(base+'/api/participacoes/'+attempt.id+'/conclusao',{data:{answers,partial:true}})
 await user.close()
}
await a.getByText('3º',{exact:true}).waitFor({timeout:12000})
assert.deepEqual(await a.getByRole('rowheader').allTextContents(),['Pessoa 4','Pessoa 3','Pessoa 2'])
await a.getByText(/Voltar para Quizzes/).click()
await a.waitForURL(base+'/admin/quizzes')
console.log('Ranking OK')
}finally{await browser.close();server.close();await db.dispose()}
