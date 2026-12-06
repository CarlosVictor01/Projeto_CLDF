import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { once } from "node:events"
import { Store } from "../server/storage"
import { createApp } from "../server/app"
import { ranked } from "../server/reports"

test("API: isolamento, retomada, concorrência, migração, relatórios e produção", async () => {
  mkdirSync(".cache", { recursive: true })
  const dir = mkdtempSync(resolve(".cache/test-api-"))
  const store = new Store(dir)
  const server = createApp(store, true).listen(0, "127.0.0.1")
  await once(server, "listening")
  const base = "http://127.0.0.1:" + (server.address() as { port: number }).port
  const cookies: Record<string, string> = {}
  async function call(
    path: string,
    data?: unknown,
    role = "admin",
    method = data === undefined ? "GET" : "POST",
    status = 200,
  ) {
    const response = await fetch(base + "/api" + path, {
      method,
      headers: {
        ...(data === undefined ? {} : { "Content-Type": "application/json" }),
        Cookie: cookies[role] || "",
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    })
    const cookie = response.headers.get("set-cookie")
    if (cookie) cookies[role] = cookie.split(";")[0]
    const body = await response.json()
    assert.equal(response.status, status, JSON.stringify(body))
    return body
  }
  try {
    await call("/quizzes", undefined, "stranger", "GET", 401)
    await call("/auth/admin", { username: "admin", password: "admin" })
    const quiz = await call(
      "/quizzes",
      {
        title: "Quiz de validação",
        theme: "Cidadania",
        description: "Teste",
        questions: [
          { text: "Resposta?", options: ["Sim", "Não"], correct: 0 },
          { text: "Segunda?", options: ["A", "B"], correct: 1 },
        ],
      },
      "admin",
      "POST",
      201,
    )
    const t1 = await call(
      `/quizzes/${quiz.id}/turmas`,
      { name: "Turma A" },
      "admin",
      "POST",
      201,
    )
    const t2 = await call(
      `/quizzes/${quiz.id}/turmas`,
      { name: "Turma B" },
      "admin",
      "POST",
      201,
    )
    await call(
      "/auth/register",
      {
        name: "=Nome teste",
        email: " TESTE@EXAMPLE.COM ",
        password: "senha123",
      },
      "p1",
    )
    await call(
      "/auth/register",
      {
        name: "Outra pessoa",
        email: "outra@example.com",
        password: "senha123",
      },
      "p2",
    )
    const enroll = () => call(`/acesso/${t1.code}/inscricao`, {}, "p1")
    const enrolled = await Promise.all([enroll(), enroll(), enroll()])
    assert.equal(new Set(enrolled.map((p) => p.id)).size, 1)
    let p = enrolled[0]
    assert.equal(p.questions[0].correct, undefined)
    await call(`/participacoes/${p.id}`, undefined, "p2", "GET", 403)
    await call(`/participacoes/${p.id}/conclusao`, {}, "p1", "POST", 400)
    await call(
      `/participacoes/${p.id}/respostas/${p.questions[1].id}`,
      { selected: 1 },
      "p1",
      "PUT",
      400,
    )
    const answerPath = `/participacoes/${p.id}/respostas/${p.questions[0].id}`
    await Promise.all([
      call(answerPath, { selected: 0 }, "p1", "PUT"),
      call(answerPath, { selected: 0 }, "p1", "PUT"),
    ])
    await call(answerPath, { selected: 1 }, "p1", "PUT", 409)
    p = await enroll()
    assert.equal(p.answers.length, 1)
    assert.equal(p.questions[1].correct, undefined)
    await call(
      `/quizzes/${quiz.id}`,
      {
        ...quiz,
        questions: quiz.questions.map((q: object) => ({ ...q, correct: 0 })),
      },
      "admin",
      "PATCH",
    )
    await call(
      `/participacoes/${p.id}/respostas/${p.questions[1].id}`,
      { selected: 1 },
      "p1",
      "PUT",
    )
    const completed = await call(`/participacoes/${p.id}/conclusao`, {}, "p1")
    assert.equal(completed.xp, 32)
    await call(`/participacoes/${p.id}/conclusao`, {}, "p1")
    assert.equal((await call("/me", undefined, "p1")).xp, 32)
    assert.equal((await call(`/turmas/${t2.id}/ranking`)).length, 0)
    assert.equal((await call(`/turmas/${t1.id}/ranking`)).length, 1)
    const p2 = await call(`/acesso/${t2.code}/inscricao`, {}, "p1")
    await call(`/turmas/${t2.id}`, { status: "closed" }, "admin", "PATCH", 409)
    await call(
      `/turmas/${t2.id}`,
      { status: "closed", confirm: true },
      "admin",
      "PATCH",
    )
    await call(
      `/participacoes/${p2.id}/respostas/${p2.questions[0].id}`,
      { selected: 0 },
      "p1",
      "PUT",
      400,
    )
    await call(`/turmas/${t2.id}`, { status: "open" }, "admin", "PATCH")
    for (const [i, q] of p2.questions.entries())
      await call(
        `/participacoes/${p2.id}/respostas/${q.id}`,
        { selected: i },
        "p1",
        "PUT",
      )
    await call(`/participacoes/${p2.id}/conclusao`, {}, "p1")
    assert.equal((await call("/me", undefined, "p1")).xp, 64)
    const headers = { Cookie: cookies.admin }
    const csv = await fetch(
      base + `/api/relatorios/quizzes/${quiz.id}?formato=csv`,
      { headers },
    )
    const bytes = Buffer.from(await csv.arrayBuffer())
    assert.equal(bytes.subarray(0, 3).toString("hex"), "efbbbf")
    assert.match(bytes.toString(), /"'=Nome teste"/)
    assert.match(bytes.toString(), /Turma A/)
    assert.match(bytes.toString(), /Turma B/)
    const pdf = await fetch(
      base + `/api/relatorios/quizzes/${quiz.id}?formato=pdf`,
      { headers },
    )
    const pdfBytes = Buffer.from(await pdf.arrayBuffer())
    assert.equal(pdfBytes.subarray(0, 4).toString(), "%PDF")
    const { writeFileSync } = await import("node:fs")
    writeFileSync(resolve(".cache/report-test.pdf"), pdfBytes)
    assert.equal(
      (await call(`/quizzes/${quiz.id}`, undefined, "admin", "DELETE"))
        .archived,
      true,
    )
    assert.equal((await call(`/turmas/${t1.id}/ranking`)).length, 1)
    const reloaded = new Store(dir)
    assert.equal(reloaded.read().respostas.find((a) => a.id === p.id)?.xp, 32)
    assert.equal(
      JSON.parse(readFileSync(resolve(dir, "respostas.json"), "utf8"))
        .schemaVersion,
      2,
    )
    const spa = await fetch(base + "/participar/qualquer-link")
    assert.equal(spa.status, 200)
    assert.match(await spa.text(), /id="root"/)
    await store.change('respostas', s => {
      const original = s.respostas.find(a => a.id === p.id)!
      for (let i = 0; i < 100; i++) s.respostas.push({ ...structuredClone(original), id: 'report-' + i, participantId: 'report-' + i, name: 'Participante do relatório ' + i })
    })
    const multi = await fetch(base + `/api/relatorios/quizzes/${quiz.id}?formato=pdf`, { headers })
    const multiBytes = Buffer.from(await multi.arrayBuffer())
    assert.ok((multiBytes.toString('latin1').match(/\/Type \/Page\b/g) || []).length > 1)
    writeFileSync(resolve('.cache/report-multi-test.pdf'), multiBytes)
  } finally {
    server.closeAllConnections()
    await new Promise<void>((r) => server.close(() => r()))
  }
})

test("Migração preserva links, hashes e datas desconhecidas; não recria sementes", () => {
  mkdirSync(".cache", { recursive: true })
  const dir = mkdtempSync(resolve(".cache/test-migration-"))
  const legacy = {
    accounts: [
      {
        id: "u1",
        name: "Nome",
        email: "migration@example.com",
        hash: "hash-preservado",
        salt: "salt",
      },
    ],
    quizzes: [
      {
        id: "antigo",
        title: "Quiz antigo",
        questions: [{ text: "Pergunta", options: ["A", "B"], correct: 0 }],
        events: [
          {
            id: "link-antigo",
            name: "Turma antiga",
            members: [{ id: "u1", name: "Nome" }],
            attempts: [
              {
                participantId: "u1",
                key: "primeira",
                answers: [0],
                correct: 1,
              },
              { participantId: "u1", key: "segunda", answers: [1], correct: 0 },
            ],
          },
        ],
      },
    ],
  }
  writeFileSync(resolve(dir, "quizzes.json"), JSON.stringify(legacy))
  const first = new Store(dir).read()
  assert.equal(
    first.turmas.find((t) => t.id === "link-antigo")?.code,
    "link-antigo",
  )
  assert.equal(first.participantes[0].hash, "hash-preservado")
  const p = first.respostas.find((p) => p.participantId === "u1")!
  assert.equal(p.xp, 16)
  assert.equal(p.completedAt, null)
  assert.equal(
    first.respostas.filter((p) => p.participantId === "u1").length,
    1,
  )
  assert.deepEqual(
    JSON.parse(
      readFileSync(resolve(dir, "quizzes.legacy-backup.json"), "utf8"),
    ),
    legacy,
  )
  assert.deepEqual(new Store(dir).read(), first)
  assert.deepEqual(
    ranked([p, { ...p, id: "outro" }, { ...p, id: "terceiro", xp: 0 }]).map(
      (p) => p.position,
    ),
    [1, 1, 3],
  )
})
