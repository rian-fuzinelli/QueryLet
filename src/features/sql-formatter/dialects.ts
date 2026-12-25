/**
 * Everything that differs between the supported dialects lives here, so the
 * rest of the app can stay dialect-agnostic.
 */
export type DialectId = 'tsql' | 'postgresql' | 'mysql' | 'mariadb' | 'sqlite' | 'oracle' | 'db2'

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
  /** Backticks delimit identifiers: `` `order details` ``. */
  backtickIdentifiers: boolean
  /** `#` starts a line comment. */
  hashComments: boolean
  /** A backslash escapes the next character in every `'...'` and `"..."`. */
  backslashStrings: boolean
  /** Alternative quoting: `q'[it's]'`, `nq'{...}'`. */
  alternativeQuotes: boolean
  /** `GO` on its own line separates batches (a client command, not SQL). */
  batchSeparator: boolean
}

export const DIALECTS: Record<DialectId, DialectDefinition> = {
  postgresql: {
    id: 'postgresql',
    label: 'PostgreSQL',
    shortLabel: 'PostgreSQL',
    bracketIdentifiers: false,
    dollarQuotedStrings: true,
    escapeStrings: true,
    backtickIdentifiers: false,
    hashComments: false,
    backslashStrings: false,
    alternativeQuotes: false,
    batchSeparator: false,
  },
  mysql: {
    id: 'mysql',
    label: 'MySQL',
    shortLabel: 'MySQL',
    bracketIdentifiers: false,
    dollarQuotedStrings: false,
    escapeStrings: false,
    backtickIdentifiers: true,
    hashComments: true,
    backslashStrings: true,
    alternativeQuotes: false,
    batchSeparator: false,
  },
  mariadb: {
    id: 'mariadb',
    label: 'MariaDB',
    shortLabel: 'MariaDB',
    bracketIdentifiers: false,
    dollarQuotedStrings: false,
    escapeStrings: false,
    backtickIdentifiers: true,
    hashComments: true,
    backslashStrings: true,
    alternativeQuotes: false,
    batchSeparator: false,
  },
  sqlite: {
    id: 'sqlite',
    label: 'SQLite',
    shortLabel: 'SQLite',
    bracketIdentifiers: true,
    dollarQuotedStrings: false,
    escapeStrings: false,
    backtickIdentifiers: true,
    hashComments: false,
    backslashStrings: false,
    alternativeQuotes: false,
    batchSeparator: false,
  },
  tsql: {
    id: 'tsql',
    label: 'SQL Server (T-SQL)',
    shortLabel: 'T-SQL',
    bracketIdentifiers: true,
    dollarQuotedStrings: false,
    escapeStrings: false,
    backtickIdentifiers: false,
    hashComments: false,
    backslashStrings: false,
    alternativeQuotes: false,
    batchSeparator: true,
  },
  oracle: {
    id: 'oracle',
    label: 'Oracle (PL/SQL)',
    shortLabel: 'Oracle',
    bracketIdentifiers: false,
    dollarQuotedStrings: false,
    escapeStrings: false,
    backtickIdentifiers: false,
    hashComments: false,
    backslashStrings: false,
    alternativeQuotes: true,
    batchSeparator: false,
  },
  db2: {
    id: 'db2',
    label: 'IBM Db2',
    shortLabel: 'Db2',
    bracketIdentifiers: false,
    dollarQuotedStrings: false,
    escapeStrings: false,
    backtickIdentifiers: false,
    hashComments: false,
    backslashStrings: false,
    alternativeQuotes: false,
    batchSeparator: false,
  },
}

export const DIALECT_IDS = Object.keys(DIALECTS) as DialectId[]

export function isDialectId(value: unknown): value is DialectId {
  return typeof value === 'string' && value in DIALECTS
}
