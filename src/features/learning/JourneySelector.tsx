import { useEffect, useRef, useState, type FormEvent } from "react"
import { useSearchParams } from "react-router"
import { request } from "../quiz/api"
import type { JourneyStage } from "./JourneyMap"

type Trail = { id: string; titulo: string; descricao: string; stages: JourneyStage[] }
const endpoint = "/api/participante/jornadas"
const standard = "jornada-padrao"

export function useTrails(enabled: boolean) {
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState<Trail[]>([])
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const code = params.get("codigo")
  const selected = list.find(j => j.id === params.get("trilha")) ?? list[0]

  function select(id: string) {
    setParams(id === standard ? {} : { trilha: id }, { replace: true })
  }
  async function unlock(codigoAcesso: string) {
    setBusy(true)
    setMessage("")
    setError("")
    try {
      const item = await request<Trail & { jaDesbloqueada: boolean }>(endpoint + "/desbloquear", { codigoAcesso })
      setList(current => [...current.filter(j => j.id !== item.id), item])
      setMessage(item.jaDesbloqueada ? "Você já desbloqueou esta jornada." : "Jornada desbloqueada!")
      dialog.current?.close()
      select(item.id)
    } catch (e) {
      setError((e as Error).message)
      if (code) select(standard)
    } finally { setBusy(false) }
  }
  useEffect(() => {
    if (!enabled) return
    let active = true
    request<Trail[]>(endpoint).then(items => {
      if (!active) return
      setList(items)
      if (code) void unlock(code)
    }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [enabled, code])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void unlock(String(new FormData(event.currentTarget).get("codigoAcesso") || "").trim())
  }
  const selector = <section className="space-y-3 rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
    <label className="block font-bold text-cldf-blue">Escolha sua jornada
      <select disabled={busy || !list.length} className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900"
        value={selected?.id ?? standard} onChange={e => {setMessage(""); setError(""); select(e.target.value)}}>
        {list.map(j => <option key={j.id} value={j.id}>{j.titulo}</option>)}
      </select>
    </label>
    {selected?.descricao && <p className="break-words text-sm">{selected.descricao}</p>}
    <button disabled={busy || !list.length} className="rounded-xl bg-sky-50 px-3 py-3 font-bold text-cldf-blue"
      onClick={() => { setError(""); setMessage(""); dialog.current?.showModal() }}>+ Inserir código ou QR Code</button>
    {message && <p role="status" className="text-emerald-800">{message}</p>}
    {error && !dialog.current?.open && <p role="alert" className="text-rose-800">{error}</p>}
    <dialog ref={dialog} aria-labelledby="unlock-title" onCancel={e => { if (busy) e.preventDefault() }} onClose={() => setError("")}
      className="m-auto w-[92vw] max-w-sm rounded-3xl p-6 backdrop:bg-slate-950/60">
      <form onSubmit={submit} className="space-y-4">
        <h2 id="unlock-title" className="text-xl font-bold text-cldf-blue">Desbloquear jornada</h2>
        <p>Use a câmera do celular para abrir o QR Code da jornada ou digite o código recebido.</p>
        <label className="block font-bold">Código de acesso
          <input required name="codigoAcesso" maxLength={40} autoCapitalize="characters" placeholder="JORN-XXXXXXXX" className="mt-2 w-full rounded-xl border border-slate-300 p-3 uppercase" />
        </label>
        {error && <p role="alert" className="text-rose-800">{error}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-cldf-blue p-3 font-bold text-white">{busy ? "Verificando…" : "Entrar"}</button>
        <button disabled={busy} type="button" className="w-full py-2 font-bold text-cldf-blue" onClick={() => dialog.current?.close()}>Cancelar</button>
      </form>
    </dialog>
  </section>
  return { selected, selector }
}
