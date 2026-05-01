import { Vec2, PlayerSnapshot, WeaponDef } from '../types/messages';
import { CONFIG } from '../config';

export interface Weapon {
  def: WeaponDef;
  lastFiredAt: number;
}

export class Player {
  id: string;
  position: Vec2;
  velocity: Vec2 = { x: 0, y: 0 };
  hp: number;
  maxHp: number;
  alive: boolean = true;
  level: number = 1;
  xp: number = 0;
  xpToNextLevel: number;
  weapons: Weapon[] = [];
  speed: number;
  kills: number = 0;
  damageDealt: number = 0;
  damageTaken: number = 0;
  wavesSurvived: number = 0;
  lastContactDamageAt: number = 0;
  invulnerableUntil: number = 0;
  radius: number;
  inputDx: number = 0;
  inputDy: number = 0;
  inputSeq: number = 0;

  constructor(id: string, spawnPosition: Vec2) {
    this.id = id;
    this.position = { ...spawnPosition };
    this.hp = CONFIG.player.maxHp;
    this.maxHp = CONFIG.player.maxHp;
    this.speed = CONFIG.player.speed;
    this.radius = CONFIG.player.radius;
    this.xpToNextLevel = CONFIG.leveling.xpPerLevel;
    this.invulnerableUntil = Date.now() + CONFIG.player.invulnerabilityMs;

    for (const weaponKey of CONFIG.player.startingWeapons) {
      const def = CONFIG.weapons[weaponKey as keyof typeof CONFIG.weapons];
      if (def) {
        this.weapons.push({ def: { ...def }, lastFiredAt: 0 });
      }
    }
  }

  applyInput(dx: number, dy: number, seq: number): void {
    this.inputDx = Math.max(-1, Math.min(1, dx));
    this.inputDy = Math.max(-1, Math.min(1, dy));
    this.inputSeq = seq;
  }

  update(deltaMs: number): void {
    if (!this.alive) return;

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

    this.position.x = Math.max(this.radius, Math.min(CONFIG.arena.width - this.radius, this.position.x));
    this.position.y = Math.max(this.radius, Math.min(CONFIG.arena.height - this.radius, this.position.y));
  }

  takeDamage(amount: number, now: number): number {
    if (!this.alive) return 0;
    if (now < this.invulnerableUntil) return 0;

    const actual = Math.min(this.hp, amount);
    this.hp -= actual;
    this.damageTaken += actual;

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
    }
    return actual;
  }

  addXp(amount: number): boolean {
    this.xp += amount;
    if (this.xp >= this.xpToNextLevel) {
      this.xp -= this.xpToNextLevel;
      this.level++;
      this.xpToNextLevel = CONFIG.leveling.xpPerLevel * this.level;
      this.maxHp += CONFIG.leveling.hpBonusPerLevel;
      this.hp = Math.min(this.hp + CONFIG.leveling.hpBonusPerLevel, this.maxHp);
      this.speed += CONFIG.leveling.speedBonusPerLevel;
      return true;
    }
    return false;
  }

  getDamageMultiplier(): number {
    return 1 + (this.level - 1) * CONFIG.leveling.damageBonusPerLevel;
  }

  toSnapshot(): PlayerSnapshot {
    return {
      id: this.id,
      position: { ...this.position },
      hp: this.hp,
      maxHp: this.maxHp,
      level: this.level,
      alive: this.alive,
    };
  }

  serialize(): object {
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
