import { EnemyType, Vec2 } from '../types/messages';
import { CONFIG } from '../config';
import { Enemy } from './Enemy';

export class WaveManager {
  currentWave: number = 0;
  waveActive: boolean = false;
  waveStartTime: number = 0;
  waveTimeRemaining: number = 0;
  enemiesSpawned: number = 0;
  enemiesToSpawn: number = 0;
  lastSpawnTime: number = 0;
  spawnQueue: EnemyType[] = [];

  startWave(playerCount: number): { wave: number; enemyCount: number } {
    this.currentWave++;
    this.waveActive = true;
    this.waveStartTime = Date.now();
    this.waveTimeRemaining = CONFIG.waves.durationSeconds;
    this.enemiesSpawned = 0;

    this.enemiesToSpawn = CONFIG.waves.baseEnemyCount
      + this.currentWave * CONFIG.waves.enemiesPerWave
      + playerCount * CONFIG.waves.enemiesPerPlayer;

    this.spawnQueue = this.generateSpawnList(this.enemiesToSpawn);
    this.lastSpawnTime = 0;

    return { wave: this.currentWave, enemyCount: this.enemiesToSpawn };
  }

  private generateSpawnList(count: number): EnemyType[] {
    const list: EnemyType[] = [];
    for (let i = 0; i < count; i++) {
      list.push(this.pickEnemyType());
    }
    return list;
  }

  private pickEnemyType(): EnemyType {
    const wave = this.currentWave;
    const roll = Math.random();

    if (wave <= 3) {
      return roll < 0.8 ? 'normal' : 'fast';
    } else if (wave <= 7) {
      if (roll < 0.5) return 'normal';
      if (roll < 0.75) return 'fast';
      if (roll < 0.9) return 'tank';
      return 'ranged';
    } else if (wave <= 12) {
      if (roll < 0.3) return 'normal';
      if (roll < 0.55) return 'fast';
      if (roll < 0.8) return 'tank';
      return 'ranged';
    } else {
      if (roll < 0.2) return 'normal';
      if (roll < 0.45) return 'fast';
      if (roll < 0.75) return 'tank';
      return 'ranged';
    }
  }

  update(deltaMs: number, now: number): Enemy[] {
    if (!this.waveActive) return [];

    this.waveTimeRemaining -= deltaMs / 1000;
    const spawned: Enemy[] = [];

    if (this.enemiesSpawned < this.spawnQueue.length) {
      if (now - this.lastSpawnTime >= CONFIG.waves.spawnIntervalMs) {
        const batchSize = Math.min(3, this.spawnQueue.length - this.enemiesSpawned);
        for (let i = 0; i < batchSize; i++) {
          const type = this.spawnQueue[this.enemiesSpawned];
          const pos = this.getRandomEdgePosition();
          const enemy = new Enemy(type, pos, this.currentWave);
          spawned.push(enemy);
          this.enemiesSpawned++;
        }
        this.lastSpawnTime = now;
      }
    }

    return spawned;
  }

  isWaveComplete(aliveEnemyCount: number): boolean {
    if (!this.waveActive) return false;
    return this.enemiesSpawned >= this.spawnQueue.length && aliveEnemyCount === 0;
  }

  isWaveTimedOut(): boolean {
    return this.waveActive && this.waveTimeRemaining <= 0;
  }

  endWave(): void {
    this.waveActive = false;
  }

  isGameComplete(): boolean {
    return this.currentWave >= CONFIG.room.maxWaves;
  }

  private getRandomEdgePosition(): Vec2 {
    const side = Math.floor(Math.random() * 4);
    const margin = 30;

    switch (side) {
      case 0: // top
        return { x: Math.random() * CONFIG.arena.width, y: -margin };
      case 1: // right
        return { x: CONFIG.arena.width + margin, y: Math.random() * CONFIG.arena.height };
      case 2: // bottom
        return { x: Math.random() * CONFIG.arena.width, y: CONFIG.arena.height + margin };
      default: // left
        return { x: -margin, y: Math.random() * CONFIG.arena.height };
    }
  }
}
