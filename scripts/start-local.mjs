/**
 * Cross-platform wrapper (Windows PowerShell/cmd/macOS/Linux) untuk menjalankan
 * server production lokal (server.js) dengan NODE_ENV=production.
 */
process.env.NODE_ENV = "production";
await import("../server.js");
