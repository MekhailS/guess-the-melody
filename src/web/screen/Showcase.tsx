import type { CSSProperties } from 'react'
import { roundName, roundThemes, standings } from '../../shared/game.ts'
import type { GameState, Pack } from '../../shared/types.ts'
import { MarqueeFrame } from '../MarqueeFrame.tsx'
import { Confetti } from './Effects.tsx'
import { cx, formatScore, playerStyle } from '../ui.ts'

export function TitleCard({ pack }: { pack: Pack | null }) {
  return (
    <MarqueeFrame twinkling className="showcase title-card">
      <div className="showcase-kicker">Guess the Melody</div>
      <h1 className="showcase-title gold-text">{pack?.title ?? 'Starting soon'}</h1>
      <p className="showcase-note">The host is setting up the game</p>
    </MarqueeFrame>
  )
}

export function RoundIntro({ state, pack }: { state: GameState; pack: Pack }) {
  return (
    <MarqueeFrame chasing className="showcase round-intro">
      <div className="showcase-kicker">{pack.title}</div>
      <h1 className="showcase-title gold-text">{roundName(state.round)}</h1>
      <ul className="round-intro-themes">
        {roundThemes(state, pack).map(({ theme }, index) => (
          <li key={index} style={{ '--index': index } as CSSProperties}>
            {theme.name}
          </li>
        ))}
      </ul>
    </MarqueeFrame>
  )
}

export function FinalStandings({ state }: { state: GameState }) {
  return (
    <MarqueeFrame chasing className="showcase final">
      <Confetti count={90} />
      <h1 className="showcase-title gold-text">Final scores</h1>
      <ol className="final-list">
        {standings(state).map(({ player, score, place }, index) => (
          <li
            key={player.id}
            className={cx('final-row', place === 1 && 'is-winner')}
            style={{ ...playerStyle(player.color), '--index': index } as CSSProperties}
          >
            <span className="final-place">{place}</span>
            <span className="final-name">{player.name}</span>
            <span className="final-score">{formatScore(score)}</span>
          </li>
        ))}
      </ol>
    </MarqueeFrame>
  )
}
