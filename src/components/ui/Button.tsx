import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { Tooltip } from './Tooltip'

type Variant = 'primary' | 'ghost' | 'outline'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md'
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent text-accent-ink hover:bg-accent-hover font-semibold disabled:bg-raised disabled:text-faint disabled:shadow-[inset_0_0_0_1px_var(--ql-border)]',
  ghost: 'text-muted hover:bg-hover hover:text-fg disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted',
  outline:
    'border border-line text-fg hover:bg-hover hover:border-line-strong disabled:opacity-40 disabled:hover:bg-transparent',
}

export function Button({ variant = 'ghost', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center gap-1.5 rounded-md text-[13px] font-medium transition-colors duration-100',
        size === 'md' ? 'h-8 px-3' : 'h-7 px-2',
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  )
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  label: string
  /** Optional shortcut shown in the tooltip. */
  hint?: string
  icon: ReactNode
  tooltipAlign?: 'center' | 'end'
  tooltipSide?: 'top' | 'bottom'
}

export function IconButton({ label, hint, icon, className, tooltipAlign, tooltipSide, type = 'button', ...props }: IconButtonProps) {
  return (
    <Tooltip
      align={tooltipAlign}
      side={tooltipSide}
      label={
        <>
          {label}
          {hint && <span className="ml-2 text-faint">{hint}</span>}
        </>
      }
    >
      <button
        type={type}
        aria-label={label}
        className={cn(
          'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-100 hover:bg-hover hover:text-fg disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted [&_svg]:size-[15px]',
          className,
        )}
        {...props}
      >
        {icon}
      </button>
    </Tooltip>
  )
}
