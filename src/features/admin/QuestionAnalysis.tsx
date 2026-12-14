import type { QuestionAnalysis as Analysis } from "../../../server/questionAnalysis"

export function QuestionAnalysis({ data }: { data: Analysis }) {
  const highest = Math.max(0, ...data.questoes.map(q => q.percentualErro))
  const label = (q: Analysis["questoes"][number]) =>
    "Questão " + q.numero + (data.variasVersoes ? " (v" + q.versao + ")" : "")
  return <section aria-label="Análise de Erros por Questão" className="mt-6 space-y-4">
    <h3 className="font-display text-xl font-black text-cldf-blue">Análise de Erros por Questão</h3>
    <p className="text-sm text-slate-600">Na Jornada, conta a primeira tentativa finalizada de cada pessoa. Em eventos, conta cada participação finalizada por turma. Questões em branco ficam fora dos percentuais.</p>
    {data.semDetalhamento > 0 && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      Tentativas sem detalhamento completo: {data.semDetalhamento}. Apenas respostas identificadas entram na análise.
    </p>}
    {highest > 0 && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-950">
      <h4 className="font-bold">Maior índice de erro</h4>
      {data.questoes.filter(q => q.percentualErro === highest).map(q =>
        <p key={label(q)}>{label(q)} — {highest}% de erro ({q.totalErros} de {q.totalRespostas} respostas)</p>)}
    </div>}
    {data.questoes.map(q => {
      const most = Math.max(0, ...q.distribuicaoAlternativas.filter(a => !a.correta).map(a => a.quantidade))
      return <article key={label(q)} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-bold text-cldf-blue">{label(q)}</h4>
          <span className={"rounded-full px-3 py-1 text-xs font-bold " + (q.percentualErro >= 40
            ? "bg-rose-100 text-rose-900" : "bg-slate-100 text-slate-700")}>
            {q.totalRespostas ? q.percentualErro + "% de erro" : "Sem respostas"}
          </span>
        </div>
        <p className="break-words font-semibold">{q.enunciado}</p>
        {q.totalRespostas > 0 && <>
          <div aria-hidden="true" className="flex h-3 overflow-hidden rounded-full">
            <div className="bg-emerald-500" style={{flex:q.totalAcertos}} />
            <div className="bg-rose-400" style={{flex:q.totalErros}} />
          </div>
          <p className="text-sm">{q.totalAcertos} {q.totalAcertos === 1 ? "acerto" : "acertos"} • {q.totalErros} {q.totalErros === 1 ? "erro" : "erros"}</p>
        </>}
        <details>
          <summary className="cursor-pointer py-2 text-sm font-bold text-cldf-blue">Ver alternativas marcadas</summary>
          <ul className="mt-2 space-y-2">
            {q.distribuicaoAlternativas.map(a => {
              const distractor = !a.correta && most > 0 && a.quantidade === most
              return <li key={a.letra} className={"rounded-xl border p-3 text-sm " + (a.correta
                ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                : distractor ? "bg-rose-50 border-rose-300 text-rose-950" : "border-slate-200")}>
                <p className="break-words"><b>{a.letra}.</b> {a.texto}</p>
                <p className="mt-1 font-semibold">{a.quantidade} ({a.percentual}%){a.correta ? " · Correta" : distractor ? " · Incorreta mais marcada" : ""}</p>
              </li>
            })}
          </ul>
        </details>
      </article>
    })}
  </section>
}
