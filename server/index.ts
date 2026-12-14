import { createApp } from "./app.js"
const app = createApp()
export default app

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT || 3001)
  const server = app.listen(port, "0.0.0.0", () =>
    console.log(`API CLDF disponível na porta ${port}`),
  )
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.on(signal, () => server.close(() => process.exit(0)))
}
