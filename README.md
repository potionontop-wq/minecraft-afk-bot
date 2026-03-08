# 🎮 Minecraft AFK Bot

Automatically joins your server, logs in, switches to survival, and warps to AFK.

## Sequence
```
Join server
  → /login password999
  → wait 3 seconds
  → /server survival
  → wait 3 seconds
  → /warp afk
  → stays AFK forever (anti-AFK rotation every 60s)
  → auto-reconnects if kicked/disconnected
```

## Setup

### 1. Install Node.js
Download from https://nodejs.org (v18 or newer)

### 2. Install dependencies
```bash
npm install
```

### 3. Configure your server
Edit `bot.js` and change the config at the top:
```js
const config = {
  host:     'your.server.ip',   // ← your server IP
  port:     25565,               // ← your server port
  username: 'YourUsername',      // ← your Minecraft username
  password: 'password999',       // ← your /login password
  version:  false,               // ← e.g. '1.20.1' or false for auto
};
```

Or use environment variables (no need to edit the file):
```bash
HOST=mc.example.com USERNAME=Steve PASSWORD=secret node bot.js
```

### 4. Run the bot
```bash
npm start
# or
node bot.js
```

## Online-mode servers (premium accounts)
If the server is in **online mode** (requires a real Minecraft account), change:
```js
auth: 'offline',
```
to:
```js
auth: 'microsoft',
```
Then follow the Microsoft login prompt in the terminal.

## Interactive chat
While the bot is running, type any message and press Enter to send it to the server.
Type `.quit` to stop the bot.

## Notes
- The bot auto-reconnects 10 seconds after being kicked or disconnected.
- Anti-AFK rotation runs every 60 seconds to prevent the server from kicking you.
- Works on cracked/offline-mode servers out of the box.
