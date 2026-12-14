import type { QuestionAnalysis } from "./questionAnalysis.js"
import { compareResults } from "./journey.js"
import { formatDuration, milliseconds } from "../src/features/quiz/duration.js"
import PDFDocument from "pdfkit"
import type { Response } from "express"
import type { Participation } from "./model.js"

export function ranked(items: Participation[]) {
  const sorted = [...items].sort((a,b) => compareResults(a,b) || a.name.localeCompare(b.name))
  let rank = 0
  return sorted.map((p, i) => {
    if (!i || compareResults(sorted[i - 1], p) !== 0) rank = i + 1
    return {
      ...p,
      position: p.status === "completed" ? rank : null,
      percent:
        p.status === "completed"
          ? Math.round((p.correct / p.total) * 100)
          : null,
    }
  })
}
export type ReportRow = ReturnType<typeof ranked>[number] & { turma: string; quiz?: string }
export function statistics(rows: Participation[]) {
  const done = rows.filter((p) => p.status === "completed")
  return {
    participants: rows.length,
    completed: done.length,
    averageCorrect: done.length
      ? done.reduce((s, p) => s + p.correct, 0) / done.length
      : 0,
    averageXP: done.length
      ? done.reduce((s, p) => s + p.xp, 0) / done.length
      : 0,
  }
}
function cell(value: unknown) {
  const str = String(value ?? "")
  return (
    '"' + (/^[\s]*[=+@-]/.test(str) ? "'" : "") + str.replace(/"/g, '""') + '"'
  )
}
export function exportReport(
  res: Response,
  format: string,
  title: string,
  rows: ReportRow[],
  analysis?: QuestionAnalysis,
) {
  const columns = ["Questão", "Enunciado", "Respostas", "Acertos", "Erros", "% de Erro"]
  const details = analysis?.questoes.map(q => [
    analysis.variasVersoes ? "v" + q.versao + " · " + q.numero : String(q.numero),
    q.enunciado, String(q.totalRespostas), String(q.totalAcertos), String(q.totalErros),
    q.totalRespostas ? q.percentualErro + "%" : "—",
  ])
  const note = "Jornada: primeira tentativa finalizada por participante. Somente questões respondidas." +
    (analysis?.semDetalhamento ? " Tentativas com detalhamento incompleto: " + analysis.semDetalhamento + "." : "")
  const date = (s: string | null) =>
    s
      ? new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })
      : "Não registrada"
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="relatorio-cldf.${format}"`,
  )
  if (format === "csv") {
    const header = [
      "Posição",
      "Participante",
      "Identificação",
      "Quiz",
      "Turma",
      "Conclusão",
      "Acertos",
      "Total de questões",
      "Percentual",
      "XP",
      "Tempo (ms)",
      "Situação",
    ]
    const content = rows.map((r) => [
      r.position,
      r.name,
      r.participantId,
      r.quiz || "",
      r.turma,
      r.status === "completed" ? date(r.completedAt) : "",
      r.status === "completed" ? r.correct : "",
      r.total,
      r.percent,
      r.status === "completed" ? r.xp : "",
      r.status === "completed" ? milliseconds(r) : "",
      r.status === "completed" ? "Concluído" : "Pendente",
    ])
    res
      .type("text/csv; charset=utf-8")
      .send(
        "\uFEFF" +
          [header, ...content, ...(details ? [[], ["Desempenho por Questão"], [note], columns, ...details] : [])]
            .map((row) => row.map(cell).join(";"))
            .join("\r\n"),
      )
    return
  }
  res.type("application/pdf")
  const doc = new PDFDocument({ size: "A4", margin: 36, bufferPages: true })
  doc.pipe(res)
  doc.fontSize(17).fillColor("#1b3f8b").text("CLDF — Educação para a Cidadania")
  doc.moveDown().fontSize(12).text(title)
  const stats = statistics(rows)
  doc
    .moveDown()
    .fontSize(10)
    .fillColor("#222222")
    .text(
      `Participações: ${stats.participants} | Concluídas: ${stats.completed}\nMédia de acertos: ${stats.averageCorrect.toFixed(1)} | Média XP: ${stats.averageXP.toFixed(1)}`,
    )
  doc.text(
    "Dados demonstrativos excluídos. Médias somente de participações concluídas.",
  )
  doc.text("Emitido em " + date(new Date().toISOString()))
  doc.moveDown()
  let widths = [30, 100, 92, 90, 50, 40, 42, 76]
  let header = [
    "Pos.",
    "Participante",
    "Turma",
    "Conclusão",
    "Acertos",
    "%",
    "XP",
    "Tempo",
  ]
  const draw = (values: string[], heading = false) => {
    doc.font(heading ? "Helvetica-Bold" : "Helvetica").fontSize(9)
    const height =
      Math.max(
        ...values.map((v, i) =>
          doc.heightOfString(v, { width: widths[i] - 7 }),
        ),
      ) + 12
    if (doc.y + height > 780) {
      doc.addPage()
      draw(header, true)
    }
    const y = doc.y
    let x = 36
    values.forEach((value, i) => {
      doc.text(value, x + 3, y + 4, { width: widths[i] - 7 })
      x += widths[i]
    })
    doc
      .moveTo(36, y + height)
      .lineTo(559, y + height)
      .strokeColor("#dddddd")
      .stroke()
    doc.y = y + height + 2
  }
  draw(header, true)
  rows.forEach((r) =>
    draw([
      String(r.position ?? "—"),
      r.name,
      r.quiz ? r.quiz + " / " + r.turma : r.turma,
      r.status === "completed" ? date(r.completedAt) : "Pendente",
      r.status === "completed" ? `${r.correct}/${r.total}` : "—",
      r.percent === null ? "—" : `${r.percent}%`,
      r.status === "completed" ? String(r.xp) : "—",
      r.status === "completed" ? formatDuration(r) : "—",
    ]),
  )
  if (!rows.length)
    doc.text("Nenhuma participação para os filtros selecionados.")
  if (details) {
    if (doc.y > 610) doc.addPage()
    doc.font("Helvetica-Bold").fontSize(15).fillColor("#1b3f8b")
      .text("Desempenho por Questão", 36, doc.y + 22, { width: 523 })
    doc.font("Helvetica").fontSize(10).fillColor("#222222")
      .text(note, 36, doc.y + 6, { width: 523 })
    doc.moveDown()
    widths = [56, 234, 66, 54, 45, 68]
    header = columns
    draw(header, true)
    for (const [number, text, ...values] of details) {
      const short = text.replace(/\s+/g, " ").trim()
      draw([number, short.length > 140 ? short.slice(0, 137) + "…" : short, ...values])
    }
  }
  const range = doc.bufferedPageRange()
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i)
    doc
      .fontSize(8)
      .text(`Página ${i + 1} de ${range.count}`, 36, 800, { lineBreak: false })
  }
  doc.end()
}
