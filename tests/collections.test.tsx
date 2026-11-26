// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../src/features/api/client'
import type { Collection, Query } from '../src/features/api/types'
import { CollectionsSidebar } from '../src/features/collections/CollectionsSidebar'
import { MoveToCollectionMenu } from '../src/features/collections/MoveToCollectionMenu'

const markSignedOut = vi.fn()

vi.mock('../src/features/account/useAccount', () => ({ useAccount: () => ({ markSignedOut }) }))
vi.mock('../src/features/api/client', () => ({
  listCollections: vi.fn(),
  createCollection: vi.fn(),
  renameCollection: vi.fn(),
  deleteCollection: vi.fn(),
  getQuery: vi.fn(),
  setQueryCollection: vi.fn(),
}))

const mocked = vi.mocked(client)
const col = (id: string, name: string, queryCount = 0, version = 1): Collection => ({
  id,
  name,
  queryCount,
  version,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})
const reports = col('c1', 'Reports', 3)
const ops = col('c2', 'Ops', 0)
const ok = <T,>(data: T) => ({ ok: true as const, data })
const err = (status: number, code = 'x', message = 'm', network = false) => ({
  ok: false as const,
  error: { status, code, message, network },
})
const query = (over: Partial<Query> = {}): Query => ({
  id: 'q1',
  title: 't',
  sql: 'select 1',
  dialect: 'postgresql',
  preferences: { keywordCase: 'upper', indentation: '2', linesBetweenStatements: 1, logicalOperator: 'before', caseDataTypes: true },
  collectionId: null,
  hasActiveShare: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  version: 4,
  ...over,
})

beforeEach(() => {
  vi.resetAllMocks()
  mocked.listCollections.mockResolvedValue(ok({ items: [reports, ops] }))
})
afterEach(cleanup)

function renderSidebar(props: Partial<React.ComponentProps<typeof CollectionsSidebar>> = {}) {
  const onSelect = vi.fn()
  const onChanged = vi.fn()
  render(<CollectionsSidebar selected="all" onSelect={onSelect} onChanged={onChanged} {...props} />)
  return { onSelect, onChanged }
}

describe('CollectionsSidebar', () => {
  it('lists All queries, No collection and each collection with its count', async () => {
    const onLoaded = vi.fn()
    renderSidebar({ onLoaded })
    const nav = screen.getByRole('navigation', { name: 'Collections' })
    expect(await within(nav).findByRole('button', { name: /^Reports/ })).toHaveTextContent('3')
    expect(within(nav).getByRole('button', { name: 'All queries' })).toHaveAttribute('aria-current', 'true')
    expect(within(nav).getByRole('button', { name: 'No collection' })).not.toHaveAttribute('aria-current')
    expect(onLoaded).toHaveBeenLastCalledWith([reports, ops])
  })

  it('selects entries', async () => {
    const user = userEvent.setup()
    const { onSelect } = renderSidebar({ selected: 'c1' })
    expect(await screen.findByRole('button', { name: /^Reports/ })).toHaveAttribute('aria-current', 'true')
    await user.click(screen.getByRole('button', { name: 'No collection' }))
    await user.click(screen.getByRole('button', { name: /^Ops/ }))
    await user.click(screen.getByRole('button', { name: 'All queries' }))
    expect(onSelect.mock.calls).toEqual([['none'], ['c2'], ['all']])
  })

  it('creates a collection, trimmed, and announces it', async () => {
    mocked.createCollection.mockResolvedValue(ok(col('c3', 'Billing')))
    const user = userEvent.setup()
    const { onChanged } = renderSidebar()
    await screen.findByRole('button', { name: /^Reports/ })
    await user.click(screen.getByRole('button', { name: 'New collection' }))
    const create = screen.getByRole('button', { name: 'Create collection' })
    expect(create).toBeDisabled()
    expect(screen.getByLabelText('Collection name')).toHaveFocus()
    await user.keyboard('  Billing  ')
    expect(create).toBeEnabled()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('button', { name: /^Billing/ })).toBeInTheDocument()
    expect(mocked.createCollection).toHaveBeenCalledWith('Billing')
    expect(onChanged).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('Collection created')
    expect(screen.queryByLabelText('Collection name')).toBeNull()
  })

  it('validates names: blank and over 80 characters disable the button', async () => {
    const user = userEvent.setup()
    renderSidebar()
    await screen.findByRole('button', { name: /^Reports/ })
    await user.click(screen.getByRole('button', { name: 'New collection' }))
    const input = screen.getByLabelText('Collection name')
    const create = screen.getByRole('button', { name: 'Create collection' })
    await user.type(input, '    ')
    expect(create).toBeDisabled()
    await user.clear(input)
    await user.type(input, 'a'.repeat(80))
    expect(create).toBeEnabled()
    await user.type(input, 'a')
    expect(create).toBeDisabled()
    expect(screen.getByText('Use 80 characters or fewer.')).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(mocked.createCollection).not.toHaveBeenCalled()
  })

  it.each([
    ['collection-name-taken', 'You already have a collection with this name.'],
    ['collection-limit-reached', 'You reached the limit of collections.'],
  ])('shows the API message for %s and keeps the form', async (code, message) => {
    mocked.createCollection.mockResolvedValue(err(409, code, message))
    const user = userEvent.setup()
    renderSidebar()
    await screen.findByRole('button', { name: /^Reports/ })
    await user.click(screen.getByRole('button', { name: 'New collection' }))
    await user.type(screen.getByLabelText('Collection name'), 'Reports')
    await user.click(screen.getByRole('button', { name: 'Create collection' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByLabelText('Collection name')).toHaveValue('Reports')
  })

  it('marks signed out on 401 and maps 429 and network errors', async () => {
    const user = userEvent.setup()
    renderSidebar()
    await screen.findByRole('button', { name: /^Reports/ })
    await user.click(screen.getByRole('button', { name: 'New collection' }))
    await user.type(screen.getByLabelText('Collection name'), 'X')
    mocked.createCollection.mockResolvedValueOnce(err(429, 'rate-limited'))
    await user.click(screen.getByRole('button', { name: 'Create collection' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts. Wait a minute.')
    mocked.createCollection.mockResolvedValueOnce(err(0, 'network', 'x', true))
    await user.click(screen.getByRole('button', { name: 'Create collection' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not reach the server. Try again.'))
    mocked.createCollection.mockResolvedValueOnce(err(401, 'unauthorized'))
    await user.click(screen.getByRole('button', { name: 'Create collection' }))
    await waitFor(() => expect(markSignedOut).toHaveBeenCalledTimes(1))
  })

  it('marks signed out when the list itself answers 401', async () => {
    mocked.listCollections.mockResolvedValue(err(401, 'unauthorized'))
    renderSidebar()
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session ended.')
    expect(markSignedOut).toHaveBeenCalledTimes(1)
  })

  it('renames with the current version', async () => {
    mocked.renameCollection.mockResolvedValue(ok(col('c1', 'Monthly reports', 3, 2)))
    const user = userEvent.setup()
    const { onChanged } = renderSidebar()
    await user.click(await screen.findByRole('button', { name: 'Rename Reports' }))
    const input = screen.getByLabelText('New name for Reports')
    expect(input).toHaveFocus()
    await user.clear(input)
    await user.type(input, 'Monthly reports')
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    expect(await screen.findByRole('button', { name: /^Monthly reports/ })).toBeInTheDocument()
    expect(mocked.renameCollection).toHaveBeenCalledWith('c1', 'Monthly reports', 1)
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('cancels a rename with Escape', async () => {
    const user = userEvent.setup()
    renderSidebar()
    await user.click(await screen.findByRole('button', { name: 'Rename Reports' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByLabelText('New name for Reports')).toBeNull()
    expect(mocked.renameCollection).not.toHaveBeenCalled()
  })

  it('reloads the list on a version conflict and asks to try again', async () => {
    mocked.renameCollection.mockResolvedValue(err(409, 'version-conflict', 'Changed.'))
    mocked.listCollections.mockResolvedValueOnce(ok({ items: [reports, ops] })).mockResolvedValueOnce(ok({ items: [col('c1', 'Reports', 3, 7), ops] }))
    const user = userEvent.setup()
    renderSidebar()
    await user.click(await screen.findByRole('button', { name: 'Rename Reports' }))
    await user.type(screen.getByLabelText('New name for Reports'), ' 2')
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Reloaded. Try again.')
    expect(mocked.listCollections).toHaveBeenCalledTimes(2)
    mocked.renameCollection.mockResolvedValue(ok(col('c1', 'Reports 2', 3, 8)))
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    await waitFor(() => expect(mocked.renameCollection).toHaveBeenLastCalledWith('c1', 'Reports 2', 7))
  })

  it('asks before deleting, keeps queries, and falls back to All queries when it was selected', async () => {
    mocked.deleteCollection.mockResolvedValue(ok(undefined))
    const user = userEvent.setup()
    const { onSelect, onChanged } = renderSidebar({ selected: 'c1' })
    await user.click(await screen.findByRole('button', { name: 'Delete Reports' }))
    expect(screen.getByText('Queries in this collection are kept.')).toBeInTheDocument()
    expect(mocked.deleteCollection).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Queries in this collection are kept.')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Delete Reports' }))
    await user.click(screen.getByRole('button', { name: 'Delete collection' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Reports/ })).toBeNull())
    expect(mocked.deleteCollection).toHaveBeenCalledWith('c1')
    expect(onSelect).toHaveBeenCalledWith('all')
    expect(onChanged).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('Deleted')
  })
})

describe('MoveToCollectionMenu', () => {
  const collections = [reports, ops]

  it('opens a menu with No collection first, marks the current one and closes with Escape', async () => {
    const user = userEvent.setup()
    render(<MoveToCollectionMenu query={{ id: 'q1', collectionId: 'c1' }} collections={collections} onMoved={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: 'Move to collection' })
    await user.click(trigger)
    const items = screen.getAllByRole('menuitemradio')
    expect(items.map((i) => i.textContent)).toEqual(['No collection', 'Reports', 'Ops'])
    expect(items[0]).toHaveFocus()
    expect(items[1]).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowDown}')
    expect(items[1]).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(trigger).toHaveFocus()
  })

  it('uses the known version without reading the query', async () => {
    mocked.setQueryCollection.mockResolvedValue(ok(query({ collectionId: 'c2', version: 5 })))
    const onMoved = vi.fn()
    const user = userEvent.setup()
    render(<MoveToCollectionMenu query={{ id: 'q1', collectionId: null, version: 4 }} collections={collections} onMoved={onMoved} />)
    await user.click(screen.getByRole('button', { name: 'Move to collection' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Ops' }))
    await waitFor(() => expect(onMoved).toHaveBeenCalledWith(expect.objectContaining({ collectionId: 'c2' })))
    expect(mocked.getQuery).not.toHaveBeenCalled()
    expect(mocked.setQueryCollection).toHaveBeenCalledWith('q1', 'c2', 4)
    expect(screen.getByRole('status')).toHaveTextContent('Moved')
  })

  it('reads the version first when the row has none, and can move to No collection', async () => {
    mocked.getQuery.mockResolvedValue(ok(query({ collectionId: 'c1', version: 9 })))
    mocked.setQueryCollection.mockResolvedValue(ok(query({ collectionId: null, version: 10 })))
    const onMoved = vi.fn()
    const user = userEvent.setup()
    render(<MoveToCollectionMenu query={{ id: 'q1', collectionId: 'c1' }} collections={collections} onMoved={onMoved} />)
    await user.click(screen.getByRole('button', { name: 'Move to collection' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'No collection' }))
    await waitFor(() => expect(onMoved).toHaveBeenCalledTimes(1))
    expect(mocked.getQuery).toHaveBeenCalledWith('q1')
    expect(mocked.setQueryCollection).toHaveBeenCalledWith('q1', null, 9)
  })

  it('re-reads once and retries once after a version conflict', async () => {
    mocked.getQuery.mockResolvedValueOnce(ok(query({ version: 4 }))).mockResolvedValueOnce(ok(query({ version: 6 })))
    mocked.setQueryCollection
      .mockResolvedValueOnce(err(409, 'version-conflict'))
      .mockResolvedValueOnce(ok(query({ collectionId: 'c1', version: 7 })))
    const onMoved = vi.fn()
    const user = userEvent.setup()
    render(<MoveToCollectionMenu query={{ id: 'q1', collectionId: null }} collections={collections} onMoved={onMoved} />)
    await user.click(screen.getByRole('button', { name: 'Move to collection' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Reports' }))
    await waitFor(() => expect(onMoved).toHaveBeenCalledTimes(1))
    expect(mocked.getQuery).toHaveBeenCalledTimes(2)
    expect(mocked.setQueryCollection.mock.calls).toEqual([
      ['q1', 'c1', 4],
      ['q1', 'c1', 6],
    ])
  })

  it('re-reads after a conflict on a known stale version too', async () => {
    mocked.getQuery.mockResolvedValue(ok(query({ version: 8 })))
    mocked.setQueryCollection
      .mockResolvedValueOnce(err(409, 'version-conflict'))
      .mockResolvedValueOnce(ok(query({ collectionId: 'c1', version: 9 })))
    const user = userEvent.setup()
    const onMoved = vi.fn()
    render(<MoveToCollectionMenu query={{ id: 'q1', collectionId: null, version: 2 }} collections={collections} onMoved={onMoved} />)
    await user.click(screen.getByRole('button', { name: 'Move to collection' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Reports' }))
    await waitFor(() => expect(onMoved).toHaveBeenCalled())
    expect(mocked.setQueryCollection.mock.calls.map((c) => c[2])).toEqual([2, 8])
  })

  it('gives up after the second conflict and shows the error', async () => {
    mocked.getQuery.mockResolvedValue(ok(query({ version: 4 })))
    mocked.setQueryCollection.mockResolvedValue(err(409, 'version-conflict'))
    const onMoved = vi.fn()
    const user = userEvent.setup()
    render(<MoveToCollectionMenu query={{ id: 'q1', collectionId: null }} collections={collections} onMoved={onMoved} />)
    await user.click(screen.getByRole('button', { name: 'Move to collection' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Reports' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Someone changed this query. Try again.')
    expect(mocked.setQueryCollection).toHaveBeenCalledTimes(2)
    expect(onMoved).not.toHaveBeenCalled()
  })

  it('does nothing when the current collection is chosen', async () => {
    const user = userEvent.setup()
    render(<MoveToCollectionMenu query={{ id: 'q1', collectionId: 'c1', version: 1 }} collections={collections} onMoved={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Move to collection' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Reports' }))
    expect(mocked.setQueryCollection).not.toHaveBeenCalled()
    expect(mocked.getQuery).not.toHaveBeenCalled()
  })

  it.each([
    ['401', err(401, 'unauthorized'), 'Your session ended. Sign in to manage collections.'],
    ['404 query', err(404, 'query-not-found'), 'This query no longer exists.'],
    ['404 collection', err(404, 'collection-not-found'), 'This collection no longer exists.'],
    ['429', err(429, 'rate-limited'), 'Too many attempts. Wait a minute.'],
    ['network', err(0, 'network', 'x', true), 'Could not reach the server. Try again.'],
  ])('maps %s when moving', async (_name, result, text) => {
    mocked.setQueryCollection.mockResolvedValue(result)
    const user = userEvent.setup()
    render(<MoveToCollectionMenu query={{ id: 'q1', collectionId: null, version: 1 }} collections={collections} onMoved={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Move to collection' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Ops' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(markSignedOut).toHaveBeenCalledTimes(result.error.status === 401 ? 1 : 0)
  })

  it('shows the error when reading the version fails', async () => {
    mocked.getQuery.mockResolvedValue(err(404, 'query-not-found'))
    const user = userEvent.setup()
    render(<MoveToCollectionMenu query={{ id: 'q1', collectionId: null }} collections={collections} onMoved={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Move to collection' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Ops' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This query no longer exists.')
    expect(mocked.setQueryCollection).not.toHaveBeenCalled()
  })
})
