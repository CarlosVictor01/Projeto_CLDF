import { PrismaClient } from "@prisma/client"
import { randomUUID } from "node:crypto"
import { readFileSync, readdirSync } from "node:fs"
import { Store } from "../server/storage"
import { seed } from "../prisma/seed"

export async function testDatabase(dir: string, demo = true) {
  const url = new URL(
    process.env.TEST_DATABASE_URL || process.env.DATABASE_URL!,
  )
  const main = process.env.DATABASE_URL && new URL(process.env.DATABASE_URL)
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    (!process.env.TEST_DATABASE_URL || (main && main.hostname === url.hostname &&
      main.pathname === url.pathname && main.username === url.username))
  )
    throw Error(
      "Use TEST_DATABASE_URL apontando para um banco de testes separado.",
    )
  const schema = "test_" + randomUUID().replaceAll("-", "")
  url.searchParams.set("schema", schema)
  url.searchParams.set("connection_limit", "4")
  const client = new PrismaClient({ datasourceUrl: url.href })
  const db = new Store(client)
  async function dispose() {
    await client.$executeRawUnsafe(
      'DROP SCHEMA IF EXISTS "' + schema + '" CASCADE',
    )
    await client.$disconnect()
  }
  await client.$executeRawUnsafe('CREATE SCHEMA "' + schema + '"')
  try {
    for (const migration of readdirSync("prisma/migrations", {
      withFileTypes: true,
    })
      .filter((f) => f.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name))) {
      const sql = readFileSync(
        "prisma/migrations/" + migration.name + "/migration.sql",
        "utf8",
      )
      for (const statement of sql.split(";"))
        if (statement.trim()) await client.$executeRawUnsafe(statement)
    }
    await seed(db, dir, demo, "admin")
    return Object.assign(db, { dispose })
  } catch (e) {
    await dispose()
    throw e
  }
}

export async function testServer() {
  const { createApp } = await import("../server/app")
  const { mkdirSync, mkdtempSync } = await import("node:fs")
  const { once } = await import("node:events")
  mkdirSync(".cache", { recursive: true })
  const db = await testDatabase(mkdtempSync(".cache/ui-"))
  const server = createApp(db, true).listen(0, "127.0.0.1")
  await once(server, "listening")
  const address = server.address()
  if (!address || typeof address === "string")
    throw Error("Servidor indisponível")
  return {
    base: "http://127.0.0.1:" + address.port,
    db,
    close: async () => {
      server.close()
      await db.dispose()
    },
  }
}
