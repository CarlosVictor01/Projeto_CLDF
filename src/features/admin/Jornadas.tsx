import { DeleteContentDialog } from "./DeleteContentDialog"
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AccessQR } from './AccessQR'
import { AdminBackLink } from './AdminBackLink'
import { useSearchParams } from 'react-router'
import { Header } from '../../components/Header'
import { request } from '../quiz/api'

type Journey = {
  id: string
  titulo: string
  descricao: string
  tipo: 'padrao' | 'restrita'
  ativa: boolean
  codigoAcesso?: string
  quizIds: string[]
}
type Quiz = { id: string; title: string; modo: string }
const empty = { id: '', titulo: '', descricao: '', ativa: true, quizIds: [] as string[] }
const button = 'rounded-xl border border-blue-200 bg-white px-4 py-3 font-bold text-cldf-blue hover:bg-blue-50 disabled:opacity-40'
const field = 'mt-2 block w-full rounded-xl border border-slate-300 bg-white p-3 font-normal'

export default function Jornadas() {
  const [items, setItems] = useState<Journey[]>([])
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [draft, setDraft] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Journey>()
  const [share, setShare] = useState<Journey>()
  const dialog = useRef<HTMLDialogElement>(null)
  const ids = draft.quizIds
  const [params, setParams] = useSearchParams()
  const creating = params.has("nova") || !!draft.id
  useEffect(() => {
    Promise.all([request<Journey[]>('/api/jornadas'), request<Quiz[]>('/api/quizzes')])
      .then(([list, options]) => { setItems(list); setQuizzes(options) })
      .catch(e => setError(e.message))
  }, [])
  function project(item: Journey) {

    setShare(item)
    dialog.current?.showModal()
  }
  function move(index: number, delta: number) {
    const next = [...ids]
    const [id] = next.splice(index, 1)
    next.splice(index + delta, 0, id)
    setDraft({ ...draft, quizIds: next })
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const saved = await request<Journey>('/api/jornadas' + (draft.id ? '/' + draft.id : ''), draft, draft.id ? 'PUT' : 'POST')
      setItems(list => draft.id ? list.map(j => j.id === saved.id ? saved : j) : [...list, saved])
      setDraft(empty)
      setParams({}, { replace: true })
      project(saved)
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  return <div className="min-h-screen bg-cldf-bg font-body text-slate-800">
    <Header role="admin" />
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <AdminBackLink />
      <h1 className="font-display text-3xl font-black text-cldf-blue">{draft.id ? 'Editar jornada' : creating ? 'Criar nova jornada' : 'Jornadas Cadastradas'}</h1>
      {!creating && <button className={button} onClick={() => setParams({nova:'1'})}>Criar nova jornada</button>}
      {!creating && error && <p role="alert">{error}</p>}
      {creating && <form className="space-y-5 rounded-3xl bg-white p-5 shadow-sm" onSubmit={save}>
        <label className="block font-bold">Título da jornada<input required maxLength={100} className={field} value={draft.titulo} onChange={e => setDraft({...draft, titulo:e.target.value})} /></label>
        <label className="block font-bold">Público-alvo / Descrição<textarea maxLength={500} placeholder="Ex.: Ensino Médio, Turma B" className={field} value={draft.descricao} onChange={e => setDraft({...draft, descricao:e.target.value})} /></label>
        <fieldset className="min-w-0">
          <legend className="font-bold">Quizzes disponíveis</legend>
          <p className="mb-3 text-sm text-slate-600">Escolha os quizzes na ordem desejada ou salve a jornada e adicione as etapas depois. Você também pode incluir quizzes de Evento.</p>
          {!quizzes.length && <p>Nenhum quiz cadastrado.</p>}
          <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200">
            {quizzes.map(q => <label key={q.id} className="flex cursor-pointer items-center gap-3 border-b border-slate-100 p-3 hover:bg-sky-50">
              <input type="checkbox" className="size-5 shrink-0" checked={ids.includes(q.id)} onChange={e => setDraft({...draft, quizIds:e.target.checked ? [...ids,q.id] : ids.filter(id => id !== q.id)})} />
              <span className="min-w-0 break-words">{q.title} <small className="text-slate-500">({q.modo})</small></span>
            </label>)}
          </div>
        </fieldset>
        <h2 className="font-bold">Ordem das etapas · {ids.length}</h2>
        <ol className="space-y-2">{ids.map((id,i) => <li key={id} className="flex items-center gap-2 rounded-xl bg-sky-50 p-2">
          <span className="min-w-0 flex-1 break-words">{i+1}. {quizzes.find(q => q.id === id)?.title}</span>
          <button type="button" aria-label={'Subir etapa '+(i+1)} className={button} disabled={!i} onClick={() => move(i,-1)}>↑</button>
          <button type="button" aria-label={'Descer etapa '+(i+1)} className={button} disabled={i===ids.length-1} onClick={() => move(i,1)}>↓</button>
        </li>)}</ol>
        <label className="flex items-center gap-2"><input type="checkbox" checked={draft.ativa} onChange={e => setDraft({...draft, ativa:e.target.checked})}/>Jornada ativa</label>
        {error && <p role="alert" className="text-rose-800">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} className="rounded-xl bg-cldf-blue px-5 py-3 font-bold text-white">{busy ? 'Salvando…' : 'Salvar jornada'}</button>
          {draft.id && <button type="button" className={button} onClick={() => setDraft(empty)}>Cancelar edição</button>}
        </div>
      </form>}
      {!creating && items.map(j => <article key={j.id} className="space-y-2 rounded-2xl bg-white p-5 shadow-sm">
        <h3 className="break-words text-lg font-bold">{j.titulo}</h3>
        <p className="break-words">{j.descricao}</p>
        <p>{j.quizIds.length === 0
          ? <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">0 etapas • Aguardando quizzes</span>
          : j.quizIds.length === 1 ? "1 etapa" : j.quizIds.length + " etapas"} · {j.tipo === 'padrao' ? 'Aberta a todos' : j.ativa ? 'Restrita' : 'Inativa'}</p>
        {j.tipo === 'restrita' && <><code>{j.codigoAcesso}</code>
          <div className="flex flex-wrap gap-2">
            <button className={button} onClick={() => {setDraft(j); setError(''); window.scrollTo(0,0)}}>Editar jornada</button>
            <button className={button} disabled={!j.ativa} onClick={() => project(j)}>Exibir QR Code</button>
            <button className="rounded-xl border border-rose-200 px-4 py-3 font-bold text-rose-700 hover:bg-rose-50" onClick={() => setDeleting(j)}>Excluir</button>
          </div></>}
      </article>)}
      {deleting && <DeleteContentDialog kind="jornada" id={deleting.id} title={deleting.titulo}
        onDismiss={() => setDeleting(undefined)}
        onDeleted={() => {
          setItems(list => list.filter(j => j.id !== deleting.id))
          setDeleting(undefined)
          setShare(undefined)
        }} />}
      <dialog ref={dialog} aria-label="Compartilhar jornada" className="m-auto w-[92vw] max-w-xl rounded-3xl pb-4 text-center backdrop:bg-slate-950/70">
        {share?.ativa && share.codigoAcesso
          ? <AccessQR key={share.id} kind="jornada" id={share.id} title={share.titulo} code={share.codigoAcesso} />
          : <p className="p-6">Jornada salva como inativa.</p>}
        <button className="mt-3 rounded-xl bg-cldf-blue px-5 py-3 text-white" onClick={() => dialog.current?.close()}>Fechar</button>
      </dialog>
    </main>
  </div>
}
