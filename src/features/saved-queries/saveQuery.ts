import { saveQuery, updateQuery } from '../api/client'
import type { Dialect, FormattingPreferences, Query } from '../api/types'

export type SaveMode = 'update' | 'new'
export type SaveFailureKind = 'unauthorized' | 'conflict' | 'error'

export type SaveOutcome =
  | { ok: true; query: Query }
  | { ok: false; kind: SaveFailureKind; message: string; fields?: Record<string, string[]> }

export const SAVE_MESSAGES = {
  unauthorized: 'Sign in to save your queries',
  conflict: 'This query changed somewhere else. Reload to see the new version.',
  rateLimited: 'Too many attempts. Wait a minute.',
  network: 'Could not reach the server. Your text is safe here.',
} as const

export interface SaveCurrentInput {
  /** The query currently open from the list, if any. */
  openQuery: Pick<Query, 'id' | 'version' | 'collectionId'> | null
  /** Defaults to 'update' when a query is open, else 'new'. */
  mode?: SaveMode
  title: string
  sql: string
  dialect: Dialect
  /** Extra keys (such as the workspace's `dialect`) are ignored. */
  preferences: FormattingPreferences
}

/** Saves the editor contents: updates the open query or creates a new one, with errors mapped for the UI. */
export async function saveCurrent(input: SaveCurrentInput): Promise<SaveOutcome> {
  const { openQuery, title, sql, dialect, preferences } = input
  const mode: SaveMode = input.mode ?? (openQuery ? 'update' : 'new')
  const body = {
    title: title.trim(),
    sql,
    dialect,
    preferences: {
      keywordCase: preferences.keywordCase,
      indentation: preferences.indentation,
      linesBetweenStatements: preferences.linesBetweenStatements,
      logicalOperator: preferences.logicalOperator,
      caseDataTypes: preferences.caseDataTypes,
    },
  }
  const result =
    mode === 'update' && openQuery
      ? await updateQuery(openQuery.id, { ...body, collectionId: openQuery.collectionId, version: openQuery.version })
      : await saveQuery(body)
  if (result.ok) return { ok: true, query: result.data }
  const { error } = result
  if (error.network) return { ok: false, kind: 'error', message: SAVE_MESSAGES.network }
  if (error.status === 401) return { ok: false, kind: 'unauthorized', message: SAVE_MESSAGES.unauthorized }
  if (error.status === 409 && error.code === 'version-conflict') {
    return { ok: false, kind: 'conflict', message: SAVE_MESSAGES.conflict }
  }
  if (error.status === 429) return { ok: false, kind: 'error', message: SAVE_MESSAGES.rateLimited }
  return { ok: false, kind: 'error', message: error.message, fields: error.fields }
}
