"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebSocketHandler = void 0;
const ws_1 = __importStar(require("ws"));
class WebSocketHandler {
    wss;
    roomManager;
    clients = new Map();
    heartbeatInterval = null;
    constructor(server, roomManager) {
        this.roomManager = roomManager;
        this.wss = new ws_1.WebSocketServer({ server, path: '/ws' });
        this.wss.on('connection', (ws, req) => this.onConnection(ws, req));
        this.startHeartbeat();
        console.log('[WebSocket] Server initialized on /ws');
    }
    onConnection(ws, req) {
        const client = {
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
        }
        else {
            this.handleNewConnection(client);
        }
        ws.on('message', (data) => this.onMessage(ws, data));
        ws.on('close', () => this.onDisconnect(ws));
        ws.on('error', () => this.onDisconnect(ws));
    }
    handleNewConnection(client) {
        const sendFn = (msg) => {
            if (client.ws.readyState === ws_1.default.OPEN) {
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
    handleReconnection(client, token) {
        const sendFn = (msg) => {
            if (client.ws.readyState === ws_1.default.OPEN) {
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
        }
        else {
            // Token invalid, treat as new connection
            this.handleNewConnection(client);
        }
    }
    onMessage(ws, data) {
        const client = this.clients.get(ws);
        if (!client || !client.playerId || !client.roomId)
            return;
        client.lastPing = Date.now();
        try {
            const msg = JSON.parse(data.toString());
            const room = this.roomManager.getRoom(client.roomId);
            if (room) {
                room.handleMessage(client.playerId, msg);
            }
        }
        catch {
            // Invalid message, ignore
        }
    }
    onDisconnect(ws) {
        const client = this.clients.get(ws);
        if (!client)
            return;
        if (client.playerId) {
            console.log(`[WebSocket] Player ${client.playerId} disconnected`);
            this.roomManager.disconnectPlayer(client.playerId);
        }
        this.clients.delete(ws);
    }
    startHeartbeat() {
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
    getConnectionCount() {
        return this.clients.size;
    }
    shutdown() {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
        }
        for (const ws of this.clients.keys()) {
            ws.close();
        }
        this.wss.close();
    }
}
exports.WebSocketHandler = WebSocketHandler;
//# sourceMappingURL=WebSocketServer.js.map