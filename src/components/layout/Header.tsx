import { Moon, Sun } from 'lucide-react'
import { HOME_PATH, REPOSITORY_URL, VERSION } from '../../config'
import type { Theme } from '../../hooks/useTheme'
import { BUTTON_VARIANTS } from '../ui/buttonVariants'
import { Label } from '../ui/Label'
import { GitHubMark, Wordmark } from './Logo'

interface HeaderProps {
  theme: Theme
  onToggleTheme: () => void
}

/** The window bar: brand, what this is, and the two global switches. */
export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-raised px-3 sm:px-4">
      <a href={HOME_PATH} aria-label="QueryLet project page" className="group shrink-0 rounded-lg">
        <Wordmark size="sm" />
      </a>
      <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
      <h1 className="hidden truncate text-sm text-muted sm:block">SQL Formatter &amp; Playground</h1>
      <Label className="hidden md:inline-flex">v{VERSION}</Label>

      <div className="ml-auto flex items-center gap-2">
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="Source on GitHub"
          className="grid size-9 place-items-center rounded-lg text-fg transition-colors hover:bg-btn-hover"
        >
          <GitHubMark className="size-[18px]" />
        </a>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className={`grid h-9 w-12 place-items-center rounded-lg [&_svg]:size-4 ${BUTTON_VARIANTS.default}`}
        >
          {theme === 'dark' ? <Moon /> : <Sun />}
        </button>
      </div>
    </header>
  )
}
