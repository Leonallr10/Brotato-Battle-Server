# Message Contract

All communication uses JSON over WebSocket. Messages are identified by their `type` field.

---

## Client → Server Messages (3 types)

The client sends minimal data — only movement input, ping, and reconnection requests.

### 1. `player_input`

Sent every frame (or on input change) to update player movement direction.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"player_input"` | Message identifier |
| `dx` | `number` (-1 to 1) | Horizontal movement direction |
| `dy` | `number` (-1 to 1) | Vertical movement direction |
| `seq` | `number` | Sequence number for input ordering |

```json
{
  "type": "player_input",
  "dx": 0.7,
  "dy": -0.3,
  "seq": 142
}
```

### 2. `ping`

Sent periodically to measure latency and keep connection alive.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"ping"` | Message identifier |
| `timestamp` | `number` | Client's current timestamp (ms) |

```json
{
  "type": "ping",
  "timestamp": 1706789000123
}
```

### 3. `reconnect`

Sent after WebSocket reconnection to restore session.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"reconnect"` | Message identifier |
| `sessionToken` | `string` | Token received from initial `room_assigned` |

```json
{
  "type": "reconnect",
  "sessionToken": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
}
```

---

## Server → Client Messages (14 types)

### 1. `room_assigned`

Sent once on initial connection. Contains everything the client needs to set up.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"room_assigned"` | Message identifier |
| `roomId` | `string` | UUID of the assigned room |
| `sessionToken` | `string` | Token for reconnection |
| `playerId` | `string` | This client's player UUID |

```json
{
  "type": "room_assigned",
  "roomId": "room-uuid-here",
  "sessionToken": "session-token-uuid",
  "playerId": "player-uuid-here"
}
```

### 2. `game_state_snapshot`

Sent at 20Hz (every 50ms) during gameplay. Full authoritative world state.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"game_state_snapshot"` | Message identifier |
| `tick` | `number` | Server simulation tick |
| `roomState` | `string` | Current room state |
| `wave` | `number` | Current wave number |
| `waveTimer` | `number` | Seconds remaining in wave |
| `players` | `PlayerSnapshot[]` | All player states |
| `enemies` | `EnemySnapshot[]` | All alive enemy states |
| `projectiles` | `ProjectileSnapshot[]` | Active projectiles |

**PlayerSnapshot:**
| Field | Type | Description |
|-------|------|-------------|
| `id` | `string` | Player UUID |
| `position` | `{x, y}` | World position |
| `hp` | `number` | Current health |
| `maxHp` | `number` | Maximum health |
| `level` | `number` | Current level |
| `alive` | `boolean` | Is player alive |

**EnemySnapshot:**
| Field | Type | Description |
|-------|------|-------------|
| `id` | `string` | Enemy ID |
| `type` | `string` | Enemy type (normal/fast/tank/ranged) |
| `position` | `{x, y}` | World position |
| `hp` | `number` | Current health |
| `maxHp` | `number` | Maximum health |

**ProjectileSnapshot:**
| Field | Type | Description |
|-------|------|-------------|
| `id` | `string` | Projectile ID |
| `position` | `{x, y}` | World position |
| `ownerId` | `string` | Player/enemy that fired it |

```json
{
  "type": "game_state_snapshot",
  "tick": 4520,
  "roomState": "playing",
  "wave": 3,
  "waveTimer": 18,
  "players": [
    {"id": "p1", "position": {"x": 500, "y": 300}, "hp": 85, "maxHp": 100, "level": 2, "alive": true}
  ],
  "enemies": [
    {"id": "enemy_42", "type": "normal", "position": {"x": 200, "y": 150}, "hp": 20, "maxHp": 30}
  ],
  "projectiles": [
    {"id": "proj_101", "position": {"x": 350, "y": 225}, "ownerId": "p1"}
  ]
}
```

### 3. `player_joined`

Broadcast when a new player joins the room.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"player_joined"` | Message identifier |
| `playerId` | `string` | UUID of joining player |
| `playerCount` | `number` | Total players in room |

### 4. `player_left`

Broadcast when a player disconnects.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"player_left"` | Message identifier |
| `playerId` | `string` | UUID of leaving player |
| `playerCount` | `number` | Remaining players |

### 5. `wave_start`

Broadcast at the beginning of each wave.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"wave_start"` | Message identifier |
| `wave` | `number` | Wave number starting |
| `enemyCount` | `number` | Total enemies this wave |

### 6. `wave_end`

Broadcast when a wave is cleared or times out.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"wave_end"` | Message identifier |
| `wave` | `number` | Wave that just ended |
| `survivingPlayers` | `number` | Players still alive |

### 7. `entity_hit`

Sent for each damage event (player or enemy hit).

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"entity_hit"` | Message identifier |
| `targetId` | `string` | ID of entity that was hit |
| `damage` | `number` | Damage dealt |
| `targetHp` | `number` | Target's remaining HP |
| `position` | `{x, y}` | Position of hit (for VFX) |

### 8. `player_died`

Broadcast when a player dies.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"player_died"` | Message identifier |
| `playerId` | `string` | UUID of dead player |
| `killedBy` | `string` | ID of entity that killed them |

### 9. `game_over`

Sent when the game ends (all dead or max waves reached).

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"game_over"` | Message identifier |
| `wave` | `number` | Final wave reached |
| `survivors` | `string[]` | Player IDs still alive |
| `stats` | `PlayerEndStats[]` | End-game statistics |

**PlayerEndStats:**
| Field | Type | Description |
|-------|------|-------------|
| `playerId` | `string` | Player UUID |
| `kills` | `number` | Total enemies killed |
| `damageDealt` | `number` | Total damage dealt |
| `damageTaken` | `number` | Total damage received |
| `wavesSurvived` | `number` | Waves survived |

```json
{
  "type": "game_over",
  "wave": 7,
  "survivors": [],
  "stats": [
    {"playerId": "p1", "kills": 45, "damageDealt": 1250, "damageTaken": 100, "wavesSurvived": 6}
  ]
}
```

### 10. `pong`

Response to client's `ping`.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"pong"` | Message identifier |
| `timestamp` | `number` | Client's original timestamp |
| `serverTime` | `number` | Server's current time |

### 11. `error`

Sent when something goes wrong.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"error"` | Message identifier |
| `code` | `string` | Error code |
| `message` | `string` | Human-readable description |

Error codes: `ROOM_FULL`, `INVALID_SESSION`, `SERVER_ERROR`

### 12. `reconnect_success`

Sent after successful reconnection.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"reconnect_success"` | Message identifier |
| `playerId` | `string` | Restored player UUID |
| `roomId` | `string` | Room UUID |

### 13. `countdown`

Sent each second during pre-game countdown.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"countdown"` | Message identifier |
| `seconds` | `number` | Seconds remaining |

### 14. `level_up`

Broadcast when a player levels up.

| Field | Type | Description |
|-------|------|-------------|
| `type` | `"level_up"` | Message identifier |
| `playerId` | `string` | Player that leveled up |
| `newLevel` | `number` | New level achieved |

---

## Bandwidth Estimates

| Direction | Rate | Avg Size | Bandwidth |
|-----------|------|----------|-----------|
| Client → Server | 60Hz | ~50 bytes | ~3 KB/s |
| Server → Client | 20Hz | ~2.8 KB | ~56 KB/s |
| **Total per client** | | | **~59 KB/s** |

At 20 players: ~1.18 MB/s outbound per room (manageable on any modern server).
