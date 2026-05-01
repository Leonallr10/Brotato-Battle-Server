import { Vec2, PlayerSnapshot, WeaponDef } from '../types/messages';
export interface Weapon {
    def: WeaponDef;
    lastFiredAt: number;
}
export declare class Player {
    id: string;
    position: Vec2;
    velocity: Vec2;
    hp: number;
    maxHp: number;
    alive: boolean;
    level: number;
    xp: number;
    xpToNextLevel: number;
    weapons: Weapon[];
    speed: number;
    kills: number;
    damageDealt: number;
    damageTaken: number;
    wavesSurvived: number;
    lastContactDamageAt: number;
    invulnerableUntil: number;
    radius: number;
    inputDx: number;
    inputDy: number;
    inputSeq: number;
    constructor(id: string, spawnPosition: Vec2);
    applyInput(dx: number, dy: number, seq: number): void;
    update(deltaMs: number): void;
    takeDamage(amount: number, now: number): number;
    addXp(amount: number): boolean;
    getDamageMultiplier(): number;
    toSnapshot(): PlayerSnapshot;
    serialize(): object;
}
//# sourceMappingURL=Player.d.ts.map