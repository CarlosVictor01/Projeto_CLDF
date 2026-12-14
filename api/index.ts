import { createApp } from "../server/app.js"

// A Vercel atende os arquivos estáticos e controla o ciclo de vida HTTP.
const app = createApp(undefined, false)
export default app
