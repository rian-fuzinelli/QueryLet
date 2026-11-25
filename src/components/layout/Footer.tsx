import { Lock } from 'lucide-react'
import { ISSUES_URL, LICENSE_URL, REPOSITORY_OWNER, REPOSITORY_URL } from '../../config'
import { GitHubMark } from './Logo'

const linkClass = 'hover:text-accent hover:underline'

/** A quiet, GitHub-style footer: where the code lives and who made it. */
export function Footer() {
  return (
    <footer className="flex h-9 shrink-0 items-center gap-4 overflow-hidden px-3 text-xs text-muted sm:px-4">
      <span className="flex shrink-0 items-center gap-1.5">
        <Lock className="size-3" aria-hidden="true" />
        Runs locally. Your SQL never leaves this tab.
      </span>
      <nav aria-label="Project links" className="ml-auto hidden items-center gap-4 md:flex">
        <a className={`inline-flex items-center gap-1 ${linkClass}`} href={REPOSITORY_URL} target="_blank" rel="noreferrer">
          <GitHubMark className="size-3" />
          Source
        </a>
        <a className={linkClass} href={ISSUES_URL} target="_blank" rel="noreferrer">
          Report an issue
        </a>
        <a className={linkClass} href={LICENSE_URL} target="_blank" rel="noreferrer">
          MIT License
        </a>
        <span>
          Made by{' '}
          <a className={linkClass} href={`https://github.com/${REPOSITORY_OWNER}`} target="_blank" rel="noreferrer">
            @{REPOSITORY_OWNER}
          </a>
        </span>
      </nav>
    </footer>
  )
}
