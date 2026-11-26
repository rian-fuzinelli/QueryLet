import type {
  Account,
  ApiError,
  ApiResult,
  AuthProvider,
  Collection,
  Query,
  QueryPage,
  SaveQueryInput,
  ShareLink,
  SharedQuery,
} from './types'

export type { ApiError, ApiResult } from './types'

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export interface ApiClientOptions {
  /** Empty string means same origin. */
  baseUrl?: string
  fetch?: FetchLike
}

/** `VITE_API_BASE_URL`: empty means same origin; undefined defaults to the local API in dev. */
function defaultBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined
  if (configured !== undefined) return configured.replace(/\/+$/, '')
  return import.meta.env.DEV ? 'http://localhost:5080' : ''
}

interface Problem {
  code?: unknown
  detail?: unknown
  title?: unknown
  errors?: unknown
}

async function toError(response: Response): Promise<ApiError> {
  let problem: Problem = {}
  try {
    const parsed: unknown = await response.json()
    if (parsed && typeof parsed === 'object') problem = parsed as Problem
  } catch {
    // Not JSON (a proxy error page, say): fall back to the status.
  }
  const error: ApiError = {
    status: response.status,
    code: typeof problem.code === 'string' ? problem.code : 'http-error',
    message:
      typeof problem.detail === 'string'
        ? problem.detail
        : typeof problem.title === 'string'
          ? problem.title
          : `Request failed (${response.status})`,
  }
  if (problem.errors && typeof problem.errors === 'object') error.fields = problem.errors as Record<string, string[]>
  return error
}

export function createApiClient(options: ApiClientOptions = {}) {
  const base = (options.baseUrl ?? defaultBaseUrl()).replace(/\/+$/, '')
  const doFetch: FetchLike = options.fetch ?? ((input, init) => fetch(input, init))

  async function request<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (method !== 'GET') headers['X-Querylet-Client'] = 'web'
    const init: RequestInit = { method, credentials: 'include', headers }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
      init.body = JSON.stringify(body)
    }
    try {
      const response = await doFetch(`${base}${path}`, init)
      if (!response.ok) return { ok: false, error: await toError(response) }
      if (response.status === 204) return { ok: true, data: undefined as T }
      return { ok: true, data: (await response.json()) as T }
    } catch {
      return {
        ok: false,
        error: { status: 0, code: 'network', message: 'Could not reach the server.', network: true },
      }
    }
  }

  const id = encodeURIComponent

  return {
    getMe: () => request<Account>('GET', '/api/me'),
    signOut: () => request<void>('POST', '/api/auth/sign-out'),
    deleteAccount: (confirmation: string) => request<void>('DELETE', '/api/me', { confirmation }),
    signInUrl: (provider: AuthProvider, returnUrl: string = window.location.href) =>
      `${base}/api/auth/sign-in/${provider}?returnUrl=${encodeURIComponent(returnUrl)}`,

    saveQuery: (input: SaveQueryInput) => request<Query>('POST', '/api/queries', input),
    getQuery: (queryId: string) => request<Query>('GET', `/api/queries/${id(queryId)}`),
    updateQuery: (queryId: string, input: SaveQueryInput & { version: number }) =>
      request<Query>('PUT', `/api/queries/${id(queryId)}`, input),
    deleteQuery: (queryId: string) => request<void>('DELETE', `/api/queries/${id(queryId)}`),
    listQueries: (opts: { collection?: string | 'none'; cursor?: string; limit?: number } = {}) => {
      const params = new URLSearchParams()
      if (opts.collection) params.set('collection', opts.collection)
      if (opts.cursor) params.set('cursor', opts.cursor)
      if (opts.limit) params.set('limit', String(opts.limit))
      const qs = params.toString()
      return request<QueryPage>('GET', `/api/queries${qs ? `?${qs}` : ''}`)
    },
    setQueryCollection: (queryId: string, collectionId: string | null, version: number) =>
      request<Query>('PUT', `/api/queries/${id(queryId)}/collection`, { collectionId, version }),

    listCollections: () => request<{ items: Collection[] }>('GET', '/api/collections'),
    createCollection: (name: string) => request<Collection>('POST', '/api/collections', { name }),
    renameCollection: (collectionId: string, name: string, version: number) =>
      request<Collection>('PUT', `/api/collections/${id(collectionId)}`, { name, version }),
    deleteCollection: (collectionId: string) => request<void>('DELETE', `/api/collections/${id(collectionId)}`),

    createShare: (queryId: string) => request<ShareLink>('POST', `/api/queries/${id(queryId)}/share`),
    getShare: (queryId: string) => request<ShareLink>('GET', `/api/queries/${id(queryId)}/share`),
    revokeShare: (queryId: string) => request<void>('DELETE', `/api/queries/${id(queryId)}/share`),
    getSharedQuery: (token: string) => request<SharedQuery>('GET', `/api/shares/${id(token)}`),
  }
}

export type ApiClient = ReturnType<typeof createApiClient>

const defaultClient = createApiClient()

export const getMe = (): Promise<ApiResult<Account>> => defaultClient.getMe()
export const signOut = (): Promise<ApiResult<void>> => defaultClient.signOut()
export const deleteAccount = (confirmation: string): Promise<ApiResult<void>> => defaultClient.deleteAccount(confirmation)
export const signInUrl = (provider: AuthProvider, returnUrl?: string): string => defaultClient.signInUrl(provider, returnUrl)
export const saveQuery: ApiClient['saveQuery'] = (input) => defaultClient.saveQuery(input)
export const getQuery: ApiClient['getQuery'] = (queryId) => defaultClient.getQuery(queryId)
export const updateQuery: ApiClient['updateQuery'] = (queryId, input) => defaultClient.updateQuery(queryId, input)
export const deleteQuery: ApiClient['deleteQuery'] = (queryId) => defaultClient.deleteQuery(queryId)
export const listQueries: ApiClient['listQueries'] = (opts) => defaultClient.listQueries(opts)
export const setQueryCollection: ApiClient['setQueryCollection'] = (queryId, collectionId, version) =>
  defaultClient.setQueryCollection(queryId, collectionId, version)
export const listCollections: ApiClient['listCollections'] = () => defaultClient.listCollections()
export const createCollection: ApiClient['createCollection'] = (name) => defaultClient.createCollection(name)
export const renameCollection: ApiClient['renameCollection'] = (collectionId, name, version) =>
  defaultClient.renameCollection(collectionId, name, version)
export const deleteCollection: ApiClient['deleteCollection'] = (collectionId) => defaultClient.deleteCollection(collectionId)
export const createShare: ApiClient['createShare'] = (queryId) => defaultClient.createShare(queryId)
export const getShare: ApiClient['getShare'] = (queryId) => defaultClient.getShare(queryId)
export const revokeShare: ApiClient['revokeShare'] = (queryId) => defaultClient.revokeShare(queryId)
export const getSharedQuery: ApiClient['getSharedQuery'] = (token) => defaultClient.getSharedQuery(token)
