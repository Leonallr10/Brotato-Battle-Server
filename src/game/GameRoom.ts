import { v4 as uuidv4 } from 'uuid';
import { CONFIG } from '../config';
import { RoomState, ServerMessage, ClientMessage, GameOverMessage } from '../types/messages';
import { GameState } from './GameState';
import { GameLoop, GameLoopCallbacks } from './GameLoop';
import { CombatEvent } from './CombatSystem';

export interface ClientConnection {
  playerId: string;
  sessionToken: string;
  send: (msg: ServerMessage) => void;
  connected: boolean;
}

export class GameRoom {
  id: string;
  state: GameState;
  clients: Map<string, ClientConnection> = new Map(); // playerId -> connection
  private gameLoop: GameLoop | null = null;
  private countdownTimer: ReturnType<typeof setTimeout> | null = null;
  private createdAt: number;
  private onEmpty: (roomId: string) => void;

  constructor(onEmpty: (roomId: string) => void) {
    this.id = uuidv4();
    this.state = new GameState();
    this.createdAt = Date.now();
    this.onEmpty = onEmpty;
  }

  getRoomState(): RoomState {
    return this.state.roomState;
  }

  getPlayerCount(): number {
    return this.clients.size;
  }

  isFull(): boolean {
    return this.clients.size >= CONFIG.room.maxPlayers;
  }

  canJoin(): boolean {
    return !this.isFull() && (this.state.roomState === 'waiting' || this.state.roomState === 'countdown');
  }

  addClient(playerId: string, sessionToken: string, sendFn: (msg: ServerMessage) => void): void {
    const conn: ClientConnection = {
      playerId,
      sessionToken,
      send: sendFn,
      connected: true,
    };

    this.clients.set(playerId, conn);
    this.state.addPlayer(playerId);

    // Notify others
    this.broadcast({
      type: 'player_joined',
      playerId,
      playerCount: this.clients.size,
    }, playerId);

    // Check if we should start countdown
    if (this.state.roomState === 'waiting' && this.clients.size >= CONFIG.room.minPlayersToStart) {
      this.startCountdown();
    }
  }

  removeClient(playerId: string): void {
    const conn = this.clients.get(playerId);
    if (!conn) return;

    conn.connected = false;
    this.clients.delete(playerId);
    this.state.removePlayer(playerId);

    this.broadcast({
      type: 'player_left',
      playerId,
      playerCount: this.clients.size,
    });

    if (this.clients.size === 0) {
      this.cleanup();
      this.onEmpty(this.id);
    }

    // If game is running and all players dead/gone, end it
    if (this.state.roomState === 'playing' && this.state.isAllPlayersDead()) {
      this.endGame();
    }
  }

  reconnectClient(playerId: string, sendFn: (msg: ServerMessage) => void): boolean {
    const player = this.state.players.get(playerId);
    if (!player) return false;

    const existing = this.clients.get(playerId);
    if (existing) {
      existing.send = sendFn;
      existing.connected = true;
    } else {
      this.clients.set(playerId, {
        playerId,
        sessionToken: '',
        send: sendFn,
        connected: true,
      });
    }

    // Send current state
    sendFn(this.state.toSnapshot());
    return true;
  }

  handleMessage(playerId: string, msg: ClientMessage): void {
    switch (msg.type) {
      case 'player_input': {
        const player = this.state.players.get(playerId);
        if (player && player.alive) {
          player.applyInput(msg.dx, msg.dy, msg.seq);
        }
        break;
      }
      case 'ping': {
        const conn = this.clients.get(playerId);
        if (conn) {
          conn.send({
            type: 'pong',
            timestamp: msg.timestamp,
            serverTime: Date.now(),
          });
        }
        break;
      }
    }
  }

  private startCountdown(): void {
    this.state.roomState = 'countdown';
    let seconds = CONFIG.room.countdownSeconds;

    const tick = () => {
      if (this.state.roomState !== 'countdown') return;

      this.broadcast({ type: 'countdown', seconds });
      seconds--;

      if (seconds < 0) {
        this.startGame();
      } else {
        this.countdownTimer = setTimeout(tick, 1000);
      }
    };

    tick();
  }

  private startGame(): void {
    this.state.roomState = 'playing';

    const callbacks: GameLoopCallbacks = {
      onStateSnapshot: (state) => {
        const snapshot = state.toSnapshot();
        this.broadcast(snapshot);
      },
      onCombatEvents: (events) => {
        for (const event of events) {
          if (event.type === 'hit' || event.type === 'kill') {
            this.broadcast({
              type: 'entity_hit',
              targetId: event.targetId,
              damage: event.damage,
              targetHp: event.targetHp,
              position: event.position,
            });
          }
        }
      },
      onWaveStart: (wave, enemyCount) => {
        this.broadcast({ type: 'wave_start', wave, enemyCount });
      },
      onWaveEnd: (wave, survivors) => {
        this.broadcast({ type: 'wave_end', wave, survivingPlayers: survivors });
      },
      onGameOver: (state) => {
        const msg: GameOverMessage = {
          type: 'game_over',
          wave: state.waveManager.currentWave,
          survivors: Array.from(state.players.values())
            .filter(p => p.alive)
            .map(p => p.id),
          stats: state.getEndStats(),
        };
        this.broadcast(msg);
        setTimeout(() => this.cleanup(), 5000);
      },
      onPlayerDied: (playerId, killedBy) => {
        this.broadcast({ type: 'player_died', playerId, killedBy });
      },
      onLevelUp: (playerId, newLevel) => {
        this.broadcast({ type: 'level_up', playerId, newLevel });
      },
    };

    this.gameLoop = new GameLoop(this.state, callbacks);
    this.gameLoop.start();

    // Start first wave
    this.gameLoop.startNextWave();
  }

  private endGame(): void {
    if (this.gameLoop) {
      this.gameLoop.stop();
    }
    this.state.roomState = 'game_over';
    const msg: GameOverMessage = {
      type: 'game_over',
      wave: this.state.waveManager.currentWave,
      survivors: [],
      stats: this.state.getEndStats(),
    };
    this.broadcast(msg);
    setTimeout(() => this.cleanup(), 5000);
  }

  private cleanup(): void {
    if (this.gameLoop) {
      this.gameLoop.stop();
      this.gameLoop = null;
    }
    if (this.countdownTimer) {
      clearTimeout(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  private broadcast(msg: ServerMessage, excludePlayerId?: string): void {
    for (const [pid, conn] of this.clients) {
      if (pid === excludePlayerId) continue;
      if (!conn.connected) continue;
      try {
        conn.send(msg);
      } catch {
        conn.connected = false;
      }
    }
  }

  serialize(): object {
    return {
      id: this.id,
      createdAt: this.createdAt,
      playerCount: this.clients.size,
      roomState: this.state.roomState,
      gameState: this.state.serialize(),
    };
  }
}
