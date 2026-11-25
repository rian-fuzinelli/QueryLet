// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { QUERY_EXAMPLES } from '../src/features/query-examples/examples'
import { useWorkspace } from '../src/hooks/useWorkspace'
import { STORAGE_KEYS } from '../src/lib/storage'

beforeEach(() => {
  localStorage.clear()
})

describe('useWorkspace', () => {
  it('formats the input into the output', async () => {
    const { result } = renderHook(() => useWorkspace())
    act(() => result.current.setInput('select a from t'))
    await act(() => result.current.format())
    expect(result.current.output).toBe('SELECT\n  a\nFROM\n  t')
    expect(result.current.status).toBe('formatted')
  })

  it('keeps the input untouched when formatting fails', async () => {
    const { result } = renderHook(() => useWorkspace())
    act(() => result.current.setInput('select (a from t'))
    await act(() => result.current.format())
    expect(result.current.status).toBe('error')
    expect(result.current.error?.line).toBe(1)
    expect(result.current.input).toBe('select (a from t')
  })

  it('marks the output stale when the input changes', async () => {
    const { result } = renderHook(() => useWorkspace())
    act(() => result.current.setInput('select 1'))
    await act(() => result.current.format())
    act(() => result.current.setInput('select 2'))
    expect(result.current.status).toBe('stale')
  })

  it('can restore the input after clearing', () => {
    const { result } = renderHook(() => useWorkspace())
    act(() => result.current.setInput('select 1'))
    act(() => result.current.clear())
    expect(result.current.input).toBe('')
    act(() => result.current.restore())
    expect(result.current.input).toBe('select 1')
  })

  it('moves output to input and keeps the original restorable', async () => {
    const { result } = renderHook(() => useWorkspace())
    act(() => result.current.setInput('select 1'))
    await act(() => result.current.format())
    act(() => result.current.moveOutputToInput())
    expect(result.current.input).toBe('SELECT\n  1')
    act(() => result.current.restore())
    expect(result.current.input).toBe('select 1')
  })

  it('loads an example, switches dialect and formats it', async () => {
    const example = QUERY_EXAMPLES.find((e) => e.id === 'tsql')!
    const { result } = renderHook(() => useWorkspace())
    act(() => result.current.loadExample(example))
    await waitFor(() => expect(result.current.status).toBe('formatted'))
    expect(result.current.preferences.dialect).toBe('tsql')
    expect(result.current.output).toContain('GO')
  })

  it('re-formats when preferences change', async () => {
    const { result } = renderHook(() => useWorkspace())
    act(() => result.current.setInput('select a from t'))
    await act(() => result.current.format())
    act(() => result.current.updatePreferences({ keywordCase: 'lower' }))
    await waitFor(() => expect(result.current.output).toBe('select\n  a\nfrom\n  t'))
  })

  it('persists preferences locally', () => {
    const { result, unmount } = renderHook(() => useWorkspace())
    act(() => result.current.updatePreferences({ indentation: 'tab', dialect: 'tsql' }))
    unmount()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.preferences)!)).toMatchObject({ indentation: 'tab', dialect: 'tsql' })
    const { result: second } = renderHook(() => useWorkspace())
    expect(second.current.preferences.indentation).toBe('tab')
  })

  it('restores the saved draft on load', () => {
    localStorage.setItem(STORAGE_KEYS.draft, 'select draft')
    const { result } = renderHook(() => useWorkspace())
    expect(result.current.input).toBe('select draft')
  })
})
