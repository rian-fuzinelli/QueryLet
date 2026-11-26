// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from '../src/features/api/client'

function json(status: number, body: unknown, contentType = 'application/problem+json') {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': contentType } })
}

function setup(response: Response | Error) {
  const fetch = vi.fn(async () => {
    if (response instanceof Error) throw response
    return response
  })
  return { fetch, api: createApiClient({ baseUrl: 'http://api.test', fetch }) }
}

function lastCall(fetch: ReturnType<typeof vi.fn>) {
  const [url, init] = fetch.mock.calls[fetch.mock.calls.length - 1] as [string, RequestInit]
  return { url, init, headers: init.headers as Record<string, string> }
}

describe('api client requests', () => {
  it('sends credentials and no client header on GET', async () => {
    const { api, fetch } = setup(json(200, { displayName: 'Ada' }, 'application/json'))
    const result = await api.getMe()
    expect(result).toEqual({ ok: true, data: { displayName: 'Ada' } })
    const call = lastCall(fetch)
    expect(call.url).toBe('http://api.test/api/me')
    expect(call.init.credentials).toBe('include')
    expect(call.init.method).toBe('GET')
    expect(call.headers['X-Querylet-Client']).toBeUndefined()
    expect(call.headers['Content-Type']).toBeUndefined()
  })

  it.each([
    ['POST', (a: ReturnType<typeof createApiClient>) => a.signOut()],
    ['DELETE', (a: ReturnType<typeof createApiClient>) => a.deleteAccount('DELETE')],
    ['PUT', (a: ReturnType<typeof createApiClient>) => a.renameCollection('c1', 'x', 1)],
  ])('sends the client header on %s', async (method, call) => {
    const { api, fetch } = setup(new Response(null, { status: 204 }))
    await call(api)
    const sent = lastCall(fetch)
    expect(sent.init.method).toBe(method)
    expect(sent.headers['X-Querylet-Client']).toBe('web')
  })

  it('sends a JSON body with a content type', async () => {
    const { api, fetch } = setup(new Response(null, { status: 204 }))
    await api.deleteAccount('DELETE')
    const sent = lastCall(fetch)
    expect(sent.headers['Content-Type']).toBe('application/json')
    expect(sent.init.body).toBe(JSON.stringify({ confirmation: 'DELETE' }))
    expect(sent.url).toBe('http://api.test/api/me')
  })

  it('builds the list query string', async () => {
    const { api, fetch } = setup(json(200, { items: [], nextCursor: null }, 'application/json'))
    await api.listQueries({ collection: 'none', cursor: 'abc', limit: 20 })
    expect(lastCall(fetch).url).toBe('http://api.test/api/queries?collection=none&cursor=abc&limit=20')
    await api.listQueries({})
    expect(lastCall(fetch).url).toBe('http://api.test/api/queries')
  })

  it('treats 204 as ok with no data', async () => {
    const { api } = setup(new Response(null, { status: 204 }))
    expect(await api.signOut()).toEqual({ ok: true, data: undefined })
  })
})

describe('api client errors', () => {
  it('parses Problem Details with field errors', async () => {
    const { api } = setup(
      json(400, { type: 't', title: 'Bad', status: 400, code: 'validation', detail: 'Invalid input', errors: { title: ['Required'] } }),
    )
    expect(await api.saveQuery({} as never)).toEqual({
      ok: false,
      error: { status: 400, code: 'validation', message: 'Invalid input', fields: { title: ['Required'] } },
    })
  })

  it.each([
    [401, 'unauthorized'],
    [409, 'version-conflict'],
    [410, 'share-gone'],
    [429, 'rate-limited'],
  ])('maps %i to code %s', async (status, code) => {
    const { api } = setup(json(status, { status, code, detail: `d-${code}` }))
    const result = await api.getQuery('q1')
    expect(result).toEqual({ ok: false, error: { status, code, message: `d-${code}` } })
  })

  it('falls back when the error body is not Problem Details', async () => {
    const { api } = setup(new Response('<html>bad gateway</html>', { status: 502 }))
    const result = await api.getMe()
    expect(result).toMatchObject({ ok: false, error: { status: 502, code: 'http-error' } })
  })

  it('returns a network error instead of throwing', async () => {
    const { api } = setup(new TypeError('Failed to fetch'))
    const result = await api.getMe()
    expect(result).toMatchObject({ ok: false, error: { status: 0, code: 'network', network: true } })
  })

  it('never throws for any operation', async () => {
    const { api } = setup(new TypeError('offline'))
    const results = await Promise.all([
      api.signOut(),
      api.deleteQuery('q'),
      api.createShare('q'),
      api.getSharedQuery('tok'),
      api.listCollections(),
    ])
    expect(results.every((r) => !r.ok)).toBe(true)
  })
})

describe('signInUrl', () => {
  const api = createApiClient({ baseUrl: 'http://api.test/', fetch: vi.fn() })

  it('encodes the return url', () => {
    expect(api.signInUrl('github', 'https://app.test/app/?a=1&b=2')).toBe(
      'http://api.test/api/auth/sign-in/github?returnUrl=https%3A%2F%2Fapp.test%2Fapp%2F%3Fa%3D1%26b%3D2',
    )
  })

  it('defaults to the current location', () => {
    expect(api.signInUrl('google')).toBe(`http://api.test/api/auth/sign-in/google?returnUrl=${encodeURIComponent(window.location.href)}`)
  })

  it('uses the same origin when the base url is empty', () => {
    const same = createApiClient({ baseUrl: '', fetch: vi.fn() })
    expect(same.signInUrl('google', 'x')).toBe('/api/auth/sign-in/google?returnUrl=x')
  })
})
