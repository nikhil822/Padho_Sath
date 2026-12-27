import pg from "pg";
import { createStore } from "./store.js";

export function connect(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 5 });
  // Neon closes idle connections. Without this, that would crash the server.
  pool.on("error", (err) => console.error("Database connection closed:", err.message));
  return { store: createStore(pool), close: () => pool.end() };
}
