import { Moon, Sun } from 'lucide-react'
import { HOME_PATH, REPOSITORY_URL, VERSION } from '../../config'
import type { Theme } from '../../hooks/useTheme'
import { BUTTON_VARIANTS } from '../ui/buttonVariants'
import { Label } from '../ui/Label'
import { AccountMenu } from './AccountMenu'
import { GitHubMark, Wordmark } from './Logo'

interface HeaderProps {
  theme: Theme
  onToggleTheme: () => void
}

/** The window bar: brand, what this is, and the two global switches. */
export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-raised px-4 sm:px-5">
      <a href={HOME_PATH} aria-label="QueryLet project page" className="group shrink-0 rounded-lg">
        <Wordmark />
      </a>
      <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
      <h1 className="hidden truncate text-sm text-muted sm:block">SQL Formatter &amp; Playground</h1>
      <Label className="hidden h-6 bg-btn px-2.5 font-mono text-xs md:inline-flex">v{VERSION}</Label>

      <div className="ml-auto flex items-center gap-2">
        <AccountMenu />
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="Source on GitHub"
          className="grid size-10 place-items-center rounded-xl text-fg transition-colors hover:bg-btn-hover"
        >
          <GitHubMark className="size-[18px]" />
        </a>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className={`grid size-10 place-items-center rounded-xl [&_svg]:size-[18px] ${BUTTON_VARIANTS.default}`}
        >
          {theme === 'dark' ? <Moon /> : <Sun />}
        </button>
      </div>
    </header>
  )
}
