import { spawn, spawnSync } from "node:child_process"
import { createRequire } from "node:module"
import "dotenv/config"
import { closeSync, existsSync, openSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as wait } from "node:timers/promises"
const require = createRequire(import.meta.url)
process.env.NODE_ENV ??= 'development'
// Apenas para a instalação local opcional, separada do serviço PostgreSQL do Windows.
const bin = process.env.LOCAL_POSTGRES_BIN
if (process.env.NODE_ENV !== "production" && !process.env.VERCEL &&
    bin && existsSync("data/postgres-local/PG_VERSION") && process.env.DATABASE_URL) {
  const url = new URL(process.env.DATABASE_URL)
  if (url.hostname === "127.0.0.1" && url.port === "55439") {
    const options = { windowsHide: true, stdio: "inherit" }
    const ready = () => spawnSync(join(bin, "pg_isready.exe"), ["-q", "-t", "1", "-h", url.hostname, "-p", url.port, "-U", "cldf", "-d", "jornada"], options).status === 0
    if (!ready()) {
      const log = openSync("data/postgres-local/server.log", "a")
      const db = spawn(join(bin, "postgres.exe"), [
        "-D", "data/postgres-local", "-h", url.hostname, "-p", url.port,
      ], { detached: true, windowsHide: true, stdio: ["ignore", log, log] })
      closeSync(log)
      db.once("error", (error) => console.error(error.message))
      db.unref()
      const deadline = Date.now() + 30000
      while (!ready()) {
        if (!db.pid || db.exitCode !== null || Date.now() > deadline)
          throw Error("Não foi possível iniciar o PostgreSQL local. Confira LOCAL_POSTGRES_BIN e o log em data/postgres-local.")
        await wait(300)
      }
    }
  }
}
const children = [
  spawn(
    process.execPath,
    [require.resolve("tsx/cli"), "watch", "server/index.ts"],
    { stdio: "inherit", env: process.env },
  ),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js"], {
    stdio: "inherit",
    env: process.env,
  }),
]
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill()
  process.exitCode = code
}
children.forEach((child) => {
  child.on("error", (error) => {
    console.error(error.message)
    stop(1)
  })
  child.on("exit", (code) => stop(code || 0))
})
process.on("SIGINT", () => stop())
process.on("SIGTERM", () => stop())
