export type TrainColor =
  | 'red'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'orange'
  | 'pink'
  | 'black'
  | 'white'
  | 'wild';

export type RouteColor = Exclude<TrainColor, 'wild'> | 'gray';

export type GameMode = 'quick' | 'standard';

export type PlayerColorId = 'crimson' | 'prussian' | 'forest' | 'ochre' | 'plum';

export type AiProfile = 'builder' | 'express';

export interface CityDef {
  id: string;
  name: string;
  /** X coordinate inside 900x1060 SVG atlas viewBox */
  x: number;
  /** Y coordinate inside 900x1060 SVG atlas viewBox */
  y: number;
  /** Label placement hint to prevent overlapping tracks */
  labelDx?: number;
  labelDy?: number;
  labelAnchor?: 'start' | 'middle' | 'end';
  region: 'north' | 'west' | 'central' | 'east' | 'south';
}

export interface RouteDef {
  id: string;
  from: string;
  to: string;
  length: number;
  color: RouteColor;
  /** If part of a double track between same two cities, sibling route id */
  doubleId?: string;
  /** -1 or +1 offset side for parallel tracks */
  parallelSide?: -1 | 1;
  /** Optional gentle curve offset perpendicular to segment */
  curve?: number;
}

export interface TicketDef {
  id: string;
  from: string;
  to: string;
  points: number;
  tier: 'short' | 'long';
}

export interface MapDefinition {
  mode: GameMode;
  title: string;
  subtitle: string;
  startingTrains: number;
  maxPlayers: number;
  bonusLongest: number;
  bonusGlobetrotter: number;
  cities: CityDef[];
  routes: RouteDef[];
  shortTickets: TicketDef[];
  longTickets: TicketDef[];
}

export interface PendingTicketDraw {
  tickets: TicketDef[];
  minKeep: number;
  isInitial: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  color: PlayerColorId;
  isBot: boolean;
  aiProfile?: AiProfile;
  connected: boolean;
  trainsLeft: number;
  trackPoints: number;
  hand: TrainColor[];
  tickets: TicketDef[];
  pendingTickets: PendingTicketDraw | null;
  completedInitialTickets: boolean;
}

export interface PublicPlayerState {
  id: string;
  name: string;
  color: PlayerColorId;
  isBot: boolean;
  aiProfile?: AiProfile;
  connected: boolean;
  trainsLeft: number;
  trackPoints: number;
  handCount: number;
  ticketCount: number;
  completedInitialTickets: boolean;
  /** Revealed only at game end */
  tickets?: TicketDef[];
}

export interface MoveRecord {
  id: number;
  playerId: string;
  playerName: string;
  playerColor: PlayerColorId;
  text: string;
  routeId?: string;
  timestamp: number;
}

export interface PlayerFinalScore {
  playerId: string;
  name: string;
  color: PlayerColorId;
  isBot: boolean;
  trackPoints: number;
  completedTickets: Array<{ ticket: TicketDef; completed: true }>;
  failedTickets: Array<{ ticket: TicketDef; completed: false }>;
  ticketNetPoints: number;
  longestLineLength: number;
  longestLineBonus: number;
  completedTicketCount: number;
  globetrotterBonus: number;
  totalScore: number;
  rank: number;
  isWinner: boolean;
}

export interface GameState {
  matchId: string;
  revision: number;
  mode: GameMode;
  phase: 'setup_tickets' | 'playing' | 'finished';
  players: PlayerState[];
  currentPlayerIndex: number;
  turnSubState: 'choosing_action' | 'drawing_second_card' | 'choosing_tickets';
  drawsRemaining: number;
  trainDeck: TrainColor[];
  discardPile: TrainColor[];
  market: (TrainColor | null)[];
  shortTicketDeck: TicketDef[];
  longTicketDeck: TicketDef[];
  claimedRoutes: Record<string, string>; // routeId -> playerId
  finalRoundTriggerId: string | null;
  finalTurnsRemaining: number | null;
  consecutiveForcedPasses: number;
  lastMove: MoveRecord | null;
  moveLog: MoveRecord[];
  finalScores: PlayerFinalScore[] | null;
  longestRouteEdgesByPlayer?: Record<string, string[]>;
}

export interface ClientGameState {
  matchId: string;
  revision: number;
  mode: GameMode;
  phase: 'setup_tickets' | 'playing' | 'finished';
  viewerId: string;
  players: PublicPlayerState[];
  self: {
    id: string;
    hand: TrainColor[];
    tickets: TicketDef[];
    pendingTickets: PendingTicketDraw | null;
  } | null;
  currentPlayerIndex: number;
  turnSubState: 'choosing_action' | 'drawing_second_card' | 'choosing_tickets';
  drawsRemaining: number;
  trainDeckCount: number;
  discardCount: number;
  market: (TrainColor | null)[];
  shortTicketDeckCount: number;
  longTicketDeckCount: number;
  claimedRoutes: Record<string, string>;
  finalRoundTriggerId: string | null;
  finalTurnsRemaining: number | null;
  lastMove: MoveRecord | null;
  moveLog: MoveRecord[];
  finalScores: PlayerFinalScore[] | null;
}

export interface PaymentOption {
  id: string;
  primaryColor: Exclude<TrainColor, 'wild'> | 'wild';
  colorCount: number;
  wildCount: number;
  cards: TrainColor[];
  label: string;
}

export type GameAction =
  | { type: 'keep_tickets'; ticketIds: string[]; actionId?: string }
  | { type: 'draw_market'; slotIndex: number; actionId?: string }
  | { type: 'draw_blind'; actionId?: string }
  | { type: 'claim_route'; routeId: string; paymentCards: TrainColor[]; actionId?: string }
  | { type: 'request_tickets'; shortCount: number; longCount: number; actionId?: string }
  | { type: 'pass_turn'; actionId?: string };

export interface LobbySeat {
  id: string;
  name: string;
  color: PlayerColorId;
  isBot: boolean;
  aiProfile?: AiProfile;
  isHost: boolean;
  connected: boolean;
  ready: boolean;
}

export interface RoomSnapshot {
  roomCode: string;
  status: 'lobby' | 'playing' | 'finished';
  mode: GameMode;
  turnTimerSec: number | null;
  seats: LobbySeat[];
  youSeatId: string | null;
  game: ClientGameState | null;
  error?: string;
}

export type ClientWsMessage =
  | { type: 'join'; name: string; playerToken?: string }
  | { type: 'set_mode'; mode: GameMode }
  | { type: 'set_timer'; turnTimerSec: number | null }
  | { type: 'set_color'; color: PlayerColorId }
  | { type: 'add_bot' }
  | { type: 'remove_bot'; botId: string }
  | { type: 'start_game' }
  | { type: 'rematch' }
  | { type: 'game_action'; action: GameAction }
  | { type: 'ping' };

export type ServerWsMessage =
  | { type: 'joined'; seatId: string; playerToken: string; snapshot: RoomSnapshot }
  | { type: 'snapshot'; snapshot: RoomSnapshot }
  | { type: 'error'; message: string }
  | { type: 'pong' };
