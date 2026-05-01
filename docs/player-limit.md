# Player Limit Justification

## Recommended Limit: 20 Players Per Room

---

## Why 20?

The maximum of **20 players per room** was chosen as the optimal balance between gameplay experience, server performance, and network bandwidth. Here's the detailed reasoning:

---

## 1. Bandwidth Analysis

Each game state snapshot sent at 20Hz contains all entity data:

| Component | Count (20 players) | Bytes per entity | Total |
|-----------|-------------------|-----------------|-------|
| Players | 20 | 48 bytes | 960 B |
| Enemies (peak) | ~80 | 44 bytes | 3,520 B |
| Projectiles (avg) | ~40 | 28 bytes | 1,120 B |
| Overhead (type, tick, etc.) | 1 | ~50 bytes | 50 B |
| **Total per snapshot** | | | **~5,650 B** |

**Per client bandwidth:** 5,650 B × 20 Hz = **~113 KB/s** (peak during heavy combat)
**Average (fewer enemies):** ~56 KB/s

**Per room outbound:** 113 KB/s × 20 clients = **~2.2 MB/s** (peak)

This is well within a single server's network capacity (typical 1 Gbps = ~125 MB/s, supporting ~56 rooms at peak).

---

## 2. CPU Budget

The game loop runs at 60Hz per room. Key per-tick costs:

| Operation | Complexity (20p + 80e) | Approx Time |
|-----------|----------------------|-------------|
| Player movement | O(20) | ~0.01ms |
| Enemy AI (nearest player) | O(80 × 20) = O(1600) | ~0.1ms |
| Spatial grid rebuild | O(100) | ~0.05ms |
| Combat (auto-attack) | O(20 weapons × 80 enemies) | ~0.2ms |
| Projectile updates | O(40 × 80) | ~0.1ms |
| Collision detection | O(spatial hash queries) | ~0.1ms |
| **Total per tick** | | **~0.56ms** |

At 60Hz, we have **16.67ms per tick**. One room uses ~0.56ms = **3.4% of one tick**.

A single Node.js process can handle **~25-30 rooms** simultaneously, leaving headroom for GC and network I/O.

---

## 3. Comparison Table

| Players | Enemies (peak) | Bandwidth/client | CPU/tick | Arena Feel | Verdict |
|---------|---------------|-----------------|---------|------------|---------|
| **10** | ~45 | ~28 KB/s | ~0.2ms | Sparse | Too empty, not enough co-op chaos |
| **20** | ~80 | ~56 KB/s | ~0.56ms | **Dense & exciting** | **Optimal** |
| **30** | ~120 | ~95 KB/s | ~1.1ms | Crowded | Bandwidth strain on mobile clients |
| **50** | ~200 | ~180 KB/s | ~3.2ms | Chaotic | CPU risk, laggy on modest hardware |

---

## 4. Gameplay Quality

### Arena Density
The arena is 2000×2000 units. With 20 players:
- **Area per player:** 200,000 sq units = ~447 units radius per player
- Players encounter each other frequently without constant overlap
- Enemies create pressure but don't overwhelm

### Co-op Dynamics
- **20 players** creates meaningful teamwork: players naturally form clusters
- Enough players that losing a few doesn't end the game immediately
- Small enough that each player's contribution matters

### Visual Clarity
- 20 players + 80 enemies = ~100 entities
- Client can render all entities without performance issues
- Damage numbers and health bars remain readable

---

## 5. Server Recovery Cost

State snapshot at 20 players:
- Serialized room state: ~15-25 KB
- Redis write every 5 seconds: negligible I/O
- Recovery time (deserialize + rebuild): < 100ms

At 50 players, snapshot size triples (~50-75 KB), and recovery overhead becomes significant when managing many rooms.

---

## 6. Node.js Single-Thread Constraint

Node.js runs on a single event loop. The game loop for each room shares this thread. At 20 players:

- Total CPU per room at 60Hz: ~33.6ms/s (3.4% of total budget)
- 25 rooms = ~840ms/s = **84% CPU utilization** (safe with headroom)
- At 50 players/room, 10 rooms would already hit ~96% — leaving no room for network I/O

---

## 7. Scalability Path

With 20 players per room:
- **1 server** handles 25 rooms = **500 concurrent players**
- **10 servers** handle **5,000 concurrent players**
- **100 servers** handle **50,000 concurrent players**

This scales linearly because rooms are independent — no cross-room communication needed during gameplay.

---

## Conclusion

**20 players** is the sweet spot where:
- Bandwidth stays under 60 KB/s per client (mobile-friendly)
- CPU per room is ~3.4% of one tick (25+ rooms per server)
- Gameplay feels dense and exciting without visual clutter
- Server recovery is fast and cheap
- The system scales to 50,000+ players with modest infrastructure
