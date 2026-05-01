"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const config_1 = require("./config");
const RoomManager_1 = require("./matchmaking/RoomManager");
const WebSocketServer_1 = require("./network/WebSocketServer");
const StateSnapshot_1 = require("./recovery/StateSnapshot");
const uuid_1 = require("uuid");
const serverId = (0, uuid_1.v4)();
const roomManager = new RoomManager_1.RoomManager();
const recovery = new StateSnapshot_1.StateSnapshotManager();
const server = http_1.default.createServer((req, res) => {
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
let wsHandler;
async function start() {
    // Try to connect to Redis (optional)
    await recovery.connect();
    // Register this server instance
    await recovery.registerServer(serverId, config_1.CONFIG.server.host, config_1.CONFIG.server.port);
    // Start WebSocket handler
    wsHandler = new WebSocketServer_1.WebSocketHandler(server, roomManager);
    // Start periodic snapshots
    recovery.startPeriodicSnapshots(() => {
        const stats = roomManager.getStats();
        const rooms = new Map();
        for (const detail of stats.roomDetails) {
            const room = roomManager.getRoom(detail.id);
            if (room)
                rooms.set(detail.id, room);
        }
        return rooms;
    });
    // Start HTTP server
    server.listen(config_1.CONFIG.server.port, config_1.CONFIG.server.host, () => {
        console.log('='.repeat(50));
        console.log(`  Brotato Battle Server`);
        console.log(`  Server ID: ${serverId}`);
        console.log(`  HTTP: http://${config_1.CONFIG.server.host}:${config_1.CONFIG.server.port}`);
        console.log(`  WebSocket: ws://${config_1.CONFIG.server.host}:${config_1.CONFIG.server.port}/ws`);
        console.log(`  Max players per room: ${config_1.CONFIG.room.maxPlayers}`);
        console.log(`  Tick rate: ${config_1.CONFIG.simulation.tickRateHz}Hz sim / ${config_1.CONFIG.simulation.networkBroadcastHz}Hz net`);
        console.log('='.repeat(50));
    });
}
// Graceful shutdown
function shutdown() {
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
//# sourceMappingURL=server.js.map