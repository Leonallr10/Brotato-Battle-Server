"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONFIG = void 0;
exports.CONFIG = {
    server: {
        port: 3000,
        host: '0.0.0.0',
    },
    redis: {
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        keyPrefix: 'brotato:',
    },
    room: {
        maxPlayers: 20,
        minPlayersToStart: 2,
        countdownSeconds: 10,
        maxWaves: 20,
        waveBreakSeconds: 5,
    },
    arena: {
        width: 2000,
        height: 2000,
    },
    simulation: {
        tickRateHz: 60,
        fixedDeltaMs: 1000 / 60, // ~16.67ms
        networkBroadcastHz: 20,
        networkBroadcastMs: 1000 / 20, // 50ms
    },
    player: {
        maxHp: 100,
        speed: 200, // units per second
        radius: 20,
        respawnEnabled: false,
        invulnerabilityMs: 1000,
        startingWeapons: ['pistol'],
    },
    weapons: {
        pistol: { type: 'pistol', damage: 8, range: 150, cooldownMs: 500, projectileSpeed: 400, isAoe: false, aoeRadius: 0 },
        smg: { type: 'smg', damage: 4, range: 120, cooldownMs: 150, projectileSpeed: 500, isAoe: false, aoeRadius: 0 },
        shotgun: { type: 'shotgun', damage: 15, range: 100, cooldownMs: 800, projectileSpeed: 350, isAoe: true, aoeRadius: 40 },
        sniper: { type: 'sniper', damage: 25, range: 300, cooldownMs: 1200, projectileSpeed: 800, isAoe: false, aoeRadius: 0 },
        melee_sword: { type: 'melee_sword', damage: 12, range: 50, cooldownMs: 400, projectileSpeed: 0, isAoe: true, aoeRadius: 50 },
        melee_fist: { type: 'melee_fist', damage: 6, range: 35, cooldownMs: 250, projectileSpeed: 0, isAoe: true, aoeRadius: 35 },
    },
    enemies: {
        normal: { hp: 30, speed: 80, damage: 10, radius: 15, xp: 5 },
        fast: { hp: 15, speed: 160, damage: 7, radius: 12, xp: 4 },
        tank: { hp: 100, speed: 50, damage: 15, radius: 30, xp: 10 },
        ranged: { hp: 25, speed: 60, damage: 8, radius: 15, xp: 7, attackRange: 200, attackCooldownMs: 1500 },
    },
    waves: {
        durationSeconds: 30,
        baseEnemyCount: 15,
        enemiesPerWave: 5,
        enemiesPerPlayer: 3,
        hpScalePerWave: 0.10,
        speedScalePerWave: 0.05,
        spawnIntervalMs: 500,
    },
    leveling: {
        xpPerLevel: 50,
        hpBonusPerLevel: 10,
        damageBonusPerLevel: 0.05, // 5% per level
        speedBonusPerLevel: 5,
    },
    recovery: {
        snapshotIntervalMs: 5000,
        sessionTtlMs: 300000, // 5 minutes
        reconnectWindowMs: 300000,
    },
    physics: {
        spatialGridCellSize: 200,
    },
    combat: {
        contactDamageCooldownMs: 500,
    },
};
//# sourceMappingURL=config.js.map