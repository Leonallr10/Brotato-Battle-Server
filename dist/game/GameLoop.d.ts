import { GameState } from './GameState';
import { CombatEvent } from './CombatSystem';
export interface GameLoopCallbacks {
    onStateSnapshot: (state: GameState) => void;
    onCombatEvents: (events: CombatEvent[]) => void;
    onWaveStart: (wave: number, enemyCount: number) => void;
    onWaveEnd: (wave: number, survivors: number) => void;
    onGameOver: (state: GameState) => void;
    onPlayerDied: (playerId: string, killedBy: string) => void;
    onLevelUp: (playerId: string, newLevel: number) => void;
}
export declare class GameLoop {
    private state;
    private callbacks;
    private interval;
    private lastTime;
    private accumulator;
    private networkAccumulator;
    private running;
    constructor(state: GameState, callbacks: GameLoopCallbacks);
    start(): void;
    stop(): void;
    isRunning(): boolean;
    private tick;
    private fixedUpdate;
    startNextWave(): void;
}
//# sourceMappingURL=GameLoop.d.ts.map