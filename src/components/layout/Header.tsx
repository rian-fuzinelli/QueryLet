import { Moon, Sun } from 'lucide-react'
import { REPOSITORY_URL } from '../../config'
import type { Theme } from '../../hooks/useTheme'
import { IconButton } from '../ui/Button'
import { Tooltip } from '../ui/Tooltip'
import { GitHubMark, LogoMark } from './Logo'

interface HeaderProps {
  theme: Theme
  onToggleTheme: () => void
}

export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-3 border-b border-line px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <LogoMark className="size-[18px] text-fg" />
        <h1 className="text-[15px] font-semibold tracking-[-0.015em] text-fg">querylet</h1>
        <p className="ml-2 hidden truncate border-l border-line pl-3 text-[13px] text-muted sm:block">
          Make SQL readable.
          <span className="hidden text-faint md:inline"> Formatting runs in your browser; nothing is sent anywhere.</span>
        </p>
      </div>
      <div className="ml-auto flex items-center gap-1">
        <Tooltip label="Source on GitHub" align="end">
          <a
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="Querylet on GitHub"
            className="inline-flex size-7 items-center justify-center rounded-md text-muted transition-colors duration-100 hover:bg-hover hover:text-fg"
          >
            <GitHubMark className="size-[15px]" />
          </a>
        </Tooltip>
        <IconButton
          label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          icon={theme === 'dark' ? <Sun /> : <Moon />}
          onClick={onToggleTheme}
          tooltipAlign="end"
        />
      </div>
    </header>
  )
}
