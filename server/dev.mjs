import { spawn } from "node:child_process"
import { createRequire } from "node:module"
const require = createRequire(import.meta.url)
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
