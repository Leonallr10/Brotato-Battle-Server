"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StateSnapshotManager = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const config_1 = require("../config");
class StateSnapshotManager {
    redis = null;
    snapshotInterval = null;
    enabled = false;
    async connect() {
        try {
            this.redis = new ioredis_1.default({
                host: config_1.CONFIG.redis.host,
                port: config_1.CONFIG.redis.port,
                keyPrefix: config_1.CONFIG.redis.keyPrefix,
                retryStrategy: (times) => {
                    if (times > 3)
                        return null;
                    return Math.min(times * 200, 2000);
                },
                lazyConnect: true,
            });
            await this.redis.connect();
            this.enabled = true;
            console.log('[Recovery] Connected to Redis');
            return true;
        }
        catch (err) {
            console.log('[Recovery] Redis not available, running without persistence');
            this.redis = null;
            this.enabled = false;
            return false;
        }
    }
    startPeriodicSnapshots(getRooms) {
        if (!this.enabled)
            return;
        this.snapshotInterval = setInterval(async () => {
            const rooms = getRooms();
            for (const [roomId, room] of rooms) {
                await this.saveSnapshot(roomId, room);
            }
        }, config_1.CONFIG.recovery.snapshotIntervalMs);
        console.log(`[Recovery] Periodic snapshots every ${config_1.CONFIG.recovery.snapshotIntervalMs}ms`);
    }
    async saveSnapshot(roomId, room) {
        if (!this.redis || !this.enabled)
            return;
        try {
            const data = JSON.stringify(room.serialize());
            await this.redis.set(`room:${roomId}`, data, 'EX', Math.floor(config_1.CONFIG.recovery.sessionTtlMs / 1000));
        }
        catch (err) {
            console.error(`[Recovery] Failed to save snapshot for room ${roomId}:`, err);
        }
    }
    async saveSession(sessionToken, playerId, roomId) {
        if (!this.redis || !this.enabled)
            return;
        try {
            const data = JSON.stringify({ playerId, roomId, savedAt: Date.now() });
            await this.redis.set(`session:${sessionToken}`, data, 'EX', Math.floor(config_1.CONFIG.recovery.sessionTtlMs / 1000));
        }
        catch {
            // Non-critical
        }
    }
    async getSession(sessionToken) {
        if (!this.redis || !this.enabled)
            return null;
        try {
            const data = await this.redis.get(`session:${sessionToken}`);
            if (!data)
                return null;
            return JSON.parse(data);
        }
        catch {
            return null;
        }
    }
    async getSnapshot(roomId) {
        if (!this.redis || !this.enabled)
            return null;
        try {
            const data = await this.redis.get(`room:${roomId}`);
            if (!data)
                return null;
            return JSON.parse(data);
        }
        catch {
            return null;
        }
    }
    async removeSnapshot(roomId) {
        if (!this.redis || !this.enabled)
            return;
        try {
            await this.redis.del(`room:${roomId}`);
        }
        catch {
            // Non-critical
        }
    }
    async registerServer(serverId, host, port) {
        if (!this.redis || !this.enabled)
            return;
        try {
            const data = JSON.stringify({ serverId, host, port, registeredAt: Date.now() });
            await this.redis.hset('servers', serverId, data);
            await this.redis.expire('servers', 60);
        }
        catch {
            // Non-critical
        }
    }
    async getServers() {
        if (!this.redis || !this.enabled)
            return [];
        try {
            const servers = await this.redis.hgetall('servers');
            return Object.values(servers).map(s => JSON.parse(s));
        }
        catch {
            return [];
        }
    }
    stop() {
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
exports.StateSnapshotManager = StateSnapshotManager;
//# sourceMappingURL=StateSnapshot.js.map