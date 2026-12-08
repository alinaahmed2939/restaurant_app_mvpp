// server/server.js
// A2 Question 2 - Express server setup
// Now uses PostgreSQL (Neon) and runs on Vercel, so it works without the laptop.
// A2 Question 4 - menu routes

require("dotenv").config({ quiet: true });
const express = require("express");
const cors = require("cors");
const { seedIfEmpty } = require("./seed");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware: must come BEFORE the routes.
app.use(cors());          // lets the app talk to this server
app.use(express.json());  // lets us read JSON sent in req.body

// Make sure the tables (and demo data) exist before the first request is handled.
let dbReady = null;
app.use(async (req, res, next) => {
  if (!dbReady) dbReady = seedIfEmpty().catch((err) => { dbReady = null; throw err; });
  try {
    await dbReady;
    next();
  } catch (err) {
    console.error("Database setup failed:", err.message);
    res.status(503).json({ message: "The database is not ready. Please try again in a moment." });
  }
});

// Health check route
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Menu routes
app.use("/api/menu", require("./routes/menuRoutes"));
app.use("/api/auth", require("./routes/authRoutes"));                                                                            
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/reservations", require("./routes/reservationRoutes"));
app.use("/api/tables", require("./routes/tableRoutes"));

// 404 handler: runs only if no route above matched the URL
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Error handler: must be the LAST thing, and must have 4 parameters.
// Mistakes by the client (like broken JSON) get their own 4xx status;
// everything else is a real server error (500).
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  const message = status === 500 ? "Internal server error" : err.message;
  res.status(status).json({ message });
});

// On Vercel the app is exported. On a laptop, "npm start" runs app.listen.
// "0.0.0.0" lets other devices on the Wi-Fi (your phone) reach the server.
if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
