import { Check, CircleAlert, CircleCheck, Copy, Database, Download, LoaderCircle, Moon, Play, Settings, SlidersHorizontal, Sun, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode, type UIEvent } from 'react'
import { BUTTON_VARIANTS, TOOL_BUTTON } from '../components/ui/buttonVariants'
import { GitHubMark, Wordmark } from '../components/layout/Logo'
import { APP_PATH, REPOSITORY_URL } from '../config'
import { DIALECT_IDS, DIALECTS, type DialectId } from '../features/sql-formatter/dialects'
import { createFormatClient, type FormatClient } from '../features/sql-formatter/formatClient'
import { DEFAULT_PREFERENCES, type FormatPreferences, type Indentation, type KeywordCase } from '../features/sql-formatter/preferences'
import type { Theme } from '../hooks/useTheme'
import { copyText } from '../lib/clipboard'
import { cn } from '../lib/cn'
import { downloadTextFile, sqlFilename } from '../lib/download'
import { isMac } from '../lib/platform'
import { Menu } from '../components/ui/Menu'
import { highlightSql } from './highlight'
import { PLAYGROUND_SQL } from './sample'

type Status = 'formatting' | 'formatted' | 'stale' | 'error' | 'empty'

const LINE_HEIGHT = 24
const toolButton = TOOL_BUTTON

const DIALECT_TINT: Record<DialectId, string> = {
  postgresql: 'text-[#4f7cc4]',
  tsql: 'text-[#d64b5f]',
}

/**
 * A small working formatter on the project page: same engine and preferences
 * as the full app, laid out like a window you can try before opening it.
 */
export function Playground({ theme, onToggleTheme }: { theme: Theme; onToggleTheme: () => void }) {
  const [preferences, setPreferences] = useState<FormatPreferences>({ ...DEFAULT_PREFERENCES, dialect: 'postgresql' })
  const [input, setInput] = useState(PLAYGROUND_SQL)
  const [output, setOutput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>('formatting')
  const [runKey, setRunKey] = useState(0)
  const [copied, setCopied] = useState(false)
  const clientRef = useRef<FormatClient | null>(null)
  const latest = useRef({ input, preferences })
  useEffect(() => {
    latest.current = { input, preferences }
  })

  const getClient = () => (clientRef.current ??= createFormatClient())

  const run = useCallback((sql: string, prefs: FormatPreferences) => {
    if (sql.trim() === '') {
      setOutput('')
      setError(null)
      setStatus('empty')
      return
    }
    setStatus('formatting')
    latest.current = { input: sql, preferences: prefs }
    void getClient()
      .format(sql, prefs)
      .then((result) => {
        // A newer edit may have happened while this one was formatting.
        if (latest.current.input !== sql) return
        if (result.ok) {
          setOutput(result.output)
          setError(null)
          setStatus('formatted')
          setRunKey((k) => k + 1)
        } else {
          setError(result.error.line ? `Line ${result.error.line}: ${result.error.message}` : result.error.message)
          setStatus('error')
        }
      })
  }, [])

  // Format the starting query once, so the page opens on a result.
  useEffect(() => {
    void getClient()
      .format(PLAYGROUND_SQL, latest.current.preferences)
      .then((result) => {
        if (!result.ok) return
        setOutput(result.output)
        setStatus('formatted')
        setRunKey((k) => k + 1)
      })
    return () => {
      clientRef.current?.dispose()
      clientRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  const updatePreferences = (patch: Partial<FormatPreferences>) => {
    const next = { ...preferences, ...patch }
    setPreferences(next)
    if (output !== '' || status === 'error') run(input, next)
  }

  const onInput = (value: string) => {
    setInput(value)
    setStatus(value.trim() === '' ? 'empty' : 'stale')
  }

  const onCopy = async () => {
    if (output === '') return
    if (await copyText(output)) setCopied(true)
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-raised shadow-[0_30px_80px_-40px_rgb(40_32_80/0.35)]">
      {/* Window bar */}
      <div className="flex h-14 items-center gap-3 border-b border-line px-4">
        <Wordmark size="sm" />
        <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
        <span className="hidden text-sm text-muted sm:block">SQL Formatter &amp; Playground</span>
        <div className="ml-auto flex items-center gap-2">
          <a href={REPOSITORY_URL} target="_blank" rel="noreferrer" aria-label="Source on GitHub" className="grid size-9 place-items-center rounded-lg text-fg hover:bg-btn-hover">
            <GitHubMark className="size-[18px]" />
          </a>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className={cn('grid h-9 w-12 place-items-center rounded-lg [&_svg]:size-4', BUTTON_VARIANTS.default)}
          >
            {theme === 'dark' ? <Moon /> : <Sun />}
          </button>
          <a href={APP_PATH} className={toolButton}>
            <Settings />
            <span className="hidden sm:inline">Settings</span>
          </a>
        </div>
      </div>

      {/* Toolbar */}
      <div role="toolbar" aria-label="Playground actions" className="flex flex-wrap items-center gap-2 px-4 py-3">
        <Menu
          label={
            <>
              <Database className={DIALECT_TINT[preferences.dialect]} />
              {DIALECTS[preferences.dialect].label}
            </>
          }
          ariaLabel="SQL dialect"
          items={DIALECT_IDS.map((id) => ({
            key: id,
            label: DIALECTS[id].label,
            icon: <Database className={DIALECT_TINT[id]} />,
            selected: id === preferences.dialect,
            onSelect: () => updatePreferences({ dialect: id }),
          }))}
        />
        <span className="mx-2 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <button type="button" onClick={() => run(input, preferences)} disabled={input.trim() === ''} className={toolButton} aria-keyshortcuts="Control+Enter Meta+Enter">
          {status === 'formatting' ? <LoaderCircle className="animate-spin" /> : <Play className="text-accent" />}
          Format SQL
        </button>
        <Menu
          label={
            <>
              <SlidersHorizontal />
              Options
            </>
          }
          ariaLabel="Formatting options"
          groups={[
            {
              title: 'Keywords',
              items: (['upper', 'lower'] as KeywordCase[]).map((value) => ({
                key: value,
                label: value === 'upper' ? 'UPPERCASE' : 'lowercase',
                selected: preferences.keywordCase === value,
                onSelect: () => updatePreferences({ keywordCase: value }),
              })),
            },
            {
              title: 'Indent',
              items: (['2', '4', 'tab'] as Indentation[]).map((value) => ({
                key: value,
                label: value === 'tab' ? 'Tabs' : `${value} spaces`,
                selected: preferences.indentation === value,
                onSelect: () => updatePreferences({ indentation: value }),
              })),
            },
          ]}
        />
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <button type="button" onClick={() => void onCopy()} disabled={output === ''} className={toolButton}>
            {copied ? <Check className="ql-pop text-success" /> : <Copy />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" onClick={() => downloadTextFile(output, sqlFilename())} disabled={output === ''} className={toolButton}>
            <Download />
            Download
          </button>
          <button type="button" onClick={() => onInput('')} disabled={input === ''} className={toolButton}>
            <Trash2 />
            Clear
          </button>
        </div>
      </div>

      {/* Panes */}
      <div className="grid gap-1.5 px-1.5 pb-1.5 md:grid-cols-2">
        <Pane title="Your SQL">
          <CodeInput value={input} onChange={onInput} onSubmit={() => run(input, preferences)} />
        </Pane>
        <Pane title="Formatted SQL" badge={<StatusBadge status={status} />}>
          {status === 'error' && error ? (
            <div role="alert" className="flex gap-2 px-5 py-4 text-sm text-danger" style={{ minHeight: paneHeight(input) }}>
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                {error}
                <span className="mt-1 block text-muted">Your input has not been changed.</span>
              </span>
            </div>
          ) : (
            <CodeOutput key={runKey} value={output} minLines={input.split('\n').length} dim={status === 'stale'} />
          )}
        </Pane>
      </div>
    </div>
  )
}

function paneHeight(sql: string) {
  return Math.min(Math.max(sql.split('\n').length, 6), 16) * LINE_HEIGHT + 24
}

function Pane({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="ql-code flex min-w-0 flex-col overflow-hidden rounded-xl">
      <header className="flex h-12 items-center border-b border-line px-5">
        <h3 className="text-[15px] font-medium text-fg">{title}</h3>
        {badge && <span className="ml-auto">{badge}</span>}
      </header>
      {children}
    </section>
  )
}

function StatusBadge({ status }: { status: Status }) {
  const content: Record<Status, ReactNode> = {
    formatted: (
      <span className="text-success">
        <CircleCheck className="size-4 fill-success text-[var(--ql-bg)]" aria-hidden="true" />
        Formatted!
      </span>
    ),
    formatting: (
      <span className="text-muted">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Formatting
      </span>
    ),
    stale: <span className="text-warning">Edited, format again</span>,
    error: <span className="text-danger">Couldn’t format</span>,
    empty: <span className="text-faint">Waiting for SQL</span>,
  }
  return (
    <span role="status" key={status} className="ql-pop inline-flex text-sm [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5">
      {content[status]}
    </span>
  )
}

function Gutter({ count, bordered = true }: { count: number; bordered?: boolean }) {
  return (
    <div aria-hidden="true" className={cn('w-12 shrink-0 select-none py-3 pr-3 text-right font-mono text-[13px] text-faint', bordered && 'border-r border-line')}style={{ lineHeight: `${LINE_HEIGHT}px` }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>{i + 1}</div>
      ))}
    </div>
  )
}

/** A plain textarea over a highlighted copy of its text. */
function CodeInput({ value, onChange, onSubmit }: { value: string; onChange: (v: string) => void; onSubmit: () => void }) {
  const mirror = useRef<HTMLPreElement>(null)
  const gutter = useRef<HTMLDivElement>(null)
  const lines = value.split('\n').length

  const onScroll = (event: UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = event.currentTarget
    if (mirror.current) mirror.current.style.transform = `translate(${-scrollLeft}px, ${-scrollTop}px)`
    if (gutter.current) gutter.current.style.transform = `translateY(${-scrollTop}px)`
  }

  return (
    <div className="flex overflow-hidden" style={{ height: paneHeight(value) }}>
      <div className="shrink-0 overflow-hidden border-r border-line">
        <div ref={gutter}>
          <Gutter count={Math.max(lines, 1)} bordered={false} />
        </div>
      </div>
      <div className="relative min-w-0 flex-1 overflow-hidden font-mono text-[14px]" style={{ lineHeight: `${LINE_HEIGHT}px` }}>
        <pre ref={mirror} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 m-0 whitespace-pre px-4 py-3 text-fg">
          {highlightSql(value)}
          {'\n'}
        </pre>
        <textarea
          aria-label="Your SQL"
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          wrap="off"
          placeholder="Paste a query here"
          onChange={(event) => onChange(event.target.value)}
          onScroll={onScroll}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (isMac ? event.metaKey : event.ctrlKey)) {
              event.preventDefault()
              onSubmit()
            }
          }}
          className="absolute inset-0 resize-none overflow-auto whitespace-pre bg-transparent px-4 py-3 text-transparent caret-[var(--ql-accent)] outline-none selection:bg-[var(--ql-selection)] selection:text-transparent placeholder:text-faint"
          style={{ lineHeight: `${LINE_HEIGHT}px` }}
        />
      </div>
    </div>
  )
}

function CodeOutput({ value, minLines, dim }: { value: string; minLines: number; dim: boolean }) {
  const lines = value === '' ? [] : value.split('\n')
  const rows = Math.max(lines.length, Math.min(Math.max(minLines, 6), 16))
  return (
    <div className={cn('flex min-h-0 overflow-auto transition-opacity duration-200', dim && 'opacity-55')} style={{ maxHeight: 16 * LINE_HEIGHT + 24, minHeight: Math.min(rows, 16) * LINE_HEIGHT + 24 }}>
      <Gutter count={Math.max(lines.length, 1)} />
      <pre className="m-0 min-w-0 flex-1 px-4 py-3 font-mono text-[14px] text-fg" style={{ lineHeight: `${LINE_HEIGHT}px` }}>
        {lines.map((line, index) => (
          <div key={index} className="ql-line-in whitespace-pre" style={{ animationDelay: `${index * 45}ms` }}>
            {highlightSql(line)}
            {line === '' && ' '}
          </div>
        ))}
      </pre>
    </div>
  )
}
