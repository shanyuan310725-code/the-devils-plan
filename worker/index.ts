import { RoomDurableObject } from './room-do.ts';
import type { RoomSettings } from '../shared/types.ts';

export { RoomDurableObject };

export interface Env {
  ROOMS: DurableObjectNamespace<RoomDurableObject>;
  ASSETS: Fetcher;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateRoomCode(): string {
  let code = '';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < 4; i++) {
    code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return code;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return jsonResponse({ ok: true, service: 'the-devils-plan', ts: Date.now() });
    }

    // POST /api/rooms — create a new room
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      let body: Partial<RoomSettings> = {};
      try {
        body = (await request.json()) as Partial<RoomSettings>;
      } catch {
        body = {};
      }
      const roomCode = generateRoomCode();
      const id = env.ROOMS.idFromName(roomCode);
      const stub = env.ROOMS.get(id);
      const initReq = new Request('https://room.internal/init', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ roomCode, settings: body }),
      });
      await stub.fetch(initReq);
      return jsonResponse({ roomCode });
    }

    // /api/room/:code/info or /api/room/:code/ws
    const roomMatch = url.pathname.match(/^\/api\/room\/([A-Za-z0-9]{4})\/(info|ws)$/);
    if (roomMatch) {
      const code = roomMatch[1].toUpperCase();
      const action = roomMatch[2];
      const id = env.ROOMS.idFromName(code);
      const stub = env.ROOMS.get(id);

      if (action === 'info') {
        return stub.fetch(new Request(`https://room.internal/info?code=${code}`));
      }

      if (action === 'ws') {
        if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
          return jsonResponse({ error: 'Expected WebSocket Upgrade' }, 426);
        }
        return stub.fetch(request);
      }
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'Not Found' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
