# Brotato Battle Server - Game Backend Programming Assessment

A multiplayer game backend server for a Brotato-like wave-based arena survival game. Supports up to 20 players per room fighting cooperative waves of enemies in real-time.

---

## Table of Contents

1. [Server-Client Communication (Mermaid Chart)](#1-server-client-communication)
2. [Messages Contract](#2-messages-contract)
3. [Server Architecture](#3-server-architecture)
4. [Player Limit Justification](#4-player-limit-justification)
5. [Extras (Reconnection, Load Balancing, Recovery, Scaling)](#5-extras)
6. [How to Run](#6-how-to-run)
7. [Project Structure](#7-project-structure)

---

## 1. Server-Client Communication

### Full Lifecycle Sequence Diagram

```mermaid
sequenceDiagram
    participant C as Client
    participant LB as Load Balancer
    participant GS as Game Server
    participant R as Redis

    Note over C,R: === Join Flow ===
    C->>LB: WebSocket Connect /ws
    LB->>GS: WS Upgrade (least-connections)
    GS->>GS: RoomManager.findOrCreateRoom()
    GS->>R: Store session token (TTL 5min)
    GS-->>C: room_assigned {roomId, sessionToken, playerId}
    GS-->>C: player_joined (broadcast to others)

    Note over C,R: === Waiting for Players ===
    C-->>GS: ping {timestamp}
    GS-->>C: pong {timestamp, serverTime}

    Note over C,R: === Countdown (2+ players joined) ===
    GS-->>C: countdown {seconds: 10}
    GS-->>C: countdown {seconds: 9}
    GS-->>C: countdown {seconds: 0}

    Note over C,R: === Game Loop (20Hz broadcast) ===
    loop Every 50ms
        C->>GS: player_input {dx, dy, seq}
        GS->>GS: GameLoop.fixedUpdate() at 60Hz
        GS-->>C: game_state_snapshot {tick, players, enemies, projectiles}
    end

    Note over C,R: === Combat Events (as they happen) ===
    GS-->>C: entity_hit {targetId, damage, position}
    GS-->>C: level_up {playerId, newLevel}
    GS-->>C: player_died {playerId, killedBy}
    GS-->>C: wave_end {wave, survivingPlayers}
    GS-->>C: wave_start {wave, enemyCount}

    Note over C,R: === Game Over ===
    GS-->>C: game_over {wave, survivors, stats[]}
    GS->>R: Clean up room state

    Note over C,R: === Reconnection Flow ===
    C->>LB: WebSocket Connect /ws?token=xxx
    LB->>GS: WS Upgrade (sticky session)
    GS->>R: Validate session token
    GS-->>C: reconnect_success {playerId, roomId}
    GS-->>C: game_state_snapshot (full state catch-up)
```

---

## 2. Messages Contract

### Client to Server (3 message types)

| Type | Fields | Description |
|------|--------|-------------|
| `player_input` | `dx` (-1 to 1), `dy` (-1 to 1), `seq` (number) | Movement direction. Sent every frame. |
| `ping` | `timestamp` (number) | Latency measurement / keepalive |
| `reconnect` | `sessionToken` (string) | Restore session after disconnect |

**Example - player_input:**
```json
{"type": "player_input", "dx": 0.7, "dy": -0.3, "seq": 142}
```

### Server to Client (14 message types)

| Type | Key Fields | When Sent |
|------|-----------|-----------|
| `room_assigned` | `roomId`, `sessionToken`, `playerId` | On initial connection |
| `game_state_snapshot` | `tick`, `roomState`, `wave`, `waveTimer`, `players[]`, `enemies[]`, `projectiles[]` | 20Hz during gameplay |
| `player_joined` | `playerId`, `playerCount` | When a player joins the room |
| `player_left` | `playerId`, `playerCount` | When a player disconnects |
| `countdown` | `seconds` | Each second before game start |
| `wave_start` | `wave`, `enemyCount` | When a new wave begins |
| `wave_end` | `wave`, `survivingPlayers` | When a wave is cleared |
| `entity_hit` | `targetId`, `damage`, `targetHp`, `position` | On every damage event |
| `player_died` | `playerId`, `killedBy` | When a player dies |
| `level_up` | `playerId`, `newLevel` | When a player levels up |
| `game_over` | `wave`, `survivors[]`, `stats[]` | When the game ends |
| `pong` | `timestamp`, `serverTime` | Response to ping |
| `reconnect_success` | `playerId`, `roomId` | After successful reconnection |
| `error` | `code`, `message` | On invalid actions |

**Example - game_state_snapshot:**
```json
{
  "type": "game_state_snapshot",
  "tick": 4520,
  "roomState": "playing",
  "wave": 3,
  "waveTimer": 18,
  "players": [
    {"id": "uuid", "position": {"x": 500, "y": 300}, "hp": 85, "maxHp": 100, "level": 2, "alive": true}
  ],
  "enemies": [
    {"id": "enemy_42", "type": "normal", "position": {"x": 200, "y": 150}, "hp": 20, "maxHp": 30}
  ],
  "projectiles": [
    {"id": "proj_101", "position": {"x": 350, "y": 225}, "ownerId": "uuid"}
  ]
}
```

**Example - game_over:**
```json
{
  "type": "game_over",
  "wave": 7,
  "survivors": [],
  "stats": [
    {"playerId": "uuid", "kills": 45, "damageDealt": 1250, "damageTaken": 100, "wavesSurvived": 6}
  ]
}
```

---

## 3. Server Architecture

### System Architecture Diagram

```mermaid
graph TB
    subgraph Clients
        C1[Client 1]
        C2[Client 2]
        CN[Client N]
    end

    subgraph Load Balancer
        LB[Nginx / HAProxy<br/>Least-Connections + Sticky Sessions]
    end

    subgraph Game Server Cluster
        GS1[Game Server 1<br/>Rooms 1-50]
        GS2[Game Server 2<br/>Rooms 51-100]
        GSN[Game Server N]
    end

    subgraph Persistence
        REDIS[(Redis<br/>Sessions / Snapshots / Registry)]
    end

    C1 -->|WebSocket| LB
    C2 -->|WebSocket| LB
    CN -->|WebSocket| LB
    LB -->|WS Upgrade| GS1
    LB -->|WS Upgrade| GS2
    LB -->|WS Upgrade| GSN
    GS1 <-->|State| REDIS
    GS2 <-->|State| REDIS
    GSN <-->|State| REDIS
```

### Room State Machine

```mermaid
stateDiagram-v2
    [*] --> WAITING: Room Created
    WAITING --> COUNTDOWN: 2+ players joined
    COUNTDOWN --> PLAYING: Timer reaches 0
    PLAYING --> WAVE_BREAK: Wave cleared / timed out
    PLAYING --> GAME_OVER: All players dead
    WAVE_BREAK --> PLAYING: 5s break ends
    WAVE_BREAK --> GAME_OVER: Wave 20 completed
    GAME_OVER --> [*]: Cleanup after 5s
```

### Why This Architecture?

| Decision | Rationale |
|----------|-----------|
| **Raw WebSocket (`ws`)** | No Socket.IO overhead. At 20Hz broadcast, every byte matters. Socket.IO adds ~2KB per connection and event name overhead. |
| **Server-authoritative** | Clients only send movement input (dx, dy). All combat, damage, spawning is server-side. Prevents cheating. |
| **60Hz simulation / 20Hz network** | 60Hz ensures smooth physics (no tunneling). 20Hz network is the industry standard for action games - client interpolates between snapshots. |
| **Fixed-timestep game loop** | Accumulator pattern ensures deterministic simulation regardless of server load. Variable timestep causes physics instabilities. |
| **Spatial hash grid** | O(1) neighbor queries for collision. With ~100 entities, brute-force is O(n^2)=10,000 checks. Spatial hash reduces to ~100 checks per tick. |
| **Redis for state** | Enables reconnection (session tokens), crash recovery (room snapshots), and horizontal scaling (server registry). Optional - server works without it. |
| **Node.js + TypeScript** | Event-driven model fits real-time games. Single-threaded simplifies game state (no locks). TypeScript ensures type safety across all message contracts. |

---

## 4. Player Limit Justification

### Maximum: 20 Players Per Room

#### Bandwidth Calculation

| Component | Count | Bytes/entity | Total per snapshot |
|-----------|-------|-------------|-------------------|
| Players | 20 | 48 B | 960 B |
| Enemies (peak) | ~80 | 44 B | 3,520 B |
| Projectiles (avg) | ~40 | 28 B | 1,120 B |
| Message overhead | - | - | 50 B |
| **Total** | | | **~5,650 B** |

- **Per client:** 5,650 B x 20 Hz = **~56 KB/s** (average), ~113 KB/s (peak combat)
- **Per room outbound:** 56 KB/s x 20 clients = **~1.1 MB/s**
- **Server capacity (1 Gbps):** Supports ~100 rooms comfortably

#### CPU Budget (per room at 60Hz)

| Operation | Cost per tick |
|-----------|--------------|
| Player movement (20 players) | ~0.01ms |
| Enemy AI (80 enemies x 20 targets) | ~0.1ms |
| Spatial grid rebuild (100 entities) | ~0.05ms |
| Combat system (20 weapons x 80 targets) | ~0.2ms |
| Projectile updates (40 x 80 checks) | ~0.1ms |
| Collision detection | ~0.1ms |
| **Total per tick** | **~0.56ms** |

Budget per tick at 60Hz = 16.67ms. One room uses 0.56ms = **3.4% of budget**.
A single Node.js process handles **~25 rooms = 500 concurrent players**.

#### Comparison Table

| Players | Enemies | Bandwidth/client | CPU/tick | Gameplay |
|---------|---------|-----------------|---------|----------|
| 10 | ~45 | ~28 KB/s | ~0.2ms | Too sparse, lacks co-op energy |
| **20** | **~80** | **~56 KB/s** | **~0.56ms** | **Dense, exciting, mobile-friendly** |
| 30 | ~120 | ~95 KB/s | ~1.1ms | Bandwidth strain on mobile |
| 50 | ~200 | ~180 KB/s | ~3.2ms | CPU risk, visual clutter |

#### Why 20 is Optimal

1. **Bandwidth:** 56 KB/s per client works on mobile networks (4G+)
2. **CPU:** 3.4% per room = 25+ rooms per server instance
3. **Gameplay density:** 2000x2000 arena with 20 players feels active without crowding
4. **Recovery cost:** Room snapshot is ~15-25 KB, restores in < 100ms
5. **Scalability:** 10 servers = 5,000 players; 100 servers = 50,000 players
6. **Co-op feel:** Large enough that losing players doesn't instantly end the game; small enough that each player's contribution matters

---

## 5. Extras

### 5.1 Client Reconnection
- On first connect, server issues a `sessionToken` (UUID v4)
- Token stored in Redis with 5-minute TTL
- Client reconnects via `ws://server/ws?token=<sessionToken>`
- Server validates token, restores player in room, sends full state snapshot
- Player maintains their position, HP, level, and stats

### 5.2 Load Balancing
- **Algorithm:** Least-connections with sticky sessions (IP hash or cookie)
- WebSocket connections stick to the game server hosting the room
- New connections route to the server with fewest active connections
- Health checks via `GET /api/health` endpoint on each server

### 5.3 Server Recovery
- Every 5 seconds, game servers serialize all active room states to Redis
- On crash + restart: server checks Redis for rooms it was hosting
- Loads snapshots and resumes game loops from last known state
- Max 5 seconds of lost state (acceptable for a wave survival game)
- Clients auto-reconnect and receive catch-up snapshot

### 5.4 Horizontal Scaling
- Game servers auto-register in Redis on startup (`HSET servers {id} {host:port}`)
- Load balancer discovers servers via health checks
- New servers added at runtime - routed automatically
- Each server independently manages its rooms (no inter-server game state)
- Scale formula: 1 server = ~500 players, N servers = N x 500 players

---

## 6. How to Run

### Prerequisites
- Node.js 20+
- Redis (optional - for reconnection/recovery features)

### Install & Start

```bash
npm install
npm run dev       # Development mode (hot reload)
npm run build     # Compile TypeScript
npm start         # Run production build
```

Server starts at:
- HTTP: `http://localhost:3000`
- WebSocket: `ws://localhost:3000/ws`

### Test with Bot Clients

```bash
# In a second terminal - spawns 3 bots that play automatically
npx tsx test-multi.ts 3

# Single interactive client
npx tsx test-client.ts MyName
```

### Configuration

| Env Variable | Default | Description |
|-------------|---------|-------------|
| `REDIS_HOST` | 127.0.0.1 | Redis server host |
| `REDIS_PORT` | 6379 | Redis server port |

---

## 7. Project Structure

```
src/
├── server.ts              # Entry point - HTTP + WebSocket setup
├── config.ts              # All game constants & tuning parameters
├── types/
│   └── messages.ts        # TypeScript types for all messages
├── network/
│   ├── WebSocketServer.ts # Connection handling, auth, reconnection
│   └── MessageRouter.ts   # Message validation & parsing
├── matchmaking/
│   └── RoomManager.ts     # Room creation, join, cleanup
├── game/
│   ├── GameRoom.ts        # Room lifecycle state machine
│   ├── GameLoop.ts        # 60Hz fixed-timestep simulation
│   ├── GameState.ts       # Authoritative world state
│   ├── Player.ts          # Player entity, weapons, leveling
│   ├── Enemy.ts           # Enemy types, AI, scaling
│   ├── WaveManager.ts     # Wave spawning & difficulty curve
│   ├── CombatSystem.ts    # Auto-attack, projectiles, AoE, XP
│   └── PhysicsSystem.ts   # Spatial hash grid, collision detection
└── recovery/
    └── StateSnapshot.ts   # Redis persistence & server recovery
```

### Tech Stack

| Technology | Purpose |
|-----------|---------|
| Node.js 20+ | Runtime |
| TypeScript 5.x | Type safety |
| `ws` | Raw WebSocket (low overhead) |
| `ioredis` | Redis client (optional) |
| `uuid` | Session tokens & IDs |

---

## Game Mechanics Implemented

- **Movement:** Players move with dx/dy input, server clamps to arena bounds
- **Auto-attack:** Weapons fire at nearest enemy in range automatically
- **Weapon types:** Pistol, SMG, Shotgun, Sniper, Melee Sword, Melee Fist
- **Enemy types:** Normal, Fast, Tank, Ranged (with projectile attacks)
- **Wave scaling:** Enemy count, HP (+10%/wave), speed (+5%/wave), type mix
- **Leveling:** Kill enemies for XP, level up grants HP/damage/speed bonuses
- **20 waves max** with 30-second duration each, 5-second breaks between
