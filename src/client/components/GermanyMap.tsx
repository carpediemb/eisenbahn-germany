import React, { useMemo } from 'react';
import {
  ALL_GERMAN_CITIES,
  COLOR_STYLES,
  GERMANY_OUTLINE_PATH,
  GERMANY_RIVERS,
  getMap,
  PLAYER_COLORS,
} from '../../shared/maps';
import type { ClientGameState, RouteDef } from '../../shared/types';

interface GermanyMapProps {
  game: ClientGameState;
  selectedRouteId: string | null;
  claimableRouteIds: Set<string>;
  highlightedCities: Set<string>;
  suggestedRouteIds: Set<string>;
  highContrast: boolean;
  onSelectRoute: (route: RouteDef) => void;
}

interface SegmentPose {
  cx: number;
  cy: number;
  angleDeg: number;
  segLen: number;
}

function sampleRouteSegments(route: RouteDef): {
  segments: SegmentPose[];
  midX: number;
  midY: number;
  hitPath: string;
} {
  const fromCity = ALL_GERMAN_CITIES[route.from];
  const toCity = ALL_GERMAN_CITIES[route.to];
  if (!fromCity || !toCity) {
    return { segments: [], midX: 0, midY: 0, hitPath: '' };
  }

  const dx = toCity.x - fromCity.x;
  const dy = toCity.y - fromCity.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  const sideOffset = (route.parallelSide ?? 0) * 10.5;
  const trim = Math.min(20, dist * 0.22);

  const sx = fromCity.x + ux * trim + nx * sideOffset;
  const sy = fromCity.y + uy * trim + ny * sideOffset;
  const ex = toCity.x - ux * trim + nx * sideOffset;
  const ey = toCity.y - uy * trim + ny * sideOffset;

  const curve = route.curve ?? 0;
  const ctrlX = (sx + ex) / 2 + nx * curve;
  const ctrlY = (sy + ey) / 2 + ny * curve;

  const hitPath =
    curve !== 0 ? `M ${sx} ${sy} Q ${ctrlX} ${ctrlY} ${ex} ${ey}` : `M ${sx} ${sy} L ${ex} ${ey}`;

  const evalPt = (t: number) => {
    const mt = 1 - t;
    return {
      x: mt * mt * sx + 2 * mt * t * ctrlX + t * t * ex,
      y: mt * mt * sy + 2 * mt * t * ctrlY + t * t * ey,
    };
  };

  const evalTan = (t: number) => {
    const tx = 2 * (1 - t) * (ctrlX - sx) + 2 * t * (ex - ctrlX);
    const ty = 2 * (1 - t) * (ctrlY - sy) + 2 * t * (ey - ctrlY);
    return { tx, ty };
  };

  // Approximate arc length for sizing capsules cleanly
  let arcLen = 0;
  let prev = evalPt(0);
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    const p = evalPt(i / steps);
    arcLen += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }

  const count = route.length;
  const gap = 4.5;
  const segLen = Math.min(34, Math.max(15, (arcLen - gap * (count - 1)) / count));

  const segments: SegmentPose[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const pt = evalPt(t);
    const tan = evalTan(t);
    const angleDeg = (Math.atan2(tan.ty, tan.tx) * 180) / Math.PI;
    segments.push({ cx: pt.x, cy: pt.y, angleDeg, segLen });
  }

  const mid = evalPt(0.5);
  return { segments, midX: mid.x, midY: mid.y, hitPath };
}

export const GermanyMap: React.FC<GermanyMapProps> = ({
  game,
  selectedRouteId,
  claimableRouteIds,
  highlightedCities,
  suggestedRouteIds,
  highContrast,
  onSelectRoute,
}) => {
  const [zoomed, setZoomed] = React.useState(false);
  const map = useMemo(() => getMap(game.mode), [game.mode]);
  const playerMap = useMemo(
    () => new Map(game.players.map((p) => [p.id, p])),
    [game.players]
  );

  const routeGeometry = useMemo(
    () =>
      map.routes.map((route) => ({
        route,
        geo: sampleRouteSegments(route),
      })),
    [map.routes]
  );

  const lastRouteId = game.lastMove?.routeId;

  return (
    <div
      className={`map-stage ${highContrast ? 'map-stage--contrast' : ''} ${zoomed ? 'map-stage--zoomed' : ''}`}
      data-testid="germany-map"
    >
      <button
        type="button"
        className="map-zoom-btn"
        onClick={() => setZoomed((z) => !z)}
        data-testid="map-zoom-toggle"
        aria-label={zoomed ? 'Fit full Germany map' : 'Zoom in on Germany map'}
      >
        {zoomed ? 'Fit Map' : 'Zoom +'}
      </button>
      <div className="map-scroll-inner">
      <svg
        className={`germany-svg ${zoomed ? 'germany-svg--zoomed' : ''}`}
        viewBox="82 46 736 968"
        role="img"
        aria-label={`Germany railway map (${map.title})`}
      >
        <defs>
          <radialGradient id="parchmentGrad" cx="50%" cy="46%" r="65%">
            <stop offset="0%" stopColor={highContrast ? '#FFFFFF' : '#F8F1DF'} />
            <stop offset="72%" stopColor={highContrast ? '#F6F5F0' : '#EFE2C4'} />
            <stop offset="100%" stopColor={highContrast ? '#EAE7DC' : '#DFCFA8'} />
          </radialGradient>
          <linearGradient id="landGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={highContrast ? '#FDFCF8' : '#F5E9CE'} />
            <stop offset="55%" stopColor={highContrast ? '#F7F5EE' : '#EAD9B5'} />
            <stop offset="100%" stopColor={highContrast ? '#EFEDE4' : '#DFC99B'} />
          </linearGradient>
          <filter id="landShadow" x="-8%" y="-8%" width="116%" height="116%">
            <feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#4E3B20" floodOpacity="0.18" />
          </filter>
          <filter id="trainShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1.8" stdDeviation="1.6" floodColor="#18120B" floodOpacity="0.38" />
          </filter>
        </defs>

        {/* Ocean / Parchment Canvas */}
        <rect x="82" y="46" width="736" height="968" fill="url(#parchmentGrad)" />

        {/* Subtle Sea Tints in North */}
        {!highContrast && (
          <g opacity="0.35">
            <path d="M 82 46 L 410 46 L 340 165 L 200 220 L 82 265 Z" fill="#B9CED6" />
            <path d="M 410 46 L 818 46 L 818 195 L 680 120 L 450 108 Z" fill="#B9CED6" />
            <text x="120" y="148" className="atlas-sea-label">
              NORDSEE
            </text>
            <text x="678" y="88" className="atlas-sea-label">
              OSTSEE
            </text>
          </g>
        )}

        {/* Engraved Vintage Atlas Double Border */}
        <rect
          x="90"
          y="54"
          width="720"
          height="952"
          fill="none"
          stroke={highContrast ? '#7D7669' : '#96794C'}
          strokeWidth="2.5"
          rx="10"
        />
        <rect
          x="97"
          y="61"
          width="706"
          height="938"
          fill="none"
          stroke={highContrast ? '#B4AEA0' : '#BFA475'}
          strokeWidth="1"
          rx="7"
        />

        {/* Subtle Graticule Lines */}
        {!highContrast && (
          <g stroke="#B89F72" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="4 6">
            <line x1="97" y1="260" x2="803" y2="260" />
            <line x1="97" y1="530" x2="803" y2="530" />
            <line x1="97" y1="800" x2="803" y2="800" />
            <line x1="300" y1="61" x2="300" y2="999" />
            <line x1="600" y1="61" x2="600" y2="999" />
          </g>
        )}

        {/* Vintage Cartouche Header */}
        <g transform="translate(114, 72)">
          <text className="atlas-cartouche-title" x="0" y="18">
            DEUTSCHLAND
          </text>
          <text className="atlas-cartouche-sub" x="0" y="36">
            {map.title.toUpperCase()} · EISENBAHN-ATLAS
          </text>
        </g>

        {/* Decorative Compass Rose (Bottom Left) */}
        {!highContrast && (
          <g transform="translate(152, 944)" opacity="0.55">
            <circle cx="0" cy="0" r="34" fill="none" stroke="#8C6F43" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="28" fill="none" stroke="#8C6F43" strokeWidth="0.6" strokeDasharray="3 3" />
            <polygon points="0,-32 6,-6 0,-11 -6,-6" fill="#8C3326" />
            <polygon points="0,32 6,6 0,11 -6,6" fill="#7D643E" />
            <polygon points="32,0 6,6 11,0 6,-6" fill="#7D643E" />
            <polygon points="-32,0 -6,6 -11,0 -6,-6" fill="#7D643E" />
            <text x="0" y="-37" textAnchor="middle" className="atlas-compass-n">
              N
            </text>
          </g>
        )}

        {/* Germany Country Landmass */}
        <path
          d={GERMANY_OUTLINE_PATH}
          fill="url(#landGrad)"
          stroke={highContrast ? '#4E473D' : '#856A40'}
          strokeWidth={highContrast ? '3' : '2.8'}
          strokeLinejoin="round"
          filter={highContrast ? undefined : 'url(#landShadow)'}
        />

        {/* Delicate Inner Coastline Accent */}
        {!highContrast && (
          <path
            d={GERMANY_OUTLINE_PATH}
            fill="none"
            stroke="#FFF8E8"
            strokeOpacity="0.6"
            strokeWidth="1.5"
            transform="translate(0, -1)"
          />
        )}

        {/* Iconic German Rivers (Rhine, Elbe, Danube) */}
        {!highContrast && (
          <g fill="none" stroke="#6894AC" strokeLinecap="round" opacity="0.46">
            {GERMANY_RIVERS.map((riv) => (
              <path key={riv.name} d={riv.path} strokeWidth="4.2" />
            ))}
          </g>
        )}

        {/* Subtle Bavarian Alps Ridges */}
        {!highContrast && (
          <g stroke="#8E754E" strokeWidth="1.3" fill="none" opacity="0.34">
            <path d="M 380 946 L 402 925 L 424 946" />
            <path d="M 435 954 L 462 926 L 488 954" />
            <path d="M 505 958 L 534 928 L 562 958" />
            <path d="M 575 954 L 605 922 L 635 954" />
            <path d="M 632 945 L 656 918 L 680 945" />
          </g>
        )}

        {/* ROUTES LAYER */}
        <g className="routes-layer">
          {routeGeometry.map(({ route, geo }) => {
            const ownerId = game.claimedRoutes[route.id];
            const owner = ownerId ? playerMap.get(ownerId) : null;
            const isSelected = selectedRouteId === route.id;
            const isClaimable = claimableRouteIds.has(route.id);
            const isSuggested = suggestedRouteIds.has(route.id);
            const isLastMove = lastRouteId === route.id;
            const colorMeta = COLOR_STYLES[route.color];

            // Check if locked by 2-3p double route rule
            const siblingOwner = route.doubleId ? game.claimedRoutes[route.doubleId] : undefined;
            const isLockedDouble =
              !owner &&
              Boolean(siblingOwner) &&
              (game.players.length <= 3 || siblingOwner === game.viewerId);

            return (
              <g
                key={route.id}
                className={`route-group ${isClaimable ? 'route-group--claimable' : ''} ${
                  isSelected ? 'route-group--selected' : ''
                } ${owner ? 'route-group--claimed' : ''} ${
                  isLockedDouble ? 'route-group--locked' : ''
                }`}
                onClick={() => onSelectRoute(route)}
                role="button"
                tabIndex={0}
                data-testid={`route-${route.id}`}
                aria-label={`${ALL_GERMAN_CITIES[route.from]?.name} to ${
                  ALL_GERMAN_CITIES[route.to]?.name
                }, length ${route.length}, ${colorMeta.label}${
                  owner ? `, claimed by ${owner.name}` : isClaimable ? ', claimable now' : ''
                }`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRoute(route);
                  }
                }}
              >
                {/* Wide touch/click hit area */}
                <path
                  d={geo.hitPath}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="26"
                  strokeLinecap="round"
                />

                {/* Suggested path for pinned ticket */}
                {!owner && isSuggested && (
                  <path
                    d={geo.hitPath}
                    fill="none"
                    stroke="#C98A1B"
                    strokeOpacity="0.45"
                    strokeWidth="20"
                    strokeLinecap="round"
                    strokeDasharray="6 6"
                  />
                )}

                {/* Affordable glow halo */}
                {!owner && (isClaimable || isSelected) && (
                  <path
                    d={geo.hitPath}
                    fill="none"
                    stroke={isSelected ? '#A93226' : '#E3A42B'}
                    strokeOpacity={isSelected ? '0.68' : '0.48'}
                    strokeWidth={isSelected ? '21' : '18'}
                    strokeLinecap="round"
                    className={isClaimable && !isSelected ? 'pulse-glow' : ''}
                  />
                )}

                {/* Last claimed animated highlight */}
                {isLastMove && owner && (
                  <path
                    d={geo.hitPath}
                    fill="none"
                    stroke="#F4C14F"
                    strokeOpacity="0.85"
                    strokeWidth="22"
                    strokeLinecap="round"
                    className="last-move-glow"
                  />
                )}

                {/* Track bed guide line */}
                <path
                  d={geo.hitPath}
                  fill="none"
                  stroke={owner ? '#3E3326' : '#6A5B47'}
                  strokeOpacity={isLockedDouble ? '0.2' : '0.45'}
                  strokeWidth="3"
                  strokeDasharray="3 3"
                />

                {/* Individual Track Capsules OR Wooden Train Cars */}
                {geo.segments.map((seg, idx) => {
                  if (owner) {
                    const pMeta = PLAYER_COLORS[owner.color];
                    return (
                      <g
                        key={idx}
                        transform={`translate(${seg.cx}, ${seg.cy}) rotate(${seg.angleDeg})`}
                        filter="url(#trainShadow)"
                      >
                        {/* Wooden Train Car Body */}
                        <rect
                          x={-seg.segLen / 2}
                          y={-6.5}
                          width={seg.segLen}
                          height={13}
                          rx={3.5}
                          fill={pMeta.hex}
                          stroke={pMeta.dark}
                          strokeWidth="1.6"
                        />
                        {/* Roof Highlight */}
                        <rect
                          x={-seg.segLen / 2 + 3}
                          y={-3.5}
                          width={Math.max(4, seg.segLen - 6)}
                          height={3.2}
                          rx={1.5}
                          fill="#FFFFFF"
                          fillOpacity="0.34"
                        />
                        {/* Brass Couplers */}
                        <circle cx={-seg.segLen / 2 + 1} cy={0} r={1.6} fill="#E6C267" />
                        <circle cx={seg.segLen / 2 - 1} cy={0} r={1.6} fill="#E6C267" />
                      </g>
                    );
                  }

                  // Unclaimed track slot with colorblind-safe symbol
                  const uprightAngle =
                    seg.angleDeg > 90 || seg.angleDeg < -90 ? seg.angleDeg + 180 : seg.angleDeg;
                  return (
                    <g
                      key={idx}
                      transform={`translate(${seg.cx}, ${seg.cy})`}
                      opacity={isLockedDouble ? 0.3 : 1}
                    >
                      <g transform={`rotate(${seg.angleDeg})`}>
                        <rect
                          x={-seg.segLen / 2}
                          y={-5.8}
                          width={seg.segLen}
                          height={11.6}
                          rx={3}
                          fill={colorMeta.fill}
                          stroke={isSelected ? '#1E1812' : colorMeta.stroke}
                          strokeWidth={isSelected ? '2' : '1.4'}
                        />
                      </g>
                      <text
                        x={0}
                        y={3.2}
                        textAnchor="middle"
                        fill={colorMeta.text}
                        fontSize="8.5"
                        fontWeight="800"
                        transform={`rotate(${uprightAngle})`}
                        pointerEvents="none"
                      >
                        {colorMeta.symbolChar}
                      </text>
                    </g>
                  );
                })}

                {/* Owner Non-Color Badge at Midpoint of Claimed Track */}
                {owner && (
                  <g transform={`translate(${geo.midX}, ${geo.midY})`} pointerEvents="none">
                    <circle
                      cx={0}
                      cy={0}
                      r={9.5}
                      fill={PLAYER_COLORS[owner.color].hex}
                      stroke="#FFFDF7"
                      strokeWidth="2"
                    />
                    <text
                      x={0}
                      y={3.4}
                      textAnchor="middle"
                      fill={PLAYER_COLORS[owner.color].text}
                      fontSize="9"
                      fontWeight="800"
                    >
                      {PLAYER_COLORS[owner.color].emblem}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* CITIES LAYER */}
        <g className="cities-layer">
          {map.cities.map((city) => {
            const isHighlighted = highlightedCities.has(city.id);
            const lx = city.x + (city.labelDx ?? 0);
            const ly = city.y + (city.labelDy ?? -18);
            const anchor = city.labelAnchor ?? 'middle';
            const approxW = city.name.length * 8.6 + 16;
            const pillX =
              anchor === 'middle' ? lx - approxW / 2 : anchor === 'end' ? lx - approxW + 4 : lx - 4;

            return (
              <g key={city.id} className="city-node" pointerEvents="none">
                {isHighlighted && (
                  <>
                    <circle
                      cx={city.x}
                      cy={city.y}
                      r={20}
                      fill="none"
                      stroke="#A93226"
                      strokeWidth="3.2"
                      className="city-target-ring"
                    />
                    <circle
                      cx={city.x}
                      cy={city.y}
                      r={13}
                      fill="#F7C948"
                      fillOpacity="0.45"
                    />
                  </>
                )}

                {/* Station Medallion */}
                <circle
                  cx={city.x}
                  cy={city.y}
                  r={isHighlighted ? 9.5 : 7.5}
                  fill={isHighlighted ? '#A93226' : '#2C2318'}
                  stroke="#FFFDF7"
                  strokeWidth="2.4"
                />
                <circle
                  cx={city.x}
                  cy={city.y}
                  r={3.2}
                  fill={isHighlighted ? '#FFE08A' : '#E2BE74'}
                />

                {/* Readable Parchment Label Pill */}
                <rect
                  x={pillX}
                  y={ly - 13.5}
                  width={approxW}
                  height={20}
                  rx={5.5}
                  fill={isHighlighted ? '#A93226' : highContrast ? '#FFFFFF' : '#FCF7EA'}
                  fillOpacity={isHighlighted ? '0.96' : '0.94'}
                  stroke={isHighlighted ? '#5B140C' : '#947B53'}
                  strokeWidth={isHighlighted ? '1.5' : '1'}
                />
                <text
                  x={lx}
                  y={ly + 1}
                  textAnchor={anchor}
                  className={`city-label ${isHighlighted ? 'city-label--highlighted' : ''}`}
                >
                  {city.name}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      </div>
    </div>
  );
};
