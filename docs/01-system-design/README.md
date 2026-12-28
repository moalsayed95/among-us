# Chapter 1: System design

One server process owns each match, and every browser sees only what its player is allowed to know. The rest of the design follows from that.

## The game: Wrecklight

Wrecklight is an original social deduction game with its own name, characters, map, art and music. It shares a genre with Among Us, and so the same engineering problems, but copies none of its content. The name is a working title: a quick web search found no game called that, which is not a trademark check.

**Setting.** A storm closes in on Merrow Rock, a lighthouse island. The crew are seabirds in oilskin coats: a puffin, a heron, a pelican and so on, each with its own silhouette. Most are Keepers, who must keep the great lamp burning until morning. One or two are Wreckers, who want the ships on the rocks.

**One match**

1. The server deals secret roles. Wreckers learn who the other Wreckers are; Keepers learn only their own role.
2. Keepers walk the island and do jobs such as trimming wicks, hauling oil and mending nets. Each finished job feeds the lamp.
3. Wreckers pretend to work, sabotage the island, and drag a lone Keeper under when nobody is looking. All that remains is a dropped lantern.
4. Anyone who finds a lantern, or rings the storm bell, calls a meeting. Players talk, then vote someone off the island by rowboat.
5. Eliminated players become Echoes. They can still finish their jobs, but the living cannot see or hear them.

**Who wins.** Keepers win when every job is done or every Wrecker is gone. Wreckers win when they equal the Keepers in number, or when a critical sabotage is not fixed in time.

**Our own twist: the tide.** Every 90 seconds the tide turns, opening some paths across the rocks and closing others. It changes who could have been where, which gives players something new to argue about.

## Requirements

The hard requirements are secrecy and smooth movement. Everything else is ordinary web work.

| Requirement | Target | What it forces |
| --- | --- | --- |
| Players per match | 4 to 10, with 1 or 2 Wreckers | One room fits easily in one process |
| Joining | A link or room code, no account | A lobby and a secret seat token per player |
| Own movement | Visible on the next frame, about 16 ms | The browser must predict |
| Other players | Smooth at up to 150 ms round trip | The browser must interpolate |
| Secrets | Roles and unseen players never reach the browser | The server filters every message |
| Dropped connection | Seat held for 60 seconds | The server can resend a full view at any time |
| Bandwidth | Under 15 KB/s down per player | Small snapshots, 20 a second |

The bandwidth target is realistic. A sample JSON snapshot of 10 players is about 610 bytes, so 20 a second is 12 KB/s per player and about 1 Mbit/s for a full room. That is a calculation, not a load test.

## The system, step by step

Each step fixes the biggest problem left by the one before it. That is also the order to explain it on camera.

### Step 1: Trust the browser

The quickest multiplayer game has each browser announce its own position while a server passes messages along. It works in a demo and fails in a game about lying: anyone who opens the developer tools can teleport, or read every role.

![Trusting the browser](diagrams/01-trusting-the-client.png)

### Step 2: Let the server own the match

Browsers now send inputs, such as “right” or “use”, and never results. The server applies the rules 20 times a second and sends back snapshots of what happened. Cheating by claiming is gone, but every action now waits for a round trip.

![The server owns the match](diagrams/02-server-owns-the-state.png)

### Step 3: Hide the delay

Three techniques cover the wait:

- **Prediction:** your browser moves you at once, using the same movement code as the server.
- **Reconciliation:** each snapshot says which input it includes. If the server disagrees, your browser goes back to the server’s position and replays the newer inputs.
- **Interpolation:** other players are drawn about 100 ms in the past, between two known snapshots, so they glide instead of jumping.

Valve’s Source engine documents the same approach, with about 20 snapshots a second and [100 ms of interpolation by default](https://developer.valvesoftware.com/wiki/Es/Source_Multiplayer_Networking).

![Hiding the delay](diagrams/03-hiding-the-delay.png)

### Step 4: Send only what each player may know

Hiding a role in the interface is not enough, because the data is still in the browser. One function, `viewFor(player)`, builds every outgoing message. It leaves out roles, cooldowns and anyone outside your lantern light.

![Only send what each player may know](diagrams/04-only-send-what-they-may-know.png)

### Step 5: Name the pieces

The browser app handles input, prediction and drawing. The server process runs the lobby and the rooms. A shared package holds the message types, the map and the movement code, so the two sides cannot drift apart.

![The main pieces](diagrams/05-the-main-pieces.png)

### Step 6: Grow to many servers, later

Rooms never talk to each other, so growth means more processes and a directory that says which process has which room. One process is enough for the video. The design only has to avoid blocking this step.

![More than one server](diagrams/06-more-than-one-server.png)

## One match as a state machine

The server moves the match between seven phases, and every incoming message is checked against the current one. An elimination that arrives after a meeting starts is rejected, which removes a whole class of race conditions.

Within a tick, the server handles inputs in the order they arrived. If a Wrecker strikes and a Keeper rings the bell in the same tick, whichever reached the server first counts. The timers shown are starting values for playtesting.

![One match as a state machine](diagrams/07-one-match.png)

## Key decisions

| Decision | We chose | We give up | Change our mind if |
| --- | --- | --- | --- |
| Who owns the state | The server | Free peer-to-peer hosting, instant actions | Never: secret roles depend on it |
| What we send | A full filtered snapshot each tick | Some bandwidth, compared with sending only changes | Snapshots pass 15 KB/s per player |
| Tick rate | 20 a second | Precision a shooter would need | Movement feels loose in playtests |
| Transport | WebSocket | Late packets hold up newer ones | Playtests on poor networks stutter |
| Message format | JSON with typed, validated messages | Size, compared with binary | Profiling shows it matters |
| Match storage | Memory only, no database | Matches lost if the process crashes | We add accounts or statistics |
| Close calls | The server’s current positions, no rewinding | Perfect fairness at high ping | Players report unfair eliminations |
| The tide | Calculated from the server tick | Nothing: both sides compute it from the same clock | We want random tides |

**Two changes to the chapter plan**

- **Build `viewFor(player)` in chapter 2, not chapter 4.** It can return everything at first. Adding a filter to an existing gate is easy; finding every place that leaks a role is not.
- **Deploy at the end of chapter 2, not chapter 7.** Two tabs on one laptop have almost no delay, so the problem chapter 3 solves is invisible until the game runs on a real network.

## The stack

The suggested stack holds up: TypeScript throughout, Node on the server, WebSocket between them, and canvas in the browser.

| Piece | Choice | Main alternative | Why |
| --- | --- | --- | --- |
| Language | TypeScript on both sides | Go or Rust server | Prediction needs the same movement code in both places |
| Server | Node 26, the [latest LTS](https://nodejs.org/en/about/releases/) | [Cloudflare Durable Objects](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects) | A plain process is easier to explain, run and debug |
| Networking | The `ws` library | [Colyseus](https://docs.colyseus.io/state/view) | Colyseus has rooms and per-player views built in, but they are what this series teaches |
| Transport | WebSocket | [WebTransport](https://developer.mozilla.org/docs/Web/API/WebTransport_API) | Browsers have supported WebTransport since March 2026, but Node’s [QUIC module](https://nodejs.org/api/quic.md) is still in early development |
| Drawing | Canvas 2D | PixiJS or Phaser | Ten birds and one map do not need a game engine |
| Tests | Bots playing whole matches | Clicking through by hand | Rules are pure functions, so a match can run without a browser |

For a product with a deadline, Colyseus would be the sensible starting point. It is worth saying so in the video.

## Left out, and still open

The first version has no accounts, public matchmaking, voice chat, mobile app or chat moderation. It also cannot stop friends from sharing secrets on a call, which no server can.

**Open questions**

- Do you like the name Wrecklight and the lighthouse setting? Both are easy to change until art begins.
- Should Echoes see roles? This design says no, so an eliminated player has less to leak.
- Where will it be hosted? This needs an answer by the end of chapter 2.

## Editing the diagrams

Open any `.excalidraw` file in [`diagrams/`](diagrams) at [excalidraw.com](https://excalidraw.com). `00-all-steps.excalidraw` holds all seven as frames on one board.
