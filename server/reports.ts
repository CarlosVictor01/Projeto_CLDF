import PDFDocument from "pdfkit"
import type { Response } from "express"
import type { Participation } from "./model"

export function ranked(items: Participation[]) {
  const sorted = [...items].sort(
    (a, b) =>
      Number(b.status === "completed") - Number(a.status === "completed") ||
      b.xp - a.xp ||
      a.name.localeCompare(b.name),
  )
  let rank = 0
  return sorted.map((p, i) => {
    if (!i || sorted[i - 1].xp !== p.xp) rank = i + 1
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
) {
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
      r.status === "completed" ? "Concluído" : "Pendente",
    ])
    res
      .type("text/csv; charset=utf-8")
      .send(
        "\uFEFF" +
          [header, ...content]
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
  const widths = [30, 110, 100, 90, 55, 50, 45]
  const header = [
    "Pos.",
    "Participante",
    "Turma",
    "Conclusão",
    "Acertos",
    "%",
    "XP",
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
    ]),
  )
  if (!rows.length)
    doc.text("Nenhuma participação para os filtros selecionados.")
  const range = doc.bufferedPageRange()
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i)
    doc
      .fontSize(8)
      .text(`Página ${i + 1} de ${range.count}`, 36, 800, { lineBreak: false })
  }
  doc.end()
}
