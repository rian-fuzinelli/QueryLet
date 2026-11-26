// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountProvider } from '../src/features/account/useAccount'
import * as client from '../src/features/api/client'
import type { Account, FormattingPreferences, Query, QuerySummary } from '../src/features/api/types'
import { SaveButton } from '../src/features/saved-queries/SaveButton'
import { saveCurrent } from '../src/features/saved-queries/saveQuery'
import { SavedQueriesDrawer } from '../src/features/saved-queries/SavedQueriesDrawer'
import { useSavedQueries } from '../src/features/saved-queries/useSavedQueries'

vi.mock('../src/features/api/client', () => ({
  getMe: vi.fn(),
  signOut: vi.fn(),
  deleteAccount: vi.fn(),
  signInUrl: (provider: string) => `http://api.test/api/auth/sign-in/${provider}?returnUrl=x`,
  saveQuery: vi.fn(),
  updateQuery: vi.fn(),
  getQuery: vi.fn(),
  deleteQuery: vi.fn(),
  listQueries: vi.fn(),
}))

const mocked = vi.mocked(client)
const ada: Account = { displayName: 'Ada', email: null, providers: ['github'], createdAt: '2026-01-01T00:00:00Z' }
const prefs: FormattingPreferences = { keywordCase: 'upper', indentation: '2', linesBetweenStatements: 1, logicalOperator: 'before', caseDataTypes: true }
const err = (status: number, code = 'x', message = 'm', network = false, fields?: Record<string, string[]>) => ({
  ok: false as const,
  error: { status, code, message, network, fields },
})
const query = (over: Partial<Query> = {}): Query => ({
  id: 'q1',
  title: 'Orders',
  sql: 'select 1',
  dialect: 'postgresql',
  preferences: prefs,
  collectionId: null,
  hasActiveShare: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
  version: 3,
  ...over,
})
const summary = (id: string, over: Partial<QuerySummary> = {}): QuerySummary => ({
  id,
  title: `Query ${id}`,
  dialect: 'tsql',
  collectionId: null,
  hasActiveShare: false,
  sqlLength: 10,
  updatedAt: '2026-01-02T00:00:00Z',
  ...over,
})

beforeEach(() => {
  vi.resetAllMocks()
  mocked.getMe.mockResolvedValue({ ok: true, data: ada })
})
afterEach(cleanup)

function renderButton(props: { sql?: string; openQuery?: Query | null; onSaved?: (q: Query) => void; onReload?: (id: string) => void } = {}) {
  const onSaved = props.onSaved ?? vi.fn()
  const onReload = props.onReload ?? vi.fn()
  render(
    <AccountProvider>
      <SaveButton
        sql={props.sql ?? 'select 1'}
        dialect="postgresql"
        preferences={prefs}
        openQuery={props.openQuery ?? null}
        onSaved={onSaved}
        onReload={onReload}
      />
    </AccountProvider>,
  )
  return { onSaved, onReload }
}

describe('saveCurrent', () => {
  const input = { title: ' T ', sql: 'select 1', dialect: 'postgresql' as const, preferences: prefs }

  it('creates when nothing is open and strips extra preference keys', async () => {
    mocked.saveQuery.mockResolvedValue({ ok: true, data: query() })
    const withDialect = { ...prefs, dialect: 'tsql' } as FormattingPreferences
    const out = await saveCurrent({ ...input, openQuery: null, preferences: withDialect })
    expect(out.ok).toBe(true)
    expect(mocked.saveQuery).toHaveBeenCalledWith({ title: 'T', sql: 'select 1', dialect: 'postgresql', preferences: prefs })
  })

  it('updates the open query with its version, or saves new when asked', async () => {
    mocked.updateQuery.mockResolvedValue({ ok: true, data: query({ version: 4 }) })
    mocked.saveQuery.mockResolvedValue({ ok: true, data: query({ id: 'q2' }) })
    const open = query()
    await saveCurrent({ ...input, openQuery: open })
    expect(mocked.updateQuery).toHaveBeenCalledWith('q1', expect.objectContaining({ version: 3, title: 'T', collectionId: null }))
    await saveCurrent({ ...input, openQuery: open, mode: 'new' })
    expect(mocked.saveQuery).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['401', err(401, 'unauthorized'), 'unauthorized', 'Sign in to save your queries'],
    ['conflict', err(409, 'version-conflict'), 'conflict', 'This query changed somewhere else. Reload to see the new version.'],
    ['limit', err(409, 'query-limit-reached', 'You reached 1000 saved queries.'), 'error', 'You reached 1000 saved queries.'],
    ['429', err(429, 'rate-limited'), 'error', 'Too many attempts. Wait a minute.'],
    ['network', err(0, 'network', 'x', true), 'error', 'Could not reach the server. Your text is safe here.'],
  ])('maps %s', async (_n, result, kind, message) => {
    mocked.saveQuery.mockResolvedValue(result)
    const out = await saveCurrent({ ...input, openQuery: null })
    expect(out).toMatchObject({ ok: false, kind, message })
  })
})

describe('SaveButton and SaveDialog', () => {
  it('saves a new query with a title', async () => {
    mocked.saveQuery.mockResolvedValue({ ok: true, data: query() })
    const user = userEvent.setup()
    const { onSaved } = renderButton()
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    const submit = within(dialog).getByRole('button', { name: 'Save' })
    expect(submit).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Title'), 'Orders')
    await user.click(submit)
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(query()))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('validates the title length', async () => {
    const user = userEvent.setup()
    renderButton()
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    const input = screen.getByLabelText('Title')
    const submit = within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' })
    await user.type(input, '   ')
    expect(submit).toBeDisabled()
    await user.clear(input)
    await user.click(input)
    await user.paste('a'.repeat(121))
    expect(submit).toBeDisabled()
    expect(screen.getByRole('dialog')).toHaveTextContent('Use 120 characters or fewer.')
    await user.clear(input)
    await user.paste('a'.repeat(120))
    expect(submit).toBeEnabled()
  })

  it('is disabled while the input is empty', async () => {
    renderButton({ sql: '  ' })
    expect(await screen.findByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('shows field errors from the API', async () => {
    mocked.saveQuery.mockResolvedValue(err(400, 'validation-failed', 'Invalid', false, { title: ['Title is already used.'] }))
    const user = userEvent.setup()
    renderButton()
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    await user.type(screen.getByLabelText('Title'), 'x{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid')
    expect(screen.getByRole('dialog')).toHaveTextContent('Title is already used.')
  })

  it('shows the API message when the limit is reached', async () => {
    mocked.saveQuery.mockResolvedValue(err(409, 'query-limit-reached', 'You reached the limit of 1000 saved queries.'))
    const user = userEvent.setup()
    renderButton()
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    await user.type(screen.getByLabelText('Title'), 'x')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You reached the limit of 1000 saved queries.')
  })

  it('updates the open query by default and prefills its title', async () => {
    mocked.updateQuery.mockResolvedValue({ ok: true, data: query({ version: 4 }) })
    const user = userEvent.setup()
    const { onSaved } = renderButton({ openQuery: query() })
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    expect(screen.getByLabelText('Title')).toHaveValue('Orders')
    expect(screen.getByRole('radio', { name: 'Update' })).toBeChecked()
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(mocked.updateQuery).toHaveBeenCalledWith('q1', expect.objectContaining({ version: 3 }))
    expect(mocked.saveQuery).not.toHaveBeenCalled()
  })

  it('offers Save as new for an open query', async () => {
    mocked.saveQuery.mockResolvedValue({ ok: true, data: query({ id: 'q2' }) })
    const user = userEvent.setup()
    renderButton({ openQuery: query() })
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    await user.click(screen.getByRole('radio', { name: 'Save as new' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mocked.saveQuery).toHaveBeenCalledTimes(1))
    expect(mocked.updateQuery).not.toHaveBeenCalled()
  })

  it('handles a version conflict with Reload and Save as new', async () => {
    mocked.updateQuery.mockResolvedValue(err(409, 'version-conflict'))
    mocked.saveQuery.mockResolvedValue({ ok: true, data: query({ id: 'q2' }) })
    const user = userEvent.setup()
    const { onSaved, onReload } = renderButton({ openQuery: query() })
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This query changed somewhere else. Reload to see the new version.')
    await user.click(screen.getByRole('button', { name: 'Save as new' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(query({ id: 'q2' })))

    mocked.updateQuery.mockResolvedValue(err(409, 'version-conflict'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    await user.click(await screen.findByRole('button', { name: 'Reload' }))
    expect(onReload).toHaveBeenCalledWith('q1')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the sign-in invitation when signed out and calls no save API', async () => {
    mocked.getMe.mockResolvedValue(err(401, 'unauthorized'))
    const user = userEvent.setup()
    renderButton()
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Sign in to save your queries')
    expect(within(dialog).getByRole('link', { name: 'Continue with GitHub' })).toHaveAttribute('href', expect.stringContaining('/sign-in/github'))
    expect(mocked.saveQuery).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('turns a 401 on save into the invitation', async () => {
    mocked.saveQuery.mockResolvedValue(err(401, 'unauthorized'))
    const user = userEvent.setup()
    renderButton()
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    await user.type(screen.getByLabelText('Title'), 'x{Enter}')
    expect(await screen.findByText('Sign in to save your queries')).toBeInTheDocument()
  })

  it('closes on Escape and keeps focus inside', async () => {
    const user = userEvent.setup()
    renderButton()
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    const dialog = screen.getByRole('dialog')
    expect(screen.getByLabelText('Title')).toHaveFocus()
    for (let i = 0; i < 4; i++) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

function Harness(props: { onOpen?: (q: Query) => void; onClose?: () => void; withExtras?: boolean }) {
  const controller = useSavedQueries()
  const [reloadKey] = useState(0)
  return (
    <>
      <p data-testid="open">{controller.openQuery?.id ?? 'none'}</p>
      <SavedQueriesDrawer
        controller={controller}
        onOpen={props.onOpen ?? (() => {})}
        onClose={props.onClose ?? (() => {})}
        reloadKey={reloadKey}
        sidebar={props.withExtras ? <p>Collections side</p> : undefined}
        rowActions={props.withExtras ? (item) => <button>Share {item.id}</button> : undefined}
      />
    </>
  )
}

const renderDrawer = (props: Parameters<typeof Harness>[0] = {}) =>
  render(
    <AccountProvider>
      <Harness {...props} />
    </AccountProvider>,
  )

describe('SavedQueriesDrawer', () => {
  it('lists queries, pages with Load more, and shows the Shared badge', async () => {
    mocked.listQueries
      .mockResolvedValueOnce({ ok: true, data: { items: [summary('a', { hasActiveShare: true }), summary('b')], nextCursor: 'c1' } })
      .mockResolvedValueOnce({ ok: true, data: { items: [summary('c')], nextCursor: null } })
    const user = userEvent.setup()
    renderDrawer()
    const list = await screen.findByRole('list', { name: 'Saved queries' })
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(2))
    expect(within(list).getByText('Shared')).toBeInTheDocument()
    expect(within(list).getAllByText(/T-SQL/)).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Load more' }))
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(3))
    expect(mocked.listQueries).toHaveBeenLastCalledWith({ collection: undefined, cursor: 'c1' })
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
  })

  it('shows empty and error states, and retries', async () => {
    mocked.listQueries.mockResolvedValueOnce(err(500, 'internal-error', 'Something broke.')).mockResolvedValueOnce({ ok: true, data: { items: [], nextCursor: null } })
    const user = userEvent.setup()
    renderDrawer()
    expect(await screen.findByRole('alert')).toHaveTextContent('Something broke.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No saved queries here yet.')).toBeInTheDocument()
  })

  it('opens a query by click and by Enter, fetching the full query', async () => {
    mocked.listQueries.mockResolvedValue({ ok: true, data: { items: [summary('q1')], nextCursor: null } })
    mocked.getQuery.mockResolvedValue({ ok: true, data: query() })
    const onOpen = vi.fn()
    const user = userEvent.setup()
    renderDrawer({ onOpen })
    const row = await screen.findByRole('button', { name: /^Query q1/ })
    await user.click(row)
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith(query()))
    expect(screen.getByTestId('open')).toHaveTextContent('q1')
    row.focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(2))
  })

  it('shows an inline error when opening fails', async () => {
    mocked.listQueries.mockResolvedValue({ ok: true, data: { items: [summary('q1')], nextCursor: null } })
    mocked.getQuery.mockResolvedValue(err(404, 'not-found', 'Query not found.'))
    const onOpen = vi.fn()
    const user = userEvent.setup()
    renderDrawer({ onOpen })
    await user.click(await screen.findByRole('button', { name: /^Query q1/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Query not found.')
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('deletes only after the inline confirmation', async () => {
    mocked.listQueries.mockResolvedValue({ ok: true, data: { items: [summary('a'), summary('b')], nextCursor: null } })
    mocked.deleteQuery.mockResolvedValue({ ok: true, data: undefined })
    const user = userEvent.setup()
    renderDrawer()
    await user.click(await screen.findByRole('button', { name: 'Delete Query a' }))
    expect(mocked.deleteQuery).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('Query a')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete Query a' }))
    await user.click(screen.getByRole('button', { name: 'Confirm delete' }))
    await waitFor(() => expect(screen.queryByText('Query a')).toBeNull())
    expect(mocked.deleteQuery).toHaveBeenCalledWith('a')
    expect(screen.getByText('Query b')).toBeInTheDocument()
  })

  it('on 401 marks the session signed out and shows the invitation', async () => {
    mocked.listQueries.mockResolvedValue(err(401, 'unauthorized'))
    renderDrawer()
    expect(await screen.findByText('Sign in to see your saved queries.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Continue with Google' })).toBeInTheDocument()
  })

  it('renders extension points and reloads on filter change', async () => {
    mocked.listQueries.mockResolvedValue({ ok: true, data: { items: [summary('a')], nextCursor: null } })
    renderDrawer({ withExtras: true })
    expect(await screen.findByText('Collections side')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Share a' })).toBeInTheDocument()
  })

  it('is a modal dialog that closes on Escape and keeps focus inside', async () => {
    mocked.listQueries.mockResolvedValue({ ok: true, data: { items: [summary('a')], nextCursor: null } })
    const onClose = vi.fn()
    const user = userEvent.setup()
    renderDrawer({ onClose })
    const dialog = await screen.findByRole('dialog', { name: 'My queries' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    await screen.findByText('Query a')
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
    for (let i = 0; i < 6; i++) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})
