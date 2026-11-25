import { ArrowRight, Code2, Layers, Moon, Play, ShieldCheck, Sun, Zap } from 'lucide-react'
import { Footer } from '../components/layout/Footer'
import { GitHubMark, Wordmark } from '../components/layout/Logo'
import { BUTTON_VARIANTS } from '../components/ui/buttonVariants'
import { APP_PATH, ISSUES_URL, REPOSITORY_NAME, REPOSITORY_URL } from '../config'
import { useTheme } from '../hooks/useTheme'
import { cn } from '../lib/cn'
import { highlightSql } from './highlight'
import { Playground } from './Playground'
import { HERO_SQL } from './sample'

const FEATURES = [
  { title: 'Fast & Lightweight', icon: Zap, body: 'Works instantly in your browser.' },
  { title: 'Privacy Friendly', icon: ShieldCheck, body: 'Your data stays on your device.' },
  { title: 'Supports SQL Server and PostgreSQL', icon: Layers, body: 'Dialect-aware rules for each.' },
  { title: 'Open Source', icon: Code2, body: 'Contribute and make it better.' },
]

const navLink = 'rounded-lg px-3 py-2 text-[15px] font-medium text-fg transition-colors hover:bg-btn-hover'
const frame = 'mx-auto max-w-[80rem] border-x border-line-muted'

export function Landing() {
  const { theme, toggle } = useTheme()

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-30 border-b border-line-muted bg-bg/85 backdrop-blur-md">
        <div className={cn(frame, 'flex h-[76px] items-center gap-2 px-5 sm:px-10')}>
          <a href="./" className="group rounded-lg" aria-label="QueryLet home">
            <Wordmark />
          </a>
          <nav aria-label="Sections" className="ml-auto hidden items-center gap-3 md:flex">
            <a className={navLink} href="#features">Features</a>
            <a className={navLink} href="#about">About</a>
            <a className={cn(navLink, 'inline-flex items-center gap-2')} href={REPOSITORY_URL} target="_blank" rel="noreferrer">
              <GitHubMark className="size-[18px]" />
              GitHub
            </a>
          </nav>
          <button
            type="button"
            onClick={toggle}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="ml-auto grid size-10 place-items-center rounded-lg text-muted transition-colors hover:bg-btn-hover hover:text-fg md:ml-1 [&_svg]:size-[18px]"
          >
            {theme === 'dark' ? <Sun /> : <Moon />}
          </button>
          <a
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            className={cn('ml-2 hidden h-10 items-center gap-2 rounded-lg px-3.5 text-[15px] sm:inline-flex', BUTTON_VARIANTS.primary)}
          >
            View on GitHub
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>
        </div>
      </header>

      <main>
        <div className={cn(frame, 'px-5 sm:px-10')}>
          {/* Hero */}
          <section className="grid items-center gap-10 pb-10 [&>*]:min-w-0 pt-12 sm:pt-14 lg:grid-cols-[1.1fr_1fr] lg:gap-6">
            <div className="ql-rise">
              <p className="flex items-center gap-4 font-mono text-[17px] text-accent">
                <span className="shrink-0">&lt; open source /&gt;</span>
                <span aria-hidden="true" className="h-px max-w-[26rem] flex-1 bg-accent/35" />
              </p>
              <h1 className="mt-5 text-[clamp(3.25rem,8.4vw,6.5rem)] font-extrabold leading-[0.93] tracking-[-0.05em] text-fg">
                Make SQL
                <br />
                readable.
              </h1>
              <p className="mt-8 max-w-[34rem] text-[clamp(1.125rem,1.7vw,1.375rem)] leading-snug text-muted">
                A lightweight, open-source SQL formatter for developers. Format, organize and work with your queries with ease.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href={APP_PATH} className={cn('group/cta inline-flex h-12 items-center gap-2.5 rounded-xl px-5 text-base', BUTTON_VARIANTS.primary)}>
                  <Play className="size-4" aria-hidden="true" />
                  Try it now
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover/cta:translate-x-0.5" aria-hidden="true" />
                </a>
                <a
                  href={REPOSITORY_URL}
                  target="_blank"
                  rel="noreferrer"
                  className={cn('inline-flex h-12 items-center gap-2.5 rounded-xl px-5 text-base', BUTTON_VARIANTS.default)}
                >
                  <GitHubMark className="size-5" />
                  View on GitHub
                </a>
              </div>
              <p className="mt-5 text-[15px] text-muted">MIT Licensed. Free and open for everyone.</p>
            </div>

            <HeroArt />
          </section>

          <section aria-label="Try it here" className="ql-rise pb-12 [animation-delay:250ms]">
            <Playground theme={theme} onToggleTheme={toggle} />
          </section>

          <section id="features" aria-label="Features" className="scroll-mt-24 pb-16">
            <ul className="grid gap-y-8 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-line">
              {FEATURES.map((feature) => (
                <li key={feature.title} className="group/feature flex gap-4 lg:px-8 lg:first:pl-2 lg:last:pr-0">
                  <feature.icon
                    className="mt-0.5 size-7 shrink-0 stroke-[1.5] text-fg transition-[color,transform] duration-300 ease-[var(--ease-spring)] group-hover/feature:-rotate-6 group-hover/feature:scale-110 group-hover/feature:text-accent"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-[17px] font-medium leading-snug text-fg">{feature.title}</h2>
                    <p className="mt-1.5 text-[15px] text-muted">{feature.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <About />
      </main>

      <div className="border-t border-line-muted">
        <div className={frame}>
          <Footer />
        </div>
      </div>
    </div>
  )
}

/** The messy query on a tilted card, a spark, and a line that wraps around it. */
function HeroArt() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[36rem] py-6 lg:py-10">
      <svg viewBox="0 0 600 440" className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none">
        <path
          className="ql-draw"
          style={{ ['--ql-dash' as string]: 1300 }}
          d="M250 62C390 8 560 -8 592 58C620 118 560 180 470 240C360 312 190 380 -20 440"
          stroke="var(--ql-accent)"
          strokeOpacity="0.75"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <svg viewBox="0 0 40 40" className="ql-twinkle absolute -top-2 left-[-1.5rem] size-12 text-accent sm:left-[-3rem] lg:-top-8" fill="none">
        <path d="M20 2c1.2 10 6.8 15.8 18 18-11.2 2.2-16.8 8-18 18-1.2-10-6.8-15.8-18-18 11.2-2.2 16.8-8 18-18Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      <div className="ql-card-in relative rotate-[4deg] rounded-xl border border-line bg-panel px-6 py-6 shadow-[0_24px_60px_-30px_rgb(40_32_80/0.45)] sm:px-8 sm:py-8">
        <pre className="overflow-hidden whitespace-pre font-mono text-[12.5px] leading-[1.75] text-fg/90 sm:text-[15px]">{highlightSql(HERO_SQL)}</pre>
      </div>
    </div>
  )
}

function About() {
  return (
    <section id="about" className="scroll-mt-20 border-t border-line-muted bg-panel/60">
      <div className="mx-auto grid max-w-[80rem] gap-12 border-x border-line-muted px-5 py-16 sm:px-10 lg:grid-cols-2 [&>*]:min-w-0">
        <div>
          <p className="font-mono text-sm text-accent">&lt; about /&gt;</p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-fg">Two dialects, done carefully</h2>
          <p className="mt-3 max-w-xl text-muted">
            QueryLet formats SQL and nothing else. It doesn’t run queries or ask you to sign up, and after every run it checks that only whitespace and
            keyword case changed. Where the underlying formatter has rough edges, the{' '}
            <a className="text-accent hover:underline" href={`${REPOSITORY_URL}#known-limitations`} target="_blank" rel="noreferrer">
              README lists them
            </a>
            .
          </p>
          <div className="mt-8 overflow-hidden rounded-xl border border-line bg-raised">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-line">
                <tr>
                  <th scope="row" className="px-4 py-3.5 align-top font-semibold whitespace-nowrap">SQL Server</th>
                  <td className="px-4 py-3.5 text-muted">
                    <code className="font-mono text-[13px] text-fg">[brackets]</code>, <code className="font-mono text-[13px] text-fg">@variables</code>,{' '}
                    <code className="font-mono text-[13px] text-fg">N'…'</code> strings, TOP, APPLY, MERGE and <code className="font-mono text-[13px] text-fg">GO</code> batches
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-3.5 align-top font-semibold whitespace-nowrap">PostgreSQL</th>
                  <td className="px-4 py-3.5 text-muted">
                    <code className="font-mono text-[13px] text-fg">::</code> casts, JSON operators, <code className="font-mono text-[13px] text-fg">$1</code> parameters,
                    dollar-quoted strings, ON CONFLICT and RETURNING
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 className="text-3xl font-bold tracking-[-0.03em] text-fg lg:mt-8">Run it yourself</h2>
          <p className="mt-3 max-w-xl text-muted">A static site with no backend. Clone it, run it locally, or host the build anywhere. Issues and pull requests are welcome.</p>
          <figure className="ql-code mt-8 overflow-hidden rounded-xl">
            <figcaption className="border-b border-line px-4 py-2.5 font-mono text-xs text-muted">terminal</figcaption>
            <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-[1.9] text-fg">
              <code>
                <span className="select-none text-faint">$ </span>git clone {REPOSITORY_URL}.git{'\n'}
                <span className="select-none text-faint">$ </span>cd {REPOSITORY_NAME}{'\n'}
                <span className="select-none text-faint">$ </span>npm install{'\n'}
                <span className="select-none text-faint">$ </span>npm run dev
              </code>
            </pre>
          </figure>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={`${REPOSITORY_URL}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noreferrer" className={cn('inline-flex h-10 items-center rounded-lg px-4 text-sm', BUTTON_VARIANTS.default)}>
              Contributing guide
            </a>
            <a href={ISSUES_URL} target="_blank" rel="noreferrer" className={cn('inline-flex h-10 items-center rounded-lg px-4 text-sm', BUTTON_VARIANTS.default)}>
              Open an issue
            </a>
            <a href={APP_PATH} className={cn('inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm', BUTTON_VARIANTS.primary)}>
              Open the formatter
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
