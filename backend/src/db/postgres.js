const { Pool } = require('pg');

let pool;

async function connectPostgres() {
  pool = new Pool({
    host: process.env.PG_HOST || 'localhost',
    port: parseInt(process.env.PG_PORT) || 5432,
    user: process.env.PG_USER || 'codepath',
    password: process.env.PG_PASSWORD || 'codepath_secret',
    database: process.env.PG_DATABASE || 'codepath_graph',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  // Test connection
  const client = await pool.connect();
  console.log('✅ PostgreSQL connected');
  client.release();
  return pool;
}

function getPool() {
  if (!pool) throw new Error('PostgreSQL not initialized. Call connectPostgres() first.');
  return pool;
}

// Helper for parameterized queries
async function query(text, params) {
  const start = Date.now();
  const res = await getPool().query(text, params);
  const duration = Date.now() - start;
  if (process.env.NODE_ENV === 'development' && duration > 100) {
    console.log('⚠️  Slow query:', { text, duration, rows: res.rowCount });
  }
  return res;
}

module.exports = { connectPostgres, getPool, query };
