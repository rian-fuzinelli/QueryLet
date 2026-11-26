import type { KeyBinding } from '@codemirror/view'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { InputPanel } from '../components/editor/InputPanel'
import { OutputPanel } from '../components/editor/OutputPanel'
import type { SqlEditorHandle } from '../components/editor/SqlEditor'
import { Header } from '../components/layout/Header'
import { Footer } from '../components/layout/Footer'
import { Toolbar, type MobilePane } from '../components/toolbar/Toolbar'
import { Toast } from '../components/ui/Toast'
import { AccountProvider } from '../features/account/useAccount'
import { AccountActions } from './AccountActions'
import { useToast } from '../hooks/useToast'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useTheme } from '../hooks/useTheme'
import { useWorkspace } from '../hooks/useWorkspace'
import { copyText } from '../lib/clipboard'
import { downloadTextFile, sqlFilename } from '../lib/download'
import { isMac, MOD_KEY } from '../lib/platform'

const CLEAR_CONFIRM_MS = 3000

export function App() {
  return (
    <AccountProvider>
      <Formatter />
    </AccountProvider>
  )
}

function Formatter() {
  const workspace = useWorkspace()
  const { theme, toggle: toggleTheme } = useTheme()
  const isNarrow = useMediaQuery('(max-width: 767px)')
  const [mobilePane, setMobilePane] = useState<MobilePane>('input')
  const [copied, setCopied] = useState(false)
  const [clearArmed, setClearArmed] = useState(false)
  // Bumped when the editor is cleared or replaced by unrelated text, so a saved query is no longer "open".
  const [detachKey, setDetachKey] = useState(0)
  const { toast, showToast } = useToast()
  const inputEditorRef = useRef<SqlEditorHandle>(null)

  const { format, output, input, clear } = workspace

  const handleFormat = useCallback(async () => {
    if (input.trim() === '') {
      showToast('Add some SQL to format first.')
      return
    }
    await format()
    if (isNarrow) setMobilePane('output')
  }, [format, input, isNarrow, showToast])

  const handleCopy = useCallback(async () => {
    if (output === '') {
      showToast('Nothing to copy yet. Format a query first.')
      return
    }
    const ok = await copyText(output)
    if (ok) {
      setCopied(true)
      showToast('Copied formatted SQL')
    } else {
      showToast('Copy failed. Select the output and copy it manually.')
    }
  }, [output, showToast])

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(timer)
  }, [copied])

  const handleDownload = useCallback(() => {
    if (output === '') return
    const filename = sqlFilename()
    downloadTextFile(output, filename)
    showToast(`Downloaded ${filename}`)
  }, [output, showToast])

  // Clearing asks for a second press instead of a dialog, and stays undoable.
  const handleClear = useCallback(() => {
    if (input === '') return
    if (!clearArmed) {
      setClearArmed(true)
      showToast(`Press clear again to remove the input (${MOD_KEY} ⇧ ⌫)`)
      return
    }
    setClearArmed(false)
    setDetachKey((key) => key + 1)
    clear()
    showToast('Input cleared. Use restore to bring it back.')
    inputEditorRef.current?.focus()
  }, [clear, clearArmed, input, showToast])

  useEffect(() => {
    if (!clearArmed) return
    const timer = setTimeout(() => setClearArmed(false), CLEAR_CONFIRM_MS)
    return () => clearTimeout(timer)
  }, [clearArmed])

  const handleGoToError = useCallback(
    (line: number, column?: number) => {
      if (isNarrow) setMobilePane('input')
      // Wait for the input panel to be visible before moving the cursor.
      requestAnimationFrame(() => inputEditorRef.current?.goTo(line, column))
    },
    [isNarrow],
  )

  // Latest handlers, read by key bindings that are created once.
  const actionsRef = useRef({ handleFormat, handleCopy, handleClear })
  useEffect(() => {
    actionsRef.current = { handleFormat, handleCopy, handleClear }
  })

  const editorShortcuts = useMemo<KeyBinding[]>(
    () => [
      { key: 'Mod-Enter', run: () => (void actionsRef.current.handleFormat(), true) },
      { key: 'Mod-Shift-c', run: () => (void actionsRef.current.handleCopy(), true) },
      { key: 'Mod-Shift-Backspace', run: () => (actionsRef.current.handleClear(), true) },
    ],
    [],
  )

  // The same shortcuts when focus is outside the editors.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const mod = isMac ? event.metaKey : event.ctrlKey
      if (!mod || event.altKey) return
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        void actionsRef.current.handleFormat()
      } else if (event.shiftKey && event.key.toLowerCase() === 'c') {
        event.preventDefault()
        void actionsRef.current.handleCopy()
      } else if (event.shiftKey && event.key === 'Backspace') {
        event.preventDefault()
        actionsRef.current.handleClear()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const showInput = !isNarrow || mobilePane === 'input'
  const showOutput = !isNarrow || mobilePane === 'output'

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <Header theme={theme} onToggleTheme={toggleTheme} />
      <Toolbar
        formatting={workspace.status === 'formatting'}
        canFormat={input.trim() !== ''}
        onFormat={() => void handleFormat()}
        preferences={workspace.preferences}
        onPreferencesChange={workspace.updatePreferences}
        canRestore={workspace.previousInput !== null}
        onRestore={workspace.restore}
        canSwap={output !== '' && output !== input}
        onSwap={() => {
          workspace.moveOutputToInput()
          setDetachKey((key) => key + 1)
        }}
        hasOutput={output !== ''}
        copied={copied}
        onCopy={() => void handleCopy()}
        onDownload={handleDownload}
        canClear={input !== ''}
        clearArmed={clearArmed}
        onClear={handleClear}
        isNarrow={isNarrow}
        mobilePane={mobilePane}
        onMobilePaneChange={setMobilePane}
        accountActions={
          <AccountActions
            sql={input}
            preferences={workspace.preferences}
            onLoadQuery={(query) => {
              workspace.loadQuery(query)
              if (isNarrow) setMobilePane('output')
              showToast(`Opened “${query.title}”`)
            }}
            detachKey={detachKey}
            showToast={showToast}
          />
        }
      />
      <main className="flex min-h-0 flex-1 gap-3 px-4 pb-1 sm:px-5">
        <InputPanel
          hidden={!showInput}
          editorRef={inputEditorRef}
          value={input}
          onChange={workspace.setInput}
          dialect={workspace.preferences.dialect}
          onLoadExample={(example) => {
            workspace.loadExample(example)
            setDetachKey((key) => key + 1)
            if (isNarrow) setMobilePane('output')
            showToast(`Loaded “${example.title}”`)
          }}
          shortcuts={editorShortcuts}
          errorLine={workspace.error?.line ?? null}
          statistics={workspace.statistics}
        />
        <OutputPanel
          hidden={!showOutput}
          value={output}
          dialect={workspace.preferences.dialect}
          status={workspace.status}
          error={workspace.error}
          warning={workspace.warning}
          onGoToError={handleGoToError}
          onFormat={() => void handleFormat()}
          shortcuts={editorShortcuts}
        />
      </main>
      <Footer />
      <Toast message={toast} />
    </div>
  )
}
