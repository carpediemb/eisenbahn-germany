import {
  countHand,
  evaluateTicketProgress,
  getLegalPaymentOptions,
  isRouteOpenForPlayer,
} from './engine';
import { getMap, ROUTE_POINTS } from './maps';
import type { GameAction, GameState, PlayerState, RouteDef, TrainColor } from './types';

/**
 * Fair AI Conductor decision engine.
 * Uses ONLY the AI's own hand, its own secret tickets, and public board state.
 * Supports two distinct tunings:
 *  - 'builder': focuses tightly on completing shortest-path ticket networks.
 *  - 'express': prioritizes high-value corridors (len >= 3) and aggressive closing once tickets are done.
 */
export function chooseBotAction(state: GameState, botId: string): GameAction {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return { type: 'pass_turn' };
  const map = getMap(state.mode);
  const profile = bot.aiProfile ?? 'builder';

  // 1. Confirm pending tickets if choosing_tickets
  if (bot.pendingTickets) {
    const scored = bot.pendingTickets.tickets.map((t) => {
      const prog = evaluateTicketProgress(state, botId, t);
      const penalty =
        prog.status === 'connected'
          ? -100
          : prog.status === 'blocked'
            ? 999
            : prog.trainsNeeded;
      return { ticket: t, prog, score: penalty - t.points * 0.4 };
    });
    scored.sort((a, b) => a.score - b.score);

    const keepIds: string[] = [];
    for (const item of scored) {
      if (keepIds.length < bot.pendingTickets.minKeep) {
        keepIds.push(item.ticket.id);
      } else if (
        item.prog.status === 'connected' ||
        (item.prog.status === 'open' && item.prog.trainsNeeded <= Math.max(3, bot.trainsLeft - 4))
      ) {
        keepIds.push(item.ticket.id);
      }
    }
    return { type: 'keep_tickets', ticketIds: keepIds };
  }

  // Compute desired routes for incomplete tickets
  const neededRouteIds = new Set<string>();
  let allTicketsDone = true;
  for (const ticket of bot.tickets) {
    const prog = evaluateTicketProgress(state, botId, ticket);
    if (prog.status === 'open') {
      allTicketsDone = false;
      for (const rid of prog.suggestedRouteIds) neededRouteIds.add(rid);
    }
  }

  const neededColors = new Set<TrainColor>();
  for (const r of map.routes) {
    if (neededRouteIds.has(r.id) && r.color !== 'gray') {
      neededColors.add(r.color);
    }
  }

  // 2. If mid-draw (drawing second card)
  if (state.turnSubState === 'drawing_second_card') {
    const bestSlot = pickBestMarketSlot(state, bot, neededColors, true);
    if (bestSlot !== null) return { type: 'draw_market', slotIndex: bestSlot };
    if (state.trainDeck.length + state.discardPile.length > 0) {
      return { type: 'draw_blind' };
    }
    // Fallback to any non-wild market card
    for (let i = 0; i < state.market.length; i++) {
      const c = state.market[i];
      if (c && c !== 'wild') return { type: 'draw_market', slotIndex: i };
    }
    return { type: 'draw_blind' };
  }

  // 3. Check claimable routes
  const claimable: Array<{ route: RouteDef; cards: TrainColor[]; priority: number }> = [];
  for (const route of map.routes) {
    if (bot.trainsLeft < route.length) continue;
    if (!isRouteOpenForPlayer(state, botId, route).open) continue;
    const options = getLegalPaymentOptions(bot.hand, route);
    if (options.length === 0) continue;

    const bestPay = options[0]; // fewest wilds
    const isNeeded = neededRouteIds.has(route.id);
    const pts = ROUTE_POINTS[route.length] ?? route.length;

    let priority = 0;
    if (isNeeded) {
      priority = 100 + route.length * 10 - bestPay.wildCount * 4;
    } else if (allTicketsDone || bot.trainsLeft <= 6 || bot.hand.length >= 10) {
      // Score points aggressively once tickets are complete or endgame approaches
      priority =
        profile === 'express'
          ? 60 + pts * 5 - bestPay.wildCount * 3
          : 40 + pts * 4 - bestPay.wildCount * 4;
    } else if (profile === 'express' && route.length >= 4 && bestPay.wildCount <= 1) {
      priority = 72 + pts * 3;
    }

    if (priority > 0) {
      claimable.push({ route, cards: bestPay.cards, priority });
    }
  }

  if (claimable.length > 0) {
    claimable.sort((a, b) => b.priority - a.priority);
    const top = claimable[0];
    // Builder prefers claiming needed routes immediately; if only filler and plenty of trains, maybe draw tickets
    if (top.priority >= 80 || bot.trainsLeft <= 7 || bot.hand.length >= 9) {
      return { type: 'claim_route', routeId: top.route.id, paymentCards: top.cards };
    }
  }

  // 4. If all tickets done and plenty of trains left, draw fresh short tickets!
  if (
    allTicketsDone &&
    bot.trainsLeft >= (state.mode === 'quick' ? 8 : 14) &&
    state.shortTicketDeck.length > 0 &&
    state.finalRoundTriggerId === null
  ) {
    const wantShort = Math.min(3, state.shortTicketDeck.length);
    if (wantShort > 0) {
      return { type: 'request_tickets', shortCount: wantShort, longCount: 0 };
    }
  }

  // 5. If claimable filler exists and we don't need cards desperately, claim it
  if (claimable.length > 0 && (allTicketsDone || claimable[0].priority >= 65)) {
    return { type: 'claim_route', routeId: claimable[0].route.id, paymentCards: claimable[0].cards };
  }

  // 6. Draw train cards strategically
  const firstSlot = pickBestMarketSlot(state, bot, neededColors, false);
  if (firstSlot !== null) {
    return { type: 'draw_market', slotIndex: firstSlot };
  }
  if (state.trainDeck.length + state.discardPile.length > 0) {
    return { type: 'draw_blind' };
  }
  for (let i = 0; i < state.market.length; i++) {
    if (state.market[i]) return { type: 'draw_market', slotIndex: i };
  }

  // 7. Last resort: claim anything affordable or pass
  if (claimable.length > 0) {
    return { type: 'claim_route', routeId: claimable[0].route.id, paymentCards: claimable[0].cards };
  }
  return { type: 'pass_turn' };
}

function pickBestMarketSlot(
  state: GameState,
  bot: PlayerState,
  neededColors: Set<TrainColor>,
  isSecondDraw: boolean
): number | null {
  const counts = countHand(bot.hand);
  let bestSlot: number | null = null;
  let bestScore = -1;

  for (let i = 0; i < state.market.length; i++) {
    const card = state.market[i];
    if (!card) continue;
    if (isSecondDraw && card === 'wild') continue;

    let score = 0;
    if (card === 'wild') {
      // Take face-up wild on first draw if we have few wilds and need tricky routes
      score = counts.wild < 2 && neededColors.size > 0 ? 18 : 8;
    } else {
      if (neededColors.has(card)) score += 25;
      score += Math.min(4, counts[card]) * 4;
    }

    if (score > bestScore) {
      bestScore = score;
      bestSlot = i;
    }
  }

  // If nothing in market is helpful and deck has cards, draw blind for higher wild odds!
  if (bestScore < 12 && state.trainDeck.length + state.discardPile.length > 0) {
    return null;
  }
  return bestSlot;
}
