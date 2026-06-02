const Redis = require('ioredis');

let client;

async function connectRedis() {
  client = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
    retryStrategy: (times) => Math.min(times * 50, 2000),
    maxRetriesPerRequest: 3,
  });

  await new Promise((resolve, reject) => {
    client.once('ready', () => {
      console.log('✅ Redis connected');
      resolve();
    });
    client.once('error', reject);
  });

  return client;
}

function getRedis() {
  if (!client) throw new Error('Redis not initialized. Call connectRedis() first.');
  return client;
}

module.exports = { connectRedis, getRedis };
