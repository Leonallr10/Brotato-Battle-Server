import { RoomState, GameStateSnapshotMessage, PlayerEndStats } from '../types/messages';
import { Player } from './Player';
import { Enemy } from './Enemy';
import { CombatSystem } from './CombatSystem';
import { WaveManager } from './WaveManager';
import { PhysicsSystem } from './PhysicsSystem';
export declare class GameState {
    tick: number;
    roomState: RoomState;
    players: Map<string, Player>;
    enemies: Enemy[];
    waveManager: WaveManager;
    combatSystem: CombatSystem;
    physics: PhysicsSystem;
    constructor();
    addPlayer(playerId: string): Player;
    removePlayer(playerId: string): void;
    getAlivePlayerCount(): number;
    getAliveEnemyCount(): number;
    isAllPlayersDead(): boolean;
    toSnapshot(): GameStateSnapshotMessage;
    getEndStats(): PlayerEndStats[];
    private getSpawnPosition;
    serialize(): object;
}
//# sourceMappingURL=GameState.d.ts.map