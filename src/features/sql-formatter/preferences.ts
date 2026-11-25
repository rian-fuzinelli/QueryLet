import type { FormatOptions } from 'sql-formatter'
import { isDialectId, type DialectId } from './dialects'

/**
 * The single source of truth for formatting configuration: the shape of the
 * user's preferences, their defaults, validation of stored values, and the
 * translation into sql-formatter options.
 */
export type KeywordCase = 'upper' | 'lower'
export type Indentation = '2' | '4' | 'tab'
export type LogicalOperatorPlacement = 'before' | 'after'

export interface FormatPreferences {
  dialect: DialectId
  keywordCase: KeywordCase
  indentation: Indentation
  /** Blank lines placed between statements. */
  linesBetweenStatements: 1 | 2
  /** Whether AND / OR start a line or end it. */
  logicalOperator: LogicalOperatorPlacement
  /** Apply keyword casing to data types such as INT or VARCHAR too. */
  caseDataTypes: boolean
}

export const DEFAULT_PREFERENCES: FormatPreferences = {
  dialect: 'postgresql',
  keywordCase: 'upper',
  indentation: '2',
  linesBetweenStatements: 1,
  logicalOperator: 'before',
  caseDataTypes: true,
}

/** Accepts anything (e.g. parsed localStorage) and returns valid preferences. */
export function sanitizePreferences(value: unknown): FormatPreferences {
  const input = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const d = DEFAULT_PREFERENCES
  return {
    dialect: isDialectId(input.dialect) ? input.dialect : d.dialect,
    keywordCase: input.keywordCase === 'lower' || input.keywordCase === 'upper' ? input.keywordCase : d.keywordCase,
    indentation: input.indentation === '2' || input.indentation === '4' || input.indentation === 'tab'
      ? input.indentation
      : d.indentation,
    linesBetweenStatements: input.linesBetweenStatements === 1 || input.linesBetweenStatements === 2
      ? input.linesBetweenStatements
      : d.linesBetweenStatements,
    logicalOperator: input.logicalOperator === 'after' || input.logicalOperator === 'before'
      ? input.logicalOperator
      : d.logicalOperator,
    caseDataTypes: typeof input.caseDataTypes === 'boolean' ? input.caseDataTypes : d.caseDataTypes,
  }
}

export function toFormatterOptions(prefs: FormatPreferences): Partial<FormatOptions> {
  return {
    keywordCase: prefs.keywordCase,
    dataTypeCase: prefs.caseDataTypes ? prefs.keywordCase : 'preserve',
    // Function names are left as written: casing them is a team convention
    // that differs too much between codebases to pick a default.
    functionCase: 'preserve',
    identifierCase: 'preserve',
    useTabs: prefs.indentation === 'tab',
    tabWidth: prefs.indentation === '4' ? 4 : 2,
    linesBetweenQueries: prefs.linesBetweenStatements,
    logicalOperatorNewline: prefs.logicalOperator,
    indentStyle: 'standard',
    // Keeps short parenthesised lists such as VALUES rows on one line.
    expressionWidth: 72,
  }
}

export function describeIndentation(indentation: Indentation): string {
  return indentation === 'tab' ? 'Tabs' : `${indentation} spaces`
}
