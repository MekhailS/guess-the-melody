import { useEffect, useRef } from 'react'
import { parseStartFromUrl, parseVideoId } from '../../shared/youtube-url.ts'
import type { Song, Theme } from '../../shared/types.ts'
import { cx } from '../ui.ts'
import type { SongPosition } from './EditorPage.tsx'
import { TimeField } from './TimeField.tsx'
import { useVideoInfo, type VideoInfoState } from './use-video-info.ts'

type ThemeListEditorProps = {
  themes: Theme[]
  active: SongPosition | null
  onActivate: (position: SongPosition) => void
  onAddTheme: () => void
  onChangeTheme: (themeIndex: number, patch: Partial<Theme>) => void
  onMoveTheme: (themeIndex: number, offset: -1 | 1) => void
  onDeleteTheme: (themeIndex: number) => void
  onAddSong: (themeIndex: number) => void
  onChangeSong: (position: SongPosition, patch: Partial<Song>) => void
  onDeleteSong: (position: SongPosition) => void
}

export function ThemeListEditor(props: ThemeListEditorProps) {
  const { themes } = props
  const videoIds = themes.flatMap((theme) =>
    theme.songs.flatMap((song) => [parseVideoId(song.youtube), parseVideoId(song.revealYoutube)]).filter((id) => id !== null),
  )
  const videoInfo = useVideoInfo(videoIds)

  return (
    <div className="theme-list-editor">
      <p className="hint">
        Rounds are planned when the game starts, once you know how many players came: by default each round gets one theme
        per player, in this order. Set points by difficulty.
      </p>

      {themes.map((theme, themeIndex) => (
        <section key={themeIndex} className="theme-editor">
          <div className="theme-editor-head">
            <input
              className="input theme-name-input"
              placeholder="Theme, e.g. “Cities”"
              value={theme.name}
              onChange={(event) => props.onChangeTheme(themeIndex, { name: event.target.value })}
            />
            <input
              className="input"
              placeholder="Shown on screen, e.g. “Name the city the song is about”"
              value={theme.description}
              onChange={(event) => props.onChangeTheme(themeIndex, { description: event.target.value })}
            />
            <span className="theme-editor-actions">
              <button className="btn btn-small" disabled={themeIndex === 0} aria-label="Move theme up" onClick={() => props.onMoveTheme(themeIndex, -1)}>
                ↑
              </button>
              <button
                className="btn btn-small"
                disabled={themeIndex === themes.length - 1}
                aria-label="Move theme down"
                onClick={() => props.onMoveTheme(themeIndex, 1)}
              >
                ↓
              </button>
            </span>
            <button
              className="btn btn-ghost btn-danger"
              onClick={() => window.confirm(`Delete the theme “${theme.name || 'untitled'}”?`) && props.onDeleteTheme(themeIndex)}
            >
              Delete
            </button>
          </div>
          <div className="song-list">
            {theme.songs.map((song, songIndex) => {
              const position = { theme: themeIndex, song: songIndex }
              return (
                <SongEditor
                  key={songIndex}
                  song={song}
                  active={props.active?.theme === themeIndex && props.active.song === songIndex}
                  videoInfo={videoInfo}
                  onActivate={() => props.onActivate(position)}
                  onChange={(patch) => props.onChangeSong(position, patch)}
                  onDelete={() => props.onDeleteSong(position)}
                />
              )
            })}
          </div>
          <button className="btn btn-ghost btn-small" onClick={() => props.onAddSong(themeIndex)}>
            + Song
          </button>
        </section>
      ))}

      <button className="btn" onClick={props.onAddTheme}>
        + Theme
      </button>
    </div>
  )
}

type SongEditorProps = {
  song: Song
  active: boolean
  videoInfo: Record<string, VideoInfoState>
  onActivate: () => void
  onChange: (patch: Partial<Song>) => void
  onDelete: () => void
}

function SongEditor({ song, active, videoInfo, onActivate, onChange, onDelete }: SongEditorProps) {
  const videoId = parseVideoId(song.youtube)
  const info = videoId ? videoInfo[videoId] : undefined
  const revealVideoId = parseVideoId(song.revealYoutube)
  const autofillFor = useRef<string | null>(null)

  useEffect(() => {
    if (!videoId || autofillFor.current !== videoId || info?.status !== 'ok') return
    autofillFor.current = null
    if (!song.title) onChange({ title: info.title })
  })

  function changeLink(value: string) {
    const patch: Partial<Song> = { youtube: value }
    const start = parseStartFromUrl(value)
    if (start !== null && song.clipStart === 0) patch.clipStart = start
    autofillFor.current = parseVideoId(value)
    onChange(patch)
  }

  return (
    <div className={cx('song-editor', active && 'is-active')} onFocusCapture={onActivate} onClick={onActivate}>
      <div className="song-editor-row">
        <input
          className="input song-points"
          type="number"
          min={0}
          step={100}
          value={song.points}
          aria-label="Points"
          onChange={(event) => onChange({ points: Math.max(0, Number(event.target.value) || 0) })}
        />
        <div className="song-link">
          <input className="input" placeholder="YouTube link" value={song.youtube} onChange={(event) => changeLink(event.target.value)} />
          <VideoStatus hasLink={Boolean(song.youtube)} videoId={videoId} info={info} />
        </div>
        <input className="input" placeholder="Answer — what players guess" value={song.answer} onChange={(event) => onChange({ answer: event.target.value })} />
        <input className="input" placeholder="Artist — song" value={song.title} onChange={(event) => onChange({ title: event.target.value })} />
      </div>
      <div className="song-editor-row song-editor-row-secondary">
        <span className="song-field">
          Clip
          <TimeField label="Clip start" value={song.clipStart} onChange={(clipStart) => onChange({ clipStart })} />
          –
          <TimeField
            optional
            label="Clip end"
            placeholder="end"
            value={song.clipEnd}
            onChange={(clipEnd) => onChange({ clipEnd: clipEnd !== null && clipEnd > song.clipStart ? clipEnd : null })}
          />
        </span>
        <span className="song-field">
          Answer from
          <TimeField label="Where the answer starts" value={song.revealStart} onChange={(revealStart) => onChange({ revealStart })} />
        </span>
        {song.revealYoutube === null ? (
          <button className="btn btn-ghost btn-small" onClick={() => onChange({ revealYoutube: '' })}>
            + Different link for the answer
          </button>
        ) : (
          <span className="song-field song-reveal-link">
            <input
              className="input"
              placeholder="Link to show when revealing the answer"
              value={song.revealYoutube}
              onChange={(event) => onChange({ revealYoutube: event.target.value })}
            />
            <VideoStatus hasLink={Boolean(song.revealYoutube)} videoId={revealVideoId} info={revealVideoId ? videoInfo[revealVideoId] : undefined} />
            <button className="btn btn-ghost btn-small" onClick={() => onChange({ revealYoutube: null })} aria-label="Remove the separate link">
              ✕
            </button>
          </span>
        )}
        <input className="input song-note" placeholder="Note for yourself" value={song.note} onChange={(event) => onChange({ note: event.target.value })} />
        <button className="btn btn-ghost btn-small btn-danger" onClick={onDelete} aria-label="Delete song">
          Delete
        </button>
      </div>
    </div>
  )
}

function VideoStatus({ hasLink, videoId, info }: { hasLink: boolean; videoId: string | null; info: VideoInfoState | undefined }) {
  if (!hasLink) return null
  if (!videoId) return <span className="video-status is-bad">Doesn’t look like a YouTube link</span>
  switch (info?.status) {
    case 'ok':
      return (
        <span className="video-status is-ok" title={info.title}>
          ✓ {info.author}
        </span>
      )
    case 'not-embeddable':
      return <span className="video-status is-bad">Embedding is blocked — find another upload</span>
    case 'not-found':
      return <span className="video-status is-bad">Video not found</span>
    case 'unknown':
      return <span className="video-status">Couldn’t check</span>
    default:
      return <span className="video-status">Checking…</span>
  }
}
