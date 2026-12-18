import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { chooseBotAction } from '../shared/ai';
import {
  applyGameAction,
  countHand,
  createInitialGameState,
  evaluateTicketProgress,
  getClaimShortfallText,
  getLegalPaymentOptions,
  hasAnyLegalAction,
  isRouteOpenForPlayer,
  projectStateForPlayer,
} from '../shared/engine';
import {
  AI_CONDUCTORS,
  COLOR_STYLES,
  getCityName,
  getMap,
  PLAYER_COLOR_ORDER,
  PLAYER_COLORS,
  ROUTE_POINTS,
  TRAIN_COLORS,
} from '../shared/maps';
import type {
  ClientGameState,
  ClientWsMessage,
  GameAction,
  GameMode,
  GameState,
  PlayerColorId,
  RoomSnapshot,
  RouteDef,
  ServerWsMessage,
  TrainColor,
} from '../shared/types';
import { railwayAudio } from './audio';
import { PlayerBadge, RouteColorBadge, TrainCardChip } from './components/CardVisuals';
import { EndgameModal } from './components/EndgameModal';
import { GermanyMap } from './components/GermanyMap';
import { QrCode } from './components/QrCode';
import { RulesModal } from './components/RulesModal';

type Screen = 'home' | 'join' | 'lobby' | 'game';
type MobileTab = 'market' | 'hand' | 'tickets' | 'routes';

function getStoredSeat(code: string): { playerToken: string; name: string } | null {
  try {
    const raw = sessionStorage.getItem(`eisenbahn_seat_${code.toUpperCase()}`);
    return raw ? (JSON.parse(raw) as { playerToken: string; name: string }) : null;
  } catch {
    return null;
  }
}

function saveStoredSeat(code: string, playerToken: string, name: string) {
  try {
    sessionStorage.setItem(
      `eisenbahn_seat_${code.toUpperCase()}`,
      JSON.stringify({ playerToken, name })
    );
  } catch {
    // ignore storage errors
  }
}

export const App: React.FC = () => {
  const initialRoomParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  }, []);

  const [screen, setScreen] = useState<Screen>(initialRoomParam ? 'join' : 'home');
  const [selectedMode, setSelectedMode] = useState<GameMode>('quick');
  const [soloBotCount, setSoloBotCount] = useState<number>(2);
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('eisenbahn_name_v1') || 'Conductor';
    } catch {
      return 'Conductor';
    }
  });
  const [joinCode, setJoinCode] = useState<string>(initialRoomParam);
  const [joiningPending, setJoiningPending] = useState<boolean>(false);

  // Solo state
  const [soloState, setSoloState] = useState<GameState | null>(null);
  const [isMultiplayer, setIsMultiplayer] = useState<boolean>(false);

  // Multiplayer state
  const [roomSnapshot, setRoomSnapshot] = useState<RoomSnapshot | null>(null);
  const [wsStatus, setWsStatus] = useState<'idle' | 'connecting' | 'open' | 'reconnecting'>('idle');
  const wsRef = useRef<WebSocket | null>(null);
  const pingRef = useRef<number | null>(null);
  const reconnectRef = useRef<number | null>(null);
  const activeRoomCodeRef = useRef<string>('');
  const activeNameRef = useRef<string>('');

  // UI state
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [highContrast, setHighContrast] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(() => railwayAudio.isMuted());
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [selectedPaymentIdx, setSelectedPaymentIdx] = useState<number>(0);
  const [pinnedTicketId, setPinnedTicketId] = useState<string | null>(null);
  const [checkedTicketIds, setCheckedTicketIds] = useState<string[]>([]);
  const [showTicketMixPicker, setShowTicketMixPicker] = useState<boolean>(false);
  const [mixShortCount, setMixShortCount] = useState<number>(2);
  const [mobileTab, setMobileTab] = useState<MobileTab>('market');
  const [showAllRoutes, setShowAllRoutes] = useState<boolean>(false);
  const prevFinalTriggerRef = useRef<string | null>(null);
  const prevPhaseRef = useRef<string | null>(null);

  // Save preferred nickname
  useEffect(() => {
    try {
      if (playerName.trim()) localStorage.setItem('eisenbahn_name_v1', playerName.trim());
    } catch {
      // ignore
    }
  }, [playerName]);

  const disconnectSocket = useCallback(() => {
    if (pingRef.current) {
      window.clearInterval(pingRef.current);
      pingRef.current = null;
    }
    if (reconnectRef.current) {
      window.clearTimeout(reconnectRef.current);
      reconnectRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
    setWsStatus('idle');
  }, []);

  const sendWs = useCallback((msg: ClientWsMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const connectToRoom = useCallback(
    (code: string, name: string) => {
      disconnectSocket();
      const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      const cleanName = name.trim() || 'Conductor';
      activeRoomCodeRef.current = cleanCode;
      activeNameRef.current = cleanName;
      setIsMultiplayer(true);
      setWsStatus('connecting');
      setJoiningPending(true);
      setErrorBanner(null);

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/api/room/${cleanCode}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus('open');
        const stored = getStoredSeat(cleanCode);
        ws.send(
          JSON.stringify({
            type: 'join',
            name: cleanName,
            playerToken: stored?.playerToken,
          } satisfies ClientWsMessage)
        );
        pingRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' } satisfies ClientWsMessage));
          }
        }, 20000);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as ServerWsMessage;
          if (msg.type === 'pong') return;
          if (msg.type === 'error') {
            setJoiningPending(false);
            setErrorBanner(msg.message);
            return;
          }
          if (msg.type === 'joined') {
            saveStoredSeat(cleanCode, msg.playerToken, cleanName);
            setJoiningPending(false);
            setRoomSnapshot(msg.snapshot);
            setScreen(msg.snapshot.game ? 'game' : 'lobby');
            setErrorBanner(null);
            // Update browser URL cleanly so invite is bookmarkable
            const nextUrl = `${window.location.pathname}?room=${cleanCode}`;
            window.history.replaceState({}, '', nextUrl);
            return;
          }
          if (msg.type === 'snapshot') {
            setJoiningPending(false);
            setRoomSnapshot(msg.snapshot);
            setScreen(msg.snapshot.game ? 'game' : 'lobby');
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (pingRef.current) {
          window.clearInterval(pingRef.current);
          pingRef.current = null;
        }
        setJoiningPending(false);
        if (activeRoomCodeRef.current === cleanCode) {
          setWsStatus('reconnecting');
          reconnectRef.current = window.setTimeout(() => {
            if (activeRoomCodeRef.current === cleanCode) {
              connectToRoom(cleanCode, activeNameRef.current);
            }
          }, 2200);
        }
      };
    },
    [disconnectSocket]
  );

  useEffect(() => {
    return () => {
      activeRoomCodeRef.current = '';
      disconnectSocket();
    };
  }, [disconnectSocket]);

  // Unified projected ClientGameState for both Solo and Multiplayer
  const game: ClientGameState | null = useMemo(() => {
    if (isMultiplayer) return roomSnapshot?.game ?? null;
    if (!soloState) return null;
    return projectStateForPlayer(soloState, 'human_1');
  }, [isMultiplayer, roomSnapshot, soloState]);

  // Solo AI turn orchestration
  useEffect(() => {
    if (isMultiplayer || !soloState || soloState.phase !== 'playing') return;
    const active = soloState.players[soloState.currentPlayerIndex];
    if (!active || !active.isBot) return;

    const timer = window.setTimeout(() => {
      setSoloState((prev) => {
        if (!prev || prev.phase !== 'playing') return prev;
        const curr = prev.players[prev.currentPlayerIndex];
        if (!curr || !curr.isBot) return prev;
        const act = chooseBotAction(prev, curr.id);
        const res = applyGameAction(prev, curr.id, act);
        return res.ok ? res.state : prev;
      });
    }, 620);
    return () => window.clearTimeout(timer);
  }, [isMultiplayer, soloState]);

  // Audio reactions for final round whistle and victory
  useEffect(() => {
    if (!game) {
      prevFinalTriggerRef.current = null;
      prevPhaseRef.current = null;
      return;
    }
    if (game.finalRoundTriggerId && prevFinalTriggerRef.current !== game.finalRoundTriggerId) {
      railwayAudio.playFinalWhistle();
      prevFinalTriggerRef.current = game.finalRoundTriggerId;
    }
    if (game.phase === 'finished' && prevPhaseRef.current !== 'finished') {
      railwayAudio.playVictoryFanfare();
    }
    prevPhaseRef.current = game.phase;
  }, [game]);

  // Initialize checked tickets whenever a new pendingTickets offer appears
  const pendingOfferKey = game?.self?.pendingTickets
    ? game.self.pendingTickets.tickets.map((t) => t.id).join(',')
    : '';
  useEffect(() => {
    if (!game?.self?.pendingTickets) {
      setCheckedTicketIds([]);
      return;
    }
    // Pre-select the first minKeep tickets (shortest first) for smooth 1-click confirmation!
    const offer = game.self.pendingTickets.tickets;
    const sorted = [...offer].sort((a, b) => a.points - b.points);
    const defaultIds = sorted.slice(0, game.self.pendingTickets.minKeep).map((t) => t.id);
    setCheckedTicketIds(defaultIds);
    if (defaultIds[0]) setPinnedTicketId(defaultIds[0]);
  }, [pendingOfferKey]);

  const dispatchAction = useCallback(
    (action: GameAction) => {
      setErrorBanner(null);
      if (isMultiplayer) {
        sendWs({
          type: 'game_action',
          action: { ...action, actionId: crypto.randomUUID() },
        });
        if (action.type === 'draw_market' || action.type === 'draw_blind') {
          railwayAudio.playCardDraw();
        } else if (action.type === 'claim_route') {
          railwayAudio.playTrackClaim(action.paymentCards.length);
          setSelectedRouteId(null);
        }
        return;
      }

      if (!soloState) return;
      const res = applyGameAction(soloState, 'human_1', action);
      if (!res.ok) {
        setErrorBanner(res.error ?? 'Illegal move.');
        return;
      }
      if (action.type === 'draw_market' || action.type === 'draw_blind') {
        railwayAudio.playCardDraw();
      } else if (action.type === 'claim_route') {
        railwayAudio.playTrackClaim(action.paymentCards.length);
        setSelectedRouteId(null);
      }
      if (res.ticketJustCompleted) {
        railwayAudio.playTicketComplete();
      }
      setSoloState(res.state);
    },
    [isMultiplayer, sendWs, soloState]
  );

  const handleStartSolo = () => {
    disconnectSocket();
    activeRoomCodeRef.current = '';
    setIsMultiplayer(false);
    setRoomSnapshot(null);
    setErrorBanner(null);
    setSelectedRouteId(null);
    setPinnedTicketId(null);

    const map = getMap(selectedMode);
    const bots = Math.min(soloBotCount, map.maxPlayers - 1);
    const setupPlayers = [
      {
        id: 'human_1',
        name: playerName.trim() || 'You',
        color: PLAYER_COLOR_ORDER[0],
        isBot: false,
      },
      ...Array.from({ length: bots }, (_, i) => ({
        id: `bot_${i + 1}`,
        name: AI_CONDUCTORS[i]?.name ?? `Conductor ${i + 2}`,
        color: PLAYER_COLOR_ORDER[i + 1],
        isBot: true,
        aiProfile: AI_CONDUCTORS[i]?.profile ?? 'builder',
      })),
    ];

    setSoloState(createInitialGameState(selectedMode, setupPlayers, 0));
    setScreen('game');
  };

  const handleHostRoom = async () => {
    setErrorBanner(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: selectedMode }),
      });
      const data = (await res.json()) as { code?: string; error?: string };
      if (!res.ok || !data.code) {
        setErrorBanner(data.error ?? 'Could not create room.');
        return;
      }
      connectToRoom(data.code, playerName.trim() || 'Host');
    } catch {
      setErrorBanner('Network error while creating room. Please try again.');
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (clean.length < 4) {
      setErrorBanner('Enter a 4-letter Room Code to join.');
      return;
    }
    connectToRoom(clean, playerName.trim() || 'Conductor');
  };

  const handleExitHome = () => {
    activeRoomCodeRef.current = '';
    disconnectSocket();
    setSoloState(null);
    setRoomSnapshot(null);
    setIsMultiplayer(false);
    setSelectedRouteId(null);
    setPinnedTicketId(null);
    setErrorBanner(null);
    setScreen('home');
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    railwayAudio.setMuted(next);
  };

  // Derived gameplay helpers
  const map = game ? getMap(game.mode) : getMap(selectedMode);
  const selfPlayer = game ? game.players.find((p) => p.id === game.viewerId) ?? null : null;
  const activePlayer = game ? game.players[game.currentPlayerIndex] ?? null : null;
  const isMyTurn = Boolean(
    game && game.phase === 'playing' && activePlayer && activePlayer.id === game.viewerId
  );
  const canTakeMainAction = Boolean(isMyTurn && game?.turnSubState === 'choosing_action');
  const isDrawingSecond = Boolean(isMyTurn && game?.turnSubState === 'drawing_second_card');
  const handCounts = useMemo(() => countHand(game?.self?.hand ?? []), [game?.self?.hand]);

  // All open routes & currently affordable routes
  const routeStatusList = useMemo(() => {
    if (!game || !selfPlayer || !game.self) return [];
    return map.routes.map((route) => {
      const openCheck = isRouteOpenForPlayer(
        { claimedRoutes: game.claimedRoutes, players: game.players as unknown as GameState['players'] },
        selfPlayer.id,
        route
      );
      const payments =
        openCheck.open && selfPlayer.trainsLeft >= route.length
          ? getLegalPaymentOptions(game.self!.hand, route)
          : [];
      const affordable = payments.length > 0;
      const reason = !openCheck.open
        ? openCheck.reason ?? 'Unavailable'
        : affordable
          ? payments[0].label
          : getClaimShortfallText(game.self!.hand, route, selfPlayer.trainsLeft);
      return { route, open: openCheck.open, affordable, payments, reason };
    });
  }, [game, map.routes, selfPlayer]);

  const affordableRouteIds = useMemo(() => {
    const s = new Set<string>();
    for (const item of routeStatusList) {
      if (item.affordable) s.add(item.route.id);
    }
    return s;
  }, [routeStatusList]);

  const claimableRouteIds = useMemo(() => {
    if (!canTakeMainAction) return new Set<string>();
    return affordableRouteIds;
  }, [affordableRouteIds, canTakeMainAction]);

  const ownedRouteCount = useMemo(() => {
    if (!game || !selfPlayer) return 0;
    return Object.values(game.claimedRoutes).filter((pid) => pid === selfPlayer.id).length;
  }, [game, selfPlayer]);

  const selectedRouteInfo = useMemo(
    () => routeStatusList.find((r) => r.route.id === selectedRouteId) ?? null,
    [routeStatusList, selectedRouteId]
  );

  // Ticket progress & map spotlighting
  const allVisibleTickets = useMemo(() => {
    if (!game?.self) return [];
    const pending = game.self.pendingTickets?.tickets ?? [];
    return [...game.self.tickets, ...pending];
  }, [game?.self]);

  const ticketProgressMap = useMemo(() => {
    const m = new Map<string, ReturnType<typeof evaluateTicketProgress>>();
    if (!game || !selfPlayer) return m;
    for (const t of allVisibleTickets) {
      m.set(
        t.id,
        evaluateTicketProgress(
          {
            mode: game.mode,
            claimedRoutes: game.claimedRoutes,
            players: game.players as unknown as GameState['players'],
          },
          selfPlayer.id,
          t
        )
      );
    }
    return m;
  }, [allVisibleTickets, game, selfPlayer]);

  const highlightedCities = useMemo(() => {
    const s = new Set<string>();
    if (pinnedTicketId) {
      const t = allVisibleTickets.find((x) => x.id === pinnedTicketId);
      if (t) {
        s.add(t.from);
        s.add(t.to);
      }
    }
    if (selectedRouteInfo) {
      s.add(selectedRouteInfo.route.from);
      s.add(selectedRouteInfo.route.to);
    }
    return s;
  }, [allVisibleTickets, pinnedTicketId, selectedRouteInfo]);

  const suggestedRouteIds = useMemo(() => {
    const s = new Set<string>();
    if (!pinnedTicketId) return s;
    const prog = ticketProgressMap.get(pinnedTicketId);
    if (prog && prog.status === 'open') {
      for (const rid of prog.suggestedRouteIds) s.add(rid);
    }
    return s;
  }, [pinnedTicketId, ticketProgressMap]);

  const handleSelectRoute = (route: RouteDef) => {
    setSelectedRouteId((prev) => (prev === route.id ? null : route.id));
    setSelectedPaymentIdx(0);
  };

  const handleConfirmTickets = () => {
    if (!game?.self?.pendingTickets) return;
    if (checkedTicketIds.length < game.self.pendingTickets.minKeep) {
      setErrorBanner(
        `Select at least ${game.self.pendingTickets.minKeep} destination ticket${
          game.self.pendingTickets.minKeep > 1 ? 's' : ''
        }.`
      );
      return;
    }
    dispatchAction({ type: 'keep_tickets', ticketIds: checkedTicketIds });
  };

  const toggleCheckedTicket = (id: string) => {
    setPinnedTicketId(id);
    setCheckedTicketIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleRequestTicketDraw = () => {
    if (!game) return;
    const maxDraw = Math.min(3, game.shortTicketDeckCount + game.longTicketDeckCount);
    const shortWanted = Math.min(mixShortCount, game.shortTicketDeckCount, maxDraw);
    const longWanted = Math.min(maxDraw - shortWanted, game.longTicketDeckCount);
    const adjustedShort = Math.min(game.shortTicketDeckCount, maxDraw - longWanted);
    setShowTicketMixPicker(false);
    dispatchAction({
      type: 'request_tickets',
      shortCount: adjustedShort,
      longCount: longWanted,
    });
  };

  const canPassTurn = useMemo(() => {
    if (!game || !canTakeMainAction || !selfPlayer) return false;
    if (!isMultiplayer && soloState) {
      return !hasAnyLegalAction(soloState, 'human_1');
    }
    const anyCard = game.trainDeckCount + game.discardCount > 0 || game.market.some(Boolean);
    const anyTicket = game.shortTicketDeckCount + game.longTicketDeckCount > 0;
    return !anyCard && !anyTicket && claimableRouteIds.size === 0;
  }, [canTakeMainAction, claimableRouteIds.size, game, isMultiplayer, selfPlayer, soloState]);

  // =========================================================================
  // RENDER: HOME SCREEN
  // =========================================================================
  if (screen === 'home') {
    return (
      <div className="app-shell app-shell--home">
        <header className="home-topbar">
          <div className="brand-mark">
            <span className="brand-crest" aria-hidden="true">
              ✦
            </span>
            <div>
              <span className="brand-eyebrow">Deutsches Eisenbahn-Spiel</span>
              <h1>Eisenbahn: Germany</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setShowRules(true)}
              data-testid="how-to-play-btn"
            >
              How to Play
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              data-testid="mute-toggle"
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
        </header>

        <main className="home-hero">
          <section className="hero-panel">
            <span className="wax-pill">Vintage German Railway Strategy</span>
            <h2 className="hero-title">
              Chart the Grand Lines Across <em>Deutschland</em>
            </h2>
            <p className="hero-subtitle">
              Collect color-coded train cards, claim iconic corridors from Hamburg to München, and
              complete secret Short &amp; Long destination tickets—solo against smart AI conductors
              or together with friends via QR room code.
            </p>

            {/* Map Mode Selector */}
            <div className="mode-cards" role="radiogroup" aria-label="Match length preset">
              {(['quick', 'standard'] as GameMode[]).map((m) => {
                const def = getMap(m);
                const active = selectedMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`mode-card ${active ? 'mode-card--active' : ''}`}
                    onClick={() => setSelectedMode(m)}
                    data-testid={`mode-${m}-btn`}
                  >
                    <div className="mode-card__head">
                      <strong>{def.title}</strong>
                      {m === 'quick' && <span className="badge-rec">Fast Start</span>}
                    </div>
                    <span className="mode-card__sub">{def.subtitle}</span>
                  </button>
                );
              })}
            </div>

            {/* Conductor Name & AI Count */}
            <div className="setup-inline">
              <label className="field-inline">
                <span>Your Name</span>
                <input
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Conductor name"
                  data-testid="home-name-input"
                />
              </label>

              <div className="field-inline">
                <span>Solo AI Opponents</span>
                <div className="seg-group">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`seg-btn ${soloBotCount === n ? 'seg-btn--active' : ''}`}
                      onClick={() => setSoloBotCount(n)}
                      data-testid={`ai-count-${n}`}
                    >
                      {n} AI
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {errorBanner && <div className="alert-banner">{errorBanner}</div>}

            {/* Primary CTAs */}
            <div className="cta-row">
              <button
                type="button"
                className="btn btn--primary btn--lg cta-row__main"
                onClick={handleStartSolo}
                data-testid="play-solo-btn"
              >
                Play {selectedMode === 'quick' ? 'Quick' : 'Standard'} Solo
              </button>
              <div className="cta-row__pair">
                <button
                  type="button"
                  className="btn btn--secondary btn--lg"
                  onClick={handleHostRoom}
                  data-testid="host-game-btn"
                >
                  Host Room
                </button>
                <button
                  type="button"
                  className="btn btn--outline btn--lg"
                  onClick={() => {
                    setErrorBanner(null);
                    setScreen('join');
                  }}
                  data-testid="join-open-btn"
                >
                  Join Code
                </button>
              </div>
            </div>
          </section>

          {/* Vintage Atlas Preview Art Card */}
          <aside className="hero-preview-card" aria-hidden="true">
            <div className="hero-preview-inner">
              <div className="preview-ribbon">24 ICONIC GERMAN CITIES · PURE CLASSIC RULES</div>
              <div className="preview-highlights">
                <div className="highlight-item">
                  <span>🗺️</span>
                  <div>
                    <strong>Dual Germany Maps</strong>
                    <p>Compact 15-hub Quick Dispatch or full 24-city Grand Tour.</p>
                  </div>
                </div>
                <div className="highlight-item">
                  <span>🎟️</span>
                  <div>
                    <strong>Short &amp; Long Ticket Choice</strong>
                    <p>Balance safe regional runs against bold cross-country lines.</p>
                  </div>
                </div>
                <div className="highlight-item">
                  <span>✦</span>
                  <div>
                    <strong>Colorblind-Safe Symbols</strong>
                    <p>Unique railway icons on every card &amp; track + owner badges.</p>
                  </div>
                </div>
                <div className="highlight-item">
                  <span>📱</span>
                  <div>
                    <strong>Instant QR Multiplayer</strong>
                    <p>Scan on phones—private hands &amp; tickets sync in real time.</p>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </main>

        {showRules && <RulesModal mode={selectedMode} onClose={() => setShowRules(false)} />}
      </div>
    );
  }

  // =========================================================================
  // RENDER: DEDICATED JOIN ROOM SCREEN (QR SCAN & MANUAL CODE ENTRY)
  // =========================================================================
  if (screen === 'join') {
    return (
      <div className="app-shell app-shell--join">
        <header className="game-topbar">
          <div className="brand-compact">
            <span className="brand-crest">✦</span>
            <strong>Eisenbahn: Germany</strong>
            <span className="chip-tag chip-tag--gold">Board a Room</span>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleExitHome}
              data-testid="back-home-btn"
            >
              ← Main Menu
            </button>
          </div>
        </header>

        <main className="join-page-wrap">
          <form className="join-page-card" onSubmit={handleJoinRoom}>
            <span className="wax-pill">
              {joinCode ? `Room Invite · ${joinCode}` : 'Multi-Device Room Join'}
            </span>
            <h2>
              {joinCode ? `Board Room ${joinCode}` : 'Join a Friend’s Railway Room'}
            </h2>
            <p className="muted-note">
              Enter your nickname to connect immediately. Your phone displays your private train
              cards and secret destination tickets.
            </p>

            {errorBanner && <div className="alert-banner">{errorBanner}</div>}

            <div className="join-page-fields">
              <label className="field-inline">
                <span>4-Letter Room Code</span>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                  }
                  placeholder="e.g. K7MP"
                  autoCapitalize="characters"
                  required
                  data-testid="join-code-input"
                />
              </label>

              <label className="field-inline">
                <span>Your Nickname</span>
                <input
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your name"
                  autoFocus
                  required
                  data-testid="player-name-input"
                />
              </label>
            </div>

            <button
              type="submit"
              className="btn btn--primary btn--lg"
              disabled={joiningPending || joinCode.trim().length < 4}
              data-testid="join-submit-btn"
            >
              {joiningPending ? `Connecting to ${joinCode}…` : `Join Room${joinCode ? ` ${joinCode}` : ''}`}
            </button>
          </form>
        </main>
      </div>
    );
  }

  // =========================================================================
  // RENDER: MULTIPLAYER LOBBY SCREEN
  // =========================================================================
  if (screen === 'lobby' && roomSnapshot) {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomSnapshot.roomCode}`;
    const youSeat = roomSnapshot.seats.find((s) => s.id === roomSnapshot.youSeatId);
    const isHost = Boolean(youSeat?.isHost);
    const lobbyMap = getMap(roomSnapshot.mode);

    const handleCopyInvite = async () => {
      try {
        await navigator.clipboard.writeText(inviteUrl);
        setCopyStatus('Invite link copied!');
        setTimeout(() => setCopyStatus(null), 2200);
      } catch {
        setCopyStatus(inviteUrl);
      }
    };

    return (
      <div className="app-shell app-shell--lobby">
        <header className="game-topbar">
          <div className="brand-compact">
            <span className="brand-crest">✦</span>
            <strong>Eisenbahn: Germany</strong>
            <span className="chip-tag">Multiplayer Lobby</span>
          </div>
          <div className="topbar-actions">
            <span className={`conn-dot conn-dot--${wsStatus}`}>
              {wsStatus === 'open' ? 'Connected' : wsStatus === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}
            </span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleExitHome}>
              Leave Room
            </button>
          </div>
        </header>

        <main className={`lobby-grid ${!isHost ? 'lobby-grid--guest' : ''}`}>
          <section className="lobby-card lobby-invite">
            <span className="eyebrow">Scan or Enter Code to Board</span>
            <div className="room-code-display" data-testid="room-code">
              {roomSnapshot.roomCode}
            </div>
            <QrCode value={inviteUrl} size={188} label={`QR code to join room ${roomSnapshot.roomCode}`} />
            <div className="invite-actions">
              <button
                type="button"
                className="btn btn--outline"
                onClick={handleCopyInvite}
                data-testid="copy-invite-btn"
              >
                {copyStatus ?? 'Copy Invite Link'}
              </button>
            </div>
            <p className="muted-note">
              Friends join directly on their phones—no account needed. Each phone shows private
              cards and secret destination tickets.
            </p>
          </section>

          <section className="lobby-card lobby-seats">
            <div className="lobby-section-head">
              <div>
                <span className="eyebrow">Conductors Boarded ({roomSnapshot.seats.length}/{lobbyMap.maxPlayers})</span>
                <h2>{lobbyMap.title}</h2>
              </div>
              {isHost && (
                <div className="seg-group">
                  {(['quick', 'standard'] as GameMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn ${roomSnapshot.mode === m ? 'seg-btn--active' : ''}`}
                      onClick={() => sendWs({ type: 'set_mode', mode: m })}
                    >
                      {m === 'quick' ? 'Quick' : 'Standard'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {errorBanner && <div className="alert-banner">{errorBanner}</div>}

            <div className="seat-list">
              {roomSnapshot.seats.map((seat) => {
                const isYou = seat.id === roomSnapshot.youSeatId;
                return (
                  <div key={seat.id} className={`seat-row ${isYou ? 'seat-row--you' : ''}`}>
                    <div className="seat-row__left">
                      <PlayerBadge color={seat.color} />
                      <div>
                        <strong>
                          {seat.name} {isYou ? <span className="chip-tag">You</span> : null}
                          {seat.isHost ? <span className="chip-tag chip-tag--gold">Host</span> : null}
                          {seat.isBot ? <span className="chip-tag">AI · {seat.aiProfile}</span> : null}
                        </strong>
                        <span className="seat-status">
                          {seat.connected ? 'Ready on platform' : 'Reconnecting…'}
                        </span>
                      </div>
                    </div>

                    <div className="seat-row__right">
                      {isYou && (
                        <div className="color-dots" role="group" aria-label="Choose train color">
                          {PLAYER_COLOR_ORDER.map((cid) => {
                            const taken = roomSnapshot.seats.some((s) => s.id !== seat.id && s.color === cid);
                            return (
                              <button
                                key={cid}
                                type="button"
                                className={`color-dot ${seat.color === cid ? 'color-dot--active' : ''}`}
                                style={{ backgroundColor: PLAYER_COLORS[cid].hex }}
                                disabled={taken}
                                title={PLAYER_COLORS[cid].label}
                                onClick={() => sendWs({ type: 'set_color', color: cid })}
                                aria-label={`Pick ${PLAYER_COLORS[cid].label}`}
                              />
                            );
                          })}
                        </div>
                      )}
                      {isHost && seat.isBot && (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => sendWs({ type: 'remove_bot', botId: seat.id })}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="lobby-footer">
              {isHost ? (
                <>
                  <button
                    type="button"
                    className="btn btn--outline"
                    disabled={roomSnapshot.seats.length >= lobbyMap.maxPlayers}
                    onClick={() => sendWs({ type: 'add_bot' })}
                    data-testid="add-bot-btn"
                  >
                    + Add AI Conductor
                  </button>
                  <button
                    type="button"
                    className="btn btn--primary btn--lg"
                    disabled={roomSnapshot.seats.length < 2}
                    onClick={() => sendWs({ type: 'start_game' })}
                    data-testid="start-game-btn"
                  >
                    {roomSnapshot.seats.length < 2
                      ? 'Add 1 Player or AI to Start'
                      : `Start Match (${roomSnapshot.seats.length} Players)`}
                  </button>
                </>
              ) : (
                <div className="joined-pill" data-testid="guest-joined-status">
                  ✓ Joined Room <strong>{roomSnapshot.roomCode}</strong> — waiting for the host to start…
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  // =========================================================================
  // RENDER: ACTIVE GAMEPLAY SCREEN
  // =========================================================================
  if (!game || !selfPlayer || !game.self) {
    return (
      <div className="app-shell app-shell--loading">
        <div className="loading-card">
          <p>Preparing the German railway atlas…</p>
          <button type="button" className="btn btn--ghost" onClick={handleExitHome}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const pendingTickets = game.self.pendingTickets;
  const canHostRematch = !isMultiplayer || Boolean(roomSnapshot?.seats.find((s) => s.id === roomSnapshot.youSeatId)?.isHost);

  const turnInstruction =
    game.phase === 'setup_tickets'
      ? pendingTickets
        ? `Opening Dispatch: Keep at least ${pendingTickets.minKeep} of ${pendingTickets.tickets.length} destination tickets.`
        : 'Waiting for other conductors to confirm opening tickets…'
      : game.phase === 'finished'
        ? 'Final scores tallied!'
        : isMyTurn
          ? game.turnSubState === 'choosing_tickets'
            ? 'Choose at least 1 drawn destination ticket to keep.'
            : isDrawingSecond
              ? 'Draw 1 more train card (non-Wild from market, or blind deck).'
              : 'Your turn — Draw 2 cards, claim a route, or draw new tickets.'
          : `${activePlayer?.name ?? 'Conductor'}'s turn…`;

  const renderTicketCardList = () => {
    if (game.self!.tickets.length === 0) {
      return <p className="muted-note">Keep your opening tickets to begin charting routes.</p>;
    }
    return (
      <div className="ticket-list">
        {game.self!.tickets.map((t) => {
          const prog = ticketProgressMap.get(t.id);
          const isPinned = pinnedTicketId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`ticket-card ${isPinned ? 'ticket-card--pinned' : ''} ${
                prog?.status === 'connected' ? 'ticket-card--done' : ''
              }`}
              onClick={() => setPinnedTicketId((prev) => (prev === t.id ? null : t.id))}
              data-testid={`ticket-item-${t.id}`}
            >
              <div className="ticket-card__top">
                <span className="ticket-cities">
                  {getCityName(t.from)} ↔ {getCityName(t.to)}
                </span>
                <span className="ticket-pts">+{t.points}</span>
              </div>
              <div className="ticket-card__meta">
                <span className={`ticket-tier ticket-tier--${t.tier}`}>
                  {t.tier === 'long' ? 'Long' : 'Short'}
                </span>
                <span className={`ticket-status ticket-status--${prog?.status ?? 'open'}`}>
                  {prog?.status === 'connected'
                    ? '✓ Connected'
                    : prog?.status === 'blocked'
                      ? '⚠ Blocked'
                      : `Open (~${prog?.trainsNeeded ?? '?'} trains)`}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  const renderMarketPanel = () => (
    <div className="market-panel">
      <div className="panel-heading">
        <h3>Card Market</h3>
        <span className="muted-chip">Deck: {game.trainDeckCount}</span>
      </div>

      {game.phase === 'playing' && !isMyTurn && (
        <div className="turn-wait-pill">
          ⏳ Waiting for <strong>{activePlayer?.name ?? 'opponent'}&apos;s</strong> turn…
        </div>
      )}
      {isDrawingSecond && (
        <div className="turn-wait-pill turn-wait-pill--active">
          Draw 1 more card (face-up Wild unavailable on 2nd draw).
        </div>
      )}

      <div className="market-grid">
        {game.market.map((card, idx) => {
          if (!card) {
            return (
              <div key={idx} className="market-empty">
                Empty
              </div>
            );
          }
          const disabled =
            (!canTakeMainAction && !isDrawingSecond) || (isDrawingSecond && card === 'wild');
          return (
            <TrainCardChip
              key={`${idx}_${card}`}
              color={card}
              disabled={disabled}
              testId={`market-card-${idx}`}
              onClick={() => dispatchAction({ type: 'draw_market', slotIndex: idx })}
              ariaLabel={`Draw face-up ${COLOR_STYLES[card].label} card${
                card === 'wild' ? ' (uses full turn)' : ''
              }`}
            />
          );
        })}
      </div>

      <div className="market-actions">
        <button
          type="button"
          className="btn btn--secondary"
          disabled={(!canTakeMainAction && !isDrawingSecond) || game.trainDeckCount + game.discardCount === 0}
          onClick={() => dispatchAction({ type: 'draw_blind' })}
          data-testid="draw-blind-btn"
        >
          Draw Blind Card ({game.trainDeckCount})
        </button>

        <button
          type="button"
          className="btn btn--outline"
          disabled={
            !canTakeMainAction || game.shortTicketDeckCount + game.longTicketDeckCount === 0
          }
          onClick={() => {
            setMixShortCount(Math.min(2, game.shortTicketDeckCount));
            setShowTicketMixPicker((v) => !v);
          }}
          data-testid="draw-tickets-btn"
        >
          Draw Tickets ({game.shortTicketDeckCount}S / {game.longTicketDeckCount}L)
        </button>
      </div>

      {showTicketMixPicker && canTakeMainAction && (
        <div className="ticket-mix-box" data-testid="ticket-mix-picker">
          <div className="ticket-mix-box__head">
            <strong>Choose Ticket Mix (Draw up to 3)</strong>
            <button type="button" className="icon-btn icon-btn--xs" onClick={() => setShowTicketMixPicker(false)}>
              ✕
            </button>
          </div>
          <div className="mix-options">
            {[
              { s: 3, l: 0, label: '3 Short' },
              { s: 2, l: 1, label: '2 Short + 1 Long' },
              { s: 1, l: 2, label: '1 Short + 2 Long' },
              { s: 0, l: 3, label: '3 Long' },
            ].map((opt) => {
              const canPick =
                opt.s <= game.shortTicketDeckCount && opt.l <= game.longTicketDeckCount;
              return (
                <button
                  key={opt.label}
                  type="button"
                  className={`seg-btn ${mixShortCount === opt.s ? 'seg-btn--active' : ''}`}
                  disabled={!canPick && game.shortTicketDeckCount + game.longTicketDeckCount >= 3}
                  onClick={() => setMixShortCount(opt.s)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={handleRequestTicketDraw}
            data-testid="confirm-ticket-mix-btn"
          >
            Draw Destination Tickets
          </button>
        </div>
      )}

      {canPassTurn && (
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => dispatchAction({ type: 'pass_turn' })}
          data-testid="pass-turn-btn"
        >
          Pass Turn (No Legal Moves)
        </button>
      )}
    </div>
  );

  const renderHandPanel = () => {
    const activeColors: TrainColor[] = (['wild', ...TRAIN_COLORS] as TrainColor[]).filter(
      (c) => handCounts[c] > 0
    );
    return (
      <div className="hand-dock">
        <div className="hand-dock__head">
          <h3>Your Train Cards ({game.self!.hand.length})</h3>
          <span className="muted-chip">
            Owned: {ownedRouteCount} · Affordable: {affordableRouteIds.size}
          </span>
        </div>
        <div className="hand-cards-row" data-testid="player-hand">
          {activeColors.length === 0 ? (
            <span className="muted-note">No train cards in hand.</span>
          ) : (
            activeColors.map((c) => (
              <TrainCardChip key={c} color={c} count={handCounts[c]} compact />
            ))
          )}
        </div>
      </div>
    );
  };

  const renderAccessibleRoutesPanel = () => {
    const openRoutes = routeStatusList
      .filter((r) => r.open)
      .sort((a, b) => Number(b.affordable) - Number(a.affordable) || a.route.length - b.route.length);
    const displayed = showAllRoutes ? openRoutes : openRoutes.slice(0, 10);
    return (
      <div className="routes-list-panel">
        <div className="panel-heading">
          <h3>
            Claimable Tracks ({affordableRouteIds.size})
          </h3>
          <span className="muted-chip">Owned: {ownedRouteCount}</span>
          {openRoutes.length > 10 && (
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={() => setShowAllRoutes((v) => !v)}
            >
              {showAllRoutes ? 'Show Fewer' : 'Show All'}
            </button>
          )}
        </div>
        <div className="route-row-list">
          {displayed.map((item) => (
            <button
              key={item.route.id}
              type="button"
              className={`route-list-btn ${item.affordable && canTakeMainAction ? 'route-list-btn--ready' : ''} ${
                selectedRouteId === item.route.id ? 'route-list-btn--selected' : ''
              }`}
              onClick={() => handleSelectRoute(item.route)}
            >
              <div className="route-list-btn__cities">
                <strong>
                  {getCityName(item.route.from)} – {getCityName(item.route.to)}
                </strong>
                <span className="muted-chip">+{ROUTE_POINTS[item.route.length]} pts</span>
              </div>
              <div className="route-list-btn__meta">
                <RouteColorBadge color={item.route.color} length={item.route.length} />
                <span className={item.affordable ? 'pos-pts' : 'muted-note'}>{item.reason}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="app-shell app-shell--game">
      {/* TOP BAR */}
      <header className="game-topbar">
        <div className="brand-compact">
          <span className="brand-crest">✦</span>
          <strong>Eisenbahn</strong>
          {isMultiplayer && roomSnapshot && (
            <span className="chip-tag chip-tag--gold">Room {roomSnapshot.roomCode}</span>
          )}
          {game.finalRoundTriggerId && (
            <span className="final-whistle-badge" data-testid="final-round-banner">
              🚂 Final Round ({game.finalTurnsRemaining ?? 0} turns left)
            </span>
          )}
        </div>

        <div className="turn-strip" data-testid="turn-banner">
          {activePlayer && game.phase === 'playing' && (
            <PlayerBadge color={activePlayer.color} size="sm" />
          )}
          <span>{turnInstruction}</span>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className={`btn btn--ghost btn--sm ${highContrast ? 'btn--active-pill' : ''}`}
            onClick={() => setHighContrast((v) => !v)}
            data-testid="contrast-toggle"
            title="Toggle High-Contrast Atlas"
          >
            Contrast
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setShowRules(true)}
            data-testid="how-to-play-btn"
          >
            Rules
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            data-testid="mute-toggle"
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleExitHome}>
            Exit
          </button>
        </div>
      </header>

      {/* PERSISTENT LAST MOVE + ERROR STRIP */}
      <div className="status-ribbon">
        <div className="last-move-line" data-testid="last-move">
          {game.lastMove ? (
            <>
              <PlayerBadge color={game.lastMove.playerColor} size="sm" />
              <span>{game.lastMove.text}</span>
            </>
          ) : (
            <span>Welcome aboard! Tap a destination ticket to spotlight its German cities on the atlas.</span>
          )}
        </div>
        {errorBanner && (
          <div className="inline-error" role="alert">
            {errorBanner}
          </div>
        )}
      </div>

      {/* MAIN WORKSPACE */}
      <main className="game-workspace">
        {/* LEFT / CENTER: GERMANY ATLAS + CLAIM PREVIEW BAR */}
        <section className="atlas-column">
          <GermanyMap
            game={game}
            selectedRouteId={selectedRouteId}
            claimableRouteIds={claimableRouteIds}
            highlightedCities={highlightedCities}
            suggestedRouteIds={suggestedRouteIds}
            highContrast={highContrast}
            onSelectRoute={handleSelectRoute}
          />

          {/* 1-TAP ROUTE CLAIM PREVIEW BAR */}
          {selectedRouteInfo && (
            <div className="claim-bar" data-testid="claim-preview-bar">
              <div className="claim-bar__info">
                <div className="claim-bar__title">
                  <strong>
                    {getCityName(selectedRouteInfo.route.from)} ↔{' '}
                    {getCityName(selectedRouteInfo.route.to)}
                  </strong>
                  <RouteColorBadge
                    color={selectedRouteInfo.route.color}
                    length={selectedRouteInfo.route.length}
                  />
                  <span className="muted-chip">
                    +{ROUTE_POINTS[selectedRouteInfo.route.length]} Track Pts
                  </span>
                </div>

                {selectedRouteInfo.affordable && selectedRouteInfo.payments.length > 0 ? (
                  <div className="payment-options">
                    {selectedRouteInfo.payments.slice(0, 4).map((opt, idx) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`seg-btn ${selectedPaymentIdx === idx ? 'seg-btn--active' : ''}`}
                        onClick={() => setSelectedPaymentIdx(idx)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="claim-reason">{selectedRouteInfo.reason}</span>
                )}
              </div>

              <div className="claim-bar__actions">
                {selectedRouteInfo.affordable && canTakeMainAction && (
                  <button
                    type="button"
                    className="btn btn--primary"
                    data-testid="confirm-claim-btn"
                    onClick={() => {
                      const chosen =
                        selectedRouteInfo.payments[selectedPaymentIdx] ??
                        selectedRouteInfo.payments[0];
                      if (chosen) {
                        dispatchAction({
                          type: 'claim_route',
                          routeId: selectedRouteInfo.route.id,
                          paymentCards: chosen.cards,
                        });
                      }
                    }}
                  >
                    Claim Track
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setSelectedRouteId(null)}
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {/* DESKTOP HAND DOCK UNDER MAP */}
          <div className="desktop-only">{renderHandPanel()}</div>
        </section>

        {/* RIGHT COLUMN (DESKTOP) / COMPACT TABBED PANEL (MOBILE) */}
        <aside className="side-column">
          {/* PENDING DESTINATION TICKET SELECTION (NON-OBSCURING!) */}
          {pendingTickets && (
            <div className="panel-card ticket-pick-card" data-testid="ticket-picker-panel">
              <div className="panel-heading">
                <h3>
                  {pendingTickets.isInitial ? 'Choose Opening Tickets' : 'Choose New Tickets'}
                </h3>
                <span className="chip-tag chip-tag--gold">Keep ≥ {pendingTickets.minKeep}</span>
              </div>
              <p className="muted-note">
                Tap tickets to keep &amp; spotlight their cities on the Germany atlas.
              </p>
              <div className="ticket-pick-list">
                {pendingTickets.tickets.map((t) => {
                  const checked = checkedTicketIds.includes(t.id);
                  const prog = ticketProgressMap.get(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`ticket-offer-btn ${checked ? 'ticket-offer-btn--checked' : ''}`}
                      onClick={() => toggleCheckedTicket(t.id)}
                      data-testid={`offer-ticket-${t.id}`}
                    >
                      <span className="offer-check" aria-hidden="true">
                        {checked ? '✓' : ''}
                      </span>
                      <div className="offer-body">
                        <strong>
                          {getCityName(t.from)} ↔ {getCityName(t.to)}
                        </strong>
                        <span className="offer-sub">
                          {t.tier === 'long' ? 'Long Route' : 'Short Route'}
                          {prog?.status === 'connected' ? ' · Already Connected!' : ''}
                        </span>
                      </div>
                      <span className="ticket-pts">+{t.points}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="btn btn--primary"
                disabled={checkedTicketIds.length < pendingTickets.minKeep}
                onClick={handleConfirmTickets}
                data-testid="confirm-tickets-btn"
              >
                Keep {checkedTicketIds.length} Ticket{checkedTicketIds.length === 1 ? '' : 's'}
              </button>
            </div>
          )}

          {/* CONDUCTOR SCOREBOARD (ALWAYS VISIBLE) */}
          <div className="panel-card players-card">
            <div className="panel-heading">
              <h3>Conductors</h3>
              <span className="muted-chip">Track Pts · Trains</span>
            </div>
            <div className="players-list">
              {game.players.map((p, idx) => {
                const isActive = game.phase === 'playing' && idx === game.currentPlayerIndex;
                const isYou = p.id === game.viewerId;
                return (
                  <div
                    key={p.id}
                    className={`player-row ${isActive ? 'player-row--active' : ''} ${
                      isYou ? 'player-row--you' : ''
                    }`}
                  >
                    <div className="player-row__left">
                      <PlayerBadge color={p.color} size="sm" />
                      <div>
                        <strong>
                          {p.name}
                          {isYou ? ' (You)' : ''}
                        </strong>
                        <div className="player-row__sub">
                          <span>🃏 {p.handCount}</span>
                          <span>🎟️ {p.ticketCount}</span>
                          {!p.connected && !p.isBot && <span className="warn-txt">Reconnecting</span>}
                        </div>
                      </div>
                    </div>
                    <div className="player-row__stats">
                      <strong className="track-pts">{p.trackPoints} pts</strong>
                      <span className={`trains-left ${p.trainsLeft <= 4 ? 'trains-left--low' : ''}`}>
                        🚂 {p.trainsLeft}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* MOBILE TAB SWITCHER */}
          <div className="mobile-tabs" role="tablist" aria-label="Game controls">
            {(
              [
                { id: 'market', label: 'Market' },
                { id: 'hand', label: `Hand (${game.self.hand.length})` },
                { id: 'tickets', label: `Tickets (${game.self.tickets.length})` },
                { id: 'routes', label: `Claim (${affordableRouteIds.size})` },
              ] as Array<{ id: MobileTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mobileTab === tab.id}
                className={`mobile-tab-btn ${mobileTab === tab.id ? 'mobile-tab-btn--active' : ''}`}
                onClick={() => setMobileTab(tab.id)}
                data-testid={`tab-${tab.id}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* MARKET CARD PANEL */}
          <div className={`panel-card ${mobileTab === 'market' ? '' : 'desktop-only'}`}>
            {renderMarketPanel()}
          </div>

          {/* MOBILE HAND PANEL */}
          <div className={`panel-card mobile-only ${mobileTab === 'hand' ? '' : 'hidden-mobile'}`}>
            {renderHandPanel()}
          </div>

          {/* SECRET TICKETS PANEL */}
          <div className={`panel-card ${mobileTab === 'tickets' ? '' : 'desktop-only'}`}>
            <div className="panel-heading">
              <h3>Your Secret Tickets ({game.self.tickets.length})</h3>
              <span className="muted-chip">Tap to spotlight</span>
            </div>
            {renderTicketCardList()}
          </div>

          {/* ACCESSIBLE OPEN CORRIDORS LIST */}
          <div className={`panel-card ${mobileTab === 'routes' ? '' : 'desktop-only'}`}>
            {renderAccessibleRoutesPanel()}
          </div>
        </aside>
      </main>

      {showRules && <RulesModal mode={game.mode} onClose={() => setShowRules(false)} />}

      {game.phase === 'finished' && (
        <EndgameModal
          game={game}
          canRematch={canHostRematch}
          onRematch={() => {
            if (isMultiplayer) {
              sendWs({ type: 'rematch' });
            } else {
              handleStartSolo();
            }
          }}
          onExitHome={handleExitHome}
        />
      )}
    </div>
  );
};
