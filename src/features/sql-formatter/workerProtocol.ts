import type { FormatResult } from './format'
import type { FormatPreferences } from './preferences'

export interface FormatRequest {
  id: number
  sql: string
  preferences: FormatPreferences
}

export interface FormatResponse {
  id: number
  result: FormatResult
}
