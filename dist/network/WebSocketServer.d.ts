import http from 'http';
import { RoomManager } from '../matchmaking/RoomManager';
export declare class WebSocketHandler {
    private wss;
    private roomManager;
    private clients;
    private heartbeatInterval;
    constructor(server: http.Server, roomManager: RoomManager);
    private onConnection;
    private handleNewConnection;
    private handleReconnection;
    private onMessage;
    private onDisconnect;
    private startHeartbeat;
    getConnectionCount(): number;
    shutdown(): void;
}
//# sourceMappingURL=WebSocketServer.d.ts.map