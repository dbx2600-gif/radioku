// Pembungkus localStorage yang aman: di browser yang memblokir penyimpanan
// (mode privasi tertentu, pengaturan cookie/storage ketat), akses localStorage
// melempar error. Helper ini memastikan aplikasi tetap berjalan.

export function getItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function setItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // penyimpanan penuh atau diblokir: abaikan, aplikasi tetap jalan
  }
}

export function getJSON<T>(key: string, fallback: T): T {
  const raw = getItem(key)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}
