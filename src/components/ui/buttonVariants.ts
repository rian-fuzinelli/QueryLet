export type ButtonVariant = 'primary' | 'default' | 'invisible'

/** One solid ink primary, bordered paper buttons, and a quiet invisible style. */
export const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'border border-ink bg-ink text-ink-text font-medium shadow-[0_1px_2px_rgb(0_0_0/0.12)] hover:bg-ink-hover hover:shadow-[0_0_0_3px_var(--ql-accent-soft),0_8px_20px_-8px_var(--ql-accent)] active:translate-y-px disabled:translate-y-0 disabled:border-line disabled:bg-btn disabled:text-faint disabled:shadow-none',
  default:
    'border border-line bg-btn text-fg font-medium shadow-[0_1px_1px_rgb(0_0_0/0.03)] hover:bg-btn-hover hover:border-line-strong active:translate-y-px disabled:translate-y-0 disabled:text-faint disabled:hover:bg-btn disabled:hover:border-line',
  invisible: 'text-muted font-medium hover:bg-btn-hover hover:text-fg disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-muted',
}

/** The bordered, icon-and-label buttons of the toolbars. */
export const TOOL_BUTTON = `inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm [&_svg]:size-4 ${BUTTON_VARIANTS.default}`

/** Toolbar buttons of the formatter page: a little taller than the project page's. */
export const TOOLBAR_BUTTON = `inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm [&_svg]:size-4 ${BUTTON_VARIANTS.default}`
