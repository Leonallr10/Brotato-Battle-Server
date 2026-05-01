import { GameRoom } from '../game/GameRoom';
export declare class StateSnapshotManager {
    private redis;
    private snapshotInterval;
    private enabled;
    connect(): Promise<boolean>;
    startPeriodicSnapshots(getRooms: () => Map<string, GameRoom>): void;
    saveSnapshot(roomId: string, room: GameRoom): Promise<void>;
    saveSession(sessionToken: string, playerId: string, roomId: string): Promise<void>;
    getSession(sessionToken: string): Promise<{
        playerId: string;
        roomId: string;
    } | null>;
    getSnapshot(roomId: string): Promise<object | null>;
    removeSnapshot(roomId: string): Promise<void>;
    registerServer(serverId: string, host: string, port: number): Promise<void>;
    getServers(): Promise<Array<{
        serverId: string;
        host: string;
        port: number;
    }>>;
    stop(): void;
}
//# sourceMappingURL=StateSnapshot.d.ts.map