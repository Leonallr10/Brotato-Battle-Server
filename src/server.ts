import http from 'http';
import { CONFIG } from './config';
import { RoomManager } from './matchmaking/RoomManager';
import { WebSocketHandler } from './network/WebSocketServer';
import { StateSnapshotManager } from './recovery/StateSnapshot';
import { v4 as uuidv4 } from 'uuid';

const serverId = uuidv4();
const roomManager = new RoomManager();
const recovery = new StateSnapshotManager();

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    const stats = roomManager.getStats();
    res.writeHead(200);
    res.end(JSON.stringify({
      status: 'ok',
      serverId,
      uptime: process.uptime(),
      ...stats,
    }));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/stats') {
    const stats = roomManager.getStats();
    res.writeHead(200);
    res.end(JSON.stringify(stats));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/join') {
    res.writeHead(200);
    res.end(JSON.stringify({
      message: 'Connect via WebSocket at /ws to join a room automatically',
      wsUrl: `ws://${req.headers.host}/ws`,
    }));
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found' }));
});

let wsHandler: WebSocketHandler;

async function start(): Promise<void> {
  // Try to connect to Redis (optional)
  await recovery.connect();

  // Register this server instance
  await recovery.registerServer(serverId, CONFIG.server.host, CONFIG.server.port);

  // Start WebSocket handler
  wsHandler = new WebSocketHandler(server, roomManager);

  // Start periodic snapshots
  recovery.startPeriodicSnapshots(() => {
    const stats = roomManager.getStats();
    const rooms = new Map<string, any>();
    for (const detail of stats.roomDetails as any[]) {
      const room = roomManager.getRoom(detail.id);
      if (room) rooms.set(detail.id, room);
    }
    return rooms;
  });

  // Start HTTP server
  server.listen(CONFIG.server.port, CONFIG.server.host, () => {
    console.log('='.repeat(50));
    console.log(`  Brotato Battle Server`);
    console.log(`  Server ID: ${serverId}`);
    console.log(`  HTTP: http://${CONFIG.server.host}:${CONFIG.server.port}`);
    console.log(`  WebSocket: ws://${CONFIG.server.host}:${CONFIG.server.port}/ws`);
    console.log(`  Max players per room: ${CONFIG.room.maxPlayers}`);
    console.log(`  Tick rate: ${CONFIG.simulation.tickRateHz}Hz sim / ${CONFIG.simulation.networkBroadcastHz}Hz net`);
    console.log('='.repeat(50));
  });
}

// Graceful shutdown
function shutdown(): void {
  console.log('\n[Server] Shutting down gracefully...');

  if (wsHandler) {
    wsHandler.shutdown();
  }
  recovery.stop();
  server.close(() => {
    console.log('[Server] HTTP server closed');
    process.exit(0);
  });

  setTimeout(() => {
    console.log('[Server] Forced shutdown');
    process.exit(1);
  }, 5000);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start().catch((err) => {
  console.error('[Server] Failed to start:', err);
  process.exit(1);
});
