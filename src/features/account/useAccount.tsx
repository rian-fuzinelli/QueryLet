import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { accountsEnabled } from '../../config'
import { getMe, signInUrl, signOut as apiSignOut } from '../api/client'
import type { Account, AuthProvider } from '../api/types'

/** `disabled`: this build has no API, so nothing about accounts is shown or requested. */
export type AccountStatus = 'disabled' | 'loading' | 'signedOut' | 'signedIn' | 'unavailable'

export interface AccountContextValue {
  status: AccountStatus
  account?: Account
  /** Starts the provider redirect flow (leaves the page). */
  signIn: (provider: AuthProvider) => void
  /** Ends the session on the server; the account is cleared either way the API answers. */
  signOut: () => Promise<void>
  /** Asks the API again who is signed in. */
  refresh: () => Promise<void>
  /** For other features: call after any 401 so the UI stops showing a stale session. */
  markSignedOut: () => void
}

const AccountContext = createContext<AccountContextValue | null>(null)

export function AccountProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AccountStatus>(() => (accountsEnabled() ? 'loading' : 'disabled'))
  const [account, setAccount] = useState<Account | undefined>(undefined)

  const refresh = useCallback(async () => {
    const result = await getMe()
    if (result.ok) {
      setAccount(result.data)
      setStatus('signedIn')
    } else if (result.error.status === 401) {
      setAccount(undefined)
      setStatus('signedOut')
    } else {
      setAccount(undefined)
      setStatus('unavailable')
    }
  }, [])

  useEffect(() => {
    if (!accountsEnabled()) return
    let cancelled = false
    void getMe().then((result) => {
      if (cancelled) return
      if (result.ok) {
        setAccount(result.data)
        setStatus('signedIn')
      } else if (result.error.status === 401) {
        setStatus('signedOut')
      } else {
        setStatus('unavailable')
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const markSignedOut = useCallback(() => {
    setAccount(undefined)
    setStatus('signedOut')
  }, [])

  const signOut = useCallback(async () => {
    await apiSignOut()
    markSignedOut()
  }, [markSignedOut])

  const signIn = useCallback((provider: AuthProvider) => {
    window.location.assign(signInUrl(provider))
  }, [])

  const value = useMemo<AccountContextValue>(
    () => ({ status, account, signIn, signOut, refresh, markSignedOut }),
    [status, account, signIn, signOut, refresh, markSignedOut],
  )

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

// oxlint-disable-next-line react/only-export-components -- the hook belongs with its provider
export function useAccount(): AccountContextValue {
  const value = useContext(AccountContext)
  if (!value) throw new Error('useAccount must be used inside <AccountProvider>')
  return value
}
