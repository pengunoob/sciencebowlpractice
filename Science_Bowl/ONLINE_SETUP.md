# Science Bowl Quiz - Online Multiplayer

A real-time online multiplayer Science Bowl quiz game with WebSocket support.

## Local Testing

1. Install Node.js from https://nodejs.org
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open http://localhost:3000 in two different browser windows to test

## How to Play Online

1. **Player 1**: Click "Online Multiplayer" → "Create Room"
2. **Player 1**: Share the room code with Player 2
3. **Player 2**: Click "Online Multiplayer" → Enter the room code → "Join Room"
4. Once both players are connected, the game starts automatically!

## Deployment Options

### Render (Recommended - FREE)

1. Create account at https://render.com
2. Click "New +" → "Web Service"
3. Connect your GitHub repository
4. Settings:
   - Build Command: `npm install`
   - Start Command: `npm start`
5. Click "Create Web Service"
6. Your game will be live at: `https://your-app-name.onrender.com`

### Railway (FREE)

1. Create account at https://railway.app
2. Click "New Project" → "Deploy from GitHub repo"
3. Select your repository
4. Railway auto-detects and deploys
5. Get your live URL

### Replit (Easiest - FREE)

1. Go to https://replit.com
2. Click "Create Repl" → "Import from GitHub"
3. Or just upload these files directly
4. Click Run
5. Share the URL with friends!

## Technology

- Node.js + Express + Socket.IO
- Real-time WebSocket communication
- HTML/CSS/JavaScript frontend
