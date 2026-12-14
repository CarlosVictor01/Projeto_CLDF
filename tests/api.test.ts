import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { once } from "node:events"
import { testDatabase } from "./database"
import { seed } from "../prisma/seed"
import { readSource } from "../prisma/importJson"
import { createApp } from "../server/app"
import { ranked } from "../server/reports"
import { filteredReport } from "../server/reportFilters"

test("JSON legado: evento sem turma, tempo parcial, primeira tentativa e jornada vazia", async () => {
  mkdirSync(".cache", { recursive: true })
  const dir = mkdtempSync(resolve(".cache/legacy-audit-"))
  const state = readSource(dir,true)
  const quiz = state.quizzes[0]
  const question = quiz.questions[0]
  const save = (file: string, items: unknown[]) =>
    writeFileSync(resolve(dir, file + ".json"), JSON.stringify({ schemaVersion: 2, items }))
  save("jornadas", [
    { id: "vazia", tipo: "restrita", titulo: "Vazia", ativa: true },
    { id: "excluida", tipo: "restrita", titulo: "Antiga", ativa: true, excluido: true },
  ])
  const attempt = {
    participantId: "aluno", name: "Aluno", quizId: quiz.id, total: 1,
    status: "completed", correct: 0, xp: 0, completedAt: null,
    answers: [{questionId: question.id, selected: (question.correct+1)%question.options.length, correct:false}],
  }
  save("respostas", [
    {...attempt, id:"evento", modo:"evento", tempoSegundos:12},
    {...attempt, id:"primeira", turmaId:null},
    {...attempt, id:"segunda", turmaId:null, correct:1, xp:16, tempoMs:3150,
      completedAt:"2026-10-05T15:00:00Z", answers:[{questionId:question.id, selected:question.correct, correct:true}]},
  ])
  save("quizzes",state.quizzes)
  const migrated = readSource(dir)
  assert.deepEqual(migrated.jornadas.find(j=>j.id==="vazia")?.quizIds, [])
  assert.equal(migrated.jornadas.find(j=>j.id==="excluida")?.ativa,false)
  const event = filteredReport(migrated, {modo:"evento",quizId:quiz.id})
  assert.equal(event.rows.length,1)
  assert.equal(event.rows[0].tempoMs,12000)
  assert.equal(event.rows[0].turmaId,null)
  const report = filteredReport(migrated, {modo:"jornada",quizId:quiz.id})
  assert.equal(report.rows.length,1)
  assert.equal(report.rows[0].tempoSegundos,3)
  assert.equal(report.analise?.questoes[0].totalRespostas,1)
  assert.equal(report.analise?.questoes[0].totalErros,1)
  assert.equal(report.analise?.questoes[0].distribuicaoAlternativas[question.correct].quantidade,0)
})

test("API: isolamento, retomada, concorrência, migração, relatórios e produção", async () => {
  mkdirSync(".cache", { recursive: true })
  const dir = mkdtempSync(resolve(".cache/test-api-"))
  const store = await testDatabase(dir,false)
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
    const token = cookies.admin.split("=")[1]
    assert.equal(token.split(".").length, 3)
    const secondServer = createApp(store).listen(0, "127.0.0.1")
    await once(secondServer,"listening")
    try {
      const origin = "http://127.0.0.1:" + (secondServer.address() as {port:number}).port
      const bearer = (path:string, value:string) => fetch(origin + "/api/" + path, {
        headers:{Authorization:"Bearer " + value},
      })
      assert.equal((await bearer("quizzes",token)).status,200)
      assert.equal((await bearer("me",token)).status,401)
      assert.equal((await bearer("quizzes",token+"invalid")).status,401)
      await call("/auth/admin/register",{username:"gestao",password:"teste123",confirmation:"teste123",authorization:"admin"},"gestao","POST",201)
      await call("/auth/admin",{username:"gestao",password:"teste123"},"gestao")
      await call("/auth/logout",{role:"admin"},"gestao")
      assert.equal((await call("/auth/session",undefined,"gestao")).admin,false)
    } finally { secondServer.close() }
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
    assert.equal(quiz.modo, 'evento')
    const journey = await call('/quizzes', { title: 'Jornada aberta', modo: 'jornada', questions: [{ text: 'A?', options: ['A', 'B'], correct: 0 }] }, 'admin', 'POST', 201)
    await call('/auth/register', { name: 'Jornada pessoa', email: 'journey@example.com', password: 'senha123' }, 'journey')
    const available = (await call('/me', undefined, 'journey')).available
    assert.ok(available.some((q: {id: string}) => q.id === journey.id))
    assert.ok(!available.some((q: {id: string}) => q.id === quiz.id))
    await call(`/jornada/${quiz.id}/inscricao`, {}, 'journey', 'POST', 400)
    const jp = await call(`/jornada/${journey.id}/inscricao`, {}, 'journey')
    assert.equal(jp.turmaId, null)
    assert.equal(jp.snapshot, undefined)
    assert.equal(jp.questions[0].correct, undefined)
    const jt = await call(`/quizzes/${journey.id}/turmas`, { name: 'Evento de Jornada' }, 'admin', 'POST', 201)
    const ep = await call(`/acesso/${jt.code}/inscricao`, {}, 'journey')
    await call(`/participacoes/${ep.id}/respostas/${ep.questions[0].id}`, {selected: 0}, 'journey', 'PUT')
    await call(`/participacoes/${ep.id}/conclusao`, {}, 'journey')
    await call(`/participacoes/${jp.id}/respostas/${jp.questions[0].id}`, {selected: 0}, 'journey', 'PUT')
    assert.equal((await call(`/participacoes/${jp.id}/conclusao`, {}, 'journey')).xpEarned, 0)
    assert.equal((await call(`/jornada/${journey.id}/inscricao`, {}, 'journey')).status, 'completed')
    assert.equal((await call('/me', undefined, 'journey')).xp, 16)
    assert.equal((await call('/me', undefined, 'journey')).available.find((q: {id: string}) => q.id === journey.id).status, 'completed')
    assert.equal((await call(`/jornada/${journey.id}/ranking`)).filter((r: {status: string}) => r.status === 'completed').length, 1)
    assert.equal((await call(`/turmas/${jt.id}/ranking`)).length, 1)
    await call('/auth/register', {name: 'Resposta livre', email: 'free@example.com', password: 'senha123'}, 'free')
    const free = await call(`/jornada/${journey.id}/inscricao`, {}, 'free')
    await call(`/participacoes/${free.id}/respostas/${free.questions[0].id}`, {selected: 0}, 'free', 'PUT')
    await call(`/participacoes/${free.id}/conclusao`, {}, 'free')
    assert.equal((await call('/me', undefined, 'free')).xp, 16)
    assert.equal((await call('/me', undefined, 'free')).history[0].snapshot, undefined)
    assert.equal((await call(`/jornada/${journey.id}/ranking`)).filter((r: {status: string}) => r.status === 'completed').length, 2)
    assert.equal((await call(`/turmas/${jt.id}/ranking`)).length, 1)
    const filters = `?modo=evento&quizId=${journey.id}&turmaId=${jt.id}`
    const preview = await call('/relatorios' + filters)
    assert.equal(preview.rows.length, 1)
    assert.equal(preview.rows[0].turmaId, jt.id)
    const general = await call(`/relatorios?modo=jornada&quizId=${journey.id}`)
    assert.ok(general.rows.every((r: {turmaId: string | null}) => r.turmaId === null))
    await call(`/relatorios?modo=jornada&turmaId=${jt.id}`, undefined, 'admin', 'GET', 400)
    const csvFiltered = await fetch(base + '/api/relatorios' + filters + '&formato=csv', {headers:{Cookie:cookies.admin}})
    const csvText = await csvFiltered.text()
    assert.ok(csvText.includes('Evento de Jornada'))
    assert.ok(!csvText.includes('Resposta livre'))
    const pdfFiltered = await fetch(base + '/api/relatorios' + filters + '&formato=pdf', {headers:{Cookie:cookies.admin}})
    assert.equal(Buffer.from(await pdfFiltered.arrayBuffer()).subarray(0,4).toString(), '%PDF')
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
    assert.equal((await store.client.tentativa.findUniqueOrThrow({where:{id:p.id}})).pontuacao,32)
    const spa = await fetch(base + "/participar/qualquer-link")
    assert.equal(spa.status, 200)
    assert.match(await spa.text(), /id="root"/)
    await store.changeMany(['participantes','respostas'], s => {
      const original = s.respostas.find(a => a.id === p.id)!
      for (let i = 0; i < 100; i++) {
        s.participantes.push({...s.participantes[0], id:'report-'+i, email:'report'+i+'@example.org',jornadasDesbloqueadas:[]})
        s.respostas.push({ ...structuredClone(original), id: 'report-' + i, participantId: 'report-' + i, name: 'Participante do relatório ' + i })
      }
    })
    const multi = await fetch(base + `/api/relatorios/quizzes/${quiz.id}?formato=pdf`, { headers })
    const multiBytes = Buffer.from(await multi.arrayBuffer())
    assert.ok((multiBytes.toString('latin1').match(/\/Type \/Page\b/g) || []).length > 1)
    writeFileSync(resolve('.cache/report-multi-test.pdf'), multiBytes)
    await call(`/turmas/${t2.id}`, {name:'Turma renomeada'}, 'admin', 'PATCH')
    assert.equal((await call(`/turmas/${t2.id}`)).turma.name, 'Turma renomeada')
    await call(`/turmas/${t2.id}`, undefined, 'admin', 'DELETE')
    assert.ok(!(await store.read()).respostas.some(r => r.turmaId === t2.id))
    assert.ok((await store.read()).respostas.some(r => r.turmaId === t1.id))

  } finally {
    await store.dispose()
    server.closeAllConnections()
    await new Promise<void>((r) => server.close(() => r()))
  }
})

test("Migração preserva links, hashes e datas desconhecidas; não recria sementes", async t => {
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
  const store=await testDatabase(dir,false)
  t.after(()=>store.dispose())
  const first = await store.read(true)
  assert.equal(
    first.turmas.find((t) => t.id === "link-antigo")?.code,
    "link-antigo",
  )
  assert.equal(first.quizzes.find(q => q.id === 'antigo')?.modo, 'jornada')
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
      readFileSync(resolve(dir, "quizzes.json"), "utf8"),
    ),
    legacy,
  )
  await seed(store,dir,false,'admin')
  assert.deepEqual(await store.read(true), first)
  await seed(store,dir,false,'nova-senha-de-teste')
  const updated = await store.read(true)
  assert.notEqual(updated.administradores[0].hash, first.administradores[0].hash)
  assert.deepEqual({ ...updated, administradores: first.administradores }, first)
  await seed(store,dir,false,'nova-senha-de-teste')
  assert.deepEqual(await store.read(true), updated)
  assert.deepEqual(
    ranked([p, { ...p, id: "outro" }, { ...p, id: "terceiro", correct: 0, xp: 0 }]).map(
      (p) => p.position,
    ),
    [1, 1, 3],
  )
})


test('Editor aceita duas alternativas preenchidas e ignora slots vazios', async () => {
  const {quizPayload} = await import('../src/features/admin/quizValidation')
  const q = {id: 1, text: 'Pergunta', explanation: '', correctOptionId: 0, options: [{id:0,text:'Correta'},{id:1,text:'Outra'},{id:2,text:''},{id:3,text:''}]}
  assert.deepEqual(quizPayload('Quiz', [q])[0], {text:'Pergunta', explanation:'', correct:0, options:['Correta','Outra']})
  assert.throws(() => quizPayload('Quiz',[{...q,correctOptionId:null}]), /Marque/)
  assert.throws(() => quizPayload('Quiz',[{...q,options:[{id:0,text:'Uma'}]}]), /duas/)
})

test('Jornada: 60%, regressão, 100%, bloqueio, teto de XP e persistência', async () => {
  const dir = mkdtempSync(resolve('.cache/test-journey-'))
  const store = await testDatabase(dir,false)
  const server = createApp(store).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + (server.address() as {port:number}).port + '/api'
  const cookies: Record<string,string> = {}
  async function call(path: string, data?: unknown, role = 'user', method = data === undefined ? 'GET' : 'POST', status = 200) {
    const res = await fetch(base + path, {method, headers: {'Content-Type':'application/json', Cookie:cookies[role] || ''}, body:data === undefined ? undefined : JSON.stringify(data)})
    const cookie = res.headers.get('set-cookie')
    if(cookie) cookies[role] = cookie.split(';')[0]
    const value = await res.json()
    assert.equal(res.status,status,JSON.stringify(value))
    return value
  }
  try {
    await call('/auth/admin',{username:'admin',password:'admin'},'admin')
    const first = await call('/quizzes',{title:'Z Primeira',modo:'jornada',questions:Array.from({length:5},(_,i)=>({text:'Questão '+i,options:['Correta','Incorreta'],correct:0}))},'admin','POST',201)
    const second = await call('/quizzes',{title:'A Segunda',modo:'jornada',questions:[{text:'Próxima?',options:['Sim','Não'],correct:0}]},'admin','POST',201)
    await call('/auth/register',{name:'Aprendiz',email:'progress@example.com',password:'senha123'})
    assert.deepEqual((await call('/me')).available.map((s: {id:string})=>s.id),[first.id,second.id])
    await call('/jornada/'+second.id+'/inscricao',{},'user','POST',400)
    let finalId = ''
    for(const [correct, earned, cumulative] of [[3,48,48],[2,0,48],[5,32,80]]) {
      const path = '/jornada/'+first.id+'/inscricao'
      const enrolled = await Promise.all([call(path,{}),call(path,{})])
      assert.equal(enrolled[0].id,enrolled[1].id)
      const attempt = enrolled[0]
      for(let i=0;i<5;i++) await call('/participacoes/'+attempt.id+'/respostas/'+attempt.questions[i].id,{selected:i<correct ? 0 : 1},'user','PUT')
      const finish = await call('/participacoes/'+attempt.id+'/conclusao',{})
      assert.equal(finish.xpEarned,earned)
      assert.equal(finish.xp,correct*16)
      assert.equal((await call('/participacoes/'+attempt.id+'/conclusao',{})).xpEarned,earned)
      const profile = await call('/me')
      assert.equal(profile.xp,cumulative)
      assert.equal(profile.available[0].bestCorrect,cumulative/16)
      assert.equal(profile.available[1].status,correct===5 ? 'current':'locked')
      finalId=attempt.id
    }
    assert.equal((await call('/jornada/'+first.id+'/inscricao',{})).id,finalId)
    const rows = await call('/jornada/'+first.id+'/ranking',undefined,'admin')
    assert.equal(rows.length,1)
    assert.equal(rows[0].correct,5)
    const report = await call('/relatorios?modo=jornada&quizId='+first.id,undefined,'admin')
    assert.equal(report.rows.length,1)
    assert.equal(report.rows[0].xp,80)
    const turma = await call('/quizzes/'+first.id+'/turmas',{name:'Evento independente'},'admin','POST',201)
    const event = await call('/acesso/'+turma.code+'/inscricao',{})
    for(const q of event.questions) await call('/participacoes/'+event.id+'/respostas/'+q.id,{selected:0},'user','PUT')
    const eventResult = await call('/participacoes/'+event.id+'/conclusao',{})
    assert.equal(eventResult.xp,80)
    assert.equal(eventResult.xpEarned,0)
    assert.equal((await call('/me')).xp,80)
    assert.equal((await call('/turmas/'+turma.id+'/ranking',undefined,'admin'))[0].xp,80)
    const next = await call('/jornada/'+second.id+'/inscricao',{})
    await call('/participacoes/'+next.id+'/respostas/'+next.questions[0].id,{selected:0},'user','PUT')
    await call('/participacoes/'+next.id+'/conclusao',{})
    assert.ok((await call('/me')).available.every((s:{status:string})=>s.status==='completed'))
    const persisted = (await store.read()).respostas.find(p=>p.id===finalId)!
    assert.equal(persisted.melhorAcerto,5)
    assert.equal(persisted.xpEarned,32)
    assert.equal((await store.client.tentativa.findUniqueOrThrow({where:{id:finalId}})).melhorAcerto,5)
  } finally { await store.dispose(); server.close(); await once(server,'close') }
})

test('Ranking: acertos, milissegundos, conclusão e registros sem tempo', () => {
  const base = { status: 'completed', correct: 4, xp: 64, name: 'Pessoa', completedAt: '2026-01-02T00:00:00Z' } as Parameters<typeof ranked>[0][number]
  const rows = ranked([
    { ...base, id: 'legado' },
    { ...base, id: 'lento', tempoMs: 42999 },
    { ...base, id: 'rápido', tempoMs: 42001 },
    { ...base, id: 'primeiro', tempoMs: 42001, completedAt: '2026-01-01T00:00:00Z' },
    { ...base, id: 'perfeito', correct: 5, xp: 80 },
    { ...base, id: 'menos', correct: 3, tempoMs: 1000 }
  ])
  assert.deepEqual(rows.map(r => r.id), ['perfeito','primeiro','rápido','lento','legado','menos'])
  assert.deepEqual(rows.map(r => r.position), [1,2,3,4,5,6])
})
