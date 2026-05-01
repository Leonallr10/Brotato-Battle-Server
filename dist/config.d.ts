export declare const CONFIG: {
    readonly server: {
        readonly port: 3000;
        readonly host: "0.0.0.0";
    };
    readonly redis: {
        readonly host: string;
        readonly port: number;
        readonly keyPrefix: "brotato:";
    };
    readonly room: {
        readonly maxPlayers: 20;
        readonly minPlayersToStart: 2;
        readonly countdownSeconds: 10;
        readonly maxWaves: 20;
        readonly waveBreakSeconds: 5;
    };
    readonly arena: {
        readonly width: 2000;
        readonly height: 2000;
    };
    readonly simulation: {
        readonly tickRateHz: 60;
        readonly fixedDeltaMs: number;
        readonly networkBroadcastHz: 20;
        readonly networkBroadcastMs: number;
    };
    readonly player: {
        readonly maxHp: 100;
        readonly speed: 200;
        readonly radius: 20;
        readonly respawnEnabled: false;
        readonly invulnerabilityMs: 1000;
        readonly startingWeapons: string[];
    };
    readonly weapons: {
        readonly pistol: {
            readonly type: "pistol";
            readonly damage: 8;
            readonly range: 150;
            readonly cooldownMs: 500;
            readonly projectileSpeed: 400;
            readonly isAoe: false;
            readonly aoeRadius: 0;
        };
        readonly smg: {
            readonly type: "smg";
            readonly damage: 4;
            readonly range: 120;
            readonly cooldownMs: 150;
            readonly projectileSpeed: 500;
            readonly isAoe: false;
            readonly aoeRadius: 0;
        };
        readonly shotgun: {
            readonly type: "shotgun";
            readonly damage: 15;
            readonly range: 100;
            readonly cooldownMs: 800;
            readonly projectileSpeed: 350;
            readonly isAoe: true;
            readonly aoeRadius: 40;
        };
        readonly sniper: {
            readonly type: "sniper";
            readonly damage: 25;
            readonly range: 300;
            readonly cooldownMs: 1200;
            readonly projectileSpeed: 800;
            readonly isAoe: false;
            readonly aoeRadius: 0;
        };
        readonly melee_sword: {
            readonly type: "melee_sword";
            readonly damage: 12;
            readonly range: 50;
            readonly cooldownMs: 400;
            readonly projectileSpeed: 0;
            readonly isAoe: true;
            readonly aoeRadius: 50;
        };
        readonly melee_fist: {
            readonly type: "melee_fist";
            readonly damage: 6;
            readonly range: 35;
            readonly cooldownMs: 250;
            readonly projectileSpeed: 0;
            readonly isAoe: true;
            readonly aoeRadius: 35;
        };
    };
    readonly enemies: {
        readonly normal: {
            readonly hp: 30;
            readonly speed: 80;
            readonly damage: 10;
            readonly radius: 15;
            readonly xp: 5;
        };
        readonly fast: {
            readonly hp: 15;
            readonly speed: 160;
            readonly damage: 7;
            readonly radius: 12;
            readonly xp: 4;
        };
        readonly tank: {
            readonly hp: 100;
            readonly speed: 50;
            readonly damage: 15;
            readonly radius: 30;
            readonly xp: 10;
        };
        readonly ranged: {
            readonly hp: 25;
            readonly speed: 60;
            readonly damage: 8;
            readonly radius: 15;
            readonly xp: 7;
            readonly attackRange: 200;
            readonly attackCooldownMs: 1500;
        };
    };
    readonly waves: {
        readonly durationSeconds: 30;
        readonly baseEnemyCount: 15;
        readonly enemiesPerWave: 5;
        readonly enemiesPerPlayer: 3;
        readonly hpScalePerWave: 0.1;
        readonly speedScalePerWave: 0.05;
        readonly spawnIntervalMs: 500;
    };
    readonly leveling: {
        readonly xpPerLevel: 50;
        readonly hpBonusPerLevel: 10;
        readonly damageBonusPerLevel: 0.05;
        readonly speedBonusPerLevel: 5;
    };
    readonly recovery: {
        readonly snapshotIntervalMs: 5000;
        readonly sessionTtlMs: 300000;
        readonly reconnectWindowMs: 300000;
    };
    readonly physics: {
        readonly spatialGridCellSize: 200;
    };
    readonly combat: {
        readonly contactDamageCooldownMs: 500;
    };
};
//# sourceMappingURL=config.d.ts.map