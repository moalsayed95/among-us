// Watch a whole match play itself: `npm run watch`, then open the link.
// Every bird is a practice bird, also the one in your window. Reload for another match.
import { spawn } from "node:child_process";
import type { IncomingMessage, RequestListener, ServerResponse } from "node:http";
import { build } from "esbuild";
import { createGameServer } from "../server/server.ts";

const port = Number(process.env.PORT ?? 3007);
const ROOM = "WATCH";

const { outputFiles } = await build({
  entryPoints: ["client/autoplay.ts"],
  bundle: true,
  format: "esm",
  write: false,
});
const page = outputFiles[0]!.contents;

// The real server, except that its page gets the script that plays by itself.
const server = createGameServer();
const [answer] = server.listeners("request") as RequestListener[];
server.removeAllListeners("request");
server.on("request", (request: IncomingMessage, response: ServerResponse) => {
  if (request.url === "/client.js") {
    response.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" });
    response.end(page);
  } else if (request.url === "/news" && request.method === "POST") {
    let text = "";
    request.on("data", (part: Buffer) => (text = (text + part.toString()).slice(0, 1000)));
    request.on("end", () => {
      const time = new Date().toLocaleTimeString("en-GB");
      for (const line of text.split("\n")) console.log(`${time}  ${line}`);
      response.end();
    });
  } else answer!(request, response);
});

// Only this computer can open it.
server.listen(port, "localhost", () => {
  console.log(`Open http://localhost:${port}/?room=${ROOM} and keep the window in view.`);
  const env = { ...process.env, PORT: String(port) };
  const birds = spawn(process.execPath, ["scripts/birds.ts", ROOM, "7"], { env, stdio: "ignore" });
  const stop = () => {
    birds.kill();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
});
