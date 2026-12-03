import './screen.css'
import { useCallback, useEffect, useState } from 'react'
import { clipVideoId, revealVideoId, roundName } from '../../shared/game.ts'
import type { LobbyTrack, Pack, ScreenTelemetry } from '../../shared/types.ts'
import { fetchLobbyTracks } from '../api.ts'
import { cx, playerStyle } from '../ui.ts'
import { useGameConnection } from '../use-game-connection.ts'
import { Board } from './Board.tsx'
import { ScoreEffectOverlay, StudioLights, useScoreEffect } from './Effects.tsx'
import { LobbyMusic } from './LobbyMusic.tsx'
import { MediaPreview, MediaStage } from './MediaStage.tsx'
import { Podiums } from './Podiums.tsx'
import { FinalStandings, RoundIntro, TitleCard } from './Showcase.tsx'
import { RevealCaption, SongView } from './SongView.tsx'

// `preview` renders the same screen inside the host console, without a player or sound.
export function ScreenPage({ preview }: { preview: boolean }) {
  const { state, connected, send } = useGameConnection(preview ? 'preview' : 'screen')
  const [soundUnlocked, setSoundUnlocked] = useState(false)
  const [lobbyTracks, setLobbyTracks] = useState<LobbyTrack[]>([])

  useEffect(() => {
    if (!preview) fetchLobbyTracks().then(setLobbyTracks, () => undefined)
  }, [preview])

  const reportTelemetry = useCallback(
    (telemetry: ScreenTelemetry) => send({ type: 'telemetry', telemetry }),
    [send],
  )
  const reportClipEnded = useCallback(() => send({ type: 'clipEnded' }), [send])

  const phase = state?.phase
  const pack = state?.pack ?? null
  const chooser = state?.players.find((player) => player.id === state.chooserId)
  // The round intro card already names the pack and round, so the header stays empty there.
  const showGameHeader = state && (phase?.kind === 'board' || phase?.kind === 'song')
  const scoreEffect = useScoreEffect(state?.log ?? null)

  return (
    <div
      className={cx(
        'screen',
        preview && 'is-preview',
        scoreEffect && 'has-score-effect',
        scoreEffect?.kind === 'wrong' && 'is-shaking',
      )}
      data-phase={phase?.kind}
    >
      {phase?.kind === 'setup' && <StudioLights />}
      <header className="screen-header">
        <span className="screen-round">
          {showGameHeader && (
            <>
              {pack && <span className="screen-pack-title">{pack.title}</span>}
              <span>{roundName(state.round)}</span>
            </>
          )}
        </span>
        {phase?.kind === 'board' && chooser && (
          <span className="screen-chooser" style={playerStyle(chooser.color)}>
            <b>{chooser.name}</b> picks next
          </span>
        )}
      </header>

      {state && !preview && (
        <LobbyMusic
          active={soundUnlocked && state.lobbyMusic && phase?.kind === 'setup'}
          tracks={lobbyTracks}
          excludedVideoIds={packVideoIds(pack)}
          volume={state.media.volume}
        />
      )}

      <main className="screen-stage">
        {state && preview && (
          <MediaPreview media={state.media} revealed={phase?.kind === 'song' && phase.stage === 'reveal'}>
            {phase?.kind === 'song' && <RevealCaption state={state} cell={phase.cell} />}
          </MediaPreview>
        )}
        {state && !preview && (
          <MediaStage
            media={state.media}
            revealed={phase?.kind === 'song' && phase.stage === 'reveal'}
            soundUnlocked={soundUnlocked}
            onTelemetry={reportTelemetry}
            onClipEnded={reportClipEnded}
          >
            {phase?.kind === 'song' && <RevealCaption state={state} cell={phase.cell} />}
          </MediaStage>
        )}
        {state && phase?.kind === 'setup' && <TitleCard pack={pack} />}
        {state && pack && phase?.kind === 'roundIntro' && <RoundIntro state={state} pack={pack} />}
        {state && pack && phase?.kind === 'board' && <Board state={state} pack={pack} />}
        {state && phase?.kind === 'song' && phase.stage !== 'reveal' && (
          <SongView state={state} cell={phase.cell} answeringId={phase.answeringId} />
        )}
        {state && phase?.kind === 'final' && <FinalStandings state={state} />}
      </main>

      {state && phase?.kind !== 'final' && <Podiums state={state} />}

      {state && scoreEffect && (
        <ScoreEffectOverlay
          key={scoreEffect.id}
          effect={scoreEffect}
          player={state.players.find((player) => player.id === scoreEffect.playerId)}
        />
      )}

      {!soundUnlocked && !preview && (
        <button className="unlock" onClick={() => setSoundUnlocked(true)}>
          <span className="unlock-title gold-text">Start the show</span>
          <span className="unlock-hint">Click anywhere to turn on sound</span>
        </button>
      )}
      {!connected && <div className="screen-offline">Lost connection to the server, reconnecting…</div>}
    </div>
  )
}

// Songs from the game itself must never play in the lobby — that would give the answers away.
function packVideoIds(pack: Pack | null): Set<string> {
  const ids = new Set<string>()
  for (const song of pack?.themes.flatMap((theme) => theme.songs) ?? []) {
    for (const id of [clipVideoId(song), revealVideoId(song)]) if (id) ids.add(id)
  }
  return ids
}
