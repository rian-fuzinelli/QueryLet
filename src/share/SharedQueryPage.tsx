import { Check, Copy, ExternalLink } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { SqlEditor } from '../components/editor/SqlEditor'
import { Wordmark } from '../components/layout/Logo'
import { BUTTON_VARIANTS } from '../components/ui/buttonVariants'
import { DialectIcon } from '../components/ui/DialectIcon'
import { HOME_PATH } from '../config'
import { DIALECTS } from '../features/sql-formatter/dialects'
import { copyText } from '../lib/clipboard'
import { FORMATTER_PATH, storeAsDraft } from './openInFormatter'
import {
  fetchSharedQuery,
  isValidShareToken,
  readShareToken,
  type SharedQuery,
  type SharedQueryResult,
} from './sharedQueryApi'

type State = { status: 'loading' } | { status: 'done'; result: SharedQueryResult }

export interface SharedQueryPageProps {
  /** Overrides the token read from the URL (tests). */
  token?: string | null
  /** Overrides navigation to the formatter (tests). */
  navigate?: (url: string) => void
}

export function SharedQueryPage({ token, navigate }: SharedQueryPageProps) {
  const resolved = token === undefined ? readShareToken() : token
  const [attempt, setAttempt] = useState(0)
  const valid = isValidShareToken(resolved)
  const [fetched, setState] = useState<State>({ status: 'loading' })
  // A malformed token is answered locally, with no request.
  const state: State = valid ? fetched : { status: 'done', result: { kind: 'notFound' } }

  useEffect(() => {
    if (!isValidShareToken(resolved)) return
    const controller = new AbortController()
    void fetchSharedQuery(resolved, controller.signal).then((result) => {
      if (!controller.signal.aborted) setState({ status: 'done', result })
    })
    return () => controller.abort()
  }, [resolved, attempt])

  const query = state.status === 'done' && state.result.kind === 'ok' ? state.result.query : null
  useEffect(() => {
    document.title = query ? `${query.title} · Querylet` : 'Shared query · Querylet'
  }, [query])

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-fg">
      <header className="flex h-16 shrink-0 items-center border-b border-line bg-raised px-4 sm:px-5">
        <a href={HOME_PATH} aria-label="QueryLet project page" className="rounded-lg">
          <Wordmark />
        </a>
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:py-10">
        {state.status === 'loading' && <Skeleton />}
        {state.status === 'done' && query && <QueryCard query={query} navigate={navigate} />}
        {state.status === 'done' && !query && (
          <Problem result={state.result} onRetry={() => {
              setState({ status: 'loading' })
              setAttempt((n) => n + 1)
            }} />
        )}
      </main>
    </div>
  )
}

function Skeleton() {
  return (
    <div role="status" aria-label="Loading shared query" className="animate-pulse space-y-4">
      <div className="h-7 w-2/3 rounded bg-btn" />
      <div className="h-4 w-1/2 rounded bg-btn" />
      <div className="h-64 rounded-lg bg-btn" />
    </div>
  )
}

function Problem({ result, onRetry }: { result: SharedQueryResult; onRetry: () => void }) {
  if (result.kind === 'gone') {
    return (
      <div role="alert" className="space-y-1">
        <h1 className="text-xl font-semibold">This link is no longer available.</h1>
        <p className="text-sm text-muted">The owner stopped sharing this query or deleted it.</p>
      </div>
    )
  }
  if (result.kind === 'notFound') {
    return (
      <div role="alert" className="space-y-1">
        <h1 className="text-xl font-semibold">Link not found.</h1>
        <p className="text-sm text-muted">Check that the address is complete and try again.</p>
      </div>
    )
  }
  return (
    <div role="alert" className="space-y-3">
      <h1 className="text-xl font-semibold">Could not load this query. Try again.</h1>
      {result.kind === 'rateLimited' && <p className="text-sm text-muted">Too many requests. Wait a moment first.</p>}
      <button
        type="button"
        onClick={onRetry}
        className={`inline-flex h-9 items-center rounded-lg px-3 text-sm ${BUTTON_VARIANTS.default}`}
      >
        Retry
      </button>
    </div>
  )
}

function QueryCard({ query, navigate }: { query: SharedQuery; navigate?: (url: string) => void }) {
  const [copied, setCopied] = useState(false)
  const dialect = DIALECTS[query.dialect]
  const date = new Date(query.updatedAt)
  const updated = Number.isNaN(date.getTime())
    ? query.updatedAt
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(id)
  }, [copied])

  const copy = useCallback(async () => {
    setCopied(await copyText(query.sql))
  }, [query.sql])

  const open = useCallback(() => {
    storeAsDraft(query)
    if (navigate) navigate(FORMATTER_PATH)
    else window.location.assign(FORMATTER_PATH)
  }, [query, navigate])

  const actionClass = `inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm [&_svg]:size-4 ${BUTTON_VARIANTS.default}`

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-line bg-raised p-4 sm:p-6">
      <div className="min-w-0 space-y-2">
        <h1 className="break-words text-2xl font-semibold tracking-tight">{query.title}</h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <DialectIcon dialect={query.dialect} />
            {dialect.label}
          </span>
          <span>Shared by {query.ownerDisplayName}</span>
          <span>
            Updated <time dateTime={query.updatedAt}>{updated}</time>
          </span>
        </p>
      </div>
      <div className="h-96 max-h-[60vh] overflow-hidden rounded-lg border border-line">
        <SqlEditor value={query.sql} dialect={query.dialect} label="Shared SQL (read only)" readOnly />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void copy()} className={actionClass}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          Copy SQL
        </button>
        <button type="button" onClick={open} className={actionClass}>
          <ExternalLink aria-hidden="true" />
          Open in formatter
        </button>
        <span role="status" className="text-sm text-muted">
          {copied ? 'Copied to clipboard' : ''}
        </span>
      </div>
    </article>
  )
}
