import { chooseBotAction } from '../shared/ai';
import { applyGameAction, createInitialGameState, projectStateForPlayer } from '../shared/engine';
import { AI_CONDUCTORS, getMap, PLAYER_COLOR_ORDER } from '../shared/maps';
import type {
  ClientWsMessage,
  GameMode,
  GameState,
  LobbySeat,
  PlayerColorId,
  RoomSnapshot,
  ServerWsMessage,
} from '../shared/types';

interface InternalSeat extends LobbySeat {
  token: string;
}

export class GameRoom implements DurableObject {
  private roomCode = '';
  private status: 'lobby' | 'playing' | 'finished' = 'lobby';
  private mode: GameMode = 'quick';
  private turnTimerSec: number | null = null;
  private seats: InternalSeat[] = [];
  private game: GameState | null = null;
  private startingSeatOffset = 0;
  private sockets = new Map<WebSocket, { seatId: string }>();
  private seenActionIds = new Set<string>();
  private botTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly state: DurableObjectState) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const codeParam = url.searchParams.get('code');
    if (codeParam && !this.roomCode) {
      this.roomCode = codeParam.toUpperCase();
    }

    if (request.method === 'POST' && url.pathname.endsWith('/init')) {
      const body = (await request.json().catch(() => ({}))) as { code?: string; mode?: GameMode };
      if (body.code) this.roomCode = body.code.toUpperCase();
      if (body.mode === 'quick' || body.mode === 'standard') this.mode = body.mode;
      return Response.json({ ok: true, code: this.roomCode, status: this.status });
    }

    if (request.method === 'GET' && url.pathname.endsWith('/info')) {
      return Response.json({
        exists: Boolean(this.roomCode),
        code: this.roomCode,
        status: this.status,
        mode: this.mode,
        seatCount: this.seats.length,
        maxPlayers: getMap(this.mode).maxPlayers,
      });
    }

    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.handleWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not found', { status: 404 });
  }

  private handleWebSocket(ws: WebSocket) {
    ws.accept();

    ws.addEventListener('message', (event) => {
      try {
        const raw = typeof event.data === 'string' ? event.data : '';
        if (!raw) return;
        const msg = JSON.parse(raw) as ClientWsMessage;
        this.onMessage(ws, msg);
      } catch {
        this.sendTo(ws, { type: 'error', message: 'Malformed message.' });
      }
    });

    ws.addEventListener('close', () => {
      this.onDisconnect(ws);
    });

    ws.addEventListener('error', () => {
      this.onDisconnect(ws);
    });
  }

  private onDisconnect(ws: WebSocket) {
    const info = this.sockets.get(ws);
    if (!info) return;
    this.sockets.delete(ws);

    // Check if seat still has another active socket
    const stillOpen = Array.from(this.sockets.values()).some((s) => s.seatId === info.seatId);
    if (stillOpen) return;

    const seat = this.seats.find((s) => s.id === info.seatId);
    if (seat) {
      seat.connected = false;
      if (this.game) {
        const gp = this.game.players.find((p) => p.id === seat.id);
        if (gp) gp.connected = false;
      }
      // If host disconnected in lobby, transfer host to earliest connected human
      if (this.status === 'lobby' && seat.isHost) {
        const nextHost = this.seats.find((s) => !s.isBot && s.connected && s.id !== seat.id);
        if (nextHost) {
          seat.isHost = false;
          nextHost.isHost = true;
        }
      }
      this.broadcastSnapshots();
    }
  }

  private onMessage(ws: WebSocket, msg: ClientWsMessage) {
    if (msg.type === 'ping') {
      this.sendTo(ws, { type: 'pong' });
      return;
    }

    if (msg.type === 'join') {
      this.handleJoin(ws, msg.name, msg.playerToken);
      return;
    }

    const session = this.sockets.get(ws);
    if (!session) {
      this.sendTo(ws, { type: 'error', message: 'Join the room before sending commands.' });
      return;
    }
    const seat = this.seats.find((s) => s.id === session.seatId);
    if (!seat) {
      this.sendTo(ws, { type: 'error', message: 'Seat no longer exists.' });
      return;
    }

    switch (msg.type) {
      case 'set_mode': {
        if (!seat.isHost || this.status !== 'lobby') return;
        if (msg.mode !== 'quick' && msg.mode !== 'standard') return;
        this.mode = msg.mode;
        const maxP = getMap(this.mode).maxPlayers;
        while (this.seats.length > maxP) {
          const botIdx = this.seats.findLastIndex((s) => s.isBot);
          if (botIdx >= 0) this.seats.splice(botIdx, 1);
          else break;
        }
        this.broadcastSnapshots();
        break;
      }
      case 'set_timer': {
        if (!seat.isHost || this.status !== 'lobby') return;
        this.turnTimerSec = msg.turnTimerSec;
        this.broadcastSnapshots();
        break;
      }
      case 'set_color': {
        if (this.status !== 'lobby') return;
        if (!PLAYER_COLOR_ORDER.includes(msg.color)) return;
        const takenByOther = this.seats.some((s) => s.id !== seat.id && s.color === msg.color);
        if (takenByOther) {
          this.sendTo(ws, { type: 'error', message: 'That train color is already taken.' });
          return;
        }
        seat.color = msg.color;
        this.broadcastSnapshots();
        break;
      }
      case 'add_bot': {
        if (!seat.isHost || this.status !== 'lobby') return;
        const maxP = getMap(this.mode).maxPlayers;
        if (this.seats.length >= maxP) {
          this.sendTo(ws, { type: 'error', message: `Maximum ${maxP} seats for this mode.` });
          return;
        }
        const usedNames = new Set(this.seats.map((s) => s.name));
        const nextConductor =
          AI_CONDUCTORS.find((c) => !usedNames.has(c.name)) ?? {
            name: `Bot ${this.seats.length + 1}`,
            profile: 'builder' as const,
          };
        const nextColor = this.pickFreeColor();
        this.seats.push({
          id: `bot_${crypto.randomUUID().slice(0, 8)}`,
          name: nextConductor.name,
          color: nextColor,
          isBot: true,
          aiProfile: nextConductor.profile,
          isHost: false,
          connected: true,
          ready: true,
          token: '',
        });
        this.broadcastSnapshots();
        break;
      }
      case 'remove_bot': {
        if (!seat.isHost || this.status !== 'lobby') return;
        this.seats = this.seats.filter((s) => !(s.isBot && s.id === msg.botId));
        this.broadcastSnapshots();
        break;
      }
      case 'start_game': {
        if (!seat.isHost || this.status !== 'lobby') return;
        if (this.seats.length < 2) {
          this.sendTo(ws, {
            type: 'error',
            message: 'Invite at least 1 friend or add an AI Conductor to start.',
          });
          return;
        }
        this.startNewMatch();
        break;
      }
      case 'rematch': {
        if (this.status !== 'finished') return;
        if (!seat.isHost) {
          this.sendTo(ws, { type: 'error', message: 'Only the room host can start a rematch.' });
          return;
        }
        this.startingSeatOffset = (this.startingSeatOffset + 1) % Math.max(1, this.seats.length);
        this.startNewMatch();
        break;
      }
      case 'game_action': {
        if (!this.game || this.status !== 'playing') return;
        if (msg.action.actionId) {
          if (this.seenActionIds.has(msg.action.actionId)) {
            this.sendTo(ws, { type: 'snapshot', snapshot: this.buildSnapshotFor(seat.id) });
            return;
          }
          this.seenActionIds.add(msg.action.actionId);
          if (this.seenActionIds.size > 150) {
            const first = this.seenActionIds.values().next().value;
            if (first) this.seenActionIds.delete(first);
          }
        }
        const res = applyGameAction(this.game, seat.id, msg.action);
        if (!res.ok) {
          this.sendTo(ws, { type: 'error', message: res.error ?? 'Illegal move.' });
          return;
        }
        this.game = res.state;
        if (this.game.phase === 'finished') {
          this.status = 'finished';
        }
        this.broadcastSnapshots();
        this.scheduleBotTurnIfNeeded();
        break;
      }
    }
  }

  private handleJoin(ws: WebSocket, rawName: string, token?: string) {
    const cleanName = (rawName || '').trim().slice(0, 18) || 'Conductor';

    // Reconnect by private seat token
    if (token) {
      const existing = this.seats.find((s) => !s.isBot && s.token === token);
      if (existing) {
        existing.connected = true;
        if (this.status === 'lobby' && cleanName) existing.name = cleanName;
        if (this.game) {
          const gp = this.game.players.find((p) => p.id === existing.id);
          if (gp) gp.connected = true;
        }
        this.sockets.set(ws, { seatId: existing.id });
        this.sendTo(ws, {
          type: 'joined',
          seatId: existing.id,
          playerToken: existing.token,
          snapshot: this.buildSnapshotFor(existing.id),
        });
        this.broadcastSnapshots();
        return;
      }
    }

    if (this.status !== 'lobby') {
      this.sendTo(ws, {
        type: 'error',
        message: 'This match is already underway. Only returning players can reconnect.',
      });
      return;
    }

    const maxP = getMap(this.mode).maxPlayers;
    if (this.seats.length >= maxP) {
      // Replace an AI bot if room is full of bots + humans
      const botIdx = this.seats.findLastIndex((s) => s.isBot);
      if (botIdx >= 0) {
        this.seats.splice(botIdx, 1);
      } else {
        this.sendTo(ws, { type: 'error', message: `Room is full (max ${maxP} players).` });
        return;
      }
    }

    const hasHost = this.seats.some((s) => s.isHost && s.connected);
    const newSeat: InternalSeat = {
      id: `p_${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      color: this.pickFreeColor(),
      isBot: false,
      isHost: !hasHost,
      connected: true,
      ready: true,
      token: crypto.randomUUID(),
    };
    this.seats.push(newSeat);
    this.sockets.set(ws, { seatId: newSeat.id });

    this.sendTo(ws, {
      type: 'joined',
      seatId: newSeat.id,
      playerToken: newSeat.token,
      snapshot: this.buildSnapshotFor(newSeat.id),
    });
    this.broadcastSnapshots();
  }

  private startNewMatch() {
    this.clearBotTimer();
    this.seenActionIds.clear();
    this.game = createInitialGameState(
      this.mode,
      this.seats.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        isBot: s.isBot,
        aiProfile: s.aiProfile,
        connected: s.connected,
      })),
      this.startingSeatOffset
    );
    this.status = 'playing';
    this.broadcastSnapshots();
    this.scheduleBotTurnIfNeeded();
  }

  private clearBotTimer() {
    if (this.botTimer !== null) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
  }

  private scheduleBotTurnIfNeeded() {
    this.clearBotTimer();
    if (!this.game || this.game.phase !== 'playing') return;
    const active = this.game.players[this.game.currentPlayerIndex];
    if (!active || !active.isBot) return;

    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      if (!this.game || this.game.phase !== 'playing') return;
      const curr = this.game.players[this.game.currentPlayerIndex];
      if (!curr || !curr.isBot) return;
      const action = chooseBotAction(this.game, curr.id);
      const res = applyGameAction(this.game, curr.id, action);
      if (res.ok) {
        this.game = res.state;
        if (this.game.phase === 'finished') {
          this.status = 'finished';
        }
        this.broadcastSnapshots();
        this.scheduleBotTurnIfNeeded();
      }
    }, 680);
  }

  private pickFreeColor(): PlayerColorId {
    const used = new Set(this.seats.map((s) => s.color));
    return PLAYER_COLOR_ORDER.find((c) => !used.has(c)) ?? 'crimson';
  }

  private buildSnapshotFor(seatId: string | null): RoomSnapshot {
    return {
      roomCode: this.roomCode,
      status: this.status,
      mode: this.mode,
      turnTimerSec: this.turnTimerSec,
      seats: this.seats.map(({ token: _t, ...pub }) => pub),
      youSeatId: seatId,
      game: this.game && seatId ? projectStateForPlayer(this.game, seatId) : null,
    };
  }

  private sendTo(ws: WebSocket, msg: ServerWsMessage) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore closed socket send errors
    }
  }

  private broadcastSnapshots() {
    for (const [ws, info] of this.sockets.entries()) {
      this.sendTo(ws, {
        type: 'snapshot',
        snapshot: this.buildSnapshotFor(info.seatId),
      });
    }
  }
}
