import { useLayoutEffect, useRef, useState } from "react"
import { request } from "../quiz/api"

type Props = {
  kind: "quiz" | "jornada"
  id: string
  title: string
  onDismiss: () => void
  onDeleted: () => void
}

export function DeleteContentDialog({ kind, id, title, onDismiss, onDeleted }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    cancel.current?.focus()
    return () => el.close()
  }, [])

  async function remove() {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const path = kind === "quiz" ? "/api/quizzes/" : "/api/admin/jornadas/"
      await request(path + encodeURIComponent(id), undefined, "DELETE")
      onDeleted()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível excluir. Tente novamente.")
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="delete-title" aria-describedby="delete-description"
      onCancel={e => { e.preventDefault(); if (!busy) onDismiss() }}
      onClick={e => { if (!busy && e.target === e.currentTarget) onDismiss() }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm">
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-rose-100 text-rose-600">
            <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7" />
            </svg>
          </span>
          <h2 id="delete-title" className="flex-1 text-xl font-bold">Excluir {kind}?</h2>
          <button aria-label="Fechar" disabled={busy} onClick={onDismiss} className="size-10 rounded-full text-slate-500 hover:bg-slate-100">✕</button>
        </div>
        <div id="delete-description" className="space-y-3 text-sm leading-6 text-slate-600">
          <strong className="block break-words rounded-xl bg-slate-100 px-3 py-2 text-base text-slate-900">{title}</strong>
          <p>{kind === "quiz"
            ? "O quiz sairá de Quizzes publicados e das trilhas. Os códigos e QR Codes das turmas vinculadas deixarão de funcionar."
            : "A jornada sairá da lista e seu código e QR Code deixarão de aceitar novos acessos. Os quizzes continuarão cadastrados."}</p>
          <p>O histórico de participações ficará disponível apenas em <strong>Relatórios</strong>.</p>
        </div>
        {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      </div>
      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
        <button ref={cancel} disabled={busy} onClick={onDismiss} className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium hover:bg-slate-100">Cancelar</button>
        <button disabled={busy} onClick={remove} className="rounded-xl bg-rose-600 px-4 py-2 font-medium text-white hover:bg-rose-700 disabled:opacity-60">{busy ? "Excluindo…" : "Excluir " + kind}</button>
      </div>
    </dialog>
  )
}
