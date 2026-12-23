// Validasi dan normalisasi URL stream & sampul.

export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value.trim())
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

// Stream tanpa skema dianggap HTTPS.
export function toStreamUrl(value: string): string {
  const v = value.trim()
  return /^https?:\/\//i.test(v) ? v : 'https://' + v
}

// Escape untuk nilai di dalam url("...") pada CSS.
export function cssUrl(value: string): string {
  return value.replace(/["\\\n\r]/g, (c) => '\\' + c)
}
