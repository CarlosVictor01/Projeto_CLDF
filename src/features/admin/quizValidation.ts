export type EditorQuestion = { id: number; text: string; explanation: string; options: {id: number; text: string}[]; correctOptionId: number | null }
/** Read the browser's submitted values, including autofill/paste without React input events. */
export function readQuizForm(data: FormData, questions: EditorQuestion[]) {
  const value = (key: string) => String(data.get(key) ?? '')
  return {
    title: value('title'),
    questions: questions.map(q => {
      const selected = data.get(`correct-${q.id}`)
      return { ...q, text: value(`question-${q.id}`), explanation: value(`explanation-${q.id}`),
        options: q.options.map(o => ({ ...o, text: value(`option-${q.id}-${o.id}`) })),
        correctOptionId: selected === null || selected === '' ? null : Number(selected),
      }
    }),
  }
}
export function quizPayload(title: string, questions: EditorQuestion[]) {
  if (!title.trim()) throw new Error('Informe o título do quiz.')
  if (!questions.length || questions.length > 100) throw new Error('Inclua entre 1 e 100 perguntas.')
  return questions.map((q, i) => {
    if (!q.text.trim()) throw new Error(`Preencha o enunciado da questão ${i + 1}.`)
    // Unused alternative slots are optional; only populated alternatives are sent.
    const options = q.options.filter(o => o.text.trim())
    if (options.length < 2) throw new Error(`Questão ${i + 1}: ${options.length} opção(ões) com texto. Escreva pelo menos duas opções de resposta (uma correta e uma incorreta). Marque somente UMA como correta.`)
    if (typeof q.correctOptionId !== 'number' || !Number.isInteger(q.correctOptionId) || q.correctOptionId < 0) throw new Error(`Marque uma alternativa preenchida como correta na questão ${i + 1}.`)
    if (options.filter(o => o.id === q.correctOptionId).length !== 1) throw new Error(`Marque uma única alternativa preenchida como correta na questão ${i + 1}.`)
    const correct = options.findIndex(o => o.id === q.correctOptionId)
    if (correct < 0) throw new Error(`Marque uma alternativa preenchida como correta na questão ${i + 1}.`)
    return { text: q.text.trim(), explanation: q.explanation.trim(), options: options.map(o => o.text.trim()), correct }
  })
}
