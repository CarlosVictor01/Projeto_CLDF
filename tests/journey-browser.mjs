import {testServer} from './database.ts'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const browser = await chromium.launch({channel:'msedge',headless:true})
const {base,db,close}=await testServer()
try {
 const admin = await browser.newContext()
 const user = await browser.newContext({viewport:{width:390,height:844}})
 await admin.request.post(base+'/api/auth/admin',{data:{username:'admin',password:'admin'}})
 await user.request.post(base+'/api/auth/register',{data:{name:'Aprendiz da CLDF',email:'map-'+Date.now()+'@example.com',password:'senha123'}})
 const quizzes = await (await admin.request.get(base+'/api/quizzes')).json()
 const first = quizzes.find(q=>q.modo==='jornada')
 const page = await user.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(base+'/')
 await page.getByRole('heading',{name:'Continuar Jornada',exact:true}).waitFor()
 assert.equal(await page.getByRole('region',{name:'Mapa da Jornada'}).count(),0)
 await page.getByRole('link',{name:'Abrir minha trilha'}).click()
 await page.locator('[aria-current="step"]').waitFor()
 assert.equal(await page.locator('[aria-current="step"]').count(),1)
 for(const count of [3,5]) {
  const current = page.locator('[aria-current="step"]')
  assert.ok((await current.innerText()).includes(first.title))
  await current.getByRole('link').click()
  for(let i=0;i<first.questions.length;i++) {
   const q=first.questions[i]
   const selected=i<count ? q.correct : (q.correct+1)%q.options.length
   await page.getByRole('radio').nth(selected).check()
   await page.getByRole('button',{name:'Confirmar resposta'}).click()
   if(i<first.questions.length-1) await page.getByRole('button',{name:'Próxima questão'}).click()
   else await page.getByRole('button',{name:'Concluir quiz'}).click()
  }
  await page.getByRole('heading',{name:'Participação concluída!'}).waitFor()
  await page.getByText(count===3 ? '+48 XP' : '+32 XP',{exact:true}).waitFor()
  await page.getByRole('link',{name:count===3 ? 'Voltar à trilha' : 'Continuar Jornada',exact:true}).click()
  await page.locator('[aria-current="step"]').waitFor()
  if(count===3) {
   assert.ok((await page.locator('[aria-current="step"]').innerText()).includes('60%'))
   await page.screenshot({path:'.cache/journey-partial-mobile.png',fullPage:true})
  }
 }
 assert.ok(!(await page.locator('[aria-current="step"]').innerText()).includes(first.title))
 await page.getByText('100% • 80/80 XP',{exact:true}).waitFor()
 for(const width of [320,390,1280]) {
  await page.setViewportSize({width,height:900})
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  await page.screenshot({path:'.cache/journey-map-'+width+'.png',fullPage:true})
  await page.goto(base+'/')
  await page.getByRole('heading',{name:'Continuar Jornada',exact:true}).waitFor()
  await page.getByText('80 XP acumulados',{exact:true}).waitFor()
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  await page.screenshot({path:'.cache/journey-home-'+width+'.png',fullPage:true})
  await page.goto(base+'/jornada')
  await page.locator('[aria-current="step"]').waitFor()
 }
 await page.getByRole('link',{name:'Revisar conteúdo',exact:true}).first().click()
 await page.locator('summary').filter({hasText:'Revisar conteúdo'}).click()
 await page.getByRole('heading',{name:first.questions[0].text,exact:true}).waitFor()
 assert.equal((await (await user.request.get(base+'/api/me')).json()).xp,80)
 assert.deepEqual(errors,[])
 console.log('UI validada: 60% +48 XP, 100% +32 XP, avanço do marcador, revisão sem XP, Início distinto, larguras 320/390/1280 sem overflow.')
} finally { await browser.close(); await close() }
