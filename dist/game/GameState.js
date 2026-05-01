"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameState = void 0;
const Player_1 = require("./Player");
const CombatSystem_1 = require("./CombatSystem");
const WaveManager_1 = require("./WaveManager");
const PhysicsSystem_1 = require("./PhysicsSystem");
const config_1 = require("../config");
class GameState {
    tick = 0;
    roomState = 'waiting';
    players = new Map();
    enemies = [];
    waveManager;
    combatSystem;
    physics;
    constructor() {
        this.waveManager = new WaveManager_1.WaveManager();
        this.combatSystem = new CombatSystem_1.CombatSystem();
        this.physics = new PhysicsSystem_1.PhysicsSystem();
    }
    addPlayer(playerId) {
        const spawnPos = this.getSpawnPosition();
        const player = new Player_1.Player(playerId, spawnPos);
        this.players.set(playerId, player);
        return player;
    }
    removePlayer(playerId) {
        this.players.delete(playerId);
    }
    getAlivePlayerCount() {
        let count = 0;
        for (const p of this.players.values()) {
            if (p.alive)
                count++;
        }
        return count;
    }
    getAliveEnemyCount() {
        return this.enemies.filter(e => e.alive).length;
    }
    isAllPlayersDead() {
        if (this.players.size === 0)
            return true;
        for (const p of this.players.values()) {
            if (p.alive)
                return false;
        }
        return true;
    }
    toSnapshot() {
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
    getEndStats() {
        return Array.from(this.players.values()).map(p => ({
            playerId: p.id,
            kills: p.kills,
            damageDealt: p.damageDealt,
            damageTaken: p.damageTaken,
            wavesSurvived: p.wavesSurvived,
        }));
    }
    getSpawnPosition() {
        const centerX = config_1.CONFIG.arena.width / 2;
        const centerY = config_1.CONFIG.arena.height / 2;
        const playerCount = this.players.size;
        const spawnRadius = 100;
        const angle = (playerCount * 2 * Math.PI) / config_1.CONFIG.room.maxPlayers;
        return {
            x: centerX + Math.cos(angle) * spawnRadius,
            y: centerY + Math.sin(angle) * spawnRadius,
        };
    }
    serialize() {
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
exports.GameState = GameState;
//# sourceMappingURL=GameState.js.map