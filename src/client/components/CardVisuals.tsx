import React from 'react';
import { COLOR_STYLES, PLAYER_COLORS } from '../../shared/maps';
import type { PlayerColorId, RouteColor, TrainColor } from '../../shared/types';

export const TrainCardChip: React.FC<{
  color: TrainColor;
  count?: number;
  compact?: boolean;
  disabled?: boolean;
  selected?: boolean;
  onClick?: () => void;
  testId?: string;
  ariaLabel?: string;
}> = ({ color, count, compact = false, disabled = false, selected = false, onClick, testId, ariaLabel }) => {
  const meta = COLOR_STYLES[color];
  const isWild = color === 'wild';
  const style: React.CSSProperties = isWild
    ? {
        background:
          'linear-gradient(135deg, #C0392B 0%, #D96B1F 22%, #E5B22C 44%, #287D52 66%, #1F5D99 84%, #AD3B7E 100%)',
        color: '#FFFFFF',
        borderColor: '#3C1D5E',
      }
    : {
        backgroundColor: meta.fill,
        color: meta.text,
        borderColor: meta.stroke,
      };

  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`train-card ${compact ? 'train-card--compact' : ''} ${selected ? 'train-card--selected' : ''} ${
        isWild ? 'train-card--wild' : ''
      }`}
      style={style}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      data-testid={testId}
      aria-label={ariaLabel ?? `${meta.label} train card${count !== undefined ? ` (x${count})` : ''}`}
      title={`${meta.label} (${meta.symbolName})`}
    >
      <span className="train-card__corner">{meta.symbolChar}</span>
      <span className="train-card__center">
        <span className="train-card__symbol" aria-hidden="true">
          {meta.symbolChar}
        </span>
        <span className="train-card__label">{isWild ? 'Wild' : meta.label}</span>
      </span>
      {count !== undefined && <span className="train-card__count">×{count}</span>}
    </Tag>
  );
};

export const RouteColorBadge: React.FC<{ color: RouteColor; length: number }> = ({ color, length }) => {
  const meta = COLOR_STYLES[color];
  return (
    <span
      className="route-badge"
      style={{
        backgroundColor: meta.fill,
        color: meta.text,
        borderColor: meta.stroke,
      }}
    >
      <span aria-hidden="true">{meta.symbolChar}</span>
      <span>
        {length} {meta.label}
      </span>
    </span>
  );
};

export const PlayerBadge: React.FC<{ color: PlayerColorId; size?: 'sm' | 'md' }> = ({
  color,
  size = 'md',
}) => {
  const meta = PLAYER_COLORS[color];
  return (
    <span
      className={`player-emblem player-emblem--${size}`}
      style={{
        backgroundColor: meta.hex,
        color: meta.text,
        borderColor: meta.dark,
      }}
      title={meta.label}
    >
      {meta.emblem}
    </span>
  );
};
