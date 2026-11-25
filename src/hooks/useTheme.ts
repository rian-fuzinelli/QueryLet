import { useCallback, useEffect, useState } from 'react'
import { readStorage, STORAGE_KEYS, writeStorage } from '../lib/storage'

export type Theme = 'dark' | 'light'

function initialTheme(): Theme {
  // Light (warm paper) first: dark is used when the user chose it.
  return readStorage(STORAGE_KEYS.theme) === 'dark' ? 'dark' : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    writeStorage(STORAGE_KEYS.theme, theme)
  }, [theme])

  const toggle = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [])
  return { theme, toggle }
}
