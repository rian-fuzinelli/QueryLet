import { useCallback, useEffect, useState } from 'react'
import {
  sanitizePreferences,
  type FormatPreferences,
} from '../features/sql-formatter/preferences'
import { readJson, STORAGE_KEYS, writeStorage } from '../lib/storage'

export function usePreferences() {
  const [preferences, setPreferences] = useState<FormatPreferences>(() =>
    sanitizePreferences(readJson(STORAGE_KEYS.preferences)),
  )

  useEffect(() => {
    writeStorage(STORAGE_KEYS.preferences, JSON.stringify(preferences))
  }, [preferences])

  const update = useCallback((patch: Partial<FormatPreferences>) => {
    setPreferences((current) => ({ ...current, ...patch }))
  }, [])

  return [preferences, update] as const
}
