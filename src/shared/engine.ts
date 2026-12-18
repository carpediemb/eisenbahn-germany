import {
  COLOR_STYLES,
  getCityName,
  getMap,
  ROUTE_POINTS,
  TRAIN_COLORS,
} from './maps';
import type {
  AiProfile,
  ClientGameState,
  GameAction,
  GameMode,
  GameState,
  MapDefinition,
  MoveRecord,
  PaymentOption,
  PlayerColorId,
  PlayerFinalScore,
  PlayerState,
  RouteDef,
  TicketDef,
  TrainColor,
} from './types';

export interface PlayerSetupInput {
  id: string;
  name: string;
  color: PlayerColorId;
  isBot: boolean;
  aiProfile?: AiProfile;
  connected?: boolean;
}

export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createTrainDeck(): TrainColor[] {
  const deck: TrainColor[] = [];
  for (const color of TRAIN_COLORS) {
    for (let i = 0; i < 12; i++) deck.push(color);
  }
  for (let i = 0; i < 14; i++) deck.push('wild');
  return shuffle(deck);
}

function drawTopTrainCard(state: GameState): TrainColor | null {
  if (state.trainDeck.length === 0 && state.discardPile.length > 0) {
    state.trainDeck = shuffle(state.discardPile);
    state.discardPile = [];
  }
  return state.trainDeck.pop() ?? null;
}

function refillMarket(state: GameState, allowFlush = true): boolean {
  for (let i = 0; i < 5; i++) {
    if (!state.market[i]) {
      state.market[i] = drawTopTrainCard(state);
    }
  }
  if (!allowFlush) return false;
  const wildCount = state.market.filter((c) => c === 'wild').length;
  if (wildCount >= 3) {
    // Only flush if enough cards exist across deck + discard to deal a fresh market
    const available = state.trainDeck.length + state.discardPile.length;
    if (available >= 5) {
      for (let i = 0; i < 5; i++) {
        const c = state.market[i];
        if (c) state.discardPile.push(c);
        state.market[i] = null;
      }
      // Cap at 1 flush per refill to avoid infinite loops
      for (let i = 0; i < 5; i++) {
        state.market[i] = drawTopTrainCard(state);
      }
      return true;
    }
  }
  return false;
}

export function createInitialGameState(
  mode: GameMode,
  setupPlayers: PlayerSetupInput[],
  startingPlayerIndex = 0
): GameState {
  const map = getMap(mode);
  const trainDeck = createTrainDeck();
  const shortTicketDeck = shuffle([...map.shortTickets]);
  const longTicketDeck = shuffle([...map.longTickets]);

  const players: PlayerState[] = setupPlayers.map((p) => {
    const hand: TrainColor[] = [];
    for (let i = 0; i < 4; i++) {
      const card = trainDeck.pop();
      if (card) hand.push(card);
    }

    // Default credible opening offer: 3 Short + 1 Long, keep at least 2
    const offer: TicketDef[] = [];
    for (let i = 0; i < 3; i++) {
      const t = shortTicketDeck.pop();
      if (t) offer.push(t);
    }
    const longT = longTicketDeck.pop();
    if (longT) offer.push(longT);

    return {
      id: p.id,
      name: p.name,
      color: p.color,
      isBot: p.isBot,
      aiProfile: p.aiProfile,
      connected: p.connected ?? true,
      trainsLeft: map.startingTrains,
      trackPoints: 0,
      hand: sortHand(hand),
      tickets: [],
      pendingTickets: {
        tickets: offer,
        minKeep: Math.min(2, offer.length),
        isInitial: true,
      },
      completedInitialTickets: false,
    };
  });

  const market: (TrainColor | null)[] = [null, null, null, null, null];
  const state: GameState = {
    matchId: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    revision: 1,
    mode,
    phase: 'setup_tickets',
    players,
    currentPlayerIndex: startingPlayerIndex % Math.max(1, players.length),
    turnSubState: 'choosing_action',
    drawsRemaining: 0,
    trainDeck,
    discardPile: [],
    market,
    shortTicketDeck,
    longTicketDeck,
    claimedRoutes: {},
    finalRoundTriggerId: null,
    finalTurnsRemaining: null,
    consecutiveForcedPasses: 0,
    lastMove: null,
    moveLog: [],
    finalScores: null,
  };

  refillMarket(state, true);

  // Auto-select opening tickets for AI bots immediately so humans don't wait on setup
  for (const player of state.players) {
    if (player.isBot && player.pendingTickets) {
      const chosen = pickBotInitialTickets(player.pendingTickets.tickets, map);
      commitTicketKeep(state, player, chosen);
    }
  }
  checkSetupComplete(state);

  return state;
}

function pickBotInitialTickets(offer: TicketDef[], map: MapDefinition): string[] {
  // Prefer keeping 2 tickets that share a region or city, or lowest-cost pair + optionally a 3rd short
  const shorts = offer.filter((t) => t.tier === 'short');
  const longs = offer.filter((t) => t.tier === 'long');
  if (shorts.length >= 2) {
    // Sort by shortest points so bots reliably complete them
    const sorted = [...shorts].sort((a, b) => a.points - b.points);
    const keep = [sorted[0].id, sorted[1].id];
    if (longs.length > 0 && map.startingTrains >= 30 && Math.random() < 0.5) {
      keep.push(longs[0].id);
    }
    return keep;
  }
  return offer.slice(0, Math.min(2, offer.length)).map((t) => t.id);
}

export function sortHand(hand: TrainColor[]): TrainColor[] {
  const order: Record<TrainColor, number> = {
    wild: 0,
    red: 1,
    orange: 2,
    yellow: 3,
    green: 4,
    blue: 5,
    pink: 6,
    black: 7,
    white: 8,
  };
  return [...hand].sort((a, b) => order[a] - order[b]);
}

export function countHand(hand: TrainColor[]): Record<TrainColor, number> {
  const counts: Record<TrainColor, number> = {
    red: 0,
    blue: 0,
    green: 0,
    yellow: 0,
    orange: 0,
    pink: 0,
    black: 0,
    white: 0,
    wild: 0,
  };
  for (const c of hand) counts[c] = (counts[c] ?? 0) + 1;
  return counts;
}

export function isRouteOpenForPlayer(
  state: Pick<GameState, 'claimedRoutes' | 'players'>,
  playerId: string,
  route: RouteDef
): { open: boolean; reason?: string } {
  if (state.claimedRoutes[route.id]) {
    return { open: false, reason: 'Already claimed' };
  }
  if (route.doubleId) {
    const siblingOwner = state.claimedRoutes[route.doubleId];
    if (siblingOwner) {
      if (state.players.length <= 3) {
        return { open: false, reason: 'Parallel track closed in 2–3 player matches' };
      }
      if (siblingOwner === playerId) {
        return { open: false, reason: 'You already own the parallel track' };
      }
    }
  }
  return { open: true };
}

export function getLegalPaymentOptions(hand: TrainColor[], route: RouteDef): PaymentOption[] {
  const counts = countHand(hand);
  const wilds = counts.wild;
  const len = route.length;
  const options: PaymentOption[] = [];

  if (route.color !== 'gray') {
    const color = route.color;
    const have = counts[color];
    if (have + wilds < len) return [];
    const minWilds = Math.max(0, len - have);
    const maxWilds = Math.min(len, wilds);
    for (let w = minWilds; w <= maxWilds; w++) {
      const cCount = len - w;
      const cards: TrainColor[] = [
        ...Array<TrainColor>(cCount).fill(color),
        ...Array<TrainColor>(w).fill('wild'),
      ];
      const label =
        w === 0
          ? `${cCount} ${COLOR_STYLES[color].label}`
          : cCount === 0
            ? `${w} Wild`
            : `${cCount} ${COLOR_STYLES[color].label} + ${w} Wild`;
      options.push({
        id: `${color}_${cCount}_${w}`,
        primaryColor: cCount > 0 ? color : 'wild',
        colorCount: cCount,
        wildCount: w,
        cards,
        label,
      });
    }
    return options;
  }

  // Gray route: any single color + wilds
  const candidateColors = [...TRAIN_COLORS].sort((a, b) => counts[b] - counts[a]);
  for (const color of candidateColors) {
    const have = counts[color];
    if (have === 0 || have + wilds < len) continue;
    const minWilds = Math.max(0, len - have);
    const cCount = len - minWilds;
    const cards: TrainColor[] = [
      ...Array<TrainColor>(cCount).fill(color),
      ...Array<TrainColor>(minWilds).fill('wild'),
    ];
    const label =
      minWilds === 0
        ? `${cCount} ${COLOR_STYLES[color].label}`
        : `${cCount} ${COLOR_STYLES[color].label} + ${minWilds} Wild`;
    options.push({
      id: `${color}_${cCount}_${minWilds}`,
      primaryColor: color,
      colorCount: cCount,
      wildCount: minWilds,
      cards,
      label,
    });
  }

  if (wilds >= len) {
    options.push({
      id: `wild_0_${len}`,
      primaryColor: 'wild',
      colorCount: 0,
      wildCount: len,
      cards: Array<TrainColor>(len).fill('wild'),
      label: `${len} Wild`,
    });
  }

  // Sort by fewest wilds first, then larger color reserve
  options.sort((a, b) => {
    if (a.wildCount !== b.wildCount) return a.wildCount - b.wildCount;
    const aCount = a.primaryColor === 'wild' ? 0 : counts[a.primaryColor];
    const bCount = b.primaryColor === 'wild' ? 0 : counts[b.primaryColor];
    return bCount - aCount;
  });

  return options;
}

export function getClaimShortfallText(
  hand: TrainColor[],
  route: RouteDef,
  trainsLeft: number
): string {
  if (trainsLeft < route.length) {
    return `Need ${route.length} trains (have ${trainsLeft})`;
  }
  const counts = countHand(hand);
  const wilds = counts.wild;
  if (route.color !== 'gray') {
    const have = counts[route.color] + wilds;
    const missing = route.length - have;
    return `Need ${missing} more ${COLOR_STYLES[route.color].label} or Wild`;
  }
  let best = wilds;
  for (const c of TRAIN_COLORS) {
    best = Math.max(best, counts[c] + wilds);
  }
  const missing = route.length - best;
  return `Need ${missing} more matching card${missing === 1 ? '' : 's'}`;
}

export function isTicketConnected(
  claimedRoutes: Record<string, string>,
  playerId: string,
  map: MapDefinition,
  fromCity: string,
  toCity: string
): boolean {
  if (fromCity === toCity) return true;
  const adj = new Map<string, string[]>();
  for (const r of map.routes) {
    if (claimedRoutes[r.id] !== playerId) continue;
    if (!adj.has(r.from)) adj.set(r.from, []);
    if (!adj.has(r.to)) adj.set(r.to, []);
    adj.get(r.from)!.push(r.to);
    adj.get(r.to)!.push(r.from);
  }
  const visited = new Set<string>([fromCity]);
  const queue = [fromCity];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const nxt of adj.get(curr) ?? []) {
      if (nxt === toCity) return true;
      if (!visited.has(nxt)) {
        visited.add(nxt);
        queue.push(nxt);
      }
    }
  }
  return false;
}

export interface TicketProgressEstimate {
  status: 'connected' | 'open' | 'blocked';
  /** Estimated additional trains required on open tracks (0 if connected, Infinity if blocked) */
  trainsNeeded: number;
  /** Open route IDs along one shortest feasible path */
  suggestedRouteIds: string[];
}

export function evaluateTicketProgress(
  state: Pick<GameState, 'mode' | 'claimedRoutes' | 'players'>,
  playerId: string,
  ticket: TicketDef
): TicketProgressEstimate {
  const map = getMap(state.mode);
  if (isTicketConnected(state.claimedRoutes, playerId, map, ticket.from, ticket.to)) {
    return { status: 'connected', trainsNeeded: 0, suggestedRouteIds: [] };
  }

  // Dijkstra: owned edges cost 0, open legal edges cost route.length
  const adj = new Map<string, Array<{ to: string; cost: number; routeId: string; owned: boolean }>>();
  for (const r of map.routes) {
    const owner = state.claimedRoutes[r.id];
    let cost: number | null = null;
    let owned = false;
    if (owner === playerId) {
      cost = 0;
      owned = true;
    } else if (!owner && isRouteOpenForPlayer(state, playerId, r).open) {
      cost = r.length;
    }
    if (cost === null) continue;
    if (!adj.has(r.from)) adj.set(r.from, []);
    if (!adj.has(r.to)) adj.set(r.to, []);
    adj.get(r.from)!.push({ to: r.to, cost, routeId: r.id, owned });
    adj.get(r.to)!.push({ to: r.from, cost, routeId: r.id, owned });
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, { city: string; routeId: string; owned: boolean }>();
  const unvisited = new Set<string>(map.cities.map((c) => c.id));
  dist.set(ticket.from, 0);

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let bestD = Infinity;
    for (const c of unvisited) {
      const d = dist.get(c) ?? Infinity;
      if (d < bestD) {
        bestD = d;
        curr = c;
      }
    }
    if (!curr || bestD === Infinity) break;
    unvisited.delete(curr);
    if (curr === ticket.to) break;

    for (const edge of adj.get(curr) ?? []) {
      if (!unvisited.has(edge.to)) continue;
      const nd = bestD + edge.cost;
      if (nd < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, nd);
        prev.set(edge.to, { city: curr, routeId: edge.routeId, owned: edge.owned });
      }
    }
  }

  const totalCost = dist.get(ticket.to) ?? Infinity;
  if (!Number.isFinite(totalCost)) {
    return { status: 'blocked', trainsNeeded: Infinity, suggestedRouteIds: [] };
  }

  const suggestedRouteIds: string[] = [];
  let walk: string | undefined = ticket.to;
  while (walk && walk !== ticket.from) {
    const step = prev.get(walk);
    if (!step) break;
    if (!step.owned) suggestedRouteIds.push(step.routeId);
    walk = step.city;
  }

  return {
    status: 'open',
    trainsNeeded: totalCost,
    suggestedRouteIds: suggestedRouteIds.reverse(),
  };
}

export function computeLongestContinuousLine(
  claimedRoutes: Record<string, string>,
  playerId: string,
  map: MapDefinition
): number {
  const owned = map.routes.filter((r) => claimedRoutes[r.id] === playerId);
  if (owned.length === 0) return 0;

  const adj = new Map<string, RouteDef[]>();
  for (const r of owned) {
    if (!adj.has(r.from)) adj.set(r.from, []);
    if (!adj.has(r.to)) adj.set(r.to, []);
    adj.get(r.from)!.push(r);
    adj.get(r.to)!.push(r);
  }

  let best = 0;
  const used = new Set<string>();

  function dfs(city: string, lengthSoFar: number) {
    if (lengthSoFar > best) best = lengthSoFar;
    const edges = adj.get(city);
    if (!edges) return;
    for (const edge of edges) {
      if (used.has(edge.id)) continue;
      used.add(edge.id);
      const nextCity = edge.from === city ? edge.to : edge.from;
      dfs(nextCity, lengthSoFar + edge.length);
      used.delete(edge.id);
    }
  }

  for (const city of adj.keys()) {
    dfs(city, 0);
  }
  return best;
}

function addMove(state: GameState, player: PlayerState, text: string, routeId?: string) {
  const rec: MoveRecord = {
    id: state.moveLog.length + 1,
    playerId: player.id,
    playerName: player.name,
    playerColor: player.color,
    text,
    routeId,
    timestamp: Date.now(),
  };
  state.lastMove = rec;
  state.moveLog.push(rec);
  if (state.moveLog.length > 40) {
    state.moveLog = state.moveLog.slice(-40);
  }
}

function commitTicketKeep(state: GameState, player: PlayerState, ticketIds: string[]): string | null {
  const pending = player.pendingTickets;
  if (!pending) return 'No pending destination tickets to confirm.';
  const uniqueIds = Array.from(new Set(ticketIds));
  if (uniqueIds.length < pending.minKeep) {
    return `You must keep at least ${pending.minKeep} ticket${pending.minKeep > 1 ? 's' : ''}.`;
  }
  const offerMap = new Map(pending.tickets.map((t) => [t.id, t]));
  for (const id of uniqueIds) {
    if (!offerMap.has(id)) return 'Invalid ticket selection.';
  }

  const kept: TicketDef[] = [];
  const returned: TicketDef[] = [];
  for (const t of pending.tickets) {
    if (uniqueIds.includes(t.id)) kept.push(t);
    else returned.push(t);
  }

  player.tickets.push(...kept);
  // Return rejected tickets to the bottom of their respective decks
  for (const r of returned) {
    if (r.tier === 'short') state.shortTicketDeck.unshift(r);
    else state.longTicketDeck.unshift(r);
  }

  player.pendingTickets = null;
  if (pending.isInitial) {
    player.completedInitialTickets = true;
    addMove(state, player, `${player.name} kept ${kept.length} opening tickets`);
  } else {
    addMove(state, player, `${player.name} kept ${kept.length} new destination ticket${kept.length > 1 ? 's' : ''}`);
  }
  return null;
}

function checkSetupComplete(state: GameState) {
  if (state.phase === 'setup_tickets' && state.players.every((p) => p.completedInitialTickets)) {
    state.phase = 'playing';
    state.turnSubState = 'choosing_action';
    state.drawsRemaining = 0;
  }
}

function hasAnyLegalDraw(state: GameState, isSecondDraw: boolean): boolean {
  if (state.trainDeck.length + state.discardPile.length > 0) return true;
  for (const card of state.market) {
    if (!card) continue;
    if (isSecondDraw && card === 'wild') continue;
    return true;
  }
  return false;
}

export function hasAnyLegalAction(state: GameState, playerId: string): boolean {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return false;
  if (hasAnyLegalDraw(state, false)) return true;
  if (state.shortTicketDeck.length + state.longTicketDeck.length > 0) return true;
  const map = getMap(state.mode);
  for (const route of map.routes) {
    if (player.trainsLeft < route.length) continue;
    if (!isRouteOpenForPlayer(state, playerId, route).open) continue;
    if (getLegalPaymentOptions(player.hand, route).length > 0) return true;
  }
  return false;
}

function finishGame(state: GameState) {
  const map = getMap(state.mode);
  state.phase = 'finished';
  state.turnSubState = 'choosing_action';

  const rawScores = state.players.map((p) => {
    const completedTickets: Array<{ ticket: TicketDef; completed: true }> = [];
    const failedTickets: Array<{ ticket: TicketDef; completed: false }> = [];
    let ticketNetPoints = 0;

    for (const t of p.tickets) {
      const done = isTicketConnected(state.claimedRoutes, p.id, map, t.from, t.to);
      if (done) {
        completedTickets.push({ ticket: t, completed: true });
        ticketNetPoints += t.points;
      } else {
        failedTickets.push({ ticket: t, completed: false });
        ticketNetPoints -= t.points;
      }
    }

    const longestLineLength = computeLongestContinuousLine(state.claimedRoutes, p.id, map);
    return {
      player: p,
      completedTickets,
      failedTickets,
      ticketNetPoints,
      longestLineLength,
      completedTicketCount: completedTickets.length,
    };
  });

  const maxLongest = Math.max(0, ...rawScores.map((s) => s.longestLineLength));
  const maxCompleted = Math.max(0, ...rawScores.map((s) => s.completedTicketCount));

  const finalScores: PlayerFinalScore[] = rawScores.map((s) => {
    const longestLineBonus = maxLongest > 0 && s.longestLineLength === maxLongest ? map.bonusLongest : 0;
    const globetrotterBonus =
      maxCompleted > 0 && s.completedTicketCount === maxCompleted ? map.bonusGlobetrotter : 0;
    const totalScore = s.player.trackPoints + s.ticketNetPoints + longestLineBonus + globetrotterBonus;
    return {
      playerId: s.player.id,
      name: s.player.name,
      color: s.player.color,
      isBot: s.player.isBot,
      trackPoints: s.player.trackPoints,
      completedTickets: s.completedTickets,
      failedTickets: s.failedTickets,
      ticketNetPoints: s.ticketNetPoints,
      longestLineLength: s.longestLineLength,
      longestLineBonus,
      completedTicketCount: s.completedTicketCount,
      globetrotterBonus,
      totalScore,
      rank: 1,
      isWinner: false,
    };
  });

  // Sort by totalScore desc, then completedTicketCount desc, then longestLineLength desc
  finalScores.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.completedTicketCount !== a.completedTicketCount) {
      return b.completedTicketCount - a.completedTicketCount;
    }
    return b.longestLineLength - a.longestLineLength;
  });

  const top = finalScores[0];
  let currentRank = 1;
  finalScores.forEach((s, idx) => {
    if (
      idx > 0 &&
      (s.totalScore !== finalScores[idx - 1].totalScore ||
        s.completedTicketCount !== finalScores[idx - 1].completedTicketCount)
    ) {
      currentRank = idx + 1;
    }
    s.rank = currentRank;
    s.isWinner =
      s.totalScore === top.totalScore && s.completedTicketCount === top.completedTicketCount;
  });

  state.finalScores = finalScores;
}

function advanceTurn(state: GameState, wasForcedPass = false) {
  if (wasForcedPass) {
    state.consecutiveForcedPasses += 1;
    if (state.consecutiveForcedPasses >= state.players.length) {
      finishGame(state);
      return;
    }
  } else {
    state.consecutiveForcedPasses = 0;
  }

  if (state.finalTurnsRemaining !== null) {
    state.finalTurnsRemaining -= 1;
    if (state.finalTurnsRemaining <= 0) {
      finishGame(state);
      return;
    }
  }

  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.turnSubState = 'choosing_action';
  state.drawsRemaining = 0;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  state: GameState;
  ticketJustCompleted?: boolean;
  finalRoundJustTriggered?: boolean;
}

export function applyGameAction(
  prevState: GameState,
  playerId: string,
  action: GameAction
): ActionResult {
  const state: GameState = structuredClone(prevState);

  if (state.phase === 'finished') {
    return { ok: false, error: 'The match has already ended.', state: prevState };
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return { ok: false, error: 'Player not found in this match.', state: prevState };
  }

  // Simultaneous opening ticket confirmation
  if (state.phase === 'setup_tickets') {
    if (action.type !== 'keep_tickets') {
      return { ok: false, error: 'Confirm your opening destination tickets first.', state: prevState };
    }
    const err = commitTicketKeep(state, player, action.ticketIds);
    if (err) return { ok: false, error: err, state: prevState };
    checkSetupComplete(state);
    state.revision += 1;
    return { ok: true, state };
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) {
    return { ok: false, error: `It is currently ${activePlayer?.name ?? 'another player'}'s turn.`, state: prevState };
  }

  // Mid-game pending ticket pick
  if (state.turnSubState === 'choosing_tickets') {
    if (action.type !== 'keep_tickets') {
      return { ok: false, error: 'Please select which drawn destination tickets to keep.', state: prevState };
    }
    const err = commitTicketKeep(state, player, action.ticketIds);
    if (err) return { ok: false, error: err, state: prevState };
    advanceTurn(state, false);
    state.revision += 1;
    return { ok: true, state };
  }

  // Handle drawing second card
  if (state.turnSubState === 'drawing_second_card') {
    if (action.type === 'draw_market') {
      const card = state.market[action.slotIndex];
      if (!card) return { ok: false, error: 'That market slot is empty.', state: prevState };
      if (card === 'wild') {
        return { ok: false, error: 'A face-up Wild Locomotive cannot be taken as your second card.', state: prevState };
      }
      player.hand = sortHand([...player.hand, card]);
      state.market[action.slotIndex] = null;
      const flushed = refillMarket(state, true);
      addMove(
        state,
        player,
        `${player.name} drew ${COLOR_STYLES[card].label}${flushed ? ' (market refreshed!)' : ''}`
      );
      advanceTurn(state, false);
      state.revision += 1;
      return { ok: true, state };
    }

    if (action.type === 'draw_blind') {
      const card = drawTopTrainCard(state);
      if (!card) {
        if (!hasAnyLegalDraw(state, true)) {
          advanceTurn(state, false);
          state.revision += 1;
          return { ok: true, state };
        }
        return { ok: false, error: 'The blind deck is empty.', state: prevState };
      }
      player.hand = sortHand([...player.hand, card]);
      addMove(state, player, `${player.name} drew a blind card`);
      advanceTurn(state, false);
      state.revision += 1;
      return { ok: true, state };
    }

    return { ok: false, error: 'Draw your second train card to finish your turn.', state: prevState };
  }

  // Choosing main action
  if (action.type === 'draw_market') {
    const card = state.market[action.slotIndex];
    if (!card) return { ok: false, error: 'That market slot is empty.', state: prevState };
    player.hand = sortHand([...player.hand, card]);
    state.market[action.slotIndex] = null;
    const flushed = refillMarket(state, true);

    if (card === 'wild') {
      addMove(
        state,
        player,
        `${player.name} took a face-up Wild Locomotive${flushed ? ' (market refreshed!)' : ''}`
      );
      advanceTurn(state, false);
    } else if (!hasAnyLegalDraw(state, true)) {
      addMove(state, player, `${player.name} drew ${COLOR_STYLES[card].label} (no second card available)`);
      advanceTurn(state, false);
    } else {
      state.turnSubState = 'drawing_second_card';
      state.drawsRemaining = 1;
      addMove(
        state,
        player,
        `${player.name} drew ${COLOR_STYLES[card].label} (1 draw left)${flushed ? ' · market refreshed' : ''}`
      );
    }
    state.revision += 1;
    return { ok: true, state };
  }

  if (action.type === 'draw_blind') {
    const card = drawTopTrainCard(state);
    if (!card) {
      return { ok: false, error: 'The train deck is empty.', state: prevState };
    }
    player.hand = sortHand([...player.hand, card]);
    if (!hasAnyLegalDraw(state, true)) {
      addMove(state, player, `${player.name} drew a blind card`);
      advanceTurn(state, false);
    } else {
      state.turnSubState = 'drawing_second_card';
      state.drawsRemaining = 1;
      addMove(state, player, `${player.name} drew from the deck (1 draw left)`);
    }
    state.revision += 1;
    return { ok: true, state };
  }

  if (action.type === 'claim_route') {
    const map = getMap(state.mode);
    const route = map.routes.find((r) => r.id === action.routeId);
    if (!route) return { ok: false, error: 'Unknown route.', state: prevState };

    const openCheck = isRouteOpenForPlayer(state, playerId, route);
    if (!openCheck.open) return { ok: false, error: openCheck.reason ?? 'Route unavailable.', state: prevState };

    if (player.trainsLeft < route.length) {
      return { ok: false, error: `Not enough trains left (need ${route.length}, have ${player.trainsLeft}).`, state: prevState };
    }

    // Validate payment cards
    if (action.paymentCards.length !== route.length) {
      return { ok: false, error: `Must spend exactly ${route.length} cards.`, state: prevState };
    }
    const nonWilds = action.paymentCards.filter((c) => c !== 'wild');
    const uniqueColors = new Set(nonWilds);
    if (uniqueColors.size > 1) {
      return { ok: false, error: 'All non-wild cards must be the same color.', state: prevState };
    }
    if (route.color !== 'gray' && nonWilds.some((c) => c !== route.color)) {
      return { ok: false, error: `This track requires ${COLOR_STYLES[route.color].label} cards or Wilds.`, state: prevState };
    }

    // Verify player holds those exact cards and remove them
    const nextHand = [...player.hand];
    for (const card of action.paymentCards) {
      const idx = nextHand.indexOf(card);
      if (idx === -1) {
        return { ok: false, error: 'You do not have those cards in hand.', state: prevState };
      }
      nextHand.splice(idx, 1);
    }

    // Track previously completed tickets to detect new completion chime!
    const prevCompletedCount = player.tickets.filter((t) =>
      isTicketConnected(state.claimedRoutes, playerId, map, t.from, t.to)
    ).length;

    player.hand = sortHand(nextHand);
    state.discardPile.push(...action.paymentCards);
    state.claimedRoutes[route.id] = player.id;
    player.trainsLeft -= route.length;
    const pts = ROUTE_POINTS[route.length] ?? route.length;
    player.trackPoints += pts;

    const nextCompletedCount = player.tickets.filter((t) =>
      isTicketConnected(state.claimedRoutes, playerId, map, t.from, t.to)
    ).length;
    const ticketJustCompleted = nextCompletedCount > prevCompletedCount;

    let finalRoundJustTriggered = false;
    if (state.finalRoundTriggerId === null && player.trainsLeft <= 2) {
      state.finalRoundTriggerId = player.id;
      // Everyone gets 1 remaining turn, starting with next seat and ending with triggerer
      state.finalTurnsRemaining = state.players.length + 1; // decremented in advanceTurn below to state.players.length
      finalRoundJustTriggered = true;
    }

    addMove(
      state,
      player,
      `${player.name} claimed ${getCityName(route.from)} – ${getCityName(route.to)} (+${pts} pts)${
        finalRoundJustTriggered ? ' · FINAL ROUND!' : ''
      }`,
      route.id
    );

    advanceTurn(state, false);
    state.revision += 1;
    return { ok: true, state, ticketJustCompleted, finalRoundJustTriggered };
  }

  if (action.type === 'request_tickets') {
    const totalRequested = action.shortCount + action.longCount;
    const totalAvail = state.shortTicketDeck.length + state.longTicketDeck.length;
    if (totalAvail === 0) {
      return { ok: false, error: 'No destination tickets remain in either deck.', state: prevState };
    }
    const maxDraw = Math.min(3, totalAvail);
    if (
      action.shortCount < 0 ||
      action.longCount < 0 ||
      totalRequested < 1 ||
      totalRequested > maxDraw
    ) {
      return { ok: false, error: `Choose up to ${maxDraw} tickets across Short and Long decks.`, state: prevState };
    }

    const drawn: TicketDef[] = [];
    for (let i = 0; i < action.shortCount && state.shortTicketDeck.length > 0; i++) {
      drawn.push(state.shortTicketDeck.pop()!);
    }
    for (let i = 0; i < action.longCount && state.longTicketDeck.length > 0; i++) {
      drawn.push(state.longTicketDeck.pop()!);
    }
    // Top up from the other deck if requested deck ran short
    while (drawn.length < totalRequested && state.shortTicketDeck.length > 0) {
      drawn.push(state.shortTicketDeck.pop()!);
    }
    while (drawn.length < totalRequested && state.longTicketDeck.length > 0) {
      drawn.push(state.longTicketDeck.pop()!);
    }

    if (drawn.length === 0) {
      return { ok: false, error: 'No tickets available to draw.', state: prevState };
    }

    player.pendingTickets = {
      tickets: drawn,
      minKeep: 1,
      isInitial: false,
    };
    state.turnSubState = 'choosing_tickets';
    state.revision += 1;
    return { ok: true, state };
  }

  if (action.type === 'pass_turn') {
    if (hasAnyLegalAction(state, playerId)) {
      return { ok: false, error: 'You still have legal moves available.', state: prevState };
    }
    addMove(state, player, `${player.name} passed (no legal moves)`);
    advanceTurn(state, true);
    state.revision += 1;
    return { ok: true, state };
  }

  return { ok: false, error: 'Unsupported action.', state: prevState };
}

export function projectStateForPlayer(state: GameState, viewerId: string): ClientGameState {
  const selfPlayer = state.players.find((p) => p.id === viewerId) ?? null;
  const revealAllTickets = state.phase === 'finished';

  return {
    matchId: state.matchId,
    revision: state.revision,
    mode: state.mode,
    phase: state.phase,
    viewerId,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      isBot: p.isBot,
      aiProfile: p.aiProfile,
      connected: p.connected,
      trainsLeft: p.trainsLeft,
      trackPoints: p.trackPoints,
      handCount: p.hand.length,
      ticketCount: p.tickets.length,
      completedInitialTickets: p.completedInitialTickets,
      tickets: revealAllTickets ? p.tickets : undefined,
    })),
    self: selfPlayer
      ? {
          id: selfPlayer.id,
          hand: [...selfPlayer.hand],
          tickets: [...selfPlayer.tickets],
          pendingTickets: selfPlayer.pendingTickets
            ? {
                ...selfPlayer.pendingTickets,
                tickets: [...selfPlayer.pendingTickets.tickets],
              }
            : null,
        }
      : null,
    currentPlayerIndex: state.currentPlayerIndex,
    turnSubState: state.turnSubState,
    drawsRemaining: state.drawsRemaining,
    trainDeckCount: state.trainDeck.length,
    discardCount: state.discardPile.length,
    market: [...state.market],
    shortTicketDeckCount: state.shortTicketDeck.length,
    longTicketDeckCount: state.longTicketDeck.length,
    claimedRoutes: { ...state.claimedRoutes },
    finalRoundTriggerId: state.finalRoundTriggerId,
    finalTurnsRemaining: state.finalTurnsRemaining,
    lastMove: state.lastMove,
    moveLog: state.moveLog.slice(-15),
    finalScores: state.finalScores,
  };
}
