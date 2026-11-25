import type { FormatResult } from './format'
import type { FormatPreferences } from './preferences'
import type { FormatRequest, FormatResponse } from './workerProtocol'

/**
 * Runs formatting in a Web Worker when available, falling back to the main
 * thread (tests, very old browsers, or a worker that failed to start).
 */
export interface FormatClient {
  format(sql: string, preferences: FormatPreferences): Promise<FormatResult>
  dispose(): void
}

// Loaded on demand so the formatter stays out of the main bundle when the
// worker is available.
const formatOnMainThread = async (sql: string, preferences: FormatPreferences): Promise<FormatResult> => {
  const { formatSql } = await import('./format')
  return formatSql(sql, preferences)
}

export function createFormatClient(): FormatClient {
  let worker: Worker | null = null
  try {
    if (typeof Worker !== 'undefined') {
      worker = new Worker(new URL('./format.worker.ts', import.meta.url), { type: 'module' })
    }
  } catch {
    worker = null
  }

  if (!worker) {
    return {
      format: formatOnMainThread,
      dispose: () => {},
    }
  }

  const activeWorker = worker
  const pending = new Map<number, { resolve: (result: FormatResult) => void; request: FormatRequest }>()
  let nextId = 1
  let broken = false

  activeWorker.onmessage = (event: MessageEvent<FormatResponse>) => {
    const entry = pending.get(event.data.id)
    pending.delete(event.data.id)
    entry?.resolve(event.data.result)
  }
  activeWorker.onerror = () => {
    // If the worker dies, finish outstanding work on the main thread.
    broken = true
    activeWorker.terminate()
    for (const { resolve, request } of pending.values()) {
      void formatOnMainThread(request.sql, request.preferences).then(resolve)
    }
    pending.clear()
  }

  return {
    format(sql, preferences) {
      if (broken) return formatOnMainThread(sql, preferences)
      const id = nextId++
      return new Promise((resolve) => {
        const request: FormatRequest = { id, sql, preferences }
        pending.set(id, { resolve, request })
        activeWorker.postMessage(request)
      })
    },
    dispose() {
      activeWorker.terminate()
      pending.clear()
    },
  }
}
