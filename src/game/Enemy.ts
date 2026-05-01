import { Vec2, EnemyType, EnemySnapshot } from '../types/messages';
import { CONFIG } from '../config';

let enemyIdCounter = 0;

export class Enemy {
  id: string;
  type: EnemyType;
  position: Vec2;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  xpReward: number;
  alive: boolean = true;
  targetPlayerId: string | null = null;
  lastAttackAt: number = 0;
  attackRange: number = 0;
  attackCooldownMs: number = 0;

  constructor(type: EnemyType, position: Vec2, waveNumber: number) {
    this.id = `enemy_${++enemyIdCounter}`;
    this.type = type;
    this.position = { ...position };

    const baseStats = CONFIG.enemies[type];
    const hpScale = 1 + (waveNumber - 1) * CONFIG.waves.hpScalePerWave;
    const speedScale = 1 + (waveNumber - 1) * CONFIG.waves.speedScalePerWave;

    this.hp = Math.round(baseStats.hp * hpScale);
    this.maxHp = this.hp;
    this.speed = baseStats.speed * speedScale;
    this.damage = baseStats.damage;
    this.radius = baseStats.radius;
    this.xpReward = baseStats.xp;

    if (type === 'ranged') {
      const rangedStats = CONFIG.enemies.ranged;
      this.attackRange = rangedStats.attackRange;
      this.attackCooldownMs = rangedStats.attackCooldownMs;
    }
  }

  update(deltaMs: number, targetPosition: Vec2 | null): void {
    if (!this.alive || !targetPosition) return;

    const deltaSec = deltaMs / 1000;
    const dx = targetPosition.x - this.position.x;
    const dy = targetPosition.y - this.position.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 1) return;

    const stopDist = this.type === 'ranged' ? this.attackRange * 0.8 : this.radius;

    if (dist > stopDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      this.position.x += nx * this.speed * deltaSec;
      this.position.y += ny * this.speed * deltaSec;
    }

    this.position.x = Math.max(this.radius, Math.min(CONFIG.arena.width - this.radius, this.position.x));
    this.position.y = Math.max(this.radius, Math.min(CONFIG.arena.height - this.radius, this.position.y));
  }

  takeDamage(amount: number): number {
    if (!this.alive) return 0;
    const actual = Math.min(this.hp, amount);
    this.hp -= actual;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
    }
    return actual;
  }

  canAttack(now: number): boolean {
    if (this.type !== 'ranged') return false;
    return now - this.lastAttackAt >= this.attackCooldownMs;
  }

  toSnapshot(): EnemySnapshot {
    return {
      id: this.id,
      type: this.type,
      position: { ...this.position },
      hp: this.hp,
      maxHp: this.maxHp,
    };
  }

  serialize(): object {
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

export function resetEnemyCounter(): void {
  enemyIdCounter = 0;
}
