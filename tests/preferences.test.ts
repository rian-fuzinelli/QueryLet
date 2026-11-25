import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PREFERENCES,
  sanitizePreferences,
  toFormatterOptions,
} from '../src/features/sql-formatter/preferences'

describe('sanitizePreferences', () => {
  it('returns defaults for missing or corrupt storage', () => {
    expect(sanitizePreferences(undefined)).toEqual(DEFAULT_PREFERENCES)
    expect(sanitizePreferences('nonsense')).toEqual(DEFAULT_PREFERENCES)
  })

  it('keeps valid values and replaces invalid ones individually', () => {
    expect(
      sanitizePreferences({ dialect: 'tsql', keywordCase: 'shouty', indentation: 'tab', linesBetweenStatements: 9 }),
    ).toEqual({ ...DEFAULT_PREFERENCES, dialect: 'tsql', indentation: 'tab' })
  })
})

describe('toFormatterOptions', () => {
  it('maps preferences to sql-formatter options', () => {
    expect(
      toFormatterOptions({ ...DEFAULT_PREFERENCES, keywordCase: 'lower', indentation: '4', caseDataTypes: false }),
    ).toMatchObject({ keywordCase: 'lower', tabWidth: 4, useTabs: false, dataTypeCase: 'preserve', functionCase: 'preserve' })
  })
})
