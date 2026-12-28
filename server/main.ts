import type { AddressInfo } from "node:net";
import { createGameServer } from "./server.ts";

const server = createGameServer().listen(Number(process.env.PORT ?? 3000), () => {
  const { port } = server.address() as AddressInfo;
  console.log(`Wrecklight is running on http://localhost:${port}`);
  process.send?.(port); // only the harbour listens to this
});

// When the harbour goes, so does its dock.
process.on("disconnect", () => process.exit(0));

// Hosts send SIGTERM before replacing a running version. Leave promptly.
process.on("SIGTERM", () => process.exit(0));
