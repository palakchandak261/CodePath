require('dotenv').config();
const http = require('http');
const app = require('./app');
const { initWebSocket } = require('./websocket/battleRoomWS');
const { connectMongo } = require('./db/mongo');
const { connectPostgres } = require('./db/postgres');
const { connectRedis } = require('./db/redis');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Connect all databases
    await connectMongo();
    await connectPostgres();
    await connectRedis();

    // Create HTTP server (needed to attach WebSocket)
    const server = http.createServer(app);

    // Attach WebSocket server for Battle Rooms
    initWebSocket(server);

    server.listen(PORT, () => {
      console.log(`\n🚀 CodePath Server running on port ${PORT}`);
      console.log(`📊 Environment: ${process.env.NODE_ENV}`);
      console.log(`🔗 API: http://localhost:${PORT}/api`);
      console.log(`🌐 WebSocket: ws://localhost:${PORT}/battle\n`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
