import { Store } from '../storage'
import { officialQuizzes } from './officialQuizzes'

const store = new Store()
const normalize = (value: string) => value.normalize('NFC').trim().toLocaleLowerCase('pt-BR')
const result = await store.change('quizzes', state => {
  const result = { created: [] as string[], updated: [] as string[], unchanged: [] as string[] }
  for (const seed of officialQuizzes) {
    const existing = state.quizzes.find(q => normalize(q.title) === normalize(seed.title) || q.id === seed.id)
    const now = new Date().toISOString()
    if (!existing) {
      state.quizzes.push({ ...structuredClone(seed), version: 1, createdAt: now, updatedAt: now, archivedAt: null })
      result.created.push(seed.title)
      continue
    }
    if (existing.excluido) { result.unchanged.push(seed.title); continue }
    const { id: _id, ...content } = seed
    const equal = Object.entries(content).every(([key, value]) => JSON.stringify(existing[key as keyof typeof existing]) === JSON.stringify(value)) && existing.archivedAt === null
    if (equal) { result.unchanged.push(seed.title); continue }
    // Keep IDs and historical snapshots; only the reusable template gains a version.
    Object.assign(existing, structuredClone(content), { version: existing.version + 1, updatedAt: now, archivedAt: null })
    result.updated.push(seed.title)
  }
  return result
})
console.log(JSON.stringify(result, null, 2))
