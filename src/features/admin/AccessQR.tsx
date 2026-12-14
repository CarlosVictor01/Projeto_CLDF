import { useEffect, useState } from "react"
import { QRCodeSVG } from "qrcode.react"

type Props = { kind: "jornada" | "turma"; id: string; title: string; code: string }
const action = "rounded-xl border border-blue-200 px-2 py-3 text-sm font-bold text-cldf-blue hover:bg-blue-50"

export function AccessQR({ kind, id, title, code }: Props) {
  const [origin, setOrigin] = useState(location.origin)
  const [message, setMessage] = useState("")
  useEffect(() => {
    if (!["localhost", "127.0.0.1"].includes(location.hostname)) return
    const controller = new AbortController()
    fetch("/api/rede", { signal: controller.signal }).then(r => r.json()).then(ips => {
      if (!Array.isArray(ips) || !ips.length) return
      const local = new URL(location.origin)
      local.hostname = ips[0]
      setOrigin(local.origin)
    }).catch(() => {})
    return () => controller.abort()
  }, [])
  const url = origin + (kind === "turma" ? "/participar/" : "/jornada?codigo=") + encodeURIComponent(code)
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setMessage("Código copiado.")
    } catch { setMessage("Selecione o texto para copiar manualmente.") }
  }
  return <section className="mx-auto max-w-xl break-words rounded-3xl bg-white p-5 text-center shadow-sm">
    <h2 className="mt-2 text-xl font-black text-slate-900">{title}</h2>
    <QRCodeSVG value={url} level="M" size={440} marginSize={4} title={"Participar: " + title}
      className="mx-auto h-auto w-full max-w-[45vh]" />
    <p className="text-sm text-slate-600">Código de acesso</p>
    <strong className="block select-all break-all text-xl text-cldf-blue">{code}</strong>
    <div className="mt-4 grid grid-cols-2 gap-2">
      <button className={action} onClick={copy}>Copiar código</button>
      <a className="rounded-xl bg-cldf-blue px-2 py-3 text-sm font-bold text-white"
        href={"/api/qrcode/" + kind + "/" + id + "?origin=" + encodeURIComponent(origin)} download>Salvar PDF</a>
    </div>
    {message && <p role="status" className="mt-2 text-sm">{message}</p>}
  </section>
}
