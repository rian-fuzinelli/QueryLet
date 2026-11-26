import { FolderOpen } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { useAccount } from '../features/account/useAccount'
import type { Query } from '../features/api/types'
import type { Collection, QuerySummary } from '../features/api/types'
import { CollectionsSidebar } from '../features/collections/CollectionsSidebar'
import { MoveToCollectionMenu } from '../features/collections/MoveToCollectionMenu'
import { SaveButton } from '../features/saved-queries/SaveButton'
import { useSavedQueries, type SavedQueriesFilter } from '../features/saved-queries/useSavedQueries'
import { ShareButton } from '../features/sharing/SharePanel'
import type { FormatPreferences } from '../features/sql-formatter/preferences'
import { TOOLBAR_BUTTON } from '../components/ui/buttonVariants'

// The drawer, collections and sharing code load only when someone opens them (NFR-104).
const SavedQueriesDrawer = lazy(() => import('../features/saved-queries/SavedQueriesDrawer'))

interface AccountActionsProps {
  sql: string
  preferences: FormatPreferences
  /** Puts a saved query into the editor. */
  onLoadQuery: (query: Query) => void
  /** Changes when the editor is cleared or replaced by unrelated text: the open query is forgotten. */
  detachKey: number
  showToast: (message: string) => void
}

/** Save, My queries and Share: everything that talks to the API, and only after the person asks. */
export function AccountActions({ sql, preferences, onLoadQuery, detachKey, showToast }: AccountActionsProps) {
  const { status } = useAccount()
  const saved = useSavedQueries()
  const { clearOpen, setOpenQuery, open } = saved
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [filter, setFilter] = useState<SavedQueriesFilter>({})
  const [collections, setCollections] = useState<Collection[]>([])
  const [reloadKey, setReloadKey] = useState(0)
  const bumpReload = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => clearOpen(), [detachKey, clearOpen])
  useEffect(() => {
    if (status !== 'signedIn') clearOpen()
  }, [status, clearOpen])

  const openQuery = saved.openQuery
  const selected = filter.collection ?? 'all'

  const reload = async (id: string) => {
    const result = await open(id)
    if (result.ok) onLoadQuery(result.query)
    else showToast(result.message)
  }

  const moved = (query: Query) => {
    if (openQuery?.id === query.id) setOpenQuery(query)
    bumpReload()
  }

  return (
    <>
      <SaveButton
        sql={sql}
        dialect={preferences.dialect}
        preferences={preferences}
        openQuery={openQuery}
        onSaved={(query) => {
          setOpenQuery(query)
          bumpReload()
          showToast('Saved')
        }}
        onReload={(id) => void reload(id)}
      />
      {status === 'signedIn' && (
        <button type="button" className={TOOLBAR_BUTTON} onClick={() => setDrawerOpen(true)} aria-haspopup="dialog">
          <FolderOpen aria-hidden="true" />
          My queries
        </button>
      )}
      {status === 'signedIn' && openQuery && (
        <ShareButton
          queryId={openQuery.id}
          hasActiveShare={openQuery.hasActiveShare}
          onChange={(active) => {
            setOpenQuery({ ...openQuery, hasActiveShare: active })
            bumpReload()
          }}
        />
      )}
      {drawerOpen && status === 'signedIn' && (
        <Suspense fallback={null}>
          <SavedQueriesDrawer
            controller={saved}
            filter={filter}
            onFilterChange={setFilter}
            reloadKey={reloadKey}
            onClose={() => setDrawerOpen(false)}
            onOpen={(query) => {
              onLoadQuery(query)
              setDrawerOpen(false)
            }}
            sidebar={
              <CollectionsSidebar
                selected={selected}
                onSelect={(next) => setFilter(next === 'all' ? {} : { collection: next })}
                onChanged={bumpReload}
                onLoaded={setCollections}
              />
            }
            rowActions={(item: QuerySummary) => (
              <MoveToCollectionMenu
                query={{ id: item.id, collectionId: item.collectionId }}
                collections={collections}
                onMoved={moved}
              />
            )}
          />
        </Suspense>
      )}
    </>
  )
}
