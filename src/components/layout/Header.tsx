import { Moon, Star, Sun } from 'lucide-react'
import { HOME_PATH, REPOSITORY_NAME, REPOSITORY_OWNER, REPOSITORY_URL, VERSION } from '../../config'
import type { Theme } from '../../hooks/useTheme'
import { IconButton } from '../ui/Button'
import { BUTTON_VARIANTS } from '../ui/buttonVariants'
import { Label } from '../ui/Label'
import { LogoMark } from './Logo'

interface HeaderProps {
  theme: Theme
  onToggleTheme: () => void
}

/** Reads like the top of a repository page: owner / name, version, star. */
export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-panel px-3 sm:px-4">
      <a href={HOME_PATH} aria-label="Querylet project page" className="group shrink-0 rounded-md">
        <LogoMark className="size-6 text-fg" />
      </a>
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="flex min-w-0 items-baseline gap-1 text-base">
          <a
            href={`https://github.com/${REPOSITORY_OWNER}`}
            target="_blank"
            rel="noreferrer"
            className="hidden truncate text-muted hover:text-fg hover:underline sm:inline"
          >
            {REPOSITORY_OWNER}
          </a>
          <span className="hidden text-faint sm:inline" aria-hidden="true">
            /
          </span>
          <a href={HOME_PATH} className="font-mono text-[15px] font-semibold tracking-tight text-fg hover:underline">
            {REPOSITORY_NAME}
          </a>
        </h1>
        <Label>v{VERSION}</Label>
      </div>
      <p className="hidden min-w-0 truncate text-sm text-muted lg:block">
        Make SQL readable. Formats T-SQL and PostgreSQL right in your browser.
      </p>

      <div className="ml-auto flex items-center gap-2">
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          className={`hidden h-7 items-center gap-1.5 rounded-md px-2.5 text-xs sm:inline-flex ${BUTTON_VARIANTS.default}`}
        >
          <Star className="size-3.5 text-muted" aria-hidden="true" />
          Star on GitHub
        </a>
        <IconButton
          variant="default"
          label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          icon={theme === 'dark' ? <Sun /> : <Moon />}
          onClick={onToggleTheme}
          tooltipAlign="end"
        />
      </div>
    </header>
  )
}
