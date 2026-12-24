// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountMenu } from '../src/components/layout/AccountMenu'
import { consumeSignInFlag } from '../src/features/account/signInFlag'
import { AccountProvider, useAccount } from '../src/features/account/useAccount'
import * as client from '../src/features/api/client'
import type { Account } from '../src/features/api/types'

vi.mock('../src/features/api/client', () => ({
  getMe: vi.fn(),
  signOut: vi.fn(),
  deleteAccount: vi.fn(),
  signInUrl: (provider: string) => `http://api.test/api/auth/sign-in/${provider}?returnUrl=x`,
}))

const mocked = vi.mocked(client)
const ada: Account = { displayName: 'Ada Lovelace', email: 'ada@example.com', providers: ['github'], createdAt: '2026-01-01T00:00:00Z' }
const err = (status: number, code = 'x', network = false) => ({ ok: false as const, error: { status, code, message: 'm', network } })

function Probe() {
  const { status, markSignedOut } = useAccount()
  return (
    <>
      <p data-testid="status">{status}</p>
      <button onClick={markSignedOut}>mark</button>
    </>
  )
}

function renderMenu() {
  return render(
    <AccountProvider>
      <AccountMenu />
      <Probe />
    </AccountProvider>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  window.history.replaceState(null, '', '/')
})
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe('account states', () => {
  it('renders nothing while loading', () => {
    mocked.getMe.mockReturnValue(new Promise(() => {}))
    renderMenu()
    expect(screen.getByTestId('status')).toHaveTextContent('loading')
    expect(screen.queryByRole('button', { name: /sign in/i })).toBeNull()
  })

  it('offers both providers when signed out', async () => {
    mocked.getMe.mockResolvedValue(err(401, 'unauthorized'))
    const user = userEvent.setup()
    renderMenu()
    const trigger = await screen.findByRole('button', { name: 'Sign in' })
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menuitem', { name: 'Continue with Google' })).toHaveAttribute('href', expect.stringContaining('/sign-in/google'))
    expect(screen.getByRole('menuitem', { name: 'Continue with GitHub' })).toHaveAttribute('href', expect.stringContaining('/sign-in/github'))
  })

  it('shows the display name and menu when signed in', async () => {
    mocked.getMe.mockResolvedValue({ ok: true, data: ada })
    const user = userEvent.setup()
    renderMenu()
    await user.click(await screen.findByRole('button', { name: /Account menu for Ada Lovelace/ }))
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Delete account' })).toBeInTheDocument()
  })

  it.each([
    ['network failure', err(0, 'network', true)],
    ['5xx', err(503, 'internal-error')],
  ])('is unavailable on %s', async (_name, result) => {
    mocked.getMe.mockResolvedValue(result)
    renderMenu()
    const button = await screen.findByRole('button', { name: /Sign-in is unavailable right now/ })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('title', 'Sign-in is unavailable right now')
    expect(screen.getByTestId('status')).toHaveTextContent('unavailable')
  })

  it('shows nothing and never calls the API when accounts are off', () => {
    vi.stubEnv('VITE_ACCOUNTS', 'off')
    renderMenu()
    expect(screen.getByTestId('status')).toHaveTextContent('disabled')
    expect(screen.queryByRole('button', { name: /sign in/i })).toBeNull()
    expect(mocked.getMe).not.toHaveBeenCalled()
  })

  it('calls getMe once on mount', async () => {
    mocked.getMe.mockResolvedValue(err(401))
    renderMenu()
    await screen.findByRole('button', { name: 'Sign in' })
    expect(mocked.getMe).toHaveBeenCalledTimes(1)
  })
})

describe('sign out and markSignedOut', () => {
  it('signs out through the API and returns to signed out', async () => {
    mocked.getMe.mockResolvedValue({ ok: true, data: ada })
    mocked.signOut.mockResolvedValue({ ok: true, data: undefined })
    const user = userEvent.setup()
    renderMenu()
    await user.click(await screen.findByRole('button', { name: /Account menu/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'))
    expect(mocked.signOut).toHaveBeenCalledTimes(1)
  })

  it('markSignedOut drops the session without calling the API', async () => {
    mocked.getMe.mockResolvedValue({ ok: true, data: ada })
    const user = userEvent.setup()
    renderMenu()
    await screen.findByRole('button', { name: /Account menu/ })
    await user.click(screen.getByText('mark'))
    expect(screen.getByTestId('status')).toHaveTextContent('signedOut')
    expect(mocked.signOut).not.toHaveBeenCalled()
  })
})

describe('delete account dialog', () => {
  async function openDialog() {
    mocked.getMe.mockResolvedValue({ ok: true, data: ada })
    const user = userEvent.setup()
    renderMenu()
    await user.click(await screen.findByRole('button', { name: /Account menu/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete account' }))
    return { user, dialog: screen.getByRole('dialog') }
  }

  it('lists what is deleted and requires the exact word DELETE', async () => {
    const { user, dialog } = await openDialog()
    expect(dialog).toHaveTextContent(/saved queries/)
    expect(dialog).toHaveTextContent(/collections/)
    expect(dialog).toHaveTextContent(/share links/)
    const confirm = screen.getByRole('button', { name: 'Delete account' })
    expect(confirm).toBeDisabled()
    const input = screen.getByLabelText(/Type DELETE/)
    await user.type(input, 'delete')
    expect(confirm).toBeDisabled()
    await user.clear(input)
    await user.type(input, 'DELETE ')
    expect(confirm).toBeDisabled()
    await user.clear(input)
    await user.type(input, 'DELETE')
    expect(confirm).toBeEnabled()
  })

  it('deletes and marks the session signed out', async () => {
    mocked.deleteAccount.mockResolvedValue({ ok: true, data: undefined })
    const { user } = await openDialog()
    await user.type(screen.getByLabelText(/Type DELETE/), 'DELETE')
    await user.click(screen.getByRole('button', { name: 'Delete account' }))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'))
    expect(mocked.deleteAccount).toHaveBeenCalledWith('DELETE')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the dialog open and shows the error when deletion fails', async () => {
    mocked.deleteAccount.mockResolvedValue(err(500, 'internal-error'))
    const { user } = await openDialog()
    await user.type(screen.getByLabelText(/Type DELETE/), 'DELETE')
    await user.click(screen.getByRole('button', { name: 'Delete account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('m')
    expect(screen.getByTestId('status')).toHaveTextContent('signedIn')
  })

  it('closes on Escape and traps focus', async () => {
    const { user, dialog } = await openDialog()
    expect(screen.getByLabelText(/Type DELETE/)).toHaveFocus()
    await user.tab()
    await user.tab()
    await user.tab()
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(deleteCalls()).toBe(0)
  })
})

function deleteCalls() {
  return mocked.deleteAccount.mock.calls.length
}

describe('sign-in notice', () => {
  it('shows a dismissible status for ?signin=cancelled and cleans the URL', async () => {
    window.history.replaceState(null, '', '/app/?signin=cancelled&x=1')
    mocked.getMe.mockResolvedValue(err(401))
    const user = userEvent.setup()
    renderMenu()
    const notice = await screen.findByRole('status')
    expect(notice).toHaveTextContent('Sign-in was cancelled. You can keep formatting without an account.')
    expect(window.location.search).toBe('?x=1')
    await user.click(screen.getByRole('button', { name: 'Dismiss notice' }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('consumeSignInFlag returns the flag once', () => {
    window.history.replaceState(null, '', '/app/?signin=failed')
    expect(consumeSignInFlag()).toBe('failed')
    expect(window.location.search).toBe('')
    expect(consumeSignInFlag()).toBeNull()
  })

  it('ignores unknown values but still removes them', () => {
    window.history.replaceState(null, '', '/app/?signin=weird')
    expect(consumeSignInFlag()).toBeNull()
    expect(window.location.search).toBe('')
  })
})

