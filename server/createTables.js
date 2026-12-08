// server/createTables.js
// Creates all tables from the model files (PostgreSQL).
//   createTables()               -> creates only the tables that are missing (safe)
//   createTables({ reset: true }) -> DROPS the old tables first, so all data is deleted
// Run it with:  npm run create-tables   (this one resets)

require("dotenv").config({ quiet: true });
const { execute, closeDB } = require("./config/db");
const models = require("./models");

async function createTables({ reset = false } = {}) {
  if (reset) {
    // Drop old tables (the ones that depend on others go first).
    const allTables = models.flatMap((m) => m.tables).reverse();
    for (const table of allTables) {
      await execute(`DROP TABLE IF EXISTS ${table} CASCADE`);
      console.log("Dropped old table:", table);
    }
  }

  // Create the tables (and triggers) from every model file.
  for (const model of models) {
    for (const sql of model.statements) {
      await execute(sql);
    }
  }
}

module.exports = { createTables };

// Runs only when you type "npm run create-tables" (not when another file imports it).
if (require.main === module) {
  (async () => {
    await createTables({ reset: true });
    await closeDB();
    console.log("All tables are ready.");
  })().catch(async (err) => {
    console.error("createTables failed:", err.message);
    await closeDB();
    process.exit(1);
  });
}
