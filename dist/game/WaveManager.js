"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WaveManager = void 0;
const config_1 = require("../config");
const Enemy_1 = require("./Enemy");
class WaveManager {
    currentWave = 0;
    waveActive = false;
    waveStartTime = 0;
    waveTimeRemaining = 0;
    enemiesSpawned = 0;
    enemiesToSpawn = 0;
    lastSpawnTime = 0;
    spawnQueue = [];
    startWave(playerCount) {
        this.currentWave++;
        this.waveActive = true;
        this.waveStartTime = Date.now();
        this.waveTimeRemaining = config_1.CONFIG.waves.durationSeconds;
        this.enemiesSpawned = 0;
        this.enemiesToSpawn = config_1.CONFIG.waves.baseEnemyCount
            + this.currentWave * config_1.CONFIG.waves.enemiesPerWave
            + playerCount * config_1.CONFIG.waves.enemiesPerPlayer;
        this.spawnQueue = this.generateSpawnList(this.enemiesToSpawn);
        this.lastSpawnTime = 0;
        return { wave: this.currentWave, enemyCount: this.enemiesToSpawn };
    }
    generateSpawnList(count) {
        const list = [];
        for (let i = 0; i < count; i++) {
            list.push(this.pickEnemyType());
        }
        return list;
    }
    pickEnemyType() {
        const wave = this.currentWave;
        const roll = Math.random();
        if (wave <= 3) {
            return roll < 0.8 ? 'normal' : 'fast';
        }
        else if (wave <= 7) {
            if (roll < 0.5)
                return 'normal';
            if (roll < 0.75)
                return 'fast';
            if (roll < 0.9)
                return 'tank';
            return 'ranged';
        }
        else if (wave <= 12) {
            if (roll < 0.3)
                return 'normal';
            if (roll < 0.55)
                return 'fast';
            if (roll < 0.8)
                return 'tank';
            return 'ranged';
        }
        else {
            if (roll < 0.2)
                return 'normal';
            if (roll < 0.45)
                return 'fast';
            if (roll < 0.75)
                return 'tank';
            return 'ranged';
        }
    }
    update(deltaMs, now) {
        if (!this.waveActive)
            return [];
        this.waveTimeRemaining -= deltaMs / 1000;
        const spawned = [];
        if (this.enemiesSpawned < this.spawnQueue.length) {
            if (now - this.lastSpawnTime >= config_1.CONFIG.waves.spawnIntervalMs) {
                const batchSize = Math.min(3, this.spawnQueue.length - this.enemiesSpawned);
                for (let i = 0; i < batchSize; i++) {
                    const type = this.spawnQueue[this.enemiesSpawned];
                    const pos = this.getRandomEdgePosition();
                    const enemy = new Enemy_1.Enemy(type, pos, this.currentWave);
                    spawned.push(enemy);
                    this.enemiesSpawned++;
                }
                this.lastSpawnTime = now;
            }
        }
        return spawned;
    }
    isWaveComplete(aliveEnemyCount) {
        if (!this.waveActive)
            return false;
        return this.enemiesSpawned >= this.spawnQueue.length && aliveEnemyCount === 0;
    }
    isWaveTimedOut() {
        return this.waveActive && this.waveTimeRemaining <= 0;
    }
    endWave() {
        this.waveActive = false;
    }
    isGameComplete() {
        return this.currentWave >= config_1.CONFIG.room.maxWaves;
    }
    getRandomEdgePosition() {
        const side = Math.floor(Math.random() * 4);
        const margin = 30;
        switch (side) {
            case 0: // top
                return { x: Math.random() * config_1.CONFIG.arena.width, y: -margin };
            case 1: // right
                return { x: config_1.CONFIG.arena.width + margin, y: Math.random() * config_1.CONFIG.arena.height };
            case 2: // bottom
                return { x: Math.random() * config_1.CONFIG.arena.width, y: config_1.CONFIG.arena.height + margin };
            default: // left
                return { x: -margin, y: Math.random() * config_1.CONFIG.arena.height };
        }
    }
}
exports.WaveManager = WaveManager;
//# sourceMappingURL=WaveManager.js.map