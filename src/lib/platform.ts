export const isMac =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)

/** Display name of the primary modifier key. */
export const MOD_KEY = isMac ? '⌘' : 'Ctrl'
