import React, { useEffect, useState } from 'react';
import { getCityName, getMap, PLAYER_COLORS } from '../../shared/maps';
import type { ClientGameState } from '../../shared/types';
import { PlayerBadge } from './CardVisuals';

interface EndgameModalProps {
  game: ClientGameState;
  canRematch: boolean;
  onRematch: () => void;
  onExitHome: () => void;
}

export const EndgameModal: React.FC<EndgameModalProps> = ({
  game,
  canRematch,
  onRematch,
  onExitHome,
}) => {
  const scores = game.finalScores ?? [];
  const map = getMap(game.mode);
  const [revealStage, setRevealStage] = useState(0);

  // Smooth step-by-step reveal: 0=Track Pts, 1=Tickets, 2=Bonuses & Winner!
  useEffect(() => {
    const t1 = setTimeout(() => setRevealStage((s) => Math.max(s, 1)), 900);
    const t2 = setTimeout(() => setRevealStage((s) => Math.max(s, 2)), 2000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [game.matchId]);

  const winners = scores.filter((s) => s.isWinner);
  const winnerLabel =
    winners.length > 1
      ? `Shared Victory: ${winners.map((w) => w.name).join(' & ')}`
      : winners[0]
        ? `${winners[0].name} Wins the Rail Crown!`
        : 'Match Complete';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Final Scores and Ticket Reveal">
      <div className="modal-card modal-card--wide endgame-card">
        <div className="modal-header">
          <div>
            <span className="eyebrow">{map.title} · Final Dispatch</span>
            <h2>{revealStage >= 2 ? winnerLabel : 'Tallying Secret Tickets…'}</h2>
          </div>
          {revealStage < 2 && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setRevealStage(2)}
              data-testid="skip-reveal-btn"
            >
              Skip to Results
            </button>
          )}
        </div>

        <div className="endgame-list">
          {scores.map((s) => {
            const pMeta = PLAYER_COLORS[s.color];
            const displayedTotal =
              revealStage === 0
                ? s.trackPoints
                : revealStage === 1
                  ? s.trackPoints + s.ticketNetPoints
                  : s.totalScore;
            return (
              <div
                key={s.playerId}
                className={`endgame-row ${revealStage >= 2 && s.isWinner ? 'endgame-row--winner' : ''}`}
                style={{ borderLeftColor: pMeta.hex }}
              >
                <div className="endgame-row__top">
                  <div className="endgame-row__player">
                    <span className="endgame-rank">#{revealStage >= 2 ? s.rank : '–'}</span>
                    <PlayerBadge color={s.color} />
                    <div>
                      <strong>
                        {s.name} {s.isBot ? <span className="chip-tag">AI</span> : null}
                      </strong>
                      <div className="endgame-substats">
                        <span>Track: {s.trackPoints}</span>
                        {revealStage >= 1 && (
                          <span className={s.ticketNetPoints >= 0 ? 'pos-pts' : 'neg-pts'}>
                            Tickets: {s.ticketNetPoints >= 0 ? `+${s.ticketNetPoints}` : s.ticketNetPoints}
                          </span>
                        )}
                        {revealStage >= 2 && s.longestLineBonus > 0 && (
                          <span className="award-pill">
                            Longest Line ({s.longestLineLength}) +{s.longestLineBonus}
                          </span>
                        )}
                        {revealStage >= 2 && s.globetrotterBonus > 0 && (
                          <span className="award-pill">
                            Globetrotter ({s.completedTicketCount}) +{s.globetrotterBonus}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="endgame-total">{displayedTotal} pts</div>
                </div>

                {revealStage >= 1 && (
                  <div className="endgame-tickets">
                    {s.completedTickets.map(({ ticket }) => (
                      <span key={ticket.id} className="ticket-pill ticket-pill--done">
                        ✓ {getCityName(ticket.from)} – {getCityName(ticket.to)} (+{ticket.points})
                      </span>
                    ))}
                    {s.failedTickets.map(({ ticket }) => (
                      <span key={ticket.id} className="ticket-pill ticket-pill--fail">
                        ✕ {getCityName(ticket.from)} – {getCityName(ticket.to)} (−{ticket.points})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn--ghost" onClick={onExitHome}>
            Main Menu
          </button>
          {canRematch ? (
            <button
              type="button"
              className="btn btn--primary"
              onClick={onRematch}
              data-testid="play-again-btn"
            >
              Play Again
            </button>
          ) : (
            <span className="muted-note">Waiting for room host to start rematch…</span>
          )}
        </div>
      </div>
    </div>
  );
};
