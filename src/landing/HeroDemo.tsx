import { CircleCheck, LoaderCircle, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Kbd } from '../components/ui/Kbd'
import { cn } from '../lib/cn'
import { MOD_KEY } from '../lib/platform'
import { CodeSample } from './CodeSample'
import { SAMPLE_AFTER, SAMPLE_BEFORE } from './sample'

type Phase = 'idle' | 'pressing' | 'formatting' | 'done'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The page's one orchestrated moment: the keys get pressed and the messy query
 * on the left lands, line by line, as the formatted query on the right.
 */
export function HeroDemo() {
  const [phase, setPhase] = useState<Phase>(() => (prefersReducedMotion() ? 'done' : 'idle'))
  const [run, setRun] = useState(0)
  const timers = useRef<number[]>([])

  /** Schedules the sequence; the phase must already be 'idle'. */
  const schedule = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current = [
      window.setTimeout(() => setPhase('pressing'), 700),
      window.setTimeout(() => setPhase('formatting'), 1150),
      window.setTimeout(() => {
        setPhase('done')
        setRun((r) => r + 1)
      }, 1650),
    ]
  }, [])

  const play = useCallback(() => {
    if (prefersReducedMotion()) {
      setRun((r) => r + 1)
      return
    }
    setPhase('idle')
    schedule()
  }, [schedule])

  useEffect(() => {
    if (!prefersReducedMotion()) schedule()
    return () => timers.current.forEach(clearTimeout)
  }, [schedule])

  const done = phase === 'done'

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_auto_minmax(0,6fr)]">
      <CodeSample
        filename="query.sql"
        code={SAMPLE_BEFORE}
        wrap
        className={cn('transition-opacity duration-500', done && 'lg:opacity-70')}
      />

      {/* The keystroke that connects the two panes. */}
      <div className="flex items-center justify-center gap-1 lg:mt-24 lg:flex-col lg:gap-2" aria-hidden="true">
        <span className="flex gap-1">
          <Kbd className={cn('h-7 min-w-7 px-1.5 text-xs', phase === 'pressing' && 'ql-keypress')}>{MOD_KEY}</Kbd>
          <Kbd className={cn('h-7 min-w-7 px-1.5 text-xs', phase === 'pressing' && 'ql-keypress')}>↵</Kbd>
        </span>
        <svg viewBox="0 0 40 12" className="h-3 w-10 rotate-90 text-faint lg:rotate-0" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path
            d="M1 6h36m-5-4.5L37 6l-5 4.5"
            className={cn('transition-colors duration-300', (phase === 'formatting' || done) && 'text-accent')}
            stroke="currentColor"
          />
        </svg>
      </div>

      <div className="relative">
        <CodeSample
          filename="formatted.sql"
          code={SAMPLE_AFTER}
          animate
          runKey={run}
          className={cn('transition-[border-color,box-shadow] duration-500', done && 'border-line-strong shadow-[0_18px_50px_-28px_var(--ql-accent)]')}
          badge={
            <span className="inline-flex items-center gap-2 text-xs text-muted">
              {done ? (
                <>
                  <span key={`ok-${run}`} className="ql-pop inline-flex items-center gap-1">
                    <CircleCheck className="size-3.5 text-success" aria-hidden="true" />
                    Formatted
                  </span>
                  <button
                    type="button"
                    onClick={play}
                    className="inline-flex items-center gap-1 rounded px-1 text-muted hover:text-accent"
                    aria-label="Replay the formatting demo"
                  >
                    <RotateCcw className="size-3" aria-hidden="true" />
                    Replay
                  </button>
                </>
              ) : phase === 'formatting' ? (
                <span className="inline-flex items-center gap-1">
                  <LoaderCircle className="size-3.5 animate-spin text-warning" aria-hidden="true" />
                  Formatting
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-faint">Waiting for input</span>
              )}
            </span>
          }
          pending={
            done ? undefined : (
              <div className="space-y-2.5 px-4 py-4" aria-hidden="true">
                {[62, 38, 44, 30, 20, 56, 26, 48].map((width, index) => (
                  <div
                    key={index}
                    className={cn('h-2.5 rounded-full bg-btn transition-opacity duration-300', phase === 'formatting' ? 'animate-pulse' : 'opacity-60')}
                    style={{ width: `${width}%`, marginLeft: index % 4 === 0 ? 0 : '1.25rem' }}
                  />
                ))}
              </div>
            )
          }
        />
      </div>
    </div>
  )
}
