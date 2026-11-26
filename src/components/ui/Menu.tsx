import { Check, ChevronDown } from 'lucide-react'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useDismiss } from '../../hooks/useDismiss'
import { cn } from '../../lib/cn'
import { TOOLBAR_BUTTON, TOOL_BUTTON } from './buttonVariants'

export interface MenuItem {
  key: string
  label: string
  icon?: ReactNode
  selected: boolean
  onSelect: () => void
}

/** A button that opens a short list of choices. */
export function Menu({ label, ariaLabel, items, groups, buttonClassName, tall = false }: { tall?: boolean; label: ReactNode; ariaLabel: string; items?: MenuItem[]; groups?: { title: string; items: MenuItem[] }[]; buttonClassName?: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(root, open, close)
  const sections = groups ?? [{ title: '', items: items ?? [] }]

  return (
    <div ref={root} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={ariaLabel} onClick={() => setOpen((o) => !o)} className={cn(tall ? TOOLBAR_BUTTON : TOOL_BUTTON, buttonClassName)}>
        {label}
        <ChevronDown className={cn('!size-3.5 text-muted transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div role="menu" aria-label={ariaLabel} className="ql-pop-in absolute left-0 top-full z-20 mt-1.5 min-w-56 rounded-xl border border-line bg-raised p-1.5 shadow-[var(--ql-shadow)]">
          {sections.map((section) => (
            <div key={section.title} className="py-0.5">
              {section.title && <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-faint">{section.title}</p>}
              {section.items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={item.selected}
                  onClick={() => {
                    item.onSelect()
                    close()
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-fg hover:bg-hover [&_svg]:size-4"
                >
                  {item.icon}
                  <span className="flex-1 whitespace-nowrap">{item.label}</span>
                  {item.selected && <Check className="text-accent" />}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
