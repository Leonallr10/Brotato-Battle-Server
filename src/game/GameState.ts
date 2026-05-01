import { RoomState, GameStateSnapshotMessage, PlayerEndStats } from '../types/messages';
import { Player } from './Player';
import { Enemy } from './Enemy';
import { CombatSystem } from './CombatSystem';
import { WaveManager } from './WaveManager';
import { PhysicsSystem } from './PhysicsSystem';
import { CONFIG } from '../config';

export class GameState {
  tick: number = 0;
  roomState: RoomState = 'waiting';
  players: Map<string, Player> = new Map();
  enemies: Enemy[] = [];
  waveManager: WaveManager;
  combatSystem: CombatSystem;
  physics: PhysicsSystem;

  constructor() {
    this.waveManager = new WaveManager();
    this.combatSystem = new CombatSystem();
    this.physics = new PhysicsSystem();
  }

  addPlayer(playerId: string): Player {
    const spawnPos = this.getSpawnPosition();
    const player = new Player(playerId, spawnPos);
    this.players.set(playerId, player);
    return player;
  }

  removePlayer(playerId: string): void {
    this.players.delete(playerId);
  }

  getAlivePlayerCount(): number {
    let count = 0;
    for (const p of this.players.values()) {
      if (p.alive) count++;
    }
    return count;
  }

  getAliveEnemyCount(): number {
    return this.enemies.filter(e => e.alive).length;
  }

  isAllPlayersDead(): boolean {
    if (this.players.size === 0) return true;
    for (const p of this.players.values()) {
      if (p.alive) return false;
    }
    return true;
  }

  toSnapshot(): GameStateSnapshotMessage {
    return {
      type: 'game_state_snapshot',
      tick: this.tick,
      roomState: this.roomState,
      wave: this.waveManager.currentWave,
      waveTimer: Math.max(0, Math.round(this.waveManager.waveTimeRemaining)),
      players: Array.from(this.players.values()).map(p => p.toSnapshot()),
      enemies: this.enemies.filter(e => e.alive).map(e => e.toSnapshot()),
      projectiles: this.combatSystem.getProjectileSnapshots(),
    };
  }

  getEndStats(): PlayerEndStats[] {
    return Array.from(this.players.values()).map(p => ({
      playerId: p.id,
      kills: p.kills,
      damageDealt: p.damageDealt,
      damageTaken: p.damageTaken,
      wavesSurvived: p.wavesSurvived,
    }));
  }

  private getSpawnPosition() {
    const centerX = CONFIG.arena.width / 2;
    const centerY = CONFIG.arena.height / 2;
    const playerCount = this.players.size;
    const spawnRadius = 100;
    const angle = (playerCount * 2 * Math.PI) / CONFIG.room.maxPlayers;

    return {
      x: centerX + Math.cos(angle) * spawnRadius,
      y: centerY + Math.sin(angle) * spawnRadius,
    };
  }

  serialize(): object {
    return {
      tick: this.tick,
      roomState: this.roomState,
      players: Array.from(this.players.entries()).map(([id, p]) => [id, p.serialize()]),
      enemies: this.enemies.filter(e => e.alive).map(e => e.serialize()),
      wave: this.waveManager.currentWave,
      waveTimeRemaining: this.waveManager.waveTimeRemaining,
    };
  }
}
