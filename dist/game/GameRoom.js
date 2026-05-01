"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameRoom = void 0;
const uuid_1 = require("uuid");
const config_1 = require("../config");
const GameState_1 = require("./GameState");
const GameLoop_1 = require("./GameLoop");
class GameRoom {
    id;
    state;
    clients = new Map(); // playerId -> connection
    gameLoop = null;
    countdownTimer = null;
    createdAt;
    onEmpty;
    constructor(onEmpty) {
        this.id = (0, uuid_1.v4)();
        this.state = new GameState_1.GameState();
        this.createdAt = Date.now();
        this.onEmpty = onEmpty;
    }
    getRoomState() {
        return this.state.roomState;
    }
    getPlayerCount() {
        return this.clients.size;
    }
    isFull() {
        return this.clients.size >= config_1.CONFIG.room.maxPlayers;
    }
    canJoin() {
        return !this.isFull() && (this.state.roomState === 'waiting' || this.state.roomState === 'countdown');
    }
    addClient(playerId, sessionToken, sendFn) {
        const conn = {
            playerId,
            sessionToken,
            send: sendFn,
            connected: true,
        };
        this.clients.set(playerId, conn);
        this.state.addPlayer(playerId);
        // Notify others
        this.broadcast({
            type: 'player_joined',
            playerId,
            playerCount: this.clients.size,
        }, playerId);
        // Check if we should start countdown
        if (this.state.roomState === 'waiting' && this.clients.size >= config_1.CONFIG.room.minPlayersToStart) {
            this.startCountdown();
        }
    }
    removeClient(playerId) {
        const conn = this.clients.get(playerId);
        if (!conn)
            return;
        conn.connected = false;
        this.clients.delete(playerId);
        this.state.removePlayer(playerId);
        this.broadcast({
            type: 'player_left',
            playerId,
            playerCount: this.clients.size,
        });
        if (this.clients.size === 0) {
            this.cleanup();
            this.onEmpty(this.id);
        }
        // If game is running and all players dead/gone, end it
        if (this.state.roomState === 'playing' && this.state.isAllPlayersDead()) {
            this.endGame();
        }
    }
    reconnectClient(playerId, sendFn) {
        const player = this.state.players.get(playerId);
        if (!player)
            return false;
        const existing = this.clients.get(playerId);
        if (existing) {
            existing.send = sendFn;
            existing.connected = true;
        }
        else {
            this.clients.set(playerId, {
                playerId,
                sessionToken: '',
                send: sendFn,
                connected: true,
            });
        }
        // Send current state
        sendFn(this.state.toSnapshot());
        return true;
    }
    handleMessage(playerId, msg) {
        switch (msg.type) {
            case 'player_input': {
                const player = this.state.players.get(playerId);
                if (player && player.alive) {
                    player.applyInput(msg.dx, msg.dy, msg.seq);
                }
                break;
            }
            case 'ping': {
                const conn = this.clients.get(playerId);
                if (conn) {
                    conn.send({
                        type: 'pong',
                        timestamp: msg.timestamp,
                        serverTime: Date.now(),
                    });
                }
                break;
            }
        }
    }
    startCountdown() {
        this.state.roomState = 'countdown';
        let seconds = config_1.CONFIG.room.countdownSeconds;
        const tick = () => {
            if (this.state.roomState !== 'countdown')
                return;
            this.broadcast({ type: 'countdown', seconds });
            seconds--;
            if (seconds < 0) {
                this.startGame();
            }
            else {
                this.countdownTimer = setTimeout(tick, 1000);
            }
        };
        tick();
    }
    startGame() {
        this.state.roomState = 'playing';
        const callbacks = {
            onStateSnapshot: (state) => {
                const snapshot = state.toSnapshot();
                this.broadcast(snapshot);
            },
            onCombatEvents: (events) => {
                for (const event of events) {
                    if (event.type === 'hit' || event.type === 'kill') {
                        this.broadcast({
                            type: 'entity_hit',
                            targetId: event.targetId,
                            damage: event.damage,
                            targetHp: event.targetHp,
                            position: event.position,
                        });
                    }
                }
            },
            onWaveStart: (wave, enemyCount) => {
                this.broadcast({ type: 'wave_start', wave, enemyCount });
            },
            onWaveEnd: (wave, survivors) => {
                this.broadcast({ type: 'wave_end', wave, survivingPlayers: survivors });
            },
            onGameOver: (state) => {
                const msg = {
                    type: 'game_over',
                    wave: state.waveManager.currentWave,
                    survivors: Array.from(state.players.values())
                        .filter(p => p.alive)
                        .map(p => p.id),
                    stats: state.getEndStats(),
                };
                this.broadcast(msg);
                setTimeout(() => this.cleanup(), 5000);
            },
            onPlayerDied: (playerId, killedBy) => {
                this.broadcast({ type: 'player_died', playerId, killedBy });
            },
            onLevelUp: (playerId, newLevel) => {
                this.broadcast({ type: 'level_up', playerId, newLevel });
            },
        };
        this.gameLoop = new GameLoop_1.GameLoop(this.state, callbacks);
        this.gameLoop.start();
        // Start first wave
        this.gameLoop.startNextWave();
    }
    endGame() {
        if (this.gameLoop) {
            this.gameLoop.stop();
        }
        this.state.roomState = 'game_over';
        const msg = {
            type: 'game_over',
            wave: this.state.waveManager.currentWave,
            survivors: [],
            stats: this.state.getEndStats(),
        };
        this.broadcast(msg);
        setTimeout(() => this.cleanup(), 5000);
    }
    cleanup() {
        if (this.gameLoop) {
            this.gameLoop.stop();
            this.gameLoop = null;
        }
        if (this.countdownTimer) {
            clearTimeout(this.countdownTimer);
            this.countdownTimer = null;
        }
    }
    broadcast(msg, excludePlayerId) {
        for (const [pid, conn] of this.clients) {
            if (pid === excludePlayerId)
                continue;
            if (!conn.connected)
                continue;
            try {
                conn.send(msg);
            }
            catch {
                conn.connected = false;
            }
        }
    }
    serialize() {
        return {
            id: this.id,
            createdAt: this.createdAt,
            playerCount: this.clients.size,
            roomState: this.state.roomState,
            gameState: this.state.serialize(),
        };
    }
}
exports.GameRoom = GameRoom;
//# sourceMappingURL=GameRoom.js.map