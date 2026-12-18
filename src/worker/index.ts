import { GameRoom } from './GameRoom';

export { GameRoom };

interface Env {
  ASSETS: Fetcher;
  GAME_ROOM: DurableObjectNamespace;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return out;
}

function sanitizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // POST /api/rooms — create a fresh 4-letter room
    if (request.method === 'POST' && pathname === '/api/rooms') {
      const body = (await request.json().catch(() => ({}))) as { mode?: string };
      const mode = body.mode === 'standard' ? 'standard' : 'quick';

      let chosenCode = generateRoomCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const id = env.GAME_ROOM.idFromName(chosenCode);
        const stub = env.GAME_ROOM.get(id);
        const infoRes = await stub.fetch(`https://room.internal/info?code=${chosenCode}`);
        const info = (await infoRes.json()) as { seatCount: number; status: string };
        if (info.seatCount === 0) {
          await stub.fetch(`https://room.internal/init?code=${chosenCode}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: chosenCode, mode }),
          });
          return Response.json({ code: chosenCode, mode });
        }
        chosenCode = generateRoomCode();
      }
      return Response.json({ error: 'Unable to allocate room code. Please try again.' }, { status: 503 });
    }

    // GET /api/rooms/:code — check room existence & seat count
    const infoMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,6})$/);
    if (request.method === 'GET' && infoMatch) {
      const code = sanitizeCode(infoMatch[1]);
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
      const res = await stub.fetch(`https://room.internal/info?code=${code}`);
      return res;
    }

    // GET /api/room/:code/ws — WebSocket connection into Durable Object
    const wsMatch = pathname.match(/^\/api\/room\/([A-Za-z0-9]{4,6})\/ws$/);
    if (wsMatch) {
      const code = sanitizeCode(wsMatch[1]);
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
      const forwardUrl = new URL(request.url);
      forwardUrl.searchParams.set('code', code);
      return stub.fetch(new Request(forwardUrl.toString(), request));
    }

    // Serve static frontend assets
    return env.ASSETS.fetch(request);
  },
};
