/** Types of the Querylet API contract (specs/001-api-mvp/contracts/openapi.yaml). */

export type Dialect = 'postgresql' | 'mysql' | 'mariadb' | 'sqlite' | 'tsql' | 'oracle' | 'db2'

export interface FormattingPreferences {
  keywordCase: 'upper' | 'lower'
  indentation: '2' | '4' | 'tab'
  linesBetweenStatements: 1 | 2
  logicalOperator: 'before' | 'after'
  caseDataTypes: boolean
}

export type AuthProvider = 'google' | 'github'

export interface Account {
  displayName: string
  email?: string | null
  providers: AuthProvider[]
  createdAt: string
}

export interface SaveQueryInput {
  title: string
  sql: string
  dialect: Dialect
  preferences: FormattingPreferences
  collectionId?: string | null
}

export interface Query {
  id: string
  title: string
  sql: string
  dialect: Dialect
  preferences: FormattingPreferences
  collectionId: string | null
  hasActiveShare: boolean
  createdAt: string
  updatedAt: string
  version: number
}

export interface QuerySummary {
  id: string
  title: string
  dialect: Dialect
  collectionId: string | null
  hasActiveShare: boolean
  sqlLength: number
  updatedAt: string
}

export interface QueryPage {
  items: QuerySummary[]
  nextCursor: string | null
}

export interface Collection {
  id: string
  name: string
  queryCount: number
  createdAt: string
  updatedAt: string
  version: number
}

export interface ShareLink {
  token: string
  url: string
  createdAt: string
}

export interface SharedQuery {
  title: string
  sql: string
  dialect: Dialect
  preferences: FormattingPreferences
  ownerDisplayName: string
  updatedAt: string
}

export interface ApiError {
  status: number
  code: string
  message: string
  fields?: Record<string, string[]>
  /** True when the request never got an HTTP response. */
  network?: boolean
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError }
