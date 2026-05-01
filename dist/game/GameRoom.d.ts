import { RoomState, ServerMessage, ClientMessage } from '../types/messages';
import { GameState } from './GameState';
export interface ClientConnection {
    playerId: string;
    sessionToken: string;
    send: (msg: ServerMessage) => void;
    connected: boolean;
}
export declare class GameRoom {
    id: string;
    state: GameState;
    clients: Map<string, ClientConnection>;
    private gameLoop;
    private countdownTimer;
    private createdAt;
    private onEmpty;
    constructor(onEmpty: (roomId: string) => void);
    getRoomState(): RoomState;
    getPlayerCount(): number;
    isFull(): boolean;
    canJoin(): boolean;
    addClient(playerId: string, sessionToken: string, sendFn: (msg: ServerMessage) => void): void;
    removeClient(playerId: string): void;
    reconnectClient(playerId: string, sendFn: (msg: ServerMessage) => void): boolean;
    handleMessage(playerId: string, msg: ClientMessage): void;
    private startCountdown;
    private startGame;
    private endGame;
    private cleanup;
    private broadcast;
    serialize(): object;
}
//# sourceMappingURL=GameRoom.d.ts.map