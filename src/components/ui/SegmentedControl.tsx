import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '../../lib/cn'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  /** Longer accessible name when the visible label is abbreviated. */
  title?: string
}

interface SegmentedControlProps<T extends string> {
  label: string
  options: ReadonlyArray<SegmentOption<T>>
  value: T
  onChange: (value: T) => void
  className?: string
  /** Show the group label visually (otherwise it is screen-reader only). */
  showLabel?: boolean
}

/** A radio group styled as a compact segmented control. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
  showLabel = false,
}: SegmentedControlProps<T>) {
  const id = useId()
  const index = options.findIndex((o) => o.value === value)
  const groupRef = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null)

  // The selected-state "thumb" slides between options instead of jumping.
  useLayoutEffect(() => {
    const group = groupRef.current
    if (!group) return
    const measure = () => {
      const selected = group.querySelector<HTMLButtonElement>('[aria-checked="true"]')
      if (selected) setThumb({ left: selected.offsetLeft, width: selected.offsetWidth })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(group)
    return () => observer.disconnect()
  }, [value])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (delta === 0) return
    event.preventDefault()
    const next = options[(index + delta + options.length) % options.length]
    onChange(next.value)
    const target = event.currentTarget.querySelector<HTMLButtonElement>(`[data-value="${CSS.escape(next.value)}"]`)
    target?.focus()
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span id={id} className={showLabel ? 'text-xs text-muted' : 'sr-only'}>
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={id}
        ref={groupRef}
        onKeyDown={onKeyDown}
        className="relative inline-flex h-7 items-center rounded-md border border-line bg-btn p-0.5"
      >
        {thumb && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0.5 rounded-[4px] bg-bg shadow-[0_0_0_1px_var(--ql-border-strong),0_1px_2px_rgb(0_0_0/0.2)] transition-[left,width] duration-200 ease-[var(--ease-out)]"
            style={{ left: thumb.left, width: thumb.width }}
          />
        )}
        {options.map((option) => {
          const selected = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={option.title}
              data-value={option.value}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(option.value)}
              className={cn(
                'relative h-full rounded-[4px] px-2 text-xs font-medium transition-colors duration-150',
                selected ? 'text-fg' : 'text-muted hover:text-fg',
                // Before the thumb is measured (first paint), mark the selection directly.
                selected && !thumb && 'bg-bg shadow-[0_0_0_1px_var(--ql-border-strong)]',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
