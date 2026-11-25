import { ArrowRight, Code2, Keyboard, Layers, Moon, ShieldCheck, SlidersHorizontal, Star, Sun, Undo2 } from 'lucide-react'
import { Footer } from '../components/layout/Footer'
import { GitHubMark, LogoMark } from '../components/layout/Logo'
import { IconButton } from '../components/ui/Button'
import { BUTTON_VARIANTS } from '../components/ui/buttonVariants'
import { Kbd } from '../components/ui/Kbd'
import { Label } from '../components/ui/Label'
import { APP_PATH, ISSUES_URL, REPOSITORY_NAME, REPOSITORY_OWNER, REPOSITORY_URL, VERSION } from '../config'
import { useTheme } from '../hooks/useTheme'
import { cn } from '../lib/cn'
import { MOD_KEY } from '../lib/platform'
import { HeroDemo } from './HeroDemo'


const FEATURES = [
  {
    title: 'Dialect-aware',
    icon: Layers,
    body: 'Separate rules for SQL Server and PostgreSQL. T-SQL GO batches stay on their own lines; casts, JSON operators and dollar quotes survive in PostgreSQL.',
  },
  {
    title: 'Checked after every run',
    icon: ShieldCheck,
    body: 'Querylet compares input and output. If anything changed besides whitespace and keyword case, you get a warning instead of silent damage.',
  },
  {
    title: 'Never loses your input',
    icon: Undo2,
    body: 'Errors point to the line and leave your SQL alone. Clear asks twice, and restore brings back what you had before.',
  },
  {
    title: 'A real editor',
    icon: Code2,
    body: 'CodeMirror 6 with line numbers, highlighting and undo. Formatting runs in a Web Worker, so long scripts don’t freeze the page.',
  },
  {
    title: 'Your preferences',
    icon: SlidersHorizontal,
    body: 'UPPER or lower keywords, 2 spaces, 4 spaces or tabs, AND/OR placement, blank lines between statements. Remembered in this browser.',
  },
  {
    title: 'Keyboard first',
    icon: Keyboard,
    body: 'Format, copy and clear without leaving the keyboard. Copy and download as .sql are one click away.',
  },
]

const navLink = 'rounded-md px-2 py-1 text-sm text-muted transition-colors hover:bg-btn-hover hover:text-fg'

export function Landing() {
  const { theme, toggle } = useTheme()

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-30 border-b border-line bg-panel/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <a href="./" className="group flex items-center gap-2" aria-label="Querylet home">
            <LogoMark className="size-6 text-fg" />
            <span className="font-mono text-[15px] font-semibold tracking-tight">querylet</span>
          </a>
          <Label className="hidden sm:inline-flex">v{VERSION}</Label>
          <nav aria-label="Sections" className="ml-4 hidden items-center gap-1 md:flex">
            <a className={navLink} href="#features">Features</a>
            <a className={navLink} href="#dialects">Dialects</a>
            <a className={navLink} href="#run-it-yourself">Run it yourself</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <a
              href={REPOSITORY_URL}
              target="_blank"
              rel="noreferrer"
              className={cn('hidden h-8 items-center gap-1.5 rounded-md px-3 text-sm sm:inline-flex', BUTTON_VARIANTS.default)}
            >
              <Star className="size-3.5 text-muted" aria-hidden="true" />
              Star
            </a>
            <IconButton
              variant="default"
              className="size-8"
              label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              icon={theme === 'dark' ? <Sun /> : <Moon />}
              onClick={toggle}
              tooltipAlign="end"
            />
            <a href={APP_PATH} className={cn('inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm', BUTTON_VARIANTS.primary)}>
              Open formatter
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero: the product in one glance, before and after. */}
        <section className="relative">
          <div aria-hidden="true" className="ql-indent-guides pointer-events-none absolute inset-0 -z-0" />
          <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-14 sm:pt-20">
          <p className="mb-5 font-mono text-sm text-muted">
            <a href={`https://github.com/${REPOSITORY_OWNER}`} className="hover:text-accent hover:underline" target="_blank" rel="noreferrer">
              {REPOSITORY_OWNER}
            </a>
            <span className="text-faint"> / </span>
            <a href={REPOSITORY_URL} className="text-fg hover:text-accent hover:underline" target="_blank" rel="noreferrer">
              {REPOSITORY_NAME}
            </a>
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold leading-[1.1] tracking-tight text-fg sm:text-6xl">
            Make SQL readable.
            <span aria-hidden="true" className="ql-caret ml-1 inline-block h-[0.85em] w-[0.08em] translate-y-[0.08em] rounded-sm bg-accent" />
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            A small, open-source formatter for SQL Server and PostgreSQL. Paste a query, press{' '}
            <span className="inline-flex translate-y-[-1px] gap-0.5 align-middle">
              <Kbd>{MOD_KEY}</Kbd>
              <Kbd>↵</Kbd>
            </span>
            , copy the result. It runs entirely in your browser: no account, nothing uploaded.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href={APP_PATH} className={cn('inline-flex h-10 items-center gap-2 rounded-md px-4 text-[15px]', BUTTON_VARIANTS.primary)}>
              Open the formatter
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
            <a
              href={REPOSITORY_URL}
              target="_blank"
              rel="noreferrer"
              className={cn('inline-flex h-10 items-center gap-2 rounded-md px-4 text-[15px]', BUTTON_VARIANTS.default)}
            >
              <GitHubMark className="size-4" />
              View source
            </a>
            <span className="text-sm text-muted">Free and MIT licensed.</span>
          </div>

          <div className="mt-14">
            <HeroDemo />
          </div>
          </div>
        </section>

        <section id="features" className="border-t border-line bg-panel/50">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight">What it does, and nothing else</h2>
            <p className="mt-2 max-w-2xl text-muted">
              Querylet formats SQL. It doesn’t run queries, validate them against a database, or ask you to sign up.
            </p>
            <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="group/feature border-l-2 border-line pl-4 transition-colors duration-200 hover:border-accent">
                  <dt className="flex items-center gap-2 font-semibold text-fg">
                    <feature.icon className="size-4 text-accent transition-transform duration-300 ease-[var(--ease-spring)] group-hover/feature:scale-110" aria-hidden="true" />
                    {feature.title}
                  </dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-muted">{feature.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="dialects" className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Two dialects, done carefully</h2>
              <p className="mt-2 text-muted">
                Querylet supports the two databases it can format well. Where the underlying formatter has rough edges, the{' '}
                <a className="text-accent hover:underline" href={`${REPOSITORY_URL}#known-limitations`} target="_blank" rel="noreferrer">
                  README lists them
                </a>{' '}
                instead of hiding them.
              </p>
            </div>
            <div className="overflow-hidden rounded-md border border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-panel text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">Dialect</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Handles</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <tr>
                    <th scope="row" className="px-4 py-3 align-top font-semibold whitespace-nowrap">SQL Server</th>
                    <td className="px-4 py-3 text-muted">
                      <code className="font-mono text-[13px] text-fg">[brackets]</code>, <code className="font-mono text-[13px] text-fg">@variables</code>,{' '}
                      <code className="font-mono text-[13px] text-fg">N'…'</code> strings, TOP, APPLY, MERGE and <code className="font-mono text-[13px] text-fg">GO</code> batches
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-3 align-top font-semibold whitespace-nowrap">PostgreSQL</th>
                    <td className="px-4 py-3 text-muted">
                      <code className="font-mono text-[13px] text-fg">::</code> casts, JSON operators, <code className="font-mono text-[13px] text-fg">$1</code> parameters,
                      dollar-quoted strings, ON CONFLICT and RETURNING
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="run-it-yourself" className="border-t border-line bg-panel/50">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Run it yourself</h2>
              <p className="mt-2 text-muted">
                It’s a static site with no backend. Clone it, run it locally, or host the build anywhere. Issues and pull requests are welcome.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={`${REPOSITORY_URL}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noreferrer" className={cn('inline-flex h-8 items-center rounded-md px-3 text-sm', BUTTON_VARIANTS.default)}>
                  Contributing guide
                </a>
                <a href={ISSUES_URL} target="_blank" rel="noreferrer" className={cn('inline-flex h-8 items-center rounded-md px-3 text-sm', BUTTON_VARIANTS.default)}>
                  Open an issue
                </a>
              </div>
            </div>
            <figure className="overflow-hidden rounded-md border border-line bg-bg">
              <figcaption className="border-b border-line bg-panel px-3 py-2 font-mono text-xs text-muted">terminal</figcaption>
              <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-[1.8] text-fg">
                <code>
                  <span className="select-none text-faint">$ </span>git clone {REPOSITORY_URL}.git{'\n'}
                  <span className="select-none text-faint">$ </span>cd {REPOSITORY_NAME}{'\n'}
                  <span className="select-none text-faint">$ </span>npm install{'\n'}
                  <span className="select-none text-faint">$ </span>npm run dev
                </code>
              </pre>
            </figure>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 py-16 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Got a messy query?</h2>
              <p className="mt-1 text-muted">It takes about five seconds to find out what it actually does.</p>
            </div>
            <a href={APP_PATH} className={cn('inline-flex h-10 items-center gap-2 rounded-md px-4 text-[15px]', BUTTON_VARIANTS.primary)}>
              Open the formatter
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>

      <div className="border-t border-line">
        <div className="mx-auto max-w-6xl">
          <Footer />
        </div>
      </div>
    </div>
  )
}
