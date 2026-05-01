// ============================================================
// Shared Types & Message Contracts
// ============================================================

// --- Vector / Geometry ---

export interface Vec2 {
  x: number;
  y: number;
}

// --- Entity Types ---

export type EnemyType = 'normal' | 'fast' | 'tank' | 'ranged';

export type WeaponType = 'pistol' | 'smg' | 'shotgun' | 'sniper' | 'melee_sword' | 'melee_fist';

export type RoomState = 'waiting' | 'countdown' | 'playing' | 'wave_break' | 'game_over';

// --- Entity Snapshots (sent over network) ---

export interface PlayerSnapshot {
  id: string;
  position: Vec2;
  hp: number;
  maxHp: number;
  level: number;
  alive: boolean;
}

export interface EnemySnapshot {
  id: string;
  type: EnemyType;
  position: Vec2;
  hp: number;
  maxHp: number;
}

export interface ProjectileSnapshot {
  id: string;
  position: Vec2;
  ownerId: string;
}

// --- Weapon Definition ---

export interface WeaponDef {
  type: WeaponType;
  damage: number;
  range: number;
  cooldownMs: number;
  projectileSpeed: number;
  isAoe: boolean;
  aoeRadius: number;
}

// --- Client → Server Messages ---

export interface PlayerInputMessage {
  type: 'player_input';
  dx: number; // -1 to 1
  dy: number; // -1 to 1
  seq: number;
}

export interface PingMessage {
  type: 'ping';
  timestamp: number;
}

export interface ReconnectMessage {
  type: 'reconnect';
  sessionToken: string;
}

export type ClientMessage = PlayerInputMessage | PingMessage | ReconnectMessage;

// --- Server → Client Messages ---

export interface RoomAssignedMessage {
  type: 'room_assigned';
  roomId: string;
  sessionToken: string;
  playerId: string;
}

export interface GameStateSnapshotMessage {
  type: 'game_state_snapshot';
  tick: number;
  roomState: RoomState;
  wave: number;
  waveTimer: number;
  players: PlayerSnapshot[];
  enemies: EnemySnapshot[];
  projectiles: ProjectileSnapshot[];
}

export interface PlayerJoinedMessage {
  type: 'player_joined';
  playerId: string;
  playerCount: number;
}

export interface PlayerLeftMessage {
  type: 'player_left';
  playerId: string;
  playerCount: number;
}

export interface WaveStartMessage {
  type: 'wave_start';
  wave: number;
  enemyCount: number;
}

export interface WaveEndMessage {
  type: 'wave_end';
  wave: number;
  survivingPlayers: number;
}

export interface EntityHitMessage {
  type: 'entity_hit';
  targetId: string;
  damage: number;
  targetHp: number;
  position: Vec2;
}

export interface PlayerDiedMessage {
  type: 'player_died';
  playerId: string;
  killedBy: string;
}

export interface GameOverMessage {
  type: 'game_over';
  wave: number;
  survivors: string[];
  stats: PlayerEndStats[];
}

export interface PlayerEndStats {
  playerId: string;
  kills: number;
  damageDealt: number;
  damageTaken: number;
  wavesSurvived: number;
}

export interface PongMessage {
  type: 'pong';
  timestamp: number;
  serverTime: number;
}

export interface ErrorMessage {
  type: 'error';
  code: string;
  message: string;
}

export interface ReconnectSuccessMessage {
  type: 'reconnect_success';
  playerId: string;
  roomId: string;
}

export interface CountdownMessage {
  type: 'countdown';
  seconds: number;
}

export interface LevelUpMessage {
  type: 'level_up';
  playerId: string;
  newLevel: number;
}

export type ServerMessage =
  | RoomAssignedMessage
  | GameStateSnapshotMessage
  | PlayerJoinedMessage
  | PlayerLeftMessage
  | WaveStartMessage
  | WaveEndMessage
  | EntityHitMessage
  | PlayerDiedMessage
  | GameOverMessage
  | PongMessage
  | ErrorMessage
  | ReconnectSuccessMessage
  | CountdownMessage
  | LevelUpMessage;

// --- Session ---

export interface SessionData {
  playerId: string;
  roomId: string;
  connectedAt: number;
  lastSeen: number;
}
