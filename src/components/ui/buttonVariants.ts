export type ButtonVariant = 'primary' | 'default' | 'invisible'

/** Buttons follow GitHub's conventions: bordered default, quiet invisible, one primary. */
export const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'border border-black/15 bg-accent text-accent-ink font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-accent-hover hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_0_0_3px_var(--ql-accent-soft),0_6px_20px_-6px_var(--ql-accent)] active:translate-y-px disabled:translate-y-0 disabled:border-line disabled:bg-btn disabled:text-faint disabled:shadow-none',
  default:
    'border border-line bg-btn text-fg font-medium hover:bg-btn-hover hover:border-line-strong active:translate-y-px disabled:translate-y-0 disabled:text-faint disabled:hover:bg-btn disabled:hover:border-line',
  invisible: 'text-muted font-medium hover:bg-btn-hover hover:text-fg disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-muted',
}
