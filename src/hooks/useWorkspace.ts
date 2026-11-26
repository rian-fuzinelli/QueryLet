import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { QueryExample } from '../features/query-examples/examples'
import { computeStatistics } from '../features/query-statistics/statistics'
import type { FormatError } from '../features/sql-formatter/format'
import { createFormatClient, type FormatClient } from '../features/sql-formatter/formatClient'
import type { FormatPreferences } from '../features/sql-formatter/preferences'
import { readStorage, STORAGE_KEYS, writeStorage } from '../lib/storage'
import { useDebouncedValue } from './useDebouncedValue'
import { usePreferences } from './usePreferences'

export type FormatStatus = 'empty' | 'unformatted' | 'formatting' | 'formatted' | 'review' | 'stale' | 'error'

interface LastRun {
  /** The input the result was produced from. */
  source: string
  /** Serialized preferences the result was produced with. */
  preferencesKey: string
  output: string
  warning?: string
  error?: FormatError
}

/** Drafts larger than this are not persisted, to stay well inside storage quotas. */
const MAX_DRAFT_LENGTH = 400_000

/**
 * Owns the workspace state: input, formatted output, the last formatting run
 * and the undo slot for destructive input changes. Components stay
 * presentational and call the actions returned here.
 */
export function useWorkspace() {
  const [preferences, updatePreferences] = usePreferences()
  const [input, setInputState] = useState(() => readStorage(STORAGE_KEYS.draft) ?? '')
  const [lastRun, setLastRun] = useState<LastRun | null>(null)
  const [formatting, setFormatting] = useState(false)
  /** The input as it was before the last clear, swap or sample load. */
  const [previousInput, setPreviousInput] = useState<string | null>(null)

  const clientRef = useRef<FormatClient | null>(null)
  const runIdRef = useRef(0)
  const preferencesKey = JSON.stringify(preferences)

  useEffect(() => {
    const client = createFormatClient()
    clientRef.current = client
    return () => client.dispose()
  }, [])

  // Persist the draft so a reload or a closed tab never loses work.
  const debouncedInput = useDebouncedValue(input, 400)
  useEffect(() => {
    writeStorage(STORAGE_KEYS.draft, debouncedInput.length <= MAX_DRAFT_LENGTH ? debouncedInput : '')
  }, [debouncedInput])

  const runFormat = useCallback(
    async (source: string, prefs: FormatPreferences = preferences) => {
      const client = clientRef.current
      if (!client) return
      const runId = ++runIdRef.current
      const runKey = JSON.stringify(prefs)
      setFormatting(true)
      const result = await client.format(source, prefs)
      // A newer run superseded this one.
      if (runId !== runIdRef.current) return
      setFormatting(false)
      setLastRun(
        result.ok
          ? { source, preferencesKey: runKey, output: result.output, warning: result.warning }
          : { source, preferencesKey: runKey, output: '', error: result.error },
      )
    },
    [preferences],
  )

  const format = useCallback(() => {
    if (input.trim() === '') return Promise.resolve()
    return runFormat(input)
  }, [input, runFormat])

  // When preferences or dialect change, refresh an up-to-date result in place.
  const lastRunRef = useRef(lastRun)
  const inputRef = useRef(input)
  useEffect(() => {
    lastRunRef.current = lastRun
    inputRef.current = input
  })
  useEffect(() => {
    const run = lastRunRef.current
    if (run && run.preferencesKey !== preferencesKey && run.source === inputRef.current && run.source.trim() !== '') {
      void runFormat(run.source)
    }
  }, [preferencesKey, runFormat])

  /** Replaces the input while keeping the old value restorable. */
  const replaceInput = useCallback(
    (next: string) => {
      if (input !== next && input.trim() !== '') setPreviousInput(input)
      setInputState(next)
    },
    [input],
  )

  const clear = useCallback(() => {
    replaceInput('')
    runIdRef.current++
    setFormatting(false)
    setLastRun(null)
  }, [replaceInput])

  const restore = useCallback(() => {
    if (previousInput === null) return
    setPreviousInput(input.trim() === '' ? null : input)
    setInputState(previousInput)
  }, [input, previousInput])

  const output = lastRun?.output ?? ''

  const moveOutputToInput = useCallback(() => {
    if (output === '') return
    replaceInput(output)
  }, [output, replaceInput])

  const loadExample = useCallback(
    (example: QueryExample) => {
      replaceInput(example.sql)
      updatePreferences({ dialect: example.dialect })
      // Formatting a freshly loaded sample immediately shows what the tool does.
      void runFormat(example.sql, { ...preferences, dialect: example.dialect })
    },
    [preferences, replaceInput, runFormat, updatePreferences],
  )

  /** Puts a saved query into the editor with the dialect and preferences it was saved with. */
  const loadQuery = useCallback(
    (query: { sql: string; dialect: FormatPreferences['dialect']; preferences: Omit<FormatPreferences, 'dialect'> }) => {
      const next: FormatPreferences = { ...query.preferences, dialect: query.dialect }
      replaceInput(query.sql)
      updatePreferences(next)
      void runFormat(query.sql, next)
    },
    [replaceInput, runFormat, updatePreferences],
  )

  const status: FormatStatus = useMemo(() => {
    if (formatting) return 'formatting'
    if (input.trim() === '') return 'empty'
    if (!lastRun) return 'unformatted'
    if (lastRun.source !== input) return 'stale'
    if (lastRun.error) return 'error'
    if (lastRun.warning) return 'review'
    return 'formatted'
  }, [formatting, input, lastRun])

  const debouncedForStats = useDebouncedValue(input, 120)
  const statistics = useMemo(
    () => computeStatistics(debouncedForStats, preferences.dialect),
    [debouncedForStats, preferences.dialect],
  )

  return {
    input,
    setInput: setInputState,
    output,
    error: lastRun?.source === input ? (lastRun.error ?? null) : null,
    warning: lastRun?.warning ?? null,
    status,
    statistics,
    preferences,
    updatePreferences,
    previousInput,
    format,
    clear,
    restore,
    moveOutputToInput,
    loadExample,
    loadQuery,
  }
}
