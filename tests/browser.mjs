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
try {
  const admin = await adminContext.newPage()
  admin.on("pageerror", (e) => errors.push(e.message))
  await admin.goto(base + "/admin/login")
  await admin.getByLabel("Usuário").fill("admin")
  await admin.getByLabel("Senha", { exact: true }).fill("admin")
  await admin.getByRole("button", { name: "Entrar", exact: true }).click()
  await admin
    .getByRole("heading", { name: "Central do administrador", exact: true })
    .waitFor()
  await admin.goto(base + "/admin/quizzes/novo")
  await admin.getByLabel("Título do quiz").fill("Quiz navegador")
  await admin.getByLabel("Enunciado").fill("Qual alternativa está correta?")
  for (const [i, letter] of ["A", "B", "C", "D"].entries())
    await admin
      .getByPlaceholder("Opção " + letter, { exact: true })
      .fill("Alternativa " + (i + 1))
  await admin.getByLabel("Marcar opção 1 como correta").locator("..").click()
  await admin.getByRole("button", { name: "Salvar quiz", exact: true }).click()
  await admin.getByText("Quiz salvo com sucesso", { exact: true }).waitFor()
  await admin
    .getByRole("link", { name: "Gerenciar turmas e gerar QR Code" })
    .click()
  const card = admin
    .locator("article")
    .filter({
      has: admin.getByRole("heading", { name: "Quiz navegador", exact: true }),
    })
    .last()
  await card.getByText("Criar nova turma", { exact: true }).click()
  await card.getByLabel("Nome da turma").fill("Turma navegador")
  await card.getByRole("button", { name: "Criar turma e QR Code" }).click()
  await card.getByRole("button", { name: "Baixar QR Code" }).waitFor()
  const url = await card
    .locator("p")
    .filter({ hasText: /^http.*\/participar\// })
    .innerText()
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
    .getByText("Resposta correta! +16 pontos", { exact: true })
    .waitFor()
  await participant.reload()
  await participant.getByRole("button", { name: "Concluir quiz" }).click()
  await participant.getByText("+16 XP", { exact: true }).waitFor()
  await participant.getByRole("link", { name: "Ver minha evolução" }).click()
  await participant.getByText("16 XP acumulados", { exact: true }).waitFor()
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
  await card.getByRole("button", { name: "Inscritos e ranking" }).click()
  await card.getByRole("rowheader", { name: "Pessoa de teste" }).waitFor()
  await admin.screenshot({ path: ".cache/admin-ranking.png", fullPage: true })
  assert.deepEqual(errors, [])
  console.log(
    "UI OK: criação de quiz/turma, QR, cadastro, retomada, XP, ranking e mobile sem overflow.",
  )
} finally {
  await browser.close()
}
