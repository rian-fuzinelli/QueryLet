export type SignInFlag = 'cancelled' | 'failed'

/** Reads `?signin=cancelled|failed` and removes it from the URL, keeping the rest. */
export function consumeSignInFlag(): SignInFlag | null {
  const url = new URL(window.location.href)
  const flag = url.searchParams.get('signin')
  if (flag === null) return null
  url.searchParams.delete('signin')
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  return flag === 'cancelled' || flag === 'failed' ? flag : null
}
