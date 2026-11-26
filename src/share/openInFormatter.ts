import { sanitizePreferences } from '../features/sql-formatter/preferences'
import { readJson, STORAGE_KEYS, writeStorage } from '../lib/storage'
import type { SharedQuery } from './sharedQueryApi'

/** The formatter, relative to /s/{token}. */
export const FORMATTER_PATH = '../app/'

/** Writes the draft (and matching preferences) the formatter reads on start. */
export function storeAsDraft(query: SharedQuery): void {
  writeStorage(STORAGE_KEYS.draft, query.sql)
  const stored = readJson(STORAGE_KEYS.preferences)
  const base = typeof stored === 'object' && stored !== null ? stored : {}
  const merged = sanitizePreferences({ ...base, ...query.preferences, dialect: query.dialect })
  writeStorage(STORAGE_KEYS.preferences, JSON.stringify(merged))
}
