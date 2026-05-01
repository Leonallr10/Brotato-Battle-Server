import { ClientMessage } from '../types/messages';

const VALID_CLIENT_MESSAGE_TYPES = new Set(['player_input', 'ping', 'reconnect']);

export function validateClientMessage(raw: unknown): ClientMessage | null {
  if (!raw || typeof raw !== 'object') return null;

  const msg = raw as Record<string, unknown>;
  if (!msg.type || typeof msg.type !== 'string') return null;
  if (!VALID_CLIENT_MESSAGE_TYPES.has(msg.type)) return null;

  switch (msg.type) {
    case 'player_input': {
      const dx = msg.dx;
      const dy = msg.dy;
      const seq = msg.seq;
      if (typeof dx !== 'number' || typeof dy !== 'number' || typeof seq !== 'number') return null;
      if (dx < -1 || dx > 1 || dy < -1 || dy > 1) return null;
      return { type: 'player_input', dx, dy, seq };
    }
    case 'ping': {
      const timestamp = msg.timestamp;
      if (typeof timestamp !== 'number') return null;
      return { type: 'ping', timestamp };
    }
    case 'reconnect': {
      const sessionToken = msg.sessionToken;
      if (typeof sessionToken !== 'string') return null;
      return { type: 'reconnect', sessionToken };
    }
    default:
      return null;
  }
}
