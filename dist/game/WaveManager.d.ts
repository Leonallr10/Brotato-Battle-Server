import { EnemyType } from '../types/messages';
import { Enemy } from './Enemy';
export declare class WaveManager {
    currentWave: number;
    waveActive: boolean;
    waveStartTime: number;
    waveTimeRemaining: number;
    enemiesSpawned: number;
    enemiesToSpawn: number;
    lastSpawnTime: number;
    spawnQueue: EnemyType[];
    startWave(playerCount: number): {
        wave: number;
        enemyCount: number;
    };
    private generateSpawnList;
    private pickEnemyType;
    update(deltaMs: number, now: number): Enemy[];
    isWaveComplete(aliveEnemyCount: number): boolean;
    isWaveTimedOut(): boolean;
    endWave(): void;
    isGameComplete(): boolean;
    private getRandomEdgePosition;
}
//# sourceMappingURL=WaveManager.d.ts.map