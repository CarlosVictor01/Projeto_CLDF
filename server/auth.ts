import "dotenv/config"
import jwt from "jsonwebtoken"
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import { Prisma, type PrismaClient } from "@prisma/client"

export type Account = {
  id: string
  name: string
  email: string
  salt: string
  hash: string
}
type Role = "admin" | "participante"
const configured = process.env.JWT_SECRET
if (
  (!configured || configured.length < 32) &&
  !["development", "test"].includes(process.env.NODE_ENV ?? "")
) {
  throw new Error("Defina JWT_SECRET com pelo menos 32 caracteres.")
}
const secret =
  configured && configured.length >= 32 ? configured : randomBytes(48)
const lifetime = 8 * 60 * 60

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

function token(req: IncomingMessage, role: Role) {
  const bearer = req.headers.authorization?.match(/^Bearer (\S+)$/i)
  if (bearer) return bearer[1]
  const prefix = "cldf_" + role + "="
  return (
    req.headers.cookie
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(prefix))
      ?.slice(prefix.length) || ""
  )
}
export function session(req: IncomingMessage, role: Role) {
  const raw = token(req, role)
  if (!raw) return
  try {
    const claims = jwt.verify(raw, secret, {
      algorithms: ["HS256"],
      issuer: "jornada-cidada",
    })
    if (
      typeof claims !== "string" &&
      claims.perfil === role &&
      typeof claims.id === "string" &&
      claims.exp
    )
      return { id: claims.id, role }
  } catch {
    return undefined
  }
}
export function requireSession(req: IncomingMessage, role: Role) {
  const active = session(req, role)
  if (!active) throw new RequestError(401, "Entre para continuar.")
  return active
}

function setSession(
  req: IncomingMessage,
  res: ServerResponse,
  role: Role,
  id?: string,
) {
  const key = id
    ? jwt.sign({ id, perfil: role }, secret, {
        algorithm: "HS256",
        issuer: "jornada-cidada",
        expiresIn: lifetime,
      })
    : ""
  const secure =
    ("encrypted" in req.socket && req.socket.encrypted) ||
    process.env.VERCEL ||
    process.env.COOKIE_SECURE === "true"
      ? "; Secure"
      : ""
  const cookie =
    "cldf_" +
    role +
    "=" +
    key +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
    (id ? lifetime : 0) +
    secure
  res.appendHeader("Set-Cookie", cookie)
}

function matches(encoded: string | undefined, password: unknown) {
  if (!encoded || typeof password !== "string" || password.length > 128)
    return false
  const [salt, hash] = encoded.split(":")
  if (!salt || !hash) return false
  const expected = Buffer.from(hash, "hex")
  return (
    expected.length === 64 &&
    timingSafeEqual(scryptSync(password, salt, 64), expected)
  )
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex")
  return salt + ":" + scryptSync(password, salt, 64).toString("hex")
}

function duplicate(e: unknown, message: string): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
    throw new RequestError(409, message)
  throw e
}

export async function authenticate(
  db: PrismaClient,
  path: string,
  req: IncomingMessage,
  res: ServerResponse,
  input: Record<string, unknown>,
) {
  if (path === "/auth/session" && req.method === "GET")
    return {
      admin: !!session(req, "admin"),
      participante: !!session(req, "participante"),
    }
  if (req.method !== "POST") throw new RequestError(405, "Método indisponível.")
  if (path === "/auth/logout") {
    if (input.role !== "admin" && input.role !== "participante")
      throw new RequestError(400, "Perfil inválido.")
    setSession(req, res, input.role)
    return { ok: true }
  }
  const denied = () => new RequestError(401, "Credenciais inválidas.")
  const password = input.password
  if (path === "/auth/admin" || path === "/auth/admin/register") {
    if (session(req, "participante"))
      throw new RequestError(
        403,
        "Saia da conta de participante antes de entrar como administrador.",
      )
    const login =
      typeof input.username === "string"
        ? input.username.trim().toLowerCase()
        : ""
    if (path === "/auth/admin/register") {
      const root = await db.admin.findUnique({ where: { login: "admin" } })
      if (!matches(root?.senhaHash, input.authorization))
        throw new RequestError(
          403,
          "A autorização do administrador principal é inválida.",
        )
      if (!/^[\p{L}\p{N}._-]{1,64}$/u.test(login))
        throw new RequestError(
          400,
          "Use até 64 letras, números, pontos, hífens ou sublinhados no usuário.",
        )
      if (
        typeof password !== "string" ||
        password.length < 6 ||
        password.length > 128
      )
        throw new RequestError(400, "Use de 6 a 128 caracteres na senha.")
      if (password !== input.confirmation)
        throw new RequestError(400, "As senhas não coincidem.")
      const account = await db.admin
        .create({
          data: { login, nome: login, senhaHash: hashPassword(password) },
        })
        .catch((e) =>
          duplicate(e, "Usuário já cadastrado. Escolha outro usuário."),
        )
      res.statusCode = 201
      setSession(req, res, "admin", account.id)
    } else {
      const account = await db.admin.findUnique({ where: { login } })
      if (!account || !matches(account.senhaHash, password)) throw denied()
      setSession(req, res, "admin", account.id)
    }
    return { ok: true }
  }
  if (!["/auth/login", "/auth/register"].includes(path))
    throw new RequestError(404, "Rota inválida.")
  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : ""
  if (email.length > 254 || !/^([^\s@]+)@[^\s@]+\.[^\s@]+$/.test(email))
    throw new RequestError(400, "Informe um e-mail válido.")
  if (typeof password !== "string" || !password.length || password.length > 128)
    throw new RequestError(400, "Senha inválida.")
  if (path === "/auth/register") {
    const nome = typeof input.name === "string" ? input.name.trim() : ""
    if (!nome || nome.length > 100 || password.length < 6)
      throw new RequestError(
        400,
        "Informe seu nome e uma senha com pelo menos 6 caracteres.",
      )
    const account = await db.participante
      .create({ data: { nome, email, senhaHash: hashPassword(password) } })
      .catch((e) => duplicate(e, "E-mail já cadastrado. Use Entrar."))
    setSession(req, res, "participante", account.id)
  } else {
    const account = await db.participante.findUnique({ where: { email } })
    if (!account || !matches(account.senhaHash, password)) throw denied()
    setSession(req, res, "participante", account.id)
  }
  if (token(req, "admin")) setSession(req, res, "admin")
  return { ok: true }
}
