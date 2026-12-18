import React from 'react';
import { getMap, ROUTE_POINTS } from '../../shared/maps';
import type { GameMode } from '../../shared/types';

interface RulesModalProps {
  mode: GameMode;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ mode, onClose }) => {
  const map = getMap(mode);
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="How to Play Eisenbahn: Germany">
      <div className="modal-card modal-card--wide">
        <div className="modal-header">
          <div>
            <span className="eyebrow">Conductor&apos;s Field Guide</span>
            <h2>How to Play Eisenbahn: Germany</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close rules"
            data-testid="close-rules-btn"
          >
            ✕
          </button>
        </div>

        <div className="rules-grid">
          <div className="rule-step">
            <span className="rule-step__num">1</span>
            <h3>Keep Secret Tickets</h3>
            <p>
              Start by keeping at least <strong>2 of 4</strong> Destination Tickets. Tap any ticket to
              spotlight both German cities on the map and check your live path status.
            </p>
          </div>

          <div className="rule-step">
            <span className="rule-step__num">2</span>
            <h3>Choose 1 Action Each Turn</h3>
            <ul>
              <li>
                <strong>Draw 2 Train Cards</strong> from the 5 face-up cards or blind deck. (A
                face-up <strong>Wild Locomotive ✦</strong> counts as both draws.)
              </li>
              <li>
                <strong>Claim a Corridor</strong> by tapping any affordable track and spending matching
                cards (+ Wilds). Gray routes accept any single color.
              </li>
              <li>
                <strong>Draw New Tickets:</strong> pick your mix of 3 Short/Long tickets and keep at
                least 1.
              </li>
            </ul>
          </div>

          <div className="rule-step">
            <span className="rule-step__num">3</span>
            <h3>Final Whistle &amp; Scoring</h3>
            <p>
              When any conductor drops to <strong>≤ 2 trains</strong>, everyone takes 1 final turn.
              Completed tickets add points; unfinished tickets subtract!
            </p>
            <div className="scoring-strip">
              <span>Track Length Pts: {Object.entries(ROUTE_POINTS).map(([l, p]) => `${l}→${p}`).join(' · ')}</span>
              <span>
                Bonuses ({map.title}): Longest Line +{map.bonusLongest} · Globetrotter +{map.bonusGlobetrotter}
              </span>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn--primary" onClick={onClose}>
            All Aboard — Back to Atlas
          </button>
        </div>
      </div>
    </div>
  );
};
