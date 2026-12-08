// server/config/db.js
// PostgreSQL connection (Neon online database).
// It works like the old Oracle version: execute(sql, binds) returns { rows, rowsAffected },
// rows have UPPERCASE keys, and binds can be :1, :2 (array) or :name (object).

const { Pool, types } = require("pg");

// Numbers come back as JS numbers (NUMERIC -> float, COUNT -> integer)
types.setTypeParser(1700, (v) => parseFloat(v));
types.setTypeParser(20, (v) => parseInt(v, 10));

let pool;

function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
    const isLocal = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
    });
    pool.on("error", (err) => console.error("Database pool error:", err.message));
  }
  return pool;
}

// Turns Oracle-style binds (:1 or :name) into PostgreSQL ones ($1, $2 ...)
function convert(sql, binds = []) {
  if (Array.isArray(binds)) {
    return { text: sql.replace(/(?<!:):(\d+)\b/g, (_, n) => `$${n}`), values: binds };
  }
  const values = [];
  const index = {};
  const text = sql.replace(/(?<!:):([A-Za-z_][A-Za-z0-9_]*)\b/g, (match, name) => {
    if (!(name in binds)) return match;
    if (!(name in index)) {
      values.push(binds[name]);
      index[name] = values.length;
    }
    return `$${index[name]}`;
  });
  return { text, values };
}

function upperRows(rows) {
  return rows.map((row) => {
    const out = {};
    for (const [k, v] of Object.entries(row)) out[k.toUpperCase()] = v;
    return out;
  });
}

async function run(client, sql, binds) {
  const { text, values } = convert(sql, binds);
  const result = await client.query(text, values);
  return { rows: upperRows(result.rows || []), rowsAffected: result.rowCount };
}

// Run one SQL statement. Controllers use this so they never handle connections.
async function execute(sql, binds = []) {
  return run(getPool(), sql, binds);
}

// For work that needs several statements to succeed together (orders).
async function getConnection() {
  const client = await getPool().connect();
  let inTransaction = false;
  return {
    async execute(sql, binds = [], options = {}) {
      if (options.autoCommit === false && !inTransaction) {
        await client.query("BEGIN");
        inTransaction = true;
      }
      return run(client, sql, binds);
    },
    async commit() {
      if (inTransaction) { await client.query("COMMIT"); inTransaction = false; }
    },
    async rollback() {
      if (inTransaction) { await client.query("ROLLBACK"); inTransaction = false; }
    },
    async close() {
      client.release();
    },
  };
}

async function connectDB() {
  await execute("SELECT 1");
  console.log("PostgreSQL connected");
}

async function closeDB() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { connectDB, execute, getConnection, closeDB };
