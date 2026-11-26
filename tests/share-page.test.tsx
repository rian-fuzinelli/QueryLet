// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEYS } from '../src/lib/storage'
import { SharedQueryPage } from '../src/share/SharedQueryPage'
import { fetchSharedQuery, readShareToken } from '../src/share/sharedQueryApi'

const TOKEN = 'A'.repeat(43)
const SHARED = {
  title: 'Top customers',
  sql: 'select * from customers',
  dialect: 'tsql',
  preferences: {
    keywordCase: 'lower',
    indentation: '4',
    linesBetweenStatements: 2,
    logicalOperator: 'after',
    caseDataTypes: false,
  },
  ownerDisplayName: 'Ada',
  updatedAt: '2026-03-01T10:00:00Z',
}

const fetchMock = vi.fn()

function respond(status: number, body?: unknown) {
  fetchMock.mockImplementation(() =>
    Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status })),
  )
}

beforeEach(() => {
  localStorage.clear()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('SharedQueryPage', () => {
  it('shows a loading skeleton, then the query', async () => {
    respond(200, SHARED)
    render(<SharedQueryPage token={TOKEN} />)
    expect(screen.getByRole('status', { name: 'Loading shared query' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Top customers' })).toBeInTheDocument()
    expect(screen.getByText('SQL Server (T-SQL)')).toBeInTheDocument()
    expect(screen.getByText('Shared by Ada')).toBeInTheDocument()
    expect(screen.getByLabelText('Shared SQL (read only)')).toHaveAttribute('aria-readonly', 'true')
    expect(document.title).toBe('Top customers · Querylet')
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(new RegExp(`/api/shares/${TOKEN}$`))
    expect(init.method).toBe('GET')
    expect(init.credentials).toBe('omit')
  })

  it('shows "Link not found." for 404', async () => {
    respond(404, { code: 'share-not-found' })
    render(<SharedQueryPage token={TOKEN} />)
    expect(await screen.findByText('Link not found.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('shows the unavailable message for 410', async () => {
    respond(410, { code: 'share-gone' })
    render(<SharedQueryPage token={TOKEN} />)
    expect(await screen.findByText('This link is no longer available.')).toBeInTheDocument()
    expect(screen.getByText(/stopped sharing/)).toBeInTheDocument()
  })

  it('offers a retry on 5xx and network errors', async () => {
    respond(503)
    render(<SharedQueryPage token={TOKEN} />)
    expect(await screen.findByText('Could not load this query. Try again.')).toBeInTheDocument()
    fetchMock.mockRejectedValue(new TypeError('offline'))
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Could not load this query. Try again.')).toBeInTheDocument()
    respond(200, SHARED)
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Top customers' })).toBeInTheDocument()
  })

  it('does not call the network for a malformed token', async () => {
    render(<SharedQueryPage token="short" />)
    expect(await screen.findByText('Link not found.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await fetchSharedQuery('../etc/passwd')).toEqual({ kind: 'notFound' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('writes the draft and preferences, then navigates, on "Open in formatter"', async () => {
    respond(200, SHARED)
    const navigate = vi.fn()
    render(<SharedQueryPage token={TOKEN} navigate={navigate} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Open in formatter' }))
    expect(localStorage.getItem(STORAGE_KEYS.draft)).toBe(SHARED.sql)
    const prefs = JSON.parse(localStorage.getItem(STORAGE_KEYS.preferences) ?? '{}') as Record<string, unknown>
    expect(prefs).toMatchObject({ dialect: 'tsql', keywordCase: 'lower', indentation: '4', linesBetweenStatements: 2 })
    expect(navigate).toHaveBeenCalledWith('../app/')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('copies the SQL', async () => {
    respond(200, SHARED)
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<SharedQueryPage token={TOKEN} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Copy SQL' }))
    expect(writeText).toHaveBeenCalledWith(SHARED.sql)
    expect(await screen.findByText('Copied to clipboard')).toBeInTheDocument()
  })

  it('only ever makes GET requests', async () => {
    respond(200, SHARED)
    render(<SharedQueryPage token={TOKEN} navigate={vi.fn()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Open in formatter' }))
    await userEvent.click(screen.getByRole('button', { name: 'Copy SQL' }))
    for (const [, init] of fetchMock.mock.calls as [string, RequestInit | undefined][]) {
      expect(init?.method ?? 'GET').toBe('GET')
    }
  })
})

describe('readShareToken', () => {
  it('reads the last path segment or ?t=', () => {
    expect(readShareToken({ pathname: `/s/${TOKEN}`, search: '' })).toBe(TOKEN)
    expect(readShareToken({ pathname: `/s/${TOKEN}/`, search: '' })).toBe(TOKEN)
    expect(readShareToken({ pathname: '/s/index.html', search: `?t=${TOKEN}` })).toBe(TOKEN)
    expect(readShareToken({ pathname: '/s/', search: '' })).toBeNull()
  })
})
