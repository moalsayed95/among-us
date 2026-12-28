// Rebuild the client and restart the server whenever a file changes.
import { spawn } from "node:child_process";
import { context } from "esbuild";

const client = await context({
  entryPoints: ["client/main.ts"],
  bundle: true,
  format: "esm",
  sourcemap: "inline",
  outfile: "dist/client.js",
  logLevel: "info",
});
await client.rebuild();
await client.watch();

const server = spawn(process.execPath, ["--watch", "server/main.ts"], { stdio: "inherit" });
server.on("exit", (code) => process.exit(code ?? 0));
process.on("exit", () => server.kill());
process.on("SIGINT", () => process.exit(0));
process.on("SIGTERM", () => process.exit(0));
