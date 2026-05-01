import { CONFIG } from '../config';
import { GameState } from './GameState';
import { CombatEvent } from './CombatSystem';
import { Player } from './Player';
import { PhysicsSystem } from './PhysicsSystem';

export interface GameLoopCallbacks {
  onStateSnapshot: (state: GameState) => void;
  onCombatEvents: (events: CombatEvent[]) => void;
  onWaveStart: (wave: number, enemyCount: number) => void;
  onWaveEnd: (wave: number, survivors: number) => void;
  onGameOver: (state: GameState) => void;
  onPlayerDied: (playerId: string, killedBy: string) => void;
  onLevelUp: (playerId: string, newLevel: number) => void;
}

export class GameLoop {
  private state: GameState;
  private callbacks: GameLoopCallbacks;
  private interval: ReturnType<typeof setInterval> | null = null;
  private lastTime: number = 0;
  private accumulator: number = 0;
  private networkAccumulator: number = 0;
  private running: boolean = false;

  constructor(state: GameState, callbacks: GameLoopCallbacks) {
    this.state = state;
    this.callbacks = callbacks;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = Date.now();
    this.accumulator = 0;
    this.networkAccumulator = 0;

    this.interval = setInterval(() => this.tick(), 1);
  }

  stop(): void {
    this.running = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  private tick(): void {
    const now = Date.now();
    let frameTime = now - this.lastTime;
    this.lastTime = now;

    if (frameTime > 100) frameTime = 100; // cap to prevent spiral of death

    this.accumulator += frameTime;
    this.networkAccumulator += frameTime;

    const fixedDt = CONFIG.simulation.fixedDeltaMs;

    while (this.accumulator >= fixedDt) {
      this.fixedUpdate(fixedDt, now);
      this.accumulator -= fixedDt;
      this.state.tick++;
    }

    if (this.networkAccumulator >= CONFIG.simulation.networkBroadcastMs) {
      this.callbacks.onStateSnapshot(this.state);
      this.networkAccumulator -= CONFIG.simulation.networkBroadcastMs;
    }
  }

  private fixedUpdate(deltaMs: number, now: number): void {
    if (this.state.roomState !== 'playing') return;

    // Update player movement
    for (const player of this.state.players.values()) {
      player.update(deltaMs);
    }

    // Update enemy AI - find nearest alive player for each enemy
    for (const enemy of this.state.enemies) {
      if (!enemy.alive) continue;

      let nearestPlayer: Player | null = null;
      let nearestDistSq = Infinity;

      for (const player of this.state.players.values()) {
        if (!player.alive) continue;
        const distSq = PhysicsSystem.distanceSq(enemy.position, player.position);
        if (distSq < nearestDistSq) {
          nearestDistSq = distSq;
          nearestPlayer = player;
        }
      }

      enemy.update(deltaMs, nearestPlayer?.position ?? null);
    }

    // Rebuild spatial grid
    const allEntities = [
      ...Array.from(this.state.players.values())
        .filter(p => p.alive)
        .map(p => ({ id: p.id, position: p.position, radius: p.radius })),
      ...this.state.enemies
        .filter(e => e.alive)
        .map(e => ({ id: e.id, position: e.position, radius: e.radius })),
    ];
    this.state.physics.rebuildGrid(allEntities);

    // Combat system
    const events = this.state.combatSystem.update(
      deltaMs,
      this.state.players,
      this.state.enemies.filter(e => e.alive),
      this.state.physics,
      now
    );

    if (events.length > 0) {
      this.callbacks.onCombatEvents(events);

      for (const event of events) {
        if (event.type === 'kill' && event.targetId.startsWith('enemy_') === false) {
          this.callbacks.onPlayerDied(event.targetId, event.sourceId);
        }
        if (event.type === 'level_up' && event.newLevel) {
          this.callbacks.onLevelUp(event.targetId, event.newLevel);
        }
      }
    }

    // Remove dead enemies from array periodically (every 60 ticks)
    if (this.state.tick % 60 === 0) {
      this.state.enemies = this.state.enemies.filter(e => e.alive);
    }

    // Wave management - spawn enemies
    const spawned = this.state.waveManager.update(deltaMs, now);
    if (spawned.length > 0) {
      this.state.enemies.push(...spawned);
    }

    // Check wave completion
    const aliveEnemies = this.state.getAliveEnemyCount();
    if (this.state.waveManager.isWaveComplete(aliveEnemies) || this.state.waveManager.isWaveTimedOut()) {
      this.state.waveManager.endWave();

      // Increment waves survived for alive players
      for (const player of this.state.players.values()) {
        if (player.alive) player.wavesSurvived++;
      }

      const survivors = this.state.getAlivePlayerCount();
      this.callbacks.onWaveEnd(this.state.waveManager.currentWave, survivors);

      if (this.state.waveManager.isGameComplete() || this.state.isAllPlayersDead()) {
        this.state.roomState = 'game_over';
        this.callbacks.onGameOver(this.state);
        this.stop();
      } else {
        this.state.roomState = 'wave_break';
        // Start next wave after break
        setTimeout(() => {
          if (!this.running) return;
          this.startNextWave();
        }, CONFIG.room.waveBreakSeconds * 1000);
      }
    }

    // Check all players dead mid-wave
    if (this.state.isAllPlayersDead() && this.state.waveManager.waveActive) {
      this.state.waveManager.endWave();
      this.state.roomState = 'game_over';
      this.callbacks.onGameOver(this.state);
      this.stop();
    }
  }

  startNextWave(): void {
    if (this.state.roomState === 'game_over') return;

    this.state.roomState = 'playing';
    this.state.enemies = [];
    this.state.combatSystem.reset();

    const playerCount = this.state.getAlivePlayerCount();
    const { wave, enemyCount } = this.state.waveManager.startWave(playerCount);
    this.callbacks.onWaveStart(wave, enemyCount);
  }
}
