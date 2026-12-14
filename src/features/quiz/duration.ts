export type Duration = { tempoMs?: number | null; tempoSegundos?: number | null }

export function milliseconds(record: Duration) {
  const { tempoMs, tempoSegundos } = record
  if (typeof tempoMs === "number" && Number.isFinite(tempoMs) && tempoMs >= 0) return tempoMs
  if (typeof tempoSegundos === "number" && Number.isFinite(tempoSegundos) && tempoSegundos >= 0)
    return tempoSegundos * 1000
  return null
}

export function formatDuration(record: Duration, clock = false) {
  const ms = milliseconds(record)
  if (ms === null) return "—"
  const minutes = String(Math.floor(ms / 60000)).padStart(2, "0")
  const seconds = String(Math.floor(ms / 1000) % 60).padStart(2, "0")
  return clock ? minutes + ":" + seconds : minutes + "m " + seconds + "s"
}
