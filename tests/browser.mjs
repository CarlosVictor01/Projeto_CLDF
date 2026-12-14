// Optional local acceptance check: PLAYWRIGHT_PATH may point to an installed Playwright package.
import { createRequire } from "node:module"
import assert from "node:assert/strict"
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright")
const browser = await chromium.launch({ channel: "msedge", headless: true })
const base = process.env.TEST_URL || "http://localhost:8450"
const adminContext = await browser.newContext()
const participantContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
})
const errors = []
const quizTitle = "Quiz navegador " + Date.now()
try {
  const admin = await adminContext.newPage()
  admin.on("pageerror", (e) => errors.push(e.message))
  await admin.goto(base + "/admin/login")
  await admin.getByLabel("Usuário").fill("admin")
  await admin.getByLabel("Senha", { exact: true }).fill("admin")
  await admin.getByRole("button", { name: "Entrar no Painel", exact: true }).click()
  await admin
    .getByRole("heading", { name: "Central do administrador", exact: true })
    .waitFor()
  assert.equal(await admin.getByText('Como funciona', {exact:true}).count(), 0)
  assert.equal(await admin.getByText('Editor de quizzes disponível e pronto para uso.', {exact:true}).count(), 0)
  await admin.screenshot({path:'.cache/admin-central-refined.png', fullPage:true})
  await admin.goto(base + "/admin/quizzes/novo")
  await admin.getByRole('heading', {name:'Como funciona',exact:true}).waitFor()
  await admin.getByRole('button', {name:'Salvar quiz',exact:true}).click()
  await admin.getByRole('alert').waitFor()
  await admin.getByLabel("Título do quiz").fill(quizTitle)
  await admin.getByLabel("Enunciado").fill("Qual alternativa está correta?")
  for (const [i, letter] of ["A", "B"].entries())
    await admin
      .getByPlaceholder("Texto da opção " + letter, { exact: true })
      .fill("Alternativa " + (i + 1))
  await admin.getByLabel("Marcar opção 1 como correta").locator("..").click()
  assert.equal(await admin.getByRole('alert').count(), 0)
  await admin.getByRole("button", { name: "Salvar quiz", exact: true }).click()
  await admin.getByText("Quiz salvo com sucesso", { exact: true }).waitFor()
  const savedQuizzes = await (await adminContext.request.get(base + '/api/quizzes')).json()
  const savedQuiz = savedQuizzes.find(q => q.title === quizTitle)
  assert.equal(savedQuiz.questions[0].correct, 0)
  assert.deepEqual(savedQuiz.questions[0].options, ['Alternativa 1', 'Alternativa 2'])
  if(process.env.TEST_DATA_DIR) {
    const {readFileSync} = await import('node:fs')
    const stored = JSON.parse(readFileSync(process.env.TEST_DATA_DIR + '/quizzes.json', 'utf8'))
    assert.equal(stored.items.find(q => q.id === savedQuiz.id).questions[0].correct, 0)
  }
  await admin
    .getByRole("link", { name: "Gerenciar turmas e gerar QR Code" })
    .click()
  const card = admin
    .locator("article")
    .filter({
      has: admin.getByRole("heading", { name: quizTitle, exact: true }),
    })
    .last()
  await admin.getByRole('button', {name: 'Nova Turma / Vincular Quiz'}).click()
  await admin.getByLabel('Quiz', {exact: true}).selectOption({label: quizTitle + ' (evento)'})
  await admin.getByLabel('Nome da turma/palestra').fill('Turma navegador')
  await admin.getByRole('button', {name: 'Criar turma', exact: true}).click()
  await admin.getByRole("link", { name: "Salvar PDF" }).waitFor()
  const url = base + "/participar/" + await admin.locator("main strong").innerText()
  const participant = await participantContext.newPage()
  participant.on("pageerror", (e) => errors.push(e.message))
  await participant.goto(url)
  await participant
    .getByRole("button", { name: "Criar conta", exact: true })
    .click()
  await participant.getByLabel("Nome", { exact: true }).fill("Pessoa de teste")
  await participant
    .getByLabel("E-mail")
    .fill("browser-" + Date.now() + "@example.com")
  await participant.getByLabel("Senha", { exact: true }).fill("teste123")
  await participant.getByRole("button", { name: "Cadastrar e entrar" }).click()
  await participant.getByRole("radio").first().check()
  await participant.getByRole("button", { name: "Confirmar resposta" }).click()
  await participant
    .getByText("Resposta correta!", { exact: true })
    .waitFor()
  await participant.reload()
  await participant.getByRole("button", { name: "Concluir quiz" }).click()
  await participant.getByText("+16 XP", { exact: true }).waitFor()
  await participant.getByRole("link", { name: "Ver minha evolução" }).click()
  await participant.getByRole("heading", { name: "Suas conquistas" }).waitFor()
  await participant.getByRole("heading", { name: "Histórico de participações" }).waitFor()
  assert.equal(await participant.getByText(/XP acumulados|XP do nível|Etapas da Jornada/).count(), 0)
  assert.equal(
    await participant.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  )
  await participant.screenshot({
    path: ".cache/participant-mobile.png",
    fullPage: true,
  })
  await admin.getByRole("link", {name:/Voltar para Quizzes/}).click()
  await admin.locator("summary").filter({hasText:quizTitle}).click()
  await card.getByRole("link", { name: "Ranking da turma" }).click()
  await admin.getByRole("rowheader", { name: "Pessoa de teste" }).waitFor()
  await admin.screenshot({ path: ".cache/admin-ranking.png", fullPage: true })
  await admin.goto(base + '/admin')
  await admin.getByRole('button', {name:/Relatórios/}).click()
  await admin.screenshot({path:'.cache/admin-reports-refined.png',fullPage:true})
  await admin.getByLabel('Modo', {exact: true}).selectOption('jornada')
  assert.equal(await admin.getByLabel('Turma / Sessão').isDisabled(), true)
  const exportLink = await admin.getByRole('link', {name:'Exportar CSV'}).getAttribute('href')
  assert.ok(exportLink.includes('modo=jornada'))
  await admin.goto(base + '/admin/quizzes')
  await admin.getByRole('button', {name:'Jornada',exact:true}).click()
  assert.equal(await admin.getByRole('button', {name:'Nova Turma / Vincular Quiz'}).count(), 0)
  await admin.locator('summary').first().click()
  await admin.getByRole('heading', {name:'Ranking geral da Jornada'}).first().waitFor()
  await admin.screenshot({path:'.cache/admin-journey-refined.png',fullPage:true})
  assert.equal(await admin.getByRole('button', {name:'Criar nova turma'}).count(), 0)
  assert.deepEqual(errors, [])
  console.log(
    "UI OK: criação de quiz/turma, QR, cadastro, retomada, XP, ranking e mobile sem overflow.",
  )
} finally {
  await browser.close()
}
