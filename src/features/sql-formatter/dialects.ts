/**
 * Everything that differs between the supported dialects lives here, so the
 * rest of the app can stay dialect-agnostic.
 */
export type DialectId = 'tsql' | 'postgresql'

export interface DialectDefinition {
  id: DialectId
  /** Full name, used in tooltips and the samples menu. */
  label: string
  /** Compact name for tight toolbars. */
  shortLabel: string
  /** Square brackets delimit identifiers: `[Order Details]`. */
  bracketIdentifiers: boolean
  /** Dollar-quoted strings: `$$ ... $$`, `$body$ ... $body$`. */
  dollarQuotedStrings: boolean
  /** Backslash escapes inside `E'...'` strings. */
  escapeStrings: boolean
  /** `GO` on its own line separates batches (a client command, not SQL). */
  batchSeparator: boolean
}

export const DIALECTS: Record<DialectId, DialectDefinition> = {
  tsql: {
    id: 'tsql',
    label: 'SQL Server (T-SQL)',
    shortLabel: 'T-SQL',
    bracketIdentifiers: true,
    dollarQuotedStrings: false,
    escapeStrings: false,
    batchSeparator: true,
  },
  postgresql: {
    id: 'postgresql',
    label: 'PostgreSQL',
    shortLabel: 'PostgreSQL',
    bracketIdentifiers: false,
    dollarQuotedStrings: true,
    escapeStrings: true,
    batchSeparator: false,
  },
}

export const DIALECT_IDS = Object.keys(DIALECTS) as DialectId[]

export function isDialectId(value: unknown): value is DialectId {
  return typeof value === 'string' && value in DIALECTS
}
