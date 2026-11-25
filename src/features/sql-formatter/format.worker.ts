/// <reference lib="webworker" />
import { formatSql } from './format'
import type { FormatRequest, FormatResponse } from './workerProtocol'

// Formatting runs off the main thread so that large scripts never freeze typing.
self.onmessage = (event: MessageEvent<FormatRequest>) => {
  const { id, sql, preferences } = event.data
  const response: FormatResponse = { id, result: formatSql(sql, preferences) }
  self.postMessage(response)
}
