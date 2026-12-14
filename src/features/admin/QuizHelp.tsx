export function QuizHelp() {
  return <aside className="mb-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-5">
    <h2 className="font-display font-extrabold text-cldf-blue">Como funciona</h2>
    <ol className="mt-3 grid grid-cols-1 gap-3 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
      <li><strong className="block text-slate-800">1. Defina o modo</strong>Escolha entre Evento ao vivo e trilha de Jornada.</li>
      <li><strong className="block text-slate-800">2. Defina o título</strong>Informe o nome e a descrição do quiz.</li>
      <li><strong className="block text-slate-800">3. Crie as perguntas</strong>Cadastre os enunciados e marque a alternativa correta.</li>
      <li><strong className="block text-slate-800">4. Revise e salve</strong>Confira o conteúdo e publique o quiz no sistema.</li>
    </ol>
  </aside>
}
