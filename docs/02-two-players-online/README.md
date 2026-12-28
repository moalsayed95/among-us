# Chapter 2: Two players moving online

Open a link, send it to a friend, and you see each other's birds walk around the island. The server decides where everyone stands, and each browser gets its own snapshot.

![Two birds on the island, seen from the heron's browser](two-players.png)

## Run it

You need Node 22.18 or newer. The container uses Node 26.

```sh
npm install
npm run dev
```

Open <http://localhost:3000>, press **Copy invite link**, and open the link in a second window. Put the windows side by side and walk with WASD or the arrow keys.

`npm test` runs the tests and `npm run check` checks the types.

## Build it, step by step

Each step is one commit, in this order.

### Step 1: Agree on the messages

[`shared/protocol.ts`](../../shared/protocol.ts) lists every message that crosses the network. The browser may send only one thing: which direction keys are held. There is no message for a position, so there is no way to claim one.

Types disappear when the program runs, and anyone can write their own client. So `parseClientMessage` checks each message and copies out only the fields we expect.

[`shared/world.ts`](../../shared/world.ts) holds the island and the `move` function. Only the server calls `move` for now. It is shared because the browser will run the same code in chapter 3.

### Step 2: Let the server run the match

![One key press, all the way round](diagrams/01-one-key-press.png)

[`server/match.ts`](../../server/match.ts) holds the true state and the rules. It knows nothing about sockets, so a test can play it directly.

An incoming key press does not move the bird. It only updates which keys are held, and the next tick does the moving. Sending a thousand messages a second therefore makes nobody faster.

### Step 3: Put the gate in now

![Copy what is allowed, do not delete what is secret](diagrams/02-copy-in-not-delete-out.png)

`viewFor(player)` is the only way game state leaves the server. It copies each allowed field by name.

There is already one thing to hide: the keys another player is holding, which tell you where they are about to go. Every position still goes to everyone, because lantern light arrives in chapter 6.

The important test plants a made-up `role` in the server state and checks that it never reaches a browser. Replace the copied fields with `...player` and that test fails. It is a good moment to show on camera.

### Step 4: Connect people to rooms

[`server/room.ts`](../../server/room.ts) joins a match to the sockets of the people in it and runs its clock, 20 ticks a second. [`server/server.ts`](../../server/server.ts) serves the page, finds the right room for each connection, and drops connections that have gone silent.

The tests here use real WebSockets: one player presses a key and the test waits until the other player's snapshot shows the move.

### Step 5: Draw it

The client is three small files: [`keyboard.ts`](../../client/keyboard.ts) reads the keys, [`draw.ts`](../../client/draw.ts) turns a snapshot into a picture, and [`main.ts`](../../client/main.ts) connects them to the socket.

It draws exactly what arrives, 20 times a second. Movement looks a little jerky, and your own bird answers late. That is deliberate: chapter 3 starts from this problem.

### Step 6: Put it on the internet

![The first deployment](diagrams/03-first-deployment.png)

The same Node process serves the page and the WebSocket on one port, so there is one thing to deploy. The [`Dockerfile`](../../Dockerfile) builds the client in one stage and copies only what the server needs into the next. [`render.yaml`](../../render.yaml) describes the service for Render.

Rooms live in memory. A new deployment ends every running match, and there must be exactly one copy of the server. Both limits are chapter 7 topics.

## Decisions

| Decision | We chose | We give up |
| --- | --- | --- |
| Joining | The room code is in the link, and a new code makes a new room | Private rooms: anyone with the code can join |
| Sending input | Only when the held keys change | Numbered inputs, which chapter 3 needs and will add |
| Running TypeScript | Node runs the `.ts` files directly, with no server build | Syntax that cannot simply be erased, such as enums |
| Bundling the client | esbuild, one command | Vite's hot reload |
| Tests | Node's built-in runner | Extras such as snapshot files |
| Slow connections | Skip snapshots for a browser that falls behind | Nothing: the next snapshot is complete anyway |

With 10 birds, one snapshot is 462 bytes. At 20 a second that is about 9 KB/s per player before network overhead, under the 15 KB/s target from chapter 1.

## Editing the diagrams

Open any `.excalidraw` file in [`diagrams/`](diagrams) at [excalidraw.com](https://excalidraw.com).
