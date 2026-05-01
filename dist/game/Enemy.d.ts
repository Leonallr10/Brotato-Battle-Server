import { Vec2, EnemyType, EnemySnapshot } from '../types/messages';
export declare class Enemy {
    id: string;
    type: EnemyType;
    position: Vec2;
    hp: number;
    maxHp: number;
    speed: number;
    damage: number;
    radius: number;
    xpReward: number;
    alive: boolean;
    targetPlayerId: string | null;
    lastAttackAt: number;
    attackRange: number;
    attackCooldownMs: number;
    constructor(type: EnemyType, position: Vec2, waveNumber: number);
    update(deltaMs: number, targetPosition: Vec2 | null): void;
    takeDamage(amount: number): number;
    canAttack(now: number): boolean;
    toSnapshot(): EnemySnapshot;
    serialize(): object;
}
export declare function resetEnemyCounter(): void;
//# sourceMappingURL=Enemy.d.ts.map