import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface TooltipProps {
  label: ReactNode
  children: ReactNode
  side?: 'top' | 'bottom'
  align?: 'center' | 'end'
}

/**
 * A lightweight hover/focus tooltip. The trigger must carry its own
 * accessible name (aria-label); the tooltip is visual reinforcement only.
 */
export function Tooltip({ label, children, side = 'bottom', align = 'center' }: TooltipProps) {
  return (
    <span className="group/tooltip relative inline-flex">
      {children}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute z-50 whitespace-nowrap rounded-md border border-line-strong bg-raised px-2 py-1 text-xs text-fg opacity-0 shadow-[0_4px_16px_rgb(0_0_0/0.25)] transition-opacity delay-0 duration-100',
          'group-hover/tooltip:opacity-100 group-hover/tooltip:delay-300 group-has-[:focus-visible]/tooltip:opacity-100',
          side === 'bottom' ? 'top-full mt-1.5' : 'bottom-full mb-1.5',
          align === 'center' ? 'left-1/2 -translate-x-1/2' : 'right-0',
        )}
      >
        {label}
      </span>
    </span>
  )
}
