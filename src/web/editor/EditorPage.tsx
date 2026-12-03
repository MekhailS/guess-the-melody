import './editor.css'
import { useEffect, useRef, useState } from 'react'
import { createSong, createTheme } from '../../shared/pack-defaults.ts'
import type { Pack, PackSummary, Song } from '../../shared/types.ts'
import { createPack, deletePack, fetchPack, fetchPackSummaries, savePack } from '../api.ts'
import { describePack } from '../host/SetupPanel.tsx'
import { cx } from '../ui.ts'
import { PreviewPlayer } from './PreviewPlayer.tsx'
import { ThemeListEditor } from './ThemeListEditor.tsx'

type SaveState = 'saved' | 'pending' | 'saving' | 'error'
export type SongPosition = { theme: number; song: number }

const SAVE_LABELS: Record<SaveState, string> = {
  saved: 'Saved',
  pending: 'Unsaved changes…',
  saving: 'Saving…',
  error: 'Not saved — check that the server is running',
}

export function EditorPage() {
  const [summaries, setSummaries] = useState<PackSummary[]>([])
  const [packId, setPackId] = useState(() => new URLSearchParams(window.location.search).get('pack'))
  const [pack, setPack] = useState<Pack | null>(null)
  const [active, setActive] = useState<SongPosition | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [loadError, setLoadError] = useState<string | null>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  const saveSeq = useRef(0)

  const refreshSummaries = () => fetchPackSummaries().then(setSummaries, () => undefined)

  useEffect(() => {
    void refreshSummaries()
  }, [])

  useEffect(() => {
    if (!packId) {
      setPack(null)
      return
    }
    window.history.replaceState(null, '', `/editor?pack=${packId}`)
    let cancelled = false
    setLoadError(null)
    fetchPack(packId).then(
      (loaded) => {
        if (cancelled) return
        setPack(loaded)
        setActive(null)
      },
      (error: Error) => !cancelled && setLoadError(error.message),
    )
    return () => {
      cancelled = true
    }
  }, [packId])

  useEffect(() => {
    if (saveState === 'saved') return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saveState])

  function updatePack(mutate: (draft: Pack) => void) {
    if (!pack || !packId) return
    const next = structuredClone(pack)
    mutate(next)
    setPack(next)
    setSaveState('pending')
    window.clearTimeout(saveTimer.current)
    const id = packId
    saveTimer.current = window.setTimeout(() => {
      const seq = ++saveSeq.current
      setSaveState('saving')
      savePack(id, next).then(
        () => {
          if (seq !== saveSeq.current) return
          setSaveState('saved')
          void refreshSummaries()
        },
        () => seq === saveSeq.current && setSaveState('error'),
      )
    }, 600)
  }

  function updateSong(position: SongPosition, patch: Partial<Song>) {
    updatePack((draft) => {
      const song = draft.themes[position.theme]?.songs[position.song]
      if (song) Object.assign(song, patch)
    })
  }

  async function onCreatePack() {
    const title = window.prompt('Pack name', 'New pack')
    if (!title?.trim()) return
    const id = await createPack(title)
    await refreshSummaries()
    setPackId(id)
  }

  async function onDeletePack() {
    if (!packId || !pack || !window.confirm(`Delete the whole pack “${pack.title}”?`)) return
    window.clearTimeout(saveTimer.current)
    await deletePack(packId)
    setSaveState('saved')
    setPackId(null)
    window.history.replaceState(null, '', '/editor')
    await refreshSummaries()
  }

  const activeTheme = active ? pack?.themes[active.theme] : undefined
  const activeSong = active ? activeTheme?.songs[active.song] : undefined

  return (
    <div className="editor">
      <aside className="editor-sidebar">
        <a className="btn btn-ghost editor-back" href="/host">
          ← Host console
        </a>
        <section>
          <h2 className="editor-sidebar-title">Packs</h2>
          <ul className="editor-list">
            {summaries.map((summary) => (
              <li key={summary.id}>
                <button className={cx('editor-list-item', summary.id === packId && 'is-current')} onClick={() => setPackId(summary.id)}>
                  <span>{summary.title}</span>
                  <small>{describePack(summary)}</small>
                </button>
              </li>
            ))}
          </ul>
          <button className="btn editor-add" onClick={onCreatePack}>
            + New pack
          </button>
        </section>
      </aside>

      <main className="editor-main">
        {loadError && <p className="hint">{loadError}</p>}
        {!pack && !loadError && (
          <div className="editor-empty">
            <h1 className="gold-text">Pack editor</h1>
            <p className="hint">Pick a pack on the left or create a new one. Everything saves automatically.</p>
          </div>
        )}
        {pack && (
          <>
            <header className="editor-head">
              <input
                className="editor-title-input"
                value={pack.title}
                aria-label="Pack name"
                onChange={(event) => updatePack((draft) => void (draft.title = event.target.value))}
              />
              <span className={cx('save-state', `is-${saveState}`)}>{SAVE_LABELS[saveState]}</span>
              <button className="btn btn-ghost btn-danger" onClick={onDeletePack}>
                Delete pack
              </button>
            </header>
            <ThemeListEditor
              themes={pack.themes}
              active={active}
              onActivate={setActive}
              onAddTheme={() =>
                updatePack((draft) => {
                  const previous = draft.themes.at(-1)
                  draft.themes.push(createTheme(previous ? previous.songs.map((song) => song.points) : undefined))
                })
              }
              onChangeTheme={(themeIndex, patch) => updatePack((draft) => void Object.assign(draft.themes[themeIndex]!, patch))}
              onMoveTheme={(themeIndex, offset) => {
                const target = themeIndex + offset
                if (target < 0 || target >= pack.themes.length) return
                updatePack((draft) => {
                  ;[draft.themes[themeIndex], draft.themes[target]] = [draft.themes[target]!, draft.themes[themeIndex]!]
                })
                setActive(null)
              }}
              onDeleteTheme={(themeIndex) => {
                updatePack((draft) => void draft.themes.splice(themeIndex, 1))
                setActive(null)
              }}
              onAddSong={(themeIndex) =>
                updatePack((draft) => {
                  const songs = draft.themes[themeIndex]!.songs
                  songs.push(createSong((songs.at(-1)?.points ?? 0) + 100))
                })
              }
              onChangeSong={updateSong}
              onDeleteSong={(position) => {
                updatePack((draft) => void draft.themes[position.theme]!.songs.splice(position.song, 1))
                setActive(null)
              }}
            />
          </>
        )}
      </main>

      <aside className="editor-preview">
        {active && activeSong ? (
          <PreviewPlayer
            heading={`${activeTheme?.name || 'Untitled theme'} · ${activeSong.points}`}
            song={activeSong}
            songKey={`${packId}/${active.theme}/${active.song}`}
            onChange={(patch) => updateSong(active, patch)}
          />
        ) : (
          <div className="editor-preview-empty">
            <p className="hint">Click a song to preview it and set its timings straight from the player.</p>
          </div>
        )}
      </aside>
    </div>
  )
}
