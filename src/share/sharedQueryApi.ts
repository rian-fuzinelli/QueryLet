import { isDialectId, type DialectId } from '../features/sql-formatter/dialects'
import { sanitizePreferences, type FormatPreferences } from '../features/sql-formatter/preferences'

/** The public view of a shared query (SharedQuery in the API contract). */
export interface SharedQuery {
  title: string
  sql: string
  dialect: DialectId
  preferences: FormatPreferences
  ownerDisplayName: string
  updatedAt: string
}

export type SharedQueryResult =
  | { kind: 'ok'; query: SharedQuery }
  | { kind: 'notFound' }
  | { kind: 'gone' }
  | { kind: 'rateLimited' }
  | { kind: 'unavailable' }

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

export function isValidShareToken(token: string | null | undefined): token is string {
  return typeof token === 'string' && TOKEN_PATTERN.test(token)
}

/** `/s/{token}` (last path segment) or, for the dev server, `?t={token}`. */
export function readShareToken(location: Pick<Location, 'pathname' | 'search'> = window.location): string | null {
  const fromQuery = new URLSearchParams(location.search).get('t')
  if (fromQuery) return fromQuery
  const segments = location.pathname.split('/').filter(Boolean)
  const last = segments.at(-1) ?? null
  if (last === null || last === 'index.html' || last === 's') return null
  try {
    return decodeURIComponent(last)
  } catch {
    return last
  }
}

function apiBase(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined
  if (configured === undefined) return import.meta.env.DEV ? 'http://localhost:5080' : ''
  return configured.replace(/\/+$/, '')
}

function parseSharedQuery(value: unknown): SharedQuery | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  if (
    typeof v.title !== 'string' ||
    typeof v.sql !== 'string' ||
    typeof v.ownerDisplayName !== 'string' ||
    typeof v.updatedAt !== 'string' ||
    !isDialectId(v.dialect)
  ) {
    return null
  }
  const preferences = typeof v.preferences === 'object' && v.preferences !== null ? v.preferences : {}
  return {
    title: v.title,
    sql: v.sql,
    dialect: v.dialect,
    preferences: sanitizePreferences({ ...preferences, dialect: v.dialect }),
    ownerDisplayName: v.ownerDisplayName,
    updatedAt: v.updatedAt,
  }
}

/** Public, read-only GET without credentials. Never throws. */
export async function fetchSharedQuery(token: string, signal?: AbortSignal): Promise<SharedQueryResult> {
  if (!isValidShareToken(token)) return { kind: 'notFound' }
  try {
    const response = await fetch(`${apiBase()}/api/shares/${token}`, {
      method: 'GET',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
      signal,
    })
    if (response.status === 404) return { kind: 'notFound' }
    if (response.status === 410) return { kind: 'gone' }
    if (response.status === 429) return { kind: 'rateLimited' }
    if (!response.ok) return { kind: 'unavailable' }
    const query = parseSharedQuery(await response.json())
    return query ? { kind: 'ok', query } : { kind: 'unavailable' }
  } catch {
    return { kind: 'unavailable' }
  }
}
