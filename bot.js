const mineflayer = require('mineflayer');

// ─── CONFIG ────────────────────────────────────────────────────────────────
const SERVER = {
  host: 'potionmc.xyz',
  port: 25565,
  version: false,
};

const PASSWORD       = 'password999';
const PAY_TO         = 'ArcaneAether0';
const SHARD_CYCLE    = 60 * 60_000;  // run shard routine every 1 hour
const JUMP_INTERVAL  = 3  * 60_000;  // jump every 3 minutes
const RECONNECT_DELAY = 15_000;
const JOIN_STAGGER    = 3_000;

const USERNAMES = [
  'GodOfCoin_67',   'MrCapitalB',     'KillerKing67',   'GodOfMoney_67',
  'OnlyOne1_1',     'Stick123_',      'cheer900',       'AliHabib_90',
  'thoku',          'BadMosh67',      'pagalyou12',     'habibibi12',
  'donaagya235',    'NovakDrifter',   'ZyrexBlade99',   'VexorPrime7',
  'SkullKraken42',  'DraxelVoid',     'TalonWrex',      'FrostMorvyn',
  'OmegaKrix',      'PyrexNomad',     'QuillaxDorn',    'BrevokSting',
  'ZaltharPeak',    'MyndraKole',     'SnareVoltyx',    'HavokZuren',
  'TrivexLoom',     'DrimexKalo',     'PulseWovyn',     'KlaxorBend',
  'YvroneSkar',     'JaxVeldrim',     'NebulKrovyn',    'OrvaxTulen',
  'KryndaxVole',    'ZephurBrant',    'VoltaxKreem',    'DruvexSoln',
  'OxynKravolt',    'ThelkarByne',    'MevroxZuld',
];

// Auth detection keywords
const REGISTER_TRIGGERS = [
  'register', '/register', 'not registered', 'please register',
  "you need to register", 'use /register', "haven't registered",
];
const LOGIN_TRIGGERS = [
  'login', '/login', 'please login', 'please log in',
  'you need to login', 'use /login', 'already registered',
  'identified', 'authenticate', 'enter your password',
];

// Regex to find a number in /shard balance response
// Matches: "Your shard balance: 42"  "Shards: 7"  "balance is 15"  "You have 20 shards"
const BALANCE_REGEX = /(?:balance|shards?)[^\d]*(\d+)|(\d+)\s*shards?/i;

// ─── Colours ─────────────────────────────────────────────────────────────────
const C = {
  reset:   '\x1b[0m',  grey:    '\x1b[90m', green:   '\x1b[32m',
  yellow:  '\x1b[33m', red:     '\x1b[31m', cyan:    '\x1b[36m',
  white:   '\x1b[37m', magenta: '\x1b[35m', blue:    '\x1b[34m',
};

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function stripColour(str) {
  return str.replace(/§[0-9a-fk-or]/gi, '').replace(/\x1b\[[0-9;]*m/g, '');
}

function log(username, colour, msg) {
  const ts = new Date().toLocaleTimeString();
  console.log(`${C.grey}[${ts}]${C.reset} ${colour}${username.padEnd(16)}${C.reset} ${msg}`);
}

const bots = {};

// ─────────────────────────────────────────────────────────────────────────────
function createBot(username) {
  if (bots[username]?.active) return;

  log(username, C.yellow, '→ Connecting...');

  const bot = mineflayer.createBot({
    host:       SERVER.host,
    port:       SERVER.port,
    username,
    version:    SERVER.version || undefined,
    auth:       'offline',
    hideErrors: false,
  });

  const state = {
    bot,
    active:          true,
    authed:          false,
    waitingBalance:  false,  // true while we wait for /shard balance reply
    paying:          false,  // true while pay sequence is running
    jumpInterval:    null,
    shardInterval:   null,
  };
  bots[username] = state;

  // ── Core sequences ──────────────────────────────────────────────────────────

  async function doAfkSequence(fromLogin = false) {
    if (fromLogin) {
      log(username, C.cyan, '⌨  /server survival');
      bot.chat('/server survival');
      await sleep(5000);
    }
    log(username, C.cyan, '⌨  /warp afk');
    bot.chat('/warp afk');
    log(username, C.green, '✔ AFK — farming shards...');
  }

  // Called every 1 hour: go to spawn, check balance, pay, return to AFK
  async function shardRoutine() {
    if (state.paying || !state.authed) return;
    state.paying = true;

    log(username, C.magenta, '⏰ 1h shard routine starting...');

    // Step 1: /spawn
    log(username, C.cyan, '⌨  /spawn');
    bot.chat('/spawn');
    await sleep(5000);

    // Step 2: /shard balance — then WAIT for the chat reply (handled in message listener)
    log(username, C.cyan, '⌨  /shard balance');
    state.waitingBalance = true;
    bot.chat('/shard balance');

    // Safety timeout: if server never replies in 10s, abort back to AFK
    await sleep(10000);
    if (state.waitingBalance) {
      log(username, C.yellow, '⚠ No balance reply received — skipping pay, returning to AFK');
      state.waitingBalance = false;
      state.paying = false;
      await doAfkSequence();
    }
  }

  async function doPayAndReturn(shardCount) {
    state.waitingBalance = false;

    if (shardCount <= 0) {
      log(username, C.yellow, `💎 Balance is 0 — nothing to pay, returning to AFK`);
      state.paying = false;
      await doAfkSequence();
      return;
    }

    await sleep(5000); // 5s gap before pay cmd

    // Step 3: /shard pay ArcaneAether0 <amount>
    log(username, C.magenta, `⌨  /shard pay ${PAY_TO} ${shardCount}`);
    bot.chat(`/shard pay ${PAY_TO} ${shardCount}`);
    await sleep(5000);

    // Step 4: /warp afk
    log(username, C.cyan, '↩ Paid! Returning to AFK...');
    state.paying = false;
    await doAfkSequence();
  }

  // ── Auth ────────────────────────────────────────────────────────────────────
  async function handleAuthMessage(text) {
    if (state.authed) return;
    const lower = text.toLowerCase();
    const wantsRegister = REGISTER_TRIGGERS.some(t => lower.includes(t));
    const wantsLogin    = LOGIN_TRIGGERS.some(t => lower.includes(t));

    if (wantsRegister) {
      state.authed = true;
      log(username, C.yellow, '🔑 REGISTER detected');
      await sleep(500);
      bot.chat(`/register ${PASSWORD} ${PASSWORD}`);
      log(username, C.cyan, `⌨  /register ${PASSWORD} ${PASSWORD}`);
      await sleep(3000);
      await doAfkSequence(true);
    } else if (wantsLogin) {
      state.authed = true;
      log(username, C.yellow, '🔑 LOGIN detected');
      await sleep(500);
      bot.chat(`/login ${PASSWORD}`);
      log(username, C.cyan, `⌨  /login ${PASSWORD}`);
      await sleep(3000);
      await doAfkSequence(true);
    }
  }

  // ── Spawn ───────────────────────────────────────────────────────────────────
  bot.once('spawn', async () => {
    log(username, C.green, '✔ Joined server!');

    // Fallback auth after 8s if server sends no chat prompt
    setTimeout(async () => {
      if (!state.authed) {
        log(username, C.yellow, '⚠ No auth prompt — fallback /login');
        state.authed = true;
        bot.chat(`/login ${PASSWORD}`);
        log(username, C.cyan, `⌨  /login ${PASSWORD}`);
        await sleep(3000);
        await doAfkSequence(true);
      }
    }, 8000);

    // Jump every 3 minutes
    state.jumpInterval = setInterval(() => {
      try {
        if (bot.entity) {
          bot.setControlState('jump', true);
          setTimeout(() => { try { bot.setControlState('jump', false); } catch (_) {} }, 300);
          log(username, C.grey, '↑ Jump');
        }
      } catch (_) {}
    }, JUMP_INTERVAL);

    // Shard routine every 1 hour
    state.shardInterval = setInterval(shardRoutine, SHARD_CYCLE);
  });

  // ── Message handler ─────────────────────────────────────────────────────────
  bot.on('message', async (json) => {
    const text = stripColour(json.toString()).trim();
    if (!text) return;
    log(username, C.white, `[chat] ${text}`);

    // Auth check
    await handleAuthMessage(text);

    // Shard balance reply — only parse when we're actively waiting for it
    if (state.waitingBalance) {
      const match = BALANCE_REGEX.exec(text);
      if (match) {
        const shardCount = parseInt(match[1] || match[2], 10);
        if (!isNaN(shardCount)) {
          log(username, C.blue, `💎 Balance detected: ${shardCount} shards`);
          await doPayAndReturn(shardCount);
        }
      }
    }
  });

  // ── Disconnect ──────────────────────────────────────────────────────────────
  bot.on('kicked', (reason) => {
    log(username, C.red, `✖ Kicked: ${reason}`);
    cleanup(username);
    setTimeout(() => createBot(username), RECONNECT_DELAY);
  });

  bot.on('error', (err) => {
    log(username, C.red, `✖ Error: ${err.message}`);
  });

  bot.on('end', () => {
    log(username, C.yellow, `⚠ Disconnected — reconnecting in ${RECONNECT_DELAY / 1000}s`);
    cleanup(username);
    setTimeout(() => createBot(username), RECONNECT_DELAY);
  });
}

function cleanup(username) {
  const s = bots[username];
  if (s?.jumpInterval)  clearInterval(s.jumpInterval);
  if (s?.shardInterval) clearInterval(s.shardInterval);
  bots[username] = { active: false };
}

// ── Banner ────────────────────────────────────────────────────────────────────
console.log('\x1b[32m');
console.log('  ███╗   ███╗ ██████╗     █████╗ ███████╗██╗  ██╗');
console.log('  ████╗ ████║██╔════╝    ██╔══██╗██╔════╝██║ ██╔╝');
console.log('  ██╔████╔██║██║         ███████║█████╗  █████╔╝ ');
console.log('  ██║╚██╔╝██║██║         ██╔══██║██╔══╝  ██╔═██╗ ');
console.log('  ██║ ╚═╝ ██║╚██████╗    ██║  ██║██║     ██║  ██╗');
console.log('  ╚═╝     ╚═╝ ╚═════╝    ╚═╝  ╚═╝╚═╝     ╚═╝  ╚═╝');
console.log('\x1b[0m');
console.log(`  Server     : \x1b[36mpotionmc.xyz:25565\x1b[0m`);
console.log(`  Accounts   : \x1b[36m${USERNAMES.length}\x1b[0m`);
console.log(`  Pay to     : \x1b[35m${PAY_TO}\x1b[0m`);
console.log(`  Shard cycle: \x1b[36mevery 1 hour\x1b[0m`);
console.log(`  Jump every : \x1b[36m3 minutes\x1b[0m`);
console.log(`  Flow       : auth → /server survival → /warp afk`);
console.log(`             : [every 1h] /spawn → /shard balance → read chat → /shard pay → /warp afk\n`);

(async () => {
  for (const username of USERNAMES) {
    createBot(username);
    await sleep(JOIN_STAGGER);
  }
  console.log(`\n\x1b[32m  All ${USERNAMES.length} bots launched!\x1b[0m\n`);
})();
