import PDFDocument from "pdfkit"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { QRCodeSVG } from "qrcode.react"
import type { Response } from "express"
import { RequestError } from "./auth.js"
import type { State } from "./model.js"

export function qrPdf(res: Response, state: State, kind: string, id: string, origin: unknown) {
  const journey = kind === "jornada" && state.jornadas.find(j => j.id === id && j.ativa && !j.excluido)
  const group = kind === "turma" && state.turmas.find(t => t.id === id && !state.quizzes.some(q => q.id === t.quizId && q.excluido))
  const code = journey ? journey.codigoAcesso : group ? group.code : undefined
  if (!code) throw new RequestError(404, "Código indisponível.")
  if (typeof origin !== "string" || origin.length > 256 || !URL.canParse(origin) ||
      !/^https?:/.test(origin) || new URL(origin).origin !== origin)
    throw new RequestError(400, "Endereço inválido.")
  const title = group ? group.snapshot.title + " / " + group.name : journey ? journey.titulo : ""
  const url = origin + (group ? "/participar/" : "/jornada?codigo=") + encodeURIComponent(code)
  // Use the same QR renderer as the browser, retaining its quiet zone and vector modules.
  const svg = renderToStaticMarkup(createElement(QRCodeSVG, { value: url, marginSize: 4, level: "M" }))
  const size = Number(svg.match(/viewBox="0 0 (\d+)/)?.[1])
  const path = svg.match(/<path fill="#000000" d="([^"]+)"/)?.[1]
  if (!size || !path) throw new Error("Falha ao gerar QR Code.")
  const doc = new PDFDocument({ size: "A4", margin: 36, info: { Title: title } })
  res.attachment("qrcode-" + kind + "-" + code.replace(/[^a-zA-Z0-9_-]/g, "_") + ".pdf")
  doc.pipe(res)
  const width = doc.page.width - 80
  const center = { width, align: "center" as const }
  doc.fillColor("#16427b").font("Helvetica-Bold").fontSize(14).text("Jornada Cidadã — CLDF", 40, 52, center)
  let font = 29
  while (doc.fontSize(font).heightOfString(title, center) > 125 && font > 12) font--
  doc.fillColor("#102343").text(title, 40, 95, center)
  doc.save().translate((doc.page.width - 390) / 2, 230).scale(390 / size).path(path).fill("black").restore()
  doc.font("Helvetica").fontSize(14).fillColor("#415671").text("Código de acesso", 40, 634, center)
  doc.font("Helvetica-Bold").fontSize(30)
  doc.fontSize(Math.min(30, 30 * width / doc.widthOfString(code))).fillColor("#16427b").text(code, 40, 660, center)
  doc.font("Helvetica").fontSize(15).fillColor("#263951").text(
    group ? "Escaneie o QR Code ou digite o código da turma na tela Início para participar."
      : "Escaneie o QR Code ou digite o código na aba Jornada para participar.", 70, 730, { ...center, width: width - 60, lineGap: 4 })
  doc.end()
}
