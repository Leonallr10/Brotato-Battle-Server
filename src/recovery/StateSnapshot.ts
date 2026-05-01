import Redis from 'ioredis';
import { CONFIG } from '../config';
import { GameRoom } from '../game/GameRoom';

export class StateSnapshotManager {
  private redis: Redis | null = null;
  private snapshotInterval: ReturnType<typeof setInterval> | null = null;
  private enabled: boolean = false;

  async connect(): Promise<boolean> {
    try {
      this.redis = new Redis({
        host: CONFIG.redis.host,
        port: CONFIG.redis.port,
        keyPrefix: CONFIG.redis.keyPrefix,
        retryStrategy: (times) => {
          if (times > 3) return null;
          return Math.min(times * 200, 2000);
        },
        lazyConnect: true,
      });

      await this.redis.connect();
      this.enabled = true;
      console.log('[Recovery] Connected to Redis');
      return true;
    } catch (err) {
      console.log('[Recovery] Redis not available, running without persistence');
      this.redis = null;
      this.enabled = false;
      return false;
    }
  }

  startPeriodicSnapshots(getRooms: () => Map<string, GameRoom>): void {
    if (!this.enabled) return;

    this.snapshotInterval = setInterval(async () => {
      const rooms = getRooms();
      for (const [roomId, room] of rooms) {
        await this.saveSnapshot(roomId, room);
      }
    }, CONFIG.recovery.snapshotIntervalMs);

    console.log(`[Recovery] Periodic snapshots every ${CONFIG.recovery.snapshotIntervalMs}ms`);
  }

  async saveSnapshot(roomId: string, room: GameRoom): Promise<void> {
    if (!this.redis || !this.enabled) return;

    try {
      const data = JSON.stringify(room.serialize());
      await this.redis.set(
        `room:${roomId}`,
        data,
        'EX',
        Math.floor(CONFIG.recovery.sessionTtlMs / 1000)
      );
    } catch (err) {
      console.error(`[Recovery] Failed to save snapshot for room ${roomId}:`, err);
    }
  }

  async saveSession(sessionToken: string, playerId: string, roomId: string): Promise<void> {
    if (!this.redis || !this.enabled) return;

    try {
      const data = JSON.stringify({ playerId, roomId, savedAt: Date.now() });
      await this.redis.set(
        `session:${sessionToken}`,
        data,
        'EX',
        Math.floor(CONFIG.recovery.sessionTtlMs / 1000)
      );
    } catch {
      // Non-critical
    }
  }

  async getSession(sessionToken: string): Promise<{ playerId: string; roomId: string } | null> {
    if (!this.redis || !this.enabled) return null;

    try {
      const data = await this.redis.get(`session:${sessionToken}`);
      if (!data) return null;
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  async getSnapshot(roomId: string): Promise<object | null> {
    if (!this.redis || !this.enabled) return null;

    try {
      const data = await this.redis.get(`room:${roomId}`);
      if (!data) return null;
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  async removeSnapshot(roomId: string): Promise<void> {
    if (!this.redis || !this.enabled) return;
    try {
      await this.redis.del(`room:${roomId}`);
    } catch {
      // Non-critical
    }
  }

  async registerServer(serverId: string, host: string, port: number): Promise<void> {
    if (!this.redis || !this.enabled) return;

    try {
      const data = JSON.stringify({ serverId, host, port, registeredAt: Date.now() });
      await this.redis.hset('servers', serverId, data);
      await this.redis.expire('servers', 60);
    } catch {
      // Non-critical
    }
  }

  async getServers(): Promise<Array<{ serverId: string; host: string; port: number }>> {
    if (!this.redis || !this.enabled) return [];

    try {
      const servers = await this.redis.hgetall('servers');
      return Object.values(servers).map(s => JSON.parse(s));
    } catch {
      return [];
    }
  }

  stop(): void {
    if (this.snapshotInterval) {
      clearInterval(this.snapshotInterval);
      this.snapshotInterval = null;
    }
    if (this.redis) {
      this.redis.disconnect();
      this.redis = null;
    }
    this.enabled = false;
  }
}
