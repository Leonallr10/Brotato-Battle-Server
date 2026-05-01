import { Vec2, ProjectileSnapshot } from '../types/messages';
import { Player } from './Player';
import { Enemy } from './Enemy';
import { PhysicsSystem } from './PhysicsSystem';
export interface Projectile {
    id: string;
    ownerId: string;
    position: Vec2;
    velocity: Vec2;
    damage: number;
    alive: boolean;
    isAoe: boolean;
    aoeRadius: number;
}
export interface CombatEvent {
    type: 'hit' | 'kill' | 'level_up';
    targetId: string;
    sourceId: string;
    damage: number;
    position: Vec2;
    targetHp: number;
    newLevel?: number;
}
export declare class CombatSystem {
    projectiles: Projectile[];
    update(deltaMs: number, players: Map<string, Player>, enemies: Enemy[], physics: PhysicsSystem, now: number): CombatEvent[];
    private findNearestEnemy;
    private findNearestPlayer;
    private applyMeleeDamage;
    private applyAoeDamage;
    getProjectileSnapshots(): ProjectileSnapshot[];
    reset(): void;
}
//# sourceMappingURL=CombatSystem.d.ts.map