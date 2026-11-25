import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { BUTTON_VARIANTS, type ButtonVariant as Variant } from './buttonVariants'
import { Tooltip } from './Tooltip'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md'
}

export function Button({ variant = 'default', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-md transition-[background-color,border-color,box-shadow,transform,color] duration-150',
        size === 'md' ? 'h-8 px-3 text-sm' : 'h-7 px-2.5 text-xs',
        BUTTON_VARIANTS[variant],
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
  variant?: 'default' | 'invisible'
  tooltipAlign?: 'center' | 'end'
  tooltipSide?: 'top' | 'bottom'
}

export function IconButton({
  label,
  hint,
  icon,
  variant = 'invisible',
  className,
  tooltipAlign,
  tooltipSide,
  type = 'button',
  ...props
}: IconButtonProps) {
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
          'inline-flex size-7 shrink-0 items-center justify-center rounded-md transition-colors duration-100 [&_svg]:size-4',
          BUTTON_VARIANTS[variant],
          className,
        )}
        {...props}
      >
        {icon}
      </button>
    </Tooltip>
  )
}
