import WebSocket, { WebSocketServer as WSServer } from 'ws';
import http from 'http';
import { ClientMessage, ServerMessage } from '../types/messages';
import { RoomManager } from '../matchmaking/RoomManager';

interface ConnectedClient {
  ws: WebSocket;
  playerId: string | null;
  roomId: string | null;
  sessionToken: string | null;
  lastPing: number;
}

export class WebSocketHandler {
  private wss: WSServer;
  private roomManager: RoomManager;
  private clients: Map<WebSocket, ConnectedClient> = new Map();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  constructor(server: http.Server, roomManager: RoomManager) {
    this.roomManager = roomManager;
    this.wss = new WSServer({ server, path: '/ws' });

    this.wss.on('connection', (ws, req) => this.onConnection(ws, req));
    this.startHeartbeat();

    console.log('[WebSocket] Server initialized on /ws');
  }

  private onConnection(ws: WebSocket, req: http.IncomingMessage): void {
    const client: ConnectedClient = {
      ws,
      playerId: null,
      roomId: null,
      sessionToken: null,
      lastPing: Date.now(),
    };
    this.clients.set(ws, client);

    // Parse session token from query string for reconnection
    const url = new URL(req.url || '/', `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    if (token) {
      this.handleReconnection(client, token);
    } else {
      this.handleNewConnection(client);
    }

    ws.on('message', (data) => this.onMessage(ws, data));
    ws.on('close', () => this.onDisconnect(ws));
    ws.on('error', () => this.onDisconnect(ws));
  }

  private handleNewConnection(client: ConnectedClient): void {
    const sendFn = (msg: ServerMessage) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify(msg));
      }
    };

    const result = this.roomManager.joinRoom(sendFn);
    client.playerId = result.playerId;
    client.roomId = result.roomId;
    client.sessionToken = result.sessionToken;

    sendFn({
      type: 'room_assigned',
      roomId: result.roomId,
      sessionToken: result.sessionToken,
      playerId: result.playerId,
    });
  }

  private handleReconnection(client: ConnectedClient, token: string): void {
    const sendFn = (msg: ServerMessage) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify(msg));
      }
    };

    const result = this.roomManager.reconnectPlayer(token, sendFn);
    if (result) {
      client.playerId = result.playerId;
      client.roomId = result.roomId;
      client.sessionToken = token;

      sendFn({
        type: 'reconnect_success',
        playerId: result.playerId,
        roomId: result.roomId,
      });
      console.log(`[WebSocket] Player ${result.playerId} reconnected to room ${result.roomId}`);
    } else {
      // Token invalid, treat as new connection
      this.handleNewConnection(client);
    }
  }

  private onMessage(ws: WebSocket, data: WebSocket.RawData): void {
    const client = this.clients.get(ws);
    if (!client || !client.playerId || !client.roomId) return;

    client.lastPing = Date.now();

    try {
      const msg: ClientMessage = JSON.parse(data.toString());
      const room = this.roomManager.getRoom(client.roomId);
      if (room) {
        room.handleMessage(client.playerId, msg);
      }
    } catch {
      // Invalid message, ignore
    }
  }

  private onDisconnect(ws: WebSocket): void {
    const client = this.clients.get(ws);
    if (!client) return;

    if (client.playerId) {
      console.log(`[WebSocket] Player ${client.playerId} disconnected`);
      this.roomManager.disconnectPlayer(client.playerId);
    }

    this.clients.delete(ws);
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      const now = Date.now();
      for (const [ws, client] of this.clients) {
        if (now - client.lastPing > 30000) {
          ws.terminate();
          this.onDisconnect(ws);
        }
      }
    }, 10000);
  }

  getConnectionCount(): number {
    return this.clients.size;
  }

  shutdown(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    for (const ws of this.clients.keys()) {
      ws.close();
    }
    this.wss.close();
  }
}
