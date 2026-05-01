# System Architecture

## 1. High-Level Architecture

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

    subgraph Matchmaker Tier
        MM[Matchmaker Service<br/>Stateless - HTTP API]
    end

    subgraph Game Server Cluster
        GS1[Game Server 1<br/>Rooms 1-50]
        GS2[Game Server 2<br/>Rooms 51-100]
        GSN[Game Server N<br/>Rooms ...]
    end

    subgraph Persistence
        REDIS[(Redis<br/>Snapshots / Sessions / Pub-Sub)]
    end

    C1 -->|WebSocket| LB
    C2 -->|WebSocket| LB
    CN -->|WebSocket| LB
    LB -->|HTTP| MM
    LB -->|WS Upgrade| GS1
    LB -->|WS Upgrade| GS2
    LB -->|WS Upgrade| GSN
    MM -->|Room Assignment| REDIS
    GS1 <-->|State Snapshots| REDIS
    GS2 <-->|State Snapshots| REDIS
    GSN <-->|State Snapshots| REDIS
```

### Description

The architecture follows a **4-tier design** optimized for real-time multiplayer games:

1. **Load Balancer (Nginx/HAProxy)**: Routes incoming connections using least-connections algorithm with sticky sessions. WebSocket connections are sticky to the game server hosting the player's room. HTTP requests for matchmaking are round-robined.

2. **Matchmaker Service (Stateless)**: Handles the initial `/api/join` request. Queries Redis for available rooms across all game servers and assigns the player to the best available room. Being stateless, it scales horizontally trivially.

3. **Game Server Instances (Stateful)**: Each runs multiple game rooms (up to ~50 concurrent rooms per server). The server runs a 60Hz simulation loop per room and broadcasts state at 20Hz. Each room is self-contained and runs on a single thread using Node.js's event loop.

4. **Redis**: Acts as the shared backbone for:
   - **Session storage**: Maps session tokens to rooms for reconnection
   - **State snapshots**: Periodic game state dumps for server recovery
   - **Server registry**: Game servers register themselves so the matchmaker knows where to route players
   - **Pub/Sub**: Inter-server communication for cross-server events

---

## 2. Client-Server Communication Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant LB as Load Balancer
    participant GS as Game Server
    participant R as Redis

    Note over C,R: === Join Flow ===
    C->>LB: WebSocket Connect /ws
    LB->>GS: WS Upgrade (least-connections)
    GS->>GS: Find/Create Room
    GS->>R: Store session token
    GS-->>C: room_assigned {roomId, sessionToken, playerId}
    GS-->>C: player_joined (broadcast to others)

    Note over C,R: === Waiting for Players ===
    C-->>GS: ping {timestamp}
    GS-->>C: pong {timestamp, serverTime}

    Note over C,R: === Countdown ===
    GS-->>C: countdown {seconds: 10}
    GS-->>C: countdown {seconds: 9}
    GS-->>C: countdown {seconds: 0}

    Note over C,R: === Game Loop (20Hz) ===
    loop Every 50ms
        C->>GS: player_input {dx, dy, seq}
        GS->>GS: Simulate (60Hz internally)
        GS-->>C: game_state_snapshot {tick, players, enemies, projectiles}
    end

    Note over C,R: === Combat Events ===
    GS-->>C: entity_hit {targetId, damage, position}
    GS-->>C: player_died {playerId, killedBy}
    GS-->>C: level_up {playerId, newLevel}
    GS-->>C: wave_end {wave, survivingPlayers}
    GS-->>C: wave_start {wave, enemyCount}

    Note over C,R: === Game Over ===
    GS-->>C: game_over {wave, survivors, stats[]}
    GS->>R: Clean up room state

    Note over C,R: === Reconnection Flow ===
    C->>LB: WebSocket Connect /ws?token=xxx
    LB->>GS: WS Upgrade (sticky to same server)
    GS->>R: Validate session token
    GS-->>C: reconnect_success {playerId, roomId}
    GS-->>C: game_state_snapshot (full catch-up)
```

---

## 3. Room State Machine

```mermaid
stateDiagram-v2
    [*] --> WAITING: Room Created
    WAITING --> COUNTDOWN: min_players reached (2+)
    COUNTDOWN --> PLAYING: countdown = 0
    PLAYING --> WAVE_BREAK: wave complete / timed out
    PLAYING --> GAME_OVER: all players dead
    WAVE_BREAK --> PLAYING: 5s break timer
    WAVE_BREAK --> GAME_OVER: max waves reached (20)
    GAME_OVER --> [*]: cleanup after 5s
```

---

## 4. Game Loop Architecture

```mermaid
graph TD
    A[setInterval 1ms] --> B{Accumulate Frame Time}
    B --> C{accumulator >= 16.67ms?}
    C -->|Yes| D[Fixed Update Step]
    C -->|No| E{networkAccumulator >= 50ms?}
    D --> D1[Update Player Movement]
    D1 --> D2[Update Enemy AI]
    D2 --> D3[Rebuild Spatial Hash Grid]
    D3 --> D4[Run Combat System]
    D4 --> D5[Process Wave Spawning]
    D5 --> D6[Check Wave/Game Completion]
    D6 --> F[tick++ / Subtract from accumulator]
    F --> C
    E -->|Yes| G[Broadcast game_state_snapshot to all clients]
    E -->|No| H[Wait for next interval]
```

### Why this architecture?

| Component | Choice | Rationale |
|-----------|--------|-----------|
| **Protocol** | Raw WebSocket (`ws`) | No Socket.IO overhead. For a game running at 20Hz broadcast, every microsecond matters. Socket.IO adds ~2KB per connection and event name resolution overhead. |
| **Game Loop** | Fixed timestep (60Hz) with accumulator | Ensures deterministic simulation regardless of server load. Variable timestep causes physics instabilities (tunneling, inconsistent speeds). |
| **Network Rate** | 20Hz broadcast | Industry standard for action games. 50ms intervals balance responsiveness with bandwidth. Client-side interpolation smooths between snapshots. |
| **State Model** | Server-authoritative | Clients only send movement input (dx, dy). All combat, damage, spawning computed server-side. Prevents cheating and ensures consistency. |
| **Collision** | Spatial hash grid (200-unit cells) | O(1) average-case neighbor queries. With ~100 entities (20 players + 80 enemies), brute-force would be O(n^2)=10,000 checks per tick. Spatial hashing reduces to ~50-100 checks. |
| **Recovery** | Redis snapshots every 5s | If a game server crashes, another instance can load the snapshot and resume. 5s granularity means max 5s of lost state — acceptable for a wave survival game. |
| **Scaling** | Stateless matchmaker + stateful game servers | Matchmaker can scale horizontally trivially. Game servers scale by adding instances; each handles ~50 rooms independently. Redis coordinates room discovery. |

---

## 5. Extras Implementation

### Client Reconnection
- On connect, server issues a `sessionToken` (UUID)
- Token stored in Redis with 5-minute TTL
- Client reconnects via `ws://server/ws?token=xxx`
- Server validates token, restores player to room, sends full state snapshot

### Load Balancing
- Nginx/HAProxy with least-connections algorithm
- WebSocket connections use sticky sessions (IP hash or cookie-based)
- HTTP matchmaking requests are round-robined across matchmaker instances

### Server Recovery
- Every 5 seconds, each game server serializes all active room states to Redis
- On server startup, check Redis for rooms that belonged to this server
- Load snapshots and resume game loops from last known state
- Clients experience brief freeze, then reconnect and receive catch-up snapshot

### Horizontal Scaling
- Game servers auto-register in Redis on startup (`HSET servers {serverId} {host:port}`)
- Matchmaker queries Redis to find servers with available capacity
- New game servers can be added at runtime — matchmaker discovers them automatically
- Each server independently manages its rooms; no inter-server game state sharing needed
