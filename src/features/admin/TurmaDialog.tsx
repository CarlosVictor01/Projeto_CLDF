import { useLayoutEffect, useRef, useState, type FormEvent } from "react"
import { request } from "../quiz/api"

export type Turma = {
  id: string
  name: string
  code: string
  date: string | null
  status: "open" | "closed"
  participants: number
}

const closingNotice = "Ao encerrar esta turma, novos participantes não poderão mais ingressar ou enviar respostas pelo código ou QR Code. O ranking e os relatórios continuarão disponíveis para consulta."
const actions = {
  edit: {
    title: "Editar turma", confirm: "Salvar alterações", pending: "Salvando...",
    description: "Atualize os dados da turma. O código de acesso será mantido.",
    icon: "M15 5l4 4M4 20l4-1L21 6l-3-3L5 16z",
    tint: "bg-sky-100 text-sky-600", button: "bg-sky-600 hover:bg-sky-700",
    success: "Alterações salvas.",
  },
  close: {
    title: "Encerrar turma?", confirm: "Confirmar encerramento", pending: "Encerrando...",
    description: closingNotice,
    icon: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2",
    tint: "bg-amber-100 text-amber-600", button: "bg-amber-600 hover:bg-amber-700",
    success: "Turma encerrada.",
  },
  reopen: {
    title: "Reabrir turma?", confirm: "Reabrir turma", pending: "Reabrindo...",
    description: "Os participantes poderão voltar a ingressar e enviar respostas pelo código ou QR Code.",
    icon: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0 M12 15v2",
    tint: "bg-emerald-100 text-emerald-600", button: "bg-emerald-700 hover:bg-emerald-800",
    success: "Turma reaberta.",
  },
  delete: {
    title: "Excluir turma?", confirm: "Excluir turma", pending: "Excluindo...",
    description: "Tem certeza que deseja excluir esta turma? Todos os registros de participação e o ranking vinculados a ela serão removidos permanentemente. Esta ação não pode ser desfeita.",
    icon: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
    tint: "bg-rose-100 text-rose-600", button: "bg-rose-600 hover:bg-rose-700",
    success: "Turma excluída.",
  },
}

export type TurmaAction = { turma: Turma; action: keyof typeof actions }

function localDate(iso: string | null) {
  if (!iso) return ""
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

const field = "mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white p-2.5 text-base font-normal focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"

export function TurmaDialog({ turma, action, onDismiss, onSuccess }: TurmaAction & {
  onDismiss: () => void
  onSuccess: (message: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const [name, setName] = useState(turma.name)
  const [date, setDate] = useState(() => localDate(turma.date))
  const [status, setStatus] = useState(action === "close" ? "closed" : action === "reopen" ? "open" : turma.status)
  const [invalid, setInvalid] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const ui = actions[action]
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    const initial = input.current ?? cancel.current
    initial?.focus()
    return () => el.close()
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (action === "edit" && !name.trim()) {
      setInvalid(true)
      input.current?.focus()
      return
    }
    setBusy(true)
    setError("")
    const url = "/api/turmas/" + turma.id
    let detailsSaved = false
    try {
      if (action === "delete") {
        await request(url, undefined, "DELETE")
      } else {
        // A API trata os dados da turma e a mudança de situação em PATCH separados.
        const dateChanged = date !== localDate(turma.date)
        if (action === "edit" && (name.trim() !== turma.name || dateChanged)) {
          await request(url, {
            name: name.trim(),
            date: dateChanged ? (date ? new Date(date).toISOString() : null) : undefined,
          }, "PATCH")
          detailsSaved = true
        }
        if (status !== turma.status) await request(url, { status, confirm: true }, "PATCH")
      }
      onSuccess(ui.success)
    } catch (e) {
      const message = e instanceof Error ? e.message : "Tente novamente."
      setError(detailsSaved ? "Dados salvos, mas a situação não foi atualizada. " + message : message)
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="turma-title" aria-describedby="turma-info turma-description"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm"
      onCancel={e => { e.preventDefault(); if (!busy) onDismiss() }}
      onClick={e => { if (!busy && e.target === e.currentTarget) onDismiss() }}>
      <form onSubmit={submit} aria-busy={busy}>
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className={"grid size-11 shrink-0 place-items-center rounded-full " + ui.tint}>
              <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ui.icon} /></svg>
            </span>
            <h2 id="turma-title" className="flex-1 text-xl font-bold">{ui.title}</h2>
            <button type="button" aria-label="Fechar" disabled={busy} onClick={onDismiss} className="size-10 rounded-full text-slate-500 hover:bg-slate-100">✕</button>
          </div>
          <div id="turma-info" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 px-3 py-2 break-all">
            <strong>{turma.name}</strong><span className="font-mono text-sm text-slate-600">{turma.code}</span>
          </div>
          <p id="turma-description" className="text-sm leading-6 text-slate-600">{ui.description}</p>
          {action === "edit" && <fieldset disabled={busy} className="min-w-0 space-y-3 text-sm font-semibold">
            <label className="block">Nome da turma
              <input ref={input} className={field} value={name} maxLength={100} aria-required="true"
                aria-invalid={invalid} aria-describedby={invalid ? "name-error" : undefined}
                onChange={e => { setName(e.target.value); setInvalid(false) }} />
            </label>
            {invalid && <p id="name-error" role="alert" className="text-rose-700">Informe o nome da turma.</p>}
            <label className="block">Data e hora (opcional)
              <input className={field} type="datetime-local" value={date} onChange={e => setDate(e.target.value)} />
            </label>
            <label className="block">Situação
              <select className={field} value={status} onChange={e => setStatus(e.target.value === "closed" ? "closed" : "open")}>
                <option value="open">Ativa</option><option value="closed">Encerrada</option>
              </select>
            </label>
            {status === "closed" && turma.status === "open" && <p className="rounded-xl bg-amber-50 p-3 font-normal text-amber-900">{closingNotice}</p>}
          </fieldset>}
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        </div>
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
          <button ref={cancel} type="button" disabled={busy} onClick={onDismiss} className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium hover:bg-slate-100">Cancelar</button>
          <button type="submit" disabled={busy} className={"rounded-xl px-4 py-2 font-medium text-white disabled:opacity-60 " + ui.button}>{busy ? ui.pending : ui.confirm}</button>
        </div>
      </form>
    </dialog>
  )
}
