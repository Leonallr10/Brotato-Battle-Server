import WebSocket from 'ws';

const SERVER_URL = 'ws://localhost:3000/ws';
const NUM_CLIENTS = parseInt(process.argv[2] || '3');

console.log(`Spawning ${NUM_CLIENTS} bot clients...`);
console.log('='.repeat(50));

interface BotState {
  name: string;
  ws: WebSocket;
  playerId: string;
  alive: boolean;
  seq: number;
  interval: ReturnType<typeof setInterval> | null;
}

const bots: BotState[] = [];

function createBot(index: number): void {
  const name = `Bot${index + 1}`;
  const bot: BotState = {
    name,
    ws: new WebSocket(SERVER_URL),
    playerId: '',
    alive: true,
    seq: 0,
    interval: null,
  };

  bot.ws.on('open', () => {
    console.log(`[${name}] Connected`);
    startBotMovement(bot);
  });

  bot.ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());

    switch (msg.type) {
      case 'room_assigned':
        bot.playerId = msg.playerId;
        console.log(`[${name}] Joined as ${msg.playerId.slice(0, 8)}...`);
        break;
      case 'countdown':
        if (index === 0) console.log(`[Game] Starting in ${msg.seconds}s...`);
        break;
      case 'wave_start':
        if (index === 0) console.log(`\n[Game] === WAVE ${msg.wave} === (${msg.enemyCount} enemies)`);
        break;
      case 'wave_end':
        if (index === 0) console.log(`[Game] Wave ${msg.wave} done! (${msg.survivingPlayers} alive)`);
        break;
      case 'player_died':
        if (msg.playerId === bot.playerId) {
          console.log(`[${name}] DIED!`);
          bot.alive = false;
        }
        break;
      case 'level_up':
        if (msg.playerId === bot.playerId) {
          console.log(`[${name}] Level ${msg.newLevel}!`);
        }
        break;
      case 'game_state_snapshot':
        // Print summary from Bot1's perspective every 2 seconds
        if (index === 0 && bot.seq % 120 === 0 && bot.seq > 0) {
          const alivePlayers = msg.players.filter((p: any) => p.alive).length;
          const me = msg.players.find((p: any) => p.id === bot.playerId);
          console.log(
            `[Status] Wave ${msg.wave} | Timer: ${msg.waveTimer}s | ` +
            `Players alive: ${alivePlayers}/${msg.players.length} | ` +
            `Enemies: ${msg.enemies.length} | ` +
            (me ? `Bot1 HP: ${me.hp}/${me.maxHp} Lvl:${me.level}` : 'Bot1: dead')
          );
        }
        break;
      case 'game_over':
        console.log(`\n${'='.repeat(50)}`);
        console.log(`GAME OVER - Reached Wave ${msg.wave}`);
        console.log(`Survivors: ${msg.survivors.length}/${msg.stats.length}`);
        console.log(`\nScoreboard:`);
        const sorted = msg.stats.sort((a: any, b: any) => b.kills - a.kills);
        for (const stat of sorted) {
          const botMatch = bots.find(b => b.playerId === stat.playerId);
          const label = botMatch ? botMatch.name : stat.playerId.slice(0, 8);
          console.log(
            `  ${label.padEnd(8)} | Kills: ${String(stat.kills).padStart(3)} | ` +
            `Dmg: ${String(stat.damageDealt).padStart(5)} | Waves: ${stat.wavesSurvived}`
          );
        }
        console.log('='.repeat(50));
        setTimeout(() => process.exit(0), 2000);
        break;
    }
  });

  bot.ws.on('close', () => {
    if (bot.interval) clearInterval(bot.interval);
  });

  bot.ws.on('error', (err) => {
    console.error(`[${name}] Error: ${err.message}`);
  });

  bots.push(bot);
}

function startBotMovement(bot: BotState): void {
  let angle = Math.random() * Math.PI * 2;

  bot.interval = setInterval(() => {
    if (bot.ws.readyState !== WebSocket.OPEN || !bot.alive) return;

    bot.seq++;

    // Change direction randomly
    if (bot.seq % (30 + Math.floor(Math.random() * 60)) === 0) {
      angle += (Math.random() - 0.5) * Math.PI * 1.5;
    }

    // Drift toward center occasionally
    if (bot.seq % 180 === 0) {
      angle = Math.atan2(1000 + (Math.random() - 0.5) * 400 - 1000, 1000 + (Math.random() - 0.5) * 400 - 1000);
    }

    bot.ws.send(JSON.stringify({
      type: 'player_input',
      dx: parseFloat(Math.cos(angle).toFixed(2)),
      dy: parseFloat(Math.sin(angle).toFixed(2)),
      seq: bot.seq,
    }));
  }, 1000 / 30); // Bots send input at 30Hz
}

// Spawn bots with small delay between each
for (let i = 0; i < NUM_CLIENTS; i++) {
  setTimeout(() => createBot(i), i * 200);
}

process.on('SIGINT', () => {
  console.log('\nShutting down bots...');
  for (const bot of bots) {
    if (bot.interval) clearInterval(bot.interval);
    bot.ws.close();
  }
  process.exit(0);
});
