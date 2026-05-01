import WebSocket from 'ws';

const SERVER_URL = 'ws://localhost:3000/ws';
const PLAYER_NAME = process.argv[2] || `Player${Math.floor(Math.random() * 100)}`;

let playerId: string = '';
let sessionToken: string = '';
let roomId: string = '';
let seq = 0;
let alive = true;
let inputInterval: ReturnType<typeof setInterval> | null = null;
let snapshotCount = 0;

function connect(url: string) {
  console.log(`[${PLAYER_NAME}] Connecting to ${url}...`);
  const ws = new WebSocket(url);

  ws.on('open', () => {
    console.log(`[${PLAYER_NAME}] Connected!`);
    startMovement(ws);
  });

  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    handleMessage(ws, msg);
  });

  ws.on('close', () => {
    console.log(`[${PLAYER_NAME}] Disconnected`);
    if (inputInterval) clearInterval(inputInterval);

    if (sessionToken) {
      console.log(`[${PLAYER_NAME}] Reconnecting in 3s with token...`);
      setTimeout(() => connect(`${SERVER_URL}?token=${sessionToken}`), 3000);
    }
  });

  ws.on('error', (err) => {
    console.error(`[${PLAYER_NAME}] Error:`, err.message);
  });
}

function handleMessage(ws: WebSocket, msg: any) {
  switch (msg.type) {
    case 'room_assigned':
      playerId = msg.playerId;
      sessionToken = msg.sessionToken;
      roomId = msg.roomId;
      console.log(`[${PLAYER_NAME}] Joined room ${roomId.slice(0, 8)}... as ${playerId.slice(0, 8)}...`);
      console.log(`[${PLAYER_NAME}] Session token: ${sessionToken.slice(0, 8)}...`);
      break;

    case 'player_joined':
      console.log(`[${PLAYER_NAME}] Player joined! (${msg.playerCount} in room)`);
      break;

    case 'player_left':
      console.log(`[${PLAYER_NAME}] Player left. (${msg.playerCount} in room)`);
      break;

    case 'countdown':
      console.log(`[${PLAYER_NAME}] Game starting in ${msg.seconds}s...`);
      break;

    case 'wave_start':
      console.log(`[${PLAYER_NAME}] === WAVE ${msg.wave} === (${msg.enemyCount} enemies)`);
      break;

    case 'wave_end':
      console.log(`[${PLAYER_NAME}] Wave ${msg.wave} cleared! (${msg.survivingPlayers} survivors)`);
      break;

    case 'game_state_snapshot':
      snapshotCount++;
      if (snapshotCount % 40 === 0) {
        const me = msg.players.find((p: any) => p.id === playerId);
        const aliveEnemies = msg.enemies.length;
        const alivePlayers = msg.players.filter((p: any) => p.alive).length;
        if (me) {
          console.log(
            `[${PLAYER_NAME}] Wave ${msg.wave} | HP: ${me.hp}/${me.maxHp} | Lvl: ${me.level} | ` +
            `Pos: (${Math.round(me.position.x)},${Math.round(me.position.y)}) | ` +
            `Players: ${alivePlayers} | Enemies: ${aliveEnemies} | Tick: ${msg.tick}`
          );
        }
      }
      break;

    case 'entity_hit':
      if (msg.targetId === playerId) {
        console.log(`[${PLAYER_NAME}] OUCH! Took ${msg.damage} damage (HP: ${msg.targetHp})`);
      }
      break;

    case 'player_died':
      if (msg.playerId === playerId) {
        console.log(`[${PLAYER_NAME}] YOU DIED! Killed by ${msg.killedBy}`);
        alive = false;
      } else {
        console.log(`[${PLAYER_NAME}] Another player died.`);
      }
      break;

    case 'level_up':
      if (msg.playerId === playerId) {
        console.log(`[${PLAYER_NAME}] LEVEL UP! Now level ${msg.newLevel}`);
      }
      break;

    case 'game_over':
      console.log(`[${PLAYER_NAME}] === GAME OVER === (reached wave ${msg.wave})`);
      console.log(`[${PLAYER_NAME}] Survivors: ${msg.survivors.length}`);
      for (const stat of msg.stats) {
        const isMe = stat.playerId === playerId ? ' (YOU)' : '';
        console.log(
          `  ${stat.playerId.slice(0, 8)}...${isMe} | Kills: ${stat.kills} | ` +
          `Dmg dealt: ${stat.damageDealt} | Dmg taken: ${stat.damageTaken} | Waves: ${stat.wavesSurvived}`
        );
      }
      if (inputInterval) clearInterval(inputInterval);
      setTimeout(() => process.exit(0), 2000);
      break;

    case 'reconnect_success':
      console.log(`[${PLAYER_NAME}] Reconnected successfully!`);
      break;

    case 'pong':
      const latency = Date.now() - msg.timestamp;
      console.log(`[${PLAYER_NAME}] Ping: ${latency}ms`);
      break;

    case 'error':
      console.error(`[${PLAYER_NAME}] Server error: ${msg.code} - ${msg.message}`);
      break;
  }
}

function startMovement(ws: WebSocket) {
  let angle = Math.random() * Math.PI * 2;
  let changeTimer = 0;

  inputInterval = setInterval(() => {
    if (ws.readyState !== WebSocket.OPEN || !alive) return;

    changeTimer++;

    // Change direction every 1-3 seconds
    if (changeTimer % (60 + Math.floor(Math.random() * 120)) === 0) {
      angle += (Math.random() - 0.5) * Math.PI;
    }

    // Occasionally move toward center to avoid getting stuck at edges
    if (changeTimer % 200 === 0) {
      angle = Math.atan2(1000 - 1000 * Math.random(), 1000 - 1000 * Math.random());
    }

    const dx = Math.cos(angle);
    const dy = Math.sin(angle);

    ws.send(JSON.stringify({
      type: 'player_input',
      dx: parseFloat(dx.toFixed(2)),
      dy: parseFloat(dy.toFixed(2)),
      seq: ++seq,
    }));

    // Ping every 5 seconds
    if (seq % 300 === 0) {
      ws.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
    }
  }, 1000 / 60);
}

// Start
connect(SERVER_URL);
console.log(`[${PLAYER_NAME}] Press Ctrl+C to quit`);
