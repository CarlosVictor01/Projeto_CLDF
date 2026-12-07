export function QuizHelp() {
  return <aside className="mb-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-5">
    <h2 className="font-display font-extrabold text-cldf-blue">Como funciona</h2>
    <ol className="mt-3 grid gap-3 text-sm text-slate-600 sm:grid-cols-3">
      <li><strong className="block text-slate-800">1. Defina o título</strong>Identifique o tema e escolha Evento ou Jornada.</li>
      <li><strong className="block text-slate-800">2. Crie as perguntas</strong>Preencha o enunciado e pelo menos duas alternativas.</li>
      <li><strong className="block text-slate-800">3. Revise e salve</strong>Marque a alternativa correta de cada questão, inclusive a primeira quando aplicável.</li>
    </ol>
  </aside>
}
