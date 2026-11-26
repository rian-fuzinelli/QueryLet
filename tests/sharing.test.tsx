// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../src/features/api/client'
import { ShareButton, SharePanel } from '../src/features/sharing/SharePanel'
import { copyText } from '../src/lib/clipboard'

const markSignedOut = vi.fn()

vi.mock('../src/features/account/useAccount', () => ({ useAccount: () => ({ markSignedOut }) }))
vi.mock('../src/lib/clipboard', () => ({ copyText: vi.fn() }))
vi.mock('../src/features/api/client', () => ({
  createShare: vi.fn(),
  getShare: vi.fn(),
  revokeShare: vi.fn(),
}))

const mocked = vi.mocked(client)
const link = { token: 'tok', url: 'https://querylet.dev/s/tok', createdAt: '2026-01-01T00:00:00Z' }
const err = (status: number, code = 'x', message = 'm', network = false) => ({
  ok: false as const,
  error: { status, code, message, network },
})

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(copyText).mockResolvedValue(true)
})
afterEach(cleanup)

describe('SharePanel', () => {
  it('does not call the API when the query is not shared', () => {
    render(<SharePanel queryId="q1" hasActiveShare={false} />)
    expect(mocked.getShare).not.toHaveBeenCalled()
    expect(screen.getByText('Anyone with the link can read this query. They cannot edit it.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create link' })).toBeEnabled()
  })

  it('creates the link, copies it and announces it', async () => {
    mocked.createShare.mockResolvedValue({ ok: true, data: link })
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<SharePanel queryId="q1" hasActiveShare={false} onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Create link' }))
    expect(await screen.findByDisplayValue(link.url)).toHaveAttribute('readonly')
    expect(copyText).toHaveBeenCalledWith(link.url)
    expect(screen.getByRole('status')).toHaveTextContent('Link copied')
    expect(onChange).toHaveBeenCalledWith(true)
    expect(mocked.createShare).toHaveBeenCalledWith('q1')
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Stop sharing' })).toBeInTheDocument()
  })

  it('says so when the clipboard is unavailable', async () => {
    vi.mocked(copyText).mockResolvedValue(false)
    mocked.createShare.mockResolvedValue({ ok: true, data: link })
    const user = userEvent.setup()
    render(<SharePanel queryId="q1" hasActiveShare={false} />)
    await user.click(screen.getByRole('button', { name: 'Create link' }))
    expect(await screen.findByText('Could not copy. Select the link and copy it.')).toBeInTheDocument()
  })

  it('loads and shows the active link when already shared, without creating', async () => {
    mocked.getShare.mockResolvedValue({ ok: true, data: link })
    const user = userEvent.setup()
    render(<SharePanel queryId="q1" hasActiveShare />)
    expect(screen.getByText('Loading link...')).toBeInTheDocument()
    expect(await screen.findByDisplayValue(link.url)).toBeInTheDocument()
    expect(mocked.createShare).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(copyText).toHaveBeenCalledWith(link.url)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Link copied'))
  })

  it('treats a missing share as not shared and tells the parent', async () => {
    mocked.getShare.mockResolvedValue(err(404, 'share-not-found'))
    const onChange = vi.fn()
    render(<SharePanel queryId="q1" hasActiveShare onChange={onChange} />)
    expect(await screen.findByRole('button', { name: 'Create link' })).toBeInTheDocument()
    expect(onChange).toHaveBeenCalledWith(false)
  })

  it('asks before stopping, can be cancelled, then revokes', async () => {
    mocked.getShare.mockResolvedValue({ ok: true, data: link })
    mocked.revokeShare.mockResolvedValue({ ok: true, data: undefined })
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<SharePanel queryId="q1" hasActiveShare onChange={onChange} />)
    await user.click(await screen.findByRole('button', { name: 'Stop sharing' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Anyone with the link will lose access.')
    expect(mocked.revokeShare).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Keep sharing' }))
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stop sharing' }))
    await user.click(screen.getByRole('button', { name: 'Stop sharing' }))
    expect(await screen.findByRole('button', { name: 'Create link' })).toBeInTheDocument()
    expect(mocked.revokeShare).toHaveBeenCalledWith('q1')
    expect(onChange).toHaveBeenCalledWith(false)
    expect(screen.getByRole('status')).toHaveTextContent('Sharing stopped')
  })

  it.each([
    ['404', err(404, 'query-not-found'), 'This query no longer exists.'],
    ['429', err(429, 'rate-limited'), 'Too many attempts. Wait a minute.'],
    ['network', err(0, 'network', 'x', true), 'Could not reach the server. Try again.'],
    ['other', err(500, 'internal-error', 'Something broke.'), 'Something broke.'],
  ])('shows a message for %s on create', async (_name, result, text) => {
    mocked.createShare.mockResolvedValue(result)
    const user = userEvent.setup()
    render(<SharePanel queryId="q1" hasActiveShare={false} />)
    await user.click(screen.getByRole('button', { name: 'Create link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(markSignedOut).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Create link' })).toBeEnabled()
  })

  it('marks the account signed out on 401', async () => {
    mocked.createShare.mockResolvedValue(err(401, 'unauthorized'))
    const user = userEvent.setup()
    render(<SharePanel queryId="q1" hasActiveShare={false} />)
    await user.click(screen.getByRole('button', { name: 'Create link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session ended.')
    expect(markSignedOut).toHaveBeenCalledTimes(1)
  })

  it('keeps the link and shows the error when revoking fails', async () => {
    mocked.getShare.mockResolvedValue({ ok: true, data: link })
    mocked.revokeShare.mockResolvedValue(err(429, 'rate-limited'))
    const user = userEvent.setup()
    render(<SharePanel queryId="q1" hasActiveShare />)
    await user.click(await screen.findByRole('button', { name: 'Stop sharing' }))
    await user.click(screen.getByRole('button', { name: 'Stop sharing' }))
    expect(await screen.findByText('Too many attempts. Wait a minute.')).toBeInTheDocument()
    expect(screen.getByDisplayValue(link.url)).toBeInTheDocument()
  })
})

describe('ShareButton', () => {
  it('is named Share, opens a labelled dialog and closes with Escape returning focus', async () => {
    const user = userEvent.setup()
    render(<ShareButton queryId="q1" hasActiveShare={false} />)
    const trigger = screen.getByRole('button', { name: 'Share' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('dialog', { name: 'Share this query' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger).toHaveFocus()
  })

  it('shows the Shared state and does not load until opened', async () => {
    mocked.getShare.mockResolvedValue({ ok: true, data: link })
    const user = userEvent.setup()
    render(<ShareButton queryId="q1" hasActiveShare />)
    const trigger = screen.getByRole('button', { name: 'Share, currently shared' })
    expect(trigger).toHaveTextContent('Shared')
    expect(mocked.getShare).not.toHaveBeenCalled()
    await user.click(trigger)
    expect(await screen.findByDisplayValue(link.url)).toBeInTheDocument()
    expect(mocked.getShare).toHaveBeenCalledTimes(1)
  })

  it('flips to Shared after creating and back after stopping, without reloading', async () => {
    mocked.createShare.mockResolvedValue({ ok: true, data: link })
    mocked.revokeShare.mockResolvedValue({ ok: true, data: undefined })
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<ShareButton queryId="q1" hasActiveShare={false} onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Share' }))
    await user.click(screen.getByRole('button', { name: 'Create link' }))
    await screen.findByDisplayValue(link.url)
    expect(screen.getByRole('button', { name: 'Share, currently shared' })).toHaveTextContent('Shared')
    expect(mocked.getShare).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Stop sharing' }))
    await user.click(screen.getByRole('button', { name: 'Stop sharing' }))
    await screen.findByRole('button', { name: 'Create link' })
    expect(screen.getByRole('button', { name: 'Share' })).toHaveTextContent('Share')
    expect(onChange.mock.calls).toEqual([[true], [false]])
  })
})
