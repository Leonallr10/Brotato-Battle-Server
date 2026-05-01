"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CombatSystem = void 0;
const config_1 = require("../config");
const PhysicsSystem_1 = require("./PhysicsSystem");
let projectileIdCounter = 0;
class CombatSystem {
    projectiles = [];
    update(deltaMs, players, enemies, physics, now) {
        const events = [];
        // Auto-attack: each player's weapons fire at nearest enemy in range
        for (const player of players.values()) {
            if (!player.alive)
                continue;
            for (const weapon of player.weapons) {
                if (now - weapon.lastFiredAt < weapon.def.cooldownMs)
                    continue;
                const target = this.findNearestEnemy(player.position, weapon.def.range, enemies);
                if (!target)
                    continue;
                weapon.lastFiredAt = now;
                const damage = Math.round(weapon.def.damage * player.getDamageMultiplier());
                if (weapon.def.projectileSpeed === 0) {
                    // Melee: instant hit
                    const hitEvents = this.applyMeleeDamage(player, target, weapon, damage, enemies);
                    events.push(...hitEvents);
                }
                else {
                    // Ranged: spawn projectile
                    const dir = PhysicsSystem_1.PhysicsSystem.direction(player.position, target.position);
                    const projectile = {
                        id: `proj_${++projectileIdCounter}`,
                        ownerId: player.id,
                        position: { ...player.position },
                        velocity: { x: dir.x * weapon.def.projectileSpeed, y: dir.y * weapon.def.projectileSpeed },
                        damage,
                        alive: true,
                        isAoe: weapon.def.isAoe,
                        aoeRadius: weapon.def.aoeRadius,
                    };
                    this.projectiles.push(projectile);
                }
            }
        }
        // Update projectiles
        const deltaSec = deltaMs / 1000;
        for (const proj of this.projectiles) {
            if (!proj.alive)
                continue;
            proj.position.x += proj.velocity.x * deltaSec;
            proj.position.y += proj.velocity.y * deltaSec;
            // Out of bounds
            if (proj.position.x < -50 || proj.position.x > config_1.CONFIG.arena.width + 50 ||
                proj.position.y < -50 || proj.position.y > config_1.CONFIG.arena.height + 50) {
                proj.alive = false;
                continue;
            }
            // Check collision with enemies
            for (const enemy of enemies) {
                if (!enemy.alive)
                    continue;
                const { colliding } = physics.checkCircleCollision(proj.position, 5, enemy.position, enemy.radius);
                if (colliding) {
                    if (proj.isAoe && proj.aoeRadius > 0) {
                        const aoeEvents = this.applyAoeDamage(proj, enemies, players);
                        events.push(...aoeEvents);
                    }
                    else {
                        const actualDmg = enemy.takeDamage(proj.damage);
                        const owner = players.get(proj.ownerId);
                        if (owner)
                            owner.damageDealt += actualDmg;
                        events.push({
                            type: enemy.alive ? 'hit' : 'kill',
                            targetId: enemy.id,
                            sourceId: proj.ownerId,
                            damage: actualDmg,
                            position: { ...enemy.position },
                            targetHp: enemy.hp,
                        });
                        if (!enemy.alive && owner) {
                            owner.kills++;
                            const leveledUp = owner.addXp(enemy.xpReward);
                            if (leveledUp) {
                                events.push({
                                    type: 'level_up',
                                    targetId: owner.id,
                                    sourceId: owner.id,
                                    damage: 0,
                                    position: { ...owner.position },
                                    targetHp: owner.hp,
                                    newLevel: owner.level,
                                });
                            }
                        }
                    }
                    proj.alive = false;
                    break;
                }
            }
        }
        // Enemy contact damage to players
        for (const enemy of enemies) {
            if (!enemy.alive)
                continue;
            for (const player of players.values()) {
                if (!player.alive)
                    continue;
                const { colliding } = physics.checkCircleCollision(enemy.position, enemy.radius, player.position, player.radius);
                if (colliding && now - player.lastContactDamageAt >= config_1.CONFIG.combat.contactDamageCooldownMs) {
                    const dmg = player.takeDamage(enemy.damage, now);
                    player.lastContactDamageAt = now;
                    if (dmg > 0) {
                        events.push({
                            type: player.alive ? 'hit' : 'kill',
                            targetId: player.id,
                            sourceId: enemy.id,
                            damage: dmg,
                            position: { ...player.position },
                            targetHp: player.hp,
                        });
                    }
                }
            }
        }
        // Ranged enemy attacks
        for (const enemy of enemies) {
            if (!enemy.alive || enemy.type !== 'ranged')
                continue;
            if (!enemy.canAttack(now))
                continue;
            const target = this.findNearestPlayer(enemy.position, enemy.attackRange, players);
            if (!target)
                continue;
            enemy.lastAttackAt = now;
            const dir = PhysicsSystem_1.PhysicsSystem.direction(enemy.position, target.position);
            const projectile = {
                id: `proj_${++projectileIdCounter}`,
                ownerId: enemy.id,
                position: { ...enemy.position },
                velocity: { x: dir.x * 200, y: dir.y * 200 },
                damage: enemy.damage,
                alive: true,
                isAoe: false,
                aoeRadius: 0,
            };
            this.projectiles.push(projectile);
        }
        // Check enemy projectiles hitting players
        for (const proj of this.projectiles) {
            if (!proj.alive)
                continue;
            if (!proj.ownerId.startsWith('enemy_'))
                continue;
            for (const player of players.values()) {
                if (!player.alive)
                    continue;
                const { colliding } = physics.checkCircleCollision(proj.position, 5, player.position, player.radius);
                if (colliding) {
                    const dmg = player.takeDamage(proj.damage, now);
                    if (dmg > 0) {
                        events.push({
                            type: player.alive ? 'hit' : 'kill',
                            targetId: player.id,
                            sourceId: proj.ownerId,
                            damage: dmg,
                            position: { ...player.position },
                            targetHp: player.hp,
                        });
                    }
                    proj.alive = false;
                    break;
                }
            }
        }
        // Clean up dead projectiles
        this.projectiles = this.projectiles.filter(p => p.alive);
        return events;
    }
    findNearestEnemy(position, range, enemies) {
        let nearest = null;
        let nearestDistSq = range * range;
        for (const enemy of enemies) {
            if (!enemy.alive)
                continue;
            const distSq = PhysicsSystem_1.PhysicsSystem.distanceSq(position, enemy.position);
            if (distSq < nearestDistSq) {
                nearestDistSq = distSq;
                nearest = enemy;
            }
        }
        return nearest;
    }
    findNearestPlayer(position, range, players) {
        let nearest = null;
        let nearestDistSq = range * range;
        for (const player of players.values()) {
            if (!player.alive)
                continue;
            const distSq = PhysicsSystem_1.PhysicsSystem.distanceSq(position, player.position);
            if (distSq < nearestDistSq) {
                nearestDistSq = distSq;
                nearest = player;
            }
        }
        return nearest;
    }
    applyMeleeDamage(player, target, weapon, damage, enemies) {
        const events = [];
        if (weapon.def.isAoe && weapon.def.aoeRadius > 0) {
            for (const enemy of enemies) {
                if (!enemy.alive)
                    continue;
                const dist = PhysicsSystem_1.PhysicsSystem.distance(player.position, enemy.position);
                if (dist <= weapon.def.aoeRadius) {
                    const actualDmg = enemy.takeDamage(damage);
                    player.damageDealt += actualDmg;
                    events.push({
                        type: enemy.alive ? 'hit' : 'kill',
                        targetId: enemy.id,
                        sourceId: player.id,
                        damage: actualDmg,
                        position: { ...enemy.position },
                        targetHp: enemy.hp,
                    });
                    if (!enemy.alive) {
                        player.kills++;
                        const leveledUp = player.addXp(enemy.xpReward);
                        if (leveledUp) {
                            events.push({
                                type: 'level_up',
                                targetId: player.id,
                                sourceId: player.id,
                                damage: 0,
                                position: { ...player.position },
                                targetHp: player.hp,
                                newLevel: player.level,
                            });
                        }
                    }
                }
            }
        }
        else {
            const actualDmg = target.takeDamage(damage);
            player.damageDealt += actualDmg;
            events.push({
                type: target.alive ? 'hit' : 'kill',
                targetId: target.id,
                sourceId: player.id,
                damage: actualDmg,
                position: { ...target.position },
                targetHp: target.hp,
            });
            if (!target.alive) {
                player.kills++;
                const leveledUp = player.addXp(target.xpReward);
                if (leveledUp) {
                    events.push({
                        type: 'level_up',
                        targetId: player.id,
                        sourceId: player.id,
                        damage: 0,
                        position: { ...player.position },
                        targetHp: player.hp,
                        newLevel: player.level,
                    });
                }
            }
        }
        return events;
    }
    applyAoeDamage(proj, enemies, players) {
        const events = [];
        const owner = players.get(proj.ownerId);
        for (const enemy of enemies) {
            if (!enemy.alive)
                continue;
            const dist = PhysicsSystem_1.PhysicsSystem.distance(proj.position, enemy.position);
            if (dist <= proj.aoeRadius) {
                const actualDmg = enemy.takeDamage(proj.damage);
                if (owner)
                    owner.damageDealt += actualDmg;
                events.push({
                    type: enemy.alive ? 'hit' : 'kill',
                    targetId: enemy.id,
                    sourceId: proj.ownerId,
                    damage: actualDmg,
                    position: { ...enemy.position },
                    targetHp: enemy.hp,
                });
                if (!enemy.alive && owner) {
                    owner.kills++;
                    const leveledUp = owner.addXp(enemy.xpReward);
                    if (leveledUp) {
                        events.push({
                            type: 'level_up',
                            targetId: owner.id,
                            sourceId: owner.id,
                            damage: 0,
                            position: { ...owner.position },
                            targetHp: owner.hp,
                            newLevel: owner.level,
                        });
                    }
                }
            }
        }
        return events;
    }
    getProjectileSnapshots() {
        return this.projectiles.map(p => ({
            id: p.id,
            position: { ...p.position },
            ownerId: p.ownerId,
        }));
    }
    reset() {
        this.projectiles = [];
        projectileIdCounter = 0;
    }
}
exports.CombatSystem = CombatSystem;
//# sourceMappingURL=CombatSystem.js.map