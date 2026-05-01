import { GameRoom } from '../game/GameRoom';
import { ServerMessage } from '../types/messages';
export interface JoinResult {
    roomId: string;
    playerId: string;
    sessionToken: string;
}
export declare class RoomManager {
    private rooms;
    private sessionToRoom;
    private playerToSession;
    findOrCreateRoom(): GameRoom;
    private createRoom;
    joinRoom(sendFn: (msg: ServerMessage) => void): JoinResult;
    getRoom(roomId: string): GameRoom | undefined;
    getRoomBySession(sessionToken: string): {
        room: GameRoom;
        playerId: string;
    } | null;
    disconnectPlayer(playerId: string): void;
    reconnectPlayer(sessionToken: string, sendFn: (msg: ServerMessage) => void): {
        roomId: string;
        playerId: string;
    } | null;
    private onRoomEmpty;
    getStats(): {
        totalRooms: number;
        totalPlayers: number;
        roomDetails: object[];
    };
}
//# sourceMappingURL=RoomManager.d.ts.map