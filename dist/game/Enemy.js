"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Enemy = void 0;
exports.resetEnemyCounter = resetEnemyCounter;
const config_1 = require("../config");
let enemyIdCounter = 0;
class Enemy {
    id;
    type;
    position;
    hp;
    maxHp;
    speed;
    damage;
    radius;
    xpReward;
    alive = true;
    targetPlayerId = null;
    lastAttackAt = 0;
    attackRange = 0;
    attackCooldownMs = 0;
    constructor(type, position, waveNumber) {
        this.id = `enemy_${++enemyIdCounter}`;
        this.type = type;
        this.position = { ...position };
        const baseStats = config_1.CONFIG.enemies[type];
        const hpScale = 1 + (waveNumber - 1) * config_1.CONFIG.waves.hpScalePerWave;
        const speedScale = 1 + (waveNumber - 1) * config_1.CONFIG.waves.speedScalePerWave;
        this.hp = Math.round(baseStats.hp * hpScale);
        this.maxHp = this.hp;
        this.speed = baseStats.speed * speedScale;
        this.damage = baseStats.damage;
        this.radius = baseStats.radius;
        this.xpReward = baseStats.xp;
        if (type === 'ranged') {
            const rangedStats = config_1.CONFIG.enemies.ranged;
            this.attackRange = rangedStats.attackRange;
            this.attackCooldownMs = rangedStats.attackCooldownMs;
        }
    }
    update(deltaMs, targetPosition) {
        if (!this.alive || !targetPosition)
            return;
        const deltaSec = deltaMs / 1000;
        const dx = targetPosition.x - this.position.x;
        const dy = targetPosition.y - this.position.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1)
            return;
        const stopDist = this.type === 'ranged' ? this.attackRange * 0.8 : this.radius;
        if (dist > stopDist) {
            const nx = dx / dist;
            const ny = dy / dist;
            this.position.x += nx * this.speed * deltaSec;
            this.position.y += ny * this.speed * deltaSec;
        }
        this.position.x = Math.max(this.radius, Math.min(config_1.CONFIG.arena.width - this.radius, this.position.x));
        this.position.y = Math.max(this.radius, Math.min(config_1.CONFIG.arena.height - this.radius, this.position.y));
    }
    takeDamage(amount) {
        if (!this.alive)
            return 0;
        const actual = Math.min(this.hp, amount);
        this.hp -= actual;
        if (this.hp <= 0) {
            this.hp = 0;
            this.alive = false;
        }
        return actual;
    }
    canAttack(now) {
        if (this.type !== 'ranged')
            return false;
        return now - this.lastAttackAt >= this.attackCooldownMs;
    }
    toSnapshot() {
        return {
            id: this.id,
            type: this.type,
            position: { ...this.position },
            hp: this.hp,
            maxHp: this.maxHp,
        };
    }
    serialize() {
        return {
            id: this.id,
            type: this.type,
            position: this.position,
            hp: this.hp,
            maxHp: this.maxHp,
            speed: this.speed,
            damage: this.damage,
            alive: this.alive,
            targetPlayerId: this.targetPlayerId,
        };
    }
}
exports.Enemy = Enemy;
function resetEnemyCounter() {
    enemyIdCounter = 0;
}
//# sourceMappingURL=Enemy.js.map