import { BookOpen, ChevronDown } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { DIALECTS } from '../../features/sql-formatter/dialects'
import { QUERY_EXAMPLES, type QueryExample } from '../../features/query-examples/examples'
import { useDismiss } from '../../hooks/useDismiss'
import { cn } from '../../lib/cn'

interface SampleMenuProps {
  onSelect: (example: QueryExample) => void
}

export function SampleMenu({ onSelect }: SampleMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const itemsRef = useRef<Array<HTMLButtonElement | null>>([])
  const menuId = useId()
  const close = useCallback(() => setOpen(false), [])
  useDismiss(rootRef, open, close)

  useEffect(() => {
    if (open) itemsRef.current[0]?.focus()
  }, [open])

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = itemsRef.current.filter((el): el is HTMLButtonElement => el !== null)
    const current = items.indexOf(document.activeElement as HTMLButtonElement)
    let next = -1
    if (event.key === 'ArrowDown') next = (current + 1) % items.length
    else if (event.key === 'ArrowUp') next = (current - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    else if (event.key === 'Tab') setOpen(false)
    else if (event.key === 'Escape') buttonRef.current?.focus()
    if (next >= 0) {
      event.preventDefault()
      items[next]?.focus()
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-btn px-2 text-xs font-medium text-fg transition-colors duration-100 hover:border-line-strong hover:bg-btn-hover',
          open && 'border-line-strong bg-btn-hover',
        )}
      >
        <BookOpen className="size-3.5 text-muted" aria-hidden="true" />
        Samples
        <ChevronDown className="size-3 text-muted" aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Sample queries"
          onKeyDown={onMenuKeyDown}
          className="absolute right-0 top-full z-40 mt-1.5 w-[280px] max-w-[calc(100vw-24px)] rounded-lg border border-line ql-pop-in bg-raised p-1 shadow-[var(--ql-shadow)]"
        >
          {QUERY_EXAMPLES.map((example, index) => (
            <button
              key={example.id}
              ref={(el) => {
                itemsRef.current[index] = el
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                onSelect(example)
                setOpen(false)
              }}
              className="flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm text-fg outline-none hover:bg-btn-hover focus-visible:bg-btn-hover focus-visible:outline-none"
            >
              <span className="truncate">{example.title}</span>
              <span className="shrink-0 text-xs text-faint">{DIALECTS[example.dialect].shortLabel}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
