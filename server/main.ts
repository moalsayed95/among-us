import { createGameServer } from "./server.ts";

const port = Number(process.env.PORT ?? 3000);

createGameServer().listen(port, () => {
  console.log(`Wrecklight is running on http://localhost:${port}`);
});

// Hosts send SIGTERM before replacing a running version. Leave promptly.
process.on("SIGTERM", () => process.exit(0));
