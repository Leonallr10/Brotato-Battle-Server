"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Player = void 0;
const config_1 = require("../config");
class Player {
    id;
    position;
    velocity = { x: 0, y: 0 };
    hp;
    maxHp;
    alive = true;
    level = 1;
    xp = 0;
    xpToNextLevel;
    weapons = [];
    speed;
    kills = 0;
    damageDealt = 0;
    damageTaken = 0;
    wavesSurvived = 0;
    lastContactDamageAt = 0;
    invulnerableUntil = 0;
    radius;
    inputDx = 0;
    inputDy = 0;
    inputSeq = 0;
    constructor(id, spawnPosition) {
        this.id = id;
        this.position = { ...spawnPosition };
        this.hp = config_1.CONFIG.player.maxHp;
        this.maxHp = config_1.CONFIG.player.maxHp;
        this.speed = config_1.CONFIG.player.speed;
        this.radius = config_1.CONFIG.player.radius;
        this.xpToNextLevel = config_1.CONFIG.leveling.xpPerLevel;
        this.invulnerableUntil = Date.now() + config_1.CONFIG.player.invulnerabilityMs;
        for (const weaponKey of config_1.CONFIG.player.startingWeapons) {
            const def = config_1.CONFIG.weapons[weaponKey];
            if (def) {
                this.weapons.push({ def: { ...def }, lastFiredAt: 0 });
            }
        }
    }
    applyInput(dx, dy, seq) {
        this.inputDx = Math.max(-1, Math.min(1, dx));
        this.inputDy = Math.max(-1, Math.min(1, dy));
        this.inputSeq = seq;
    }
    update(deltaMs) {
        if (!this.alive)
            return;
        const deltaSec = deltaMs / 1000;
        let dx = this.inputDx;
        let dy = this.inputDy;
        const mag = Math.sqrt(dx * dx + dy * dy);
        if (mag > 1) {
            dx /= mag;
            dy /= mag;
        }
        this.velocity.x = dx * this.speed;
        this.velocity.y = dy * this.speed;
        this.position.x += this.velocity.x * deltaSec;
        this.position.y += this.velocity.y * deltaSec;
        this.position.x = Math.max(this.radius, Math.min(config_1.CONFIG.arena.width - this.radius, this.position.x));
        this.position.y = Math.max(this.radius, Math.min(config_1.CONFIG.arena.height - this.radius, this.position.y));
    }
    takeDamage(amount, now) {
        if (!this.alive)
            return 0;
        if (now < this.invulnerableUntil)
            return 0;
        const actual = Math.min(this.hp, amount);
        this.hp -= actual;
        this.damageTaken += actual;
        if (this.hp <= 0) {
            this.hp = 0;
            this.alive = false;
        }
        return actual;
    }
    addXp(amount) {
        this.xp += amount;
        if (this.xp >= this.xpToNextLevel) {
            this.xp -= this.xpToNextLevel;
            this.level++;
            this.xpToNextLevel = config_1.CONFIG.leveling.xpPerLevel * this.level;
            this.maxHp += config_1.CONFIG.leveling.hpBonusPerLevel;
            this.hp = Math.min(this.hp + config_1.CONFIG.leveling.hpBonusPerLevel, this.maxHp);
            this.speed += config_1.CONFIG.leveling.speedBonusPerLevel;
            return true;
        }
        return false;
    }
    getDamageMultiplier() {
        return 1 + (this.level - 1) * config_1.CONFIG.leveling.damageBonusPerLevel;
    }
    toSnapshot() {
        return {
            id: this.id,
            position: { ...this.position },
            hp: this.hp,
            maxHp: this.maxHp,
            level: this.level,
            alive: this.alive,
        };
    }
    serialize() {
        return {
            id: this.id,
            position: this.position,
            hp: this.hp,
            maxHp: this.maxHp,
            alive: this.alive,
            level: this.level,
            xp: this.xp,
            xpToNextLevel: this.xpToNextLevel,
            speed: this.speed,
            kills: this.kills,
            damageDealt: this.damageDealt,
            damageTaken: this.damageTaken,
            wavesSurvived: this.wavesSurvived,
            weapons: this.weapons.map(w => ({ def: w.def, lastFiredAt: w.lastFiredAt })),
        };
    }
}
exports.Player = Player;
//# sourceMappingURL=Player.js.map