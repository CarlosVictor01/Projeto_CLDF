import { quizPayload, readQuizForm } from "./quizValidation"
import { request } from "../quiz/api"
import { useEffect, useMemo, useState } from "react"
import { useParams } from "react-router"

type Option = {
  id: number
  text: string
}

type Question = {
  id: number
  text: string
  explanation: string
  options: Option[]
  correctOptionId: number | null
}

let nextId = 1

function createQuestion(): Question {
  const options = Array.from({ length: 4 }, () => ({ id: nextId++, text: "" }))
  return {
    id: nextId++,
    text: "",
    explanation: "",
    options,
    correctOptionId: null,
  }
}

export function useQuizEditor() {
  const { id } = useParams()
  const [modo, setModo] = useState<"evento" | "jornada">("evento")
  const [version, setVersion] = useState(1)
  const [jornadas, setJornadas] = useState<{id:string; titulo:string; ativa:boolean}[]>([])
  const [jornadaId, setJornadaId] = useState("")
  const [semVinculo, setSemVinculo] = useState(false)
  const mostrarDestino = modo === "jornada" && (!id || semVinculo)
  const [theme, setTheme] = useState("")
  const [description, setDescription] = useState("")
  const [loading, setLoading] = useState(!!id)
  const [title, setTitle] = useState("")
  const [questions, setQuestions] = useState<Question[]>(() => [
    createQuestion(),
  ])
  const [attemptedSave, setAttemptedSave] = useState(false)
  const [saved, setSaved] = useState(false)

  const [savedId, setSavedId] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => {
    if (mostrarDestino) request<typeof jornadas>("/api/jornadas")
      .then(list => setJornadas(list.filter(j => j.ativa))).catch(e => setError(e.message))
  }, [mostrarDestino])
  useEffect(() => {
    if (!id) return
    request<{
      modo: "evento" | "jornada"
      semVinculo: boolean
      title: string
      theme: string
      description: string
      version: number
      questions: { text: string; options: string[]; correct: number; explanation: string }[]
    }>("/api/quizzes/" + id)
      .then((q) => {
        setModo((q.modo || "jornada").toLowerCase().trim() === "evento" ? "evento" : "jornada")
        setTitle(q.title)
        setSemVinculo(q.semVinculo)
        setJornadaId("")
        setTheme(q.theme)
        setDescription(q.description)
        setVersion(q.version)
        setQuestions(
          q.questions.map((q) => {
            const options = q.options.map((text) => ({ id: nextId++, text }))
            return {
              id: nextId++,
              text: q.text,
              explanation: q.explanation || '',
              options,
              correctOptionId: options[q.correct].id,
            }
          }),
        )
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [id])

  const feedback = useMemo(() => {
    if (error || !attemptedSave) return error
    try {
      quizPayload(title, questions)
      return ""
    } catch (e) {
      return (e as Error).message
    }
  }, [error, attemptedSave, title, questions])
  useEffect(() => { setError('') }, [title, questions, modo, theme, description])

  const updateQuestion = (questionId: number, text: string) => {
    setSaved(false)
    setQuestions((current) =>
      current.map((question) =>
        question.id === questionId ? { ...question, text } : question,
      ),
    )
  }
  const updateExplanation = (questionId: number, explanation: string) => {
    setSaved(false)
    setQuestions(current => current.map(q => q.id === questionId ? { ...q, explanation } : q))
  }

  const updateOption = (questionId: number, optionId: number, text: string) => {
    setSaved(false)
    setQuestions((current) =>
      current.map((question) =>
        question.id === questionId
          ? {
              ...question,
              options: question.options.map((option) =>
                option.id === optionId ? { ...option, text } : option,
              ),
            }
          : question,
      ),
    )
  }

  const addQuestion = () => {
    setSaved(false)
    setQuestions((current) => [...current, createQuestion()])
  }

  const removeQuestion = (questionId: number) => {
    setSaved(false)
    setQuestions((current) =>
      current.filter((question) => question.id !== questionId),
    )
  }

  const addOption = (questionId: number) => {
    setSaved(false)
    setQuestions((current) =>
      current.map((question) =>
        question.id === questionId && question.options.length < 6
          ? {
              ...question,
              options: [...question.options, { id: nextId++, text: "" }],
            }
          : question,
      ),
    )
  }

  const removeOption = (questionId: number, optionId: number) => {
    setSaved(false)
    setQuestions((current) =>
      current.map((question) =>
        question.id === questionId
          ? {
              ...question,
              options: question.options.filter(
                (option) => option.id !== optionId,
              ),
              correctOptionId:
                question.correctOptionId === optionId
                  ? null
                  : question.correctOptionId,
            }
          : question,
      ),
    )
  }

  const selectCorrectOption = (questionId: number, optionId: number) => {
    setSaved(false)
    setQuestions((current) =>
      current.map((question) =>
        question.id === questionId
          ? { ...question, correctOptionId: optionId }
          : question,
      ),
    )
  }

  const saveQuiz = async (data: FormData) => {
    if (saving || saved || loading) return
    if (mostrarDestino && jornadaId && !jornadas.some(j => j.id === jornadaId)) {
      setError("Aguarde o carregamento e selecione uma jornada disponível.")
      return
    }
    const submitted = readQuizForm(data, questions)
    setTitle(submitted.title)
    setQuestions(submitted.questions)
    setAttemptedSave(true)
    let payload: ReturnType<typeof quizPayload>
    try { payload = quizPayload(submitted.title, submitted.questions) } catch {
      setError("")
      setSaved(false)
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    setSaving(true)
    setError("")
    try {
      const quiz = await request<{ id: string; version: number }>(
        "/api/quizzes" + (id ? "/" + id : ""),
        { title: submitted.title.trim(), modo, jornadaId: id ? undefined : jornadaId,
          destinoPendente: id && mostrarDestino && jornadaId ? jornadaId : undefined,
          theme: theme.trim(), description: description.trim(), version, questions: payload },
        id ? "PATCH" : "POST",
      )
      setVersion(quiz.version)
      setSavedId(quiz.id)
      if (id && mostrarDestino && jornadaId) setSemVinculo(false)
      setJornadaId("")
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao salvar o quiz.")
    } finally {
      setSaving(false)
    }
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return {
    modo, setModo, jornadas, jornadaId, setJornadaId, mostrarDestino,
    editing: !!id,
    theme,
    setTheme,
    description,
    setDescription,
    loading,
    title,
    setTitle,
    questions,
    savedId,
    saving,
    error: feedback,
    attemptedSave,
    saved,
    setSaved,
    updateQuestion,
    updateExplanation,
    updateOption,
    addQuestion,
    removeQuestion,
    addOption,
    removeOption,
    selectCorrectOption,
    saveQuiz,
  }
}
