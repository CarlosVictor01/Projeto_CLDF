import "dotenv/config"
import { randomBytes, scryptSync } from "node:crypto"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { prisma } from "../server/prisma"
import { Store } from "../server/storage"
import { readSource } from "./importJson"
import { refreshJourneyRecords } from "../server/journey"

export async function seed(
  store: Store,
  directory: string,
  demo = false,
  initialPassword = process.env.CLDF_ADMIN_PASSWORD,
) {
  const source = readSource(directory, demo)
  const password = demo ? "admin" : initialPassword
  return store.changeMany(
    [
      "administradores",
      "participantes",
      "jornadas",
      "quizzes",
      "turmas",
      "respostas",
    ],
    (state) => {
      // A reimportação só acrescenta IDs ausentes. Preserva edições e exclusões após a migração.
      function add<T extends { id: string }>(target: T[], rows: T[]) {
        const ids = new Set(target.map((x) => x.id))
        for (const row of rows)
          if (!ids.has(row.id)) {
            target.push(row)
            ids.add(row.id)
          }
      }
      add(state.administradores, source.administradores)
      const admin = state.administradores.find((a) => a.username === "admin")
      const production = process.env.NODE_ENV === "production" || !!process.env.VERCEL
      if (!password?.trim() || (!demo && production && password.trim() === "admin"))
        throw Error("Defina uma senha segura em CLDF_ADMIN_PASSWORD.")
      if (!admin || scryptSync(password, admin.salt, 64).toString("hex") !== admin.hash) {
        const salt = randomBytes(16).toString("hex")
        const hash = scryptSync(password, salt, 64).toString("hex")
        if (admin) Object.assign(admin, { salt, hash })
        else state.administradores.push({
          id: "admin",
          username: "admin",
          salt,
          hash,
          createdAt: new Date().toISOString(),
        })
      }
      add(state.quizzes, source.quizzes)
      add(state.jornadas, source.jornadas)
      add(state.turmas, source.turmas)
      add(state.participantes, source.participantes)
      add(state.respostas, source.respostas)
      refreshJourneyRecords(state)
      return Object.fromEntries(
        Object.entries(state).map(([k, v]) => [k, v.length]),
      )
    },
  )
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    console.log(
      "Importação concluída",
      await seed(new Store(), process.env.DATA_DIR || "./data"),
    )
  } finally {
    await prisma.$disconnect()
  }
}
