import {testServer} from './database.ts'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const {base,db,close}=await testServer()
try {
  const admin = await browser.newContext()
  const user = await browser.newContext()
  await admin.request.post(base + '/api/auth/admin', {data: {username:'admin',password:'admin'}})
  await user.request.post(base + '/api/auth/register', {data: {name:'Participante',email:`header-${Date.now()}@example.com`,password:'teste123'}})
  const quizzes = await (await admin.request.get(base + '/api/quizzes')).json()
  for (const width of [1280,390,320]) {
    for (const [name,path,context] of [
      ['central','/admin',admin], ['published','/admin/quizzes',admin],
      ['editor','/admin/quizzes/novo',admin], ['edit',`/admin/quizzes/${quizzes[0].id}/editar`,admin],
      ['participant','/',user], ['journey','/jornada',user],
      ['progress','/progresso',user], ['quiz',`/jornada/${quizzes[0].id}`,user],
    ]) {
      const page = await context.newPage()
      await page.setViewportSize({width,height:900})
      await page.goto(base + path)
      const header = page.getByRole('banner')
      await header.getByRole('button',{name:'Sair',exact:true}).waitFor()
      await page.locator('main h1').waitFor()
      const logo = await header.getByRole('img',{name:'CLDF',exact:true}).boundingBox()
      const actions = await header.getByRole('navigation').boundingBox()
      assert.equal(Math.round(logo.x),width >= 1024 ? 32 : 16)
      assert.equal(Math.round(width-actions.x-actions.width),width >= 1024 ? 32 : 16)
      assert.equal(await header.locator('h1,h2,p').count(),0)
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false, name + ' width=' + width)
      for(const action of await header.locator('button,a').all()) assert.equal(await action.evaluate(el=>getComputedStyle(el).cursor),'pointer')
      if (width !== 320 && ['central','published','participant','editor'].includes(name)) await page.screenshot({path:`.cache/header-${name}-${width}.png`,fullPage:true})
      await page.close()
    }
  }
  console.log('Header validado em 8 rotas × 3 larguras: alinhamento nas extremidades, títulos fora, cursor e ausência de overflow.')
} finally { await browser.close(); await close() }
