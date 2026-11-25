/**
 * localStorage can be unavailable (private browsing, blocked storage, quota).
 * Every access goes through these helpers so a storage failure never breaks
 * the app; it only means preferences are not remembered.
 */
export const STORAGE_KEYS = {
  preferences: 'querylet:preferences',
  theme: 'querylet:theme',
  draft: 'querylet:draft',
} as const

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export function readJson(key: string): unknown {
  const raw = readStorage(key)
  if (raw === null) return undefined
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}
